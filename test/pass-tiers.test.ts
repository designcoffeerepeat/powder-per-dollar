import { describe, expect, it } from 'vitest';
import { TOP_PASS_ONLY, passNote, topPassOnly } from '../src/data/pass-tiers';
import { RESORT_BY_ID } from '../src/data/resorts';

describe('top pass only resorts', () => {
  it('only lists known resorts that are on that pass', () => {
    for (const [id, pass] of Object.entries(TOP_PASS_ONLY)) expect(RESORT_BY_ID[id]?.passes, id).toContain(pass);
  });

  it('leaves out resorts the cheaper pass covers with fewer days', () => {
    for (const id of ['deer-valley', 'snowbird', 'aspen-snowmass', 'big-sky', 'vail', 'whistler', 'verbier', 'andermatt', 'crans-montana']) expect(topPassOnly(id), id).toBeNull();
    expect(topPassOnly('jackson-hole')).toBe('ikon');
    expect(topPassOnly('telluride')).toBe('epic');
  });

  it('explains the pass needed, with exceptions', () => {
    expect(passNote('alta')).toBe('You need the full Ikon Pass here. Ikon Base does not include it.');
    expect(passNote('telluride')).toContain('Epic Day Passes');
    expect(passNote('aspen-snowmass')).toMatch(/^Ikon Base covers Snowmass only/);
    expect(passNote('vail')).toBeNull();
  });
});
