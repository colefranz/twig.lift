import { describe, expect, it } from 'vitest';
import { shouldRedirectToLanding } from './started';

describe('shouldRedirectToLanding', () => {
  it('redirects only resolved unstarted sessions without an error', () => {
    expect(shouldRedirectToLanding(false, false)).toBe(true);
    expect(shouldRedirectToLanding(false, true)).toBe(false);
    expect(shouldRedirectToLanding(undefined, false)).toBe(false);
    expect(shouldRedirectToLanding(undefined, true)).toBe(false);
    expect(shouldRedirectToLanding(true, false)).toBe(false);
    expect(shouldRedirectToLanding(true, true)).toBe(false);
  });
});
