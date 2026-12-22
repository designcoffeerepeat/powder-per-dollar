import { describe, expect, it } from 'vitest';
// @ts-ignore plain browser module
import { MEASUREMENT_ID, cleanReferrer, cleanUrl, decide, mustAsk } from '../public/analytics.js';
// @ts-ignore plain browser module
import { directionsLink } from '../public/directions.js';

const SITE = 'https://pow.mx-k.com';

describe('analytics', () => {
  it('has no made-up Measurement ID', () => {
    expect(MEASUREMENT_ID).toMatch(/^(G-[A-Z0-9]{8,12})?$/);
    expect(MEASUREMENT_ID).not.toMatch(/X{4}/);
  });
  it('keeps only the resort, the area and campaign tags in page addresses', () => {
    expect(cleanUrl(`${SITE}/resort?id=vail&origin=DEN&start=2027-01-10&group=2&pass=epic`)).toBe(`${SITE}/resort?id=vail`);
    expect(cleanUrl(`${SITE}/mountains?region=utah&q=me%40example.com`)).toBe(`${SITE}/mountains?region=utah`);
    expect(cleanUrl(`${SITE}/?origin=DEN&start=2027-01-10&utm_source=news`)).toBe(`${SITE}/?utm_source=news`);
    expect(cleanUrl(`${SITE}/account?id=someone#account`)).toBe(`${SITE}/account`);
    expect(cleanUrl(`${SITE}/index.html`)).toBe(`${SITE}/`);
  });
  it('trims referrers', () => {
    expect(cleanReferrer(`${SITE}/?origin=DEN`, SITE)).toBe(`${SITE}/`);
    expect(cleanReferrer('https://mail.example.com/u/me@example.com?x=1', SITE)).toBe('https://mail.example.com/');
    expect(cleanReferrer('', SITE)).toBe('');
  });
  it('asks first in Europe or when the time zone is hidden', () => {
    for (const z of ['Europe/Paris', 'Europe/London', 'Atlantic/Canary', 'Asia/Nicosia', 'UTC', '']) expect(mustAsk(z)).toBe(true);
    for (const z of ['America/New_York', 'Asia/Tokyo', 'Atlantic/Bermuda']) expect(mustAsk(z)).toBe(false);
  });
  it('follows the visitor\'s answer, then Global Privacy Control', () => {
    const us = 'America/Denver';
    expect(decide({ choice: null, gpc: false, timeZone: us })).toBe('on');
    expect(decide({ choice: 'no', gpc: false, timeZone: us })).toBe('off');
    expect(decide({ choice: null, gpc: true, timeZone: us })).toBe('off');
    expect(decide({ choice: 'yes', gpc: false, timeZone: 'Europe/Rome' })).toBe('on');
    expect(decide({ choice: null, gpc: false, timeZone: 'Europe/Rome' })).toBe('ask');
  });
});

describe('directions links', () => {
  it('leave the saved home address out of the page', () => {
    (globalThis as any).localStorage = { getItem: (k: string) => (k === 'ppd-address' ? '12 Secret Lane' : null) };
    const html = directionsLink({ to: 'Alta ski resort, UT', from: null });
    expect(html).toContain('from home');
    expect(html).not.toContain('Secret');
    delete (globalThis as any).localStorage;
  });
});
