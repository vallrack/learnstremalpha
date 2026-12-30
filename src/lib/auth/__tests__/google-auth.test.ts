import { describe, it, expect } from 'vitest';
import { formatGoogleAuthError, shouldFallbackToRedirect } from '@/lib/auth/google-auth';

describe('formatGoogleAuthError', () => {
  it('explains unauthorized-domain with hostname', () => {
    const msg = formatGoogleAuthError({ code: 'auth/unauthorized-domain' }, 'learnstream.vercel.app');
    expect(msg).toContain('learnstream.vercel.app');
    expect(msg).toContain('Authorized domains');
  });

  it('explains operation-not-allowed clearly', () => {
    const msg = formatGoogleAuthError({ code: 'auth/operation-not-allowed' });
    expect(msg).toContain('no está habilitado');
  });

  it('includes error code for unknown errors', () => {
    const msg = formatGoogleAuthError({ code: 'auth/custom-error' });
    expect(msg).toContain('auth/custom-error');
  });
});

describe('shouldFallbackToRedirect', () => {
  it('returns true for popup-blocked and window.open TypeError', () => {
    expect(shouldFallbackToRedirect({ code: 'auth/popup-blocked' })).toBe(true);
    expect(shouldFallbackToRedirect({ message: 'window.open is not a function' })).toBe(true);
    expect(shouldFallbackToRedirect({ code: 'auth/network-request-failed' })).toBe(false);
  });
});
