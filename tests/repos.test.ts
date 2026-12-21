import { describe, expect, it } from 'vitest';
import { callsign, REPOS } from '../src/shared/repos.ts';

describe('callsigns', () => {
  it('gives every allowlisted repo a unique four-character code', () => {
    const codes = REPOS.map((r) => r.callsign);
    for (const code of codes) expect(code).toMatch(/^[A-Z0-9]{4}$/);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('looks up a repo by name', () => {
    expect(callsign('workbench')).toBe('WKBN');
    expect(callsign('t3code')).toBe('KOVI');
  });

  it('derives a code for a repo that is no longer on the list', () => {
    expect(callsign('old-thing')).toBe('OLDT');
    expect(callsign('ab')).toBe('ABXX');
  });
});
