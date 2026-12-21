"""Read real round-trip fares for a list of routes and dates.

Usage: python scripts/fares/fetch_fares.py plan.json samples.json

plan.json is written by scripts/fare-plan.ts: [{"from": "JFK", "to": "SLC", "d": "2027-01-08", "n": 4}, ...]
samples.json gets one entry per fare found: {"key": "JFK-SLC", "d", "n", "usd", "at", "via"}.

Readers (set FARE_READERS, comma separated, tried in order):
  agent-reach     Agent-Reach's web reader (github.com/Panniantong/Agent-Reach) opens the
                  Google Flights results page and we pull the round-trip prices from its text.
  google-flights  fast-flights (faster-flights on PyPI) fetches the same page and parses the
                  structured flight list Google embeds in it.
  travelpayouts   Aviasales Data API (free Travelpayouts account; token in TRAVELPAYOUTS_TOKEN).
                  Real round-trip fares that Aviasales users found in the last 48 hours. When the
                  token is set it runs first, and a month sweep per route adds every cached fare
                  with a 1 to 10 night stay.
With FARE_COMPARE=1 every reader runs on every route, for checking that they agree.
"""

from __future__ import annotations

import json
import os
import random
import re
import subprocess
import sys
import time
from datetime import date, datetime, timedelta, timezone

from fast_flights import FlightQuery, Passengers, create_query, get_flights

MIN_USD, MAX_USD = 49, 5000
SLEEP_S = float(os.environ.get("FARE_SLEEP", "2.5"))
MAX_FAILS_IN_A_ROW = int(os.environ.get("FARE_MAX_FAILS", "12"))
TIME_BUDGET_S = int(os.environ.get("FARE_TIME_BUDGET", str(45 * 60)))


def build_query(item: dict):
    ret = (date.fromisoformat(item["d"]) + timedelta(days=item["n"])).isoformat()
    return create_query(
        flights=[
            FlightQuery(date=item["d"], from_airport=item["from"], to_airport=item["to"]),
            FlightQuery(date=ret, from_airport=item["to"], to_airport=item["from"]),
        ],
        trip="round-trip",
        seat="economy",
        passengers=Passengers(adults=1),
        language="en-US",
        currency="USD",
    )


def sane(prices: list[int]) -> int | None:
    ok = [p for p in prices if MIN_USD <= p <= MAX_USD]
    return min(ok) if ok else None


def read_google_flights(item: dict) -> int | None:
    flights = get_flights(build_query(item))
    prices = [f.price for f in flights if isinstance(f.price, int) and f.price > 0]
    cheapest = getattr(getattr(flights.metadata, "shopping", None), "cheapest_price", None) if getattr(flights, "metadata", None) else None
    if isinstance(cheapest, int):
        prices.append(cheapest)
    return sane(prices)


# "$473 round trip", "$473\nround trip", "US$473 round trip"
ROUND_TRIP_PRICE = re.compile(r"\$\s?(\d{1,2},?\d{3}|\d{2,4})(?:\s|\\n|\*|\|)*round[\s-]trip", re.I)


def read_agent_reach(item: dict) -> int | None:
    url = build_query(item).url()
    proc = subprocess.run(["agent-reach", "read", url], capture_output=True, text=True, timeout=120)
    out = proc.stdout.strip()
    text = out
    try:
        obj = json.loads(out)
        if isinstance(obj, dict):
            if obj.get("ok") is False:
                hint = (obj.get("error") or {}).get("hint") if isinstance(obj.get("error"), dict) else obj.get("error")
                raise RuntimeError(f"agent-reach: {hint}")
            text = json.dumps(obj.get("result", obj))
    except json.JSONDecodeError:
        pass
    if proc.returncode != 0 and not text:
        raise RuntimeError(f"agent-reach exited {proc.returncode}: {proc.stderr[-300:]}")
    prices = [int(m.replace(",", "")) for m in ROUND_TRIP_PRICE.findall(text)]
    return sane(prices)


TP_TOKEN = os.environ.get("TRAVELPAYOUTS_TOKEN", "").strip()
TP_URL = "https://api.travelpayouts.com/aviasales/v3/prices_for_dates"


def tp_query(origin: str, dest: str, depart: str, ret: str) -> list[dict]:
    """Cached round-trip fares (USD, one adult) from the Aviasales Data API."""
    import urllib.parse
    import urllib.request

    q = urllib.parse.urlencode({"origin": origin, "destination": dest, "departure_at": depart, "return_at": ret,
                                "one_way": "false", "currency": "usd", "market": "us", "sorting": "price", "limit": 1000})
    req = urllib.request.Request(f"{TP_URL}?{q}", headers={"X-Access-Token": TP_TOKEN, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as res:
        body = json.loads(res.read().decode())
    if not body.get("success", False):
        raise RuntimeError(f"travelpayouts: {str(body.get('error'))[:160]}")
    return [x for x in body.get("data", []) if isinstance(x.get("price"), (int, float)) and x.get("departure_at") and x.get("return_at")]


def read_travelpayouts(item: dict) -> int | None:
    if not TP_TOKEN:
        return None
    ret = (date.fromisoformat(item["d"]) + timedelta(days=item["n"])).isoformat()
    prices = [int(x["price"]) for x in tp_query(item["from"], item["to"], item["d"], ret)
              if x["departure_at"][:10] == item["d"] and x["return_at"][:10] == ret]
    return sane(prices)


def travelpayouts_sweep(plan: list[dict]) -> list[dict]:
    """Every cached round trip of 1 to 10 nights on each planned route, this month and the next two."""
    if not TP_TOKEN:
        return []
    today = date.today()
    months = [(today.replace(day=1) + timedelta(days=32 * k)).strftime("%Y-%m") for k in range(3)]
    out: list[dict] = []
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for o, d in sorted({(i["from"], i["to"]) for i in plan}):
        for m in months:
            try:
                rows = tp_query(o, d, m, m)
            except Exception as e:  # noqa: BLE001
                print(f"{o}-{d} {m} travelpayouts sweep: error {str(e)[:120]}")
                continue
            best: dict[tuple[str, int], int] = {}
            for x in rows:
                dep, back = x["departure_at"][:10], x["return_at"][:10]
                n = (date.fromisoformat(back) - date.fromisoformat(dep)).days
                usd = int(x["price"])
                if dep > today.isoformat() and 1 <= n <= 10 and MIN_USD <= usd <= MAX_USD:
                    best[(dep, n)] = min(usd, best.get((dep, n), usd))
            for (dep, n), usd in best.items():
                out.append({"key": f"{o}-{d}", "d": dep, "n": n, "usd": usd, "at": now, "via": "travelpayouts"})
            time.sleep(0.2)
    print(f"travelpayouts sweep: {len(out)} fares")
    return out


READERS = {"travelpayouts": read_travelpayouts, "agent-reach": read_agent_reach, "google-flights": read_google_flights}


def main() -> int:
    plan_path, out_path = sys.argv[1], sys.argv[2]
    plan = json.load(open(plan_path))
    names = [r.strip() for r in os.environ.get("FARE_READERS", ("travelpayouts," if TP_TOKEN else "") + "agent-reach,google-flights").split(",") if r.strip()]
    for n in names:
        if n not in READERS:
            raise SystemExit(f"unknown reader {n}")
    compare = os.environ.get("FARE_COMPARE") == "1"
    started = time.monotonic()
    samples: list[dict] = travelpayouts_sweep(plan)
    stats = {n: {"ok": 0, "empty": 0, "error": 0} for n in names}
    fails_in_a_row = 0

    for i, item in enumerate(plan):
        if time.monotonic() - started > TIME_BUDGET_S:
            print(f"Time budget reached after {i} routes")
            break
        got = False
        for name in names:
            try:
                usd = READERS[name](item)
            except Exception as e:  # noqa: BLE001 - a reader failing must not stop the run
                stats[name]["error"] += 1
                print(f"{item['from']}-{item['to']} {item['d']}+{item['n']} {name}: error {str(e)[:160]}")
                continue
            if usd is None:
                stats[name]["empty"] += 1
                print(f"{item['from']}-{item['to']} {item['d']}+{item['n']} {name}: no price")
                continue
            stats[name]["ok"] += 1
            print(f"{item['from']}-{item['to']} {item['d']}+{item['n']} {name}: ${usd}")
            samples.append({"key": f"{item['from']}-{item['to']}", "d": item["d"], "n": item["n"], "usd": usd,
                            "at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "via": name})
            got = True
            if not compare:
                break
        fails_in_a_row = 0 if got else fails_in_a_row + 1
        if fails_in_a_row >= MAX_FAILS_IN_A_ROW:
            print(f"Stopping: {fails_in_a_row} routes in a row with no price (blocked or page changed?)")
            break
        time.sleep(SLEEP_S + random.random())

    json.dump(samples, open(out_path, "w"))
    print(json.dumps({"planned": len(plan), "samples": len(samples), "readers": stats}))
    # Fail the job only if nothing at all came back, so partial runs still publish.
    return 0 if samples or not plan else 1


if __name__ == "__main__":
    sys.exit(main())
