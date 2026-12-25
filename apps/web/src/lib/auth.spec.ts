import { describe, expect, it } from 'vitest';
import { shouldRedirectToLanding } from './auth';

describe('shouldRedirectToLanding', () => {
  it('redirects only resolved signed-out sessions without an error', () => {
    expect(shouldRedirectToLanding(null, false)).toBe(true);
    expect(shouldRedirectToLanding(null, true)).toBe(false);
    expect(shouldRedirectToLanding(undefined, false)).toBe(false);
    expect(shouldRedirectToLanding(undefined, true)).toBe(false);
    expect(shouldRedirectToLanding('Cole', false)).toBe(false);
    expect(shouldRedirectToLanding('Cole', true)).toBe(false);
  });
});
