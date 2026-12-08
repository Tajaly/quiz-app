import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadClientConfig } from '../lib/config';
import { setLocale } from '../lib/i18n';
import { AuthProvider, useAuth } from './AuthProvider';
import { getOrCreateGuestHostToken, GUEST_HOST_STORAGE_KEY } from './guestHost';

vi.mock('../lib/config', () => ({ loadClientConfig: vi.fn() }));

afterEach(() => {
  act(() => setLocale('en'));
  vi.restoreAllMocks();
});

describe('auth translations', () => {
  it('updates the guest host label when the locale changes', async () => {
    act(() => setLocale('en'));
    vi.mocked(loadClientConfig).mockResolvedValue({ authMode: 'guest', entra: null });
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    act(() => result.current.activate());
    await waitFor(() => expect(result.current.status).toBe('signedIn'));
    expect(result.current.user?.name).toBe('Guest host');
    act(() => setLocale('de'));
    expect(result.current.user?.name).toBe('Gastgeber als Gast');
  });

  it('leaves a development user name untouched', async () => {
    act(() => setLocale('de'));
    vi.mocked(loadClientConfig).mockResolvedValue({ authMode: 'dev', entra: null });
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });
    act(() => result.current.activate());
    await waitFor(() => expect(result.current.status).toBe('signedOut'));
    await act(async () => result.current.signIn({ devName: 'Guest host' }));
    expect(result.current.user?.name).toBe('Guest host');
  });

  it('translates guest host storage errors', async () => {
    act(() => setLocale('de'));
    localStorage.setItem(GUEST_HOST_STORAGE_KEY, 'invalid');
    await expect(getOrCreateGuestHostToken()).rejects.toThrow('Der gespeicherte Gastgeber-Schlüssel ist ungültig.');
  });
});
