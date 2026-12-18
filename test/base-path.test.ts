import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, legacyRedirect } from '../src/lib/base';

const go = (path: string, method = 'GET') => legacyRedirect(new URL(`https://mx-k.com${path}`), method);

describe('site under /pow', () => {
  it('leaves /pow paths alone', () => {
    expect(BASE).toBe('/pow');
    for (const p of ['/pow', '/pow/', '/pow/resort?id=alta', '/pow/api/meta']) expect(go(p)).toBeNull();
  });

  it('sends old root links to the same place under /pow', () => {
    const r = go('/resort?id=alta&origin=DEN')!;
    expect(r.status).toBe(301);
    expect(r.headers.get('Location')).toBe('https://mx-k.com/pow/resort?id=alta&origin=DEN');
    expect(go('/')!.headers.get('Location')).toBe('https://mx-k.com/pow/');
    expect(go('/powder')!.headers.get('Location')).toBe('https://mx-k.com/pow/powder');
  });

  it('keeps the method for old API calls', () => {
    const r = go('/api/account/login', 'POST')!;
    expect(r.status).toBe(308);
    expect(r.headers.get('Location')).toBe('https://mx-k.com/pow/api/account/login');
  });

  it('pages only link to paths under /pow', () => {
    const files: string[] = [];
    const walk = (d: string) => readdirSync(d).forEach((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : files.push(join(d, f))));
    walk('public');
    expect(files.every((f) => f.startsWith(join('public', 'pow')))).toBe(true);
    for (const f of files.filter((f) => /\.(html|js|css|webmanifest)$/.test(f))) {
      const root = readFileSync(f, 'utf8').match(/(?:href|src)="\/(?!pow\/|\/)[^"]*"|url\('\/(?!pow\/)[^']*'|fetch\(['`]\/(?!pow\/)[^'`]*/g);
      expect(root, f).toBeNull();
    }
  });
});
