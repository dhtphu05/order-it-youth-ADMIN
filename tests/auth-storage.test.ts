import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { loginRequest, clearQueryCache } = vi.hoisted(() => ({
  loginRequest: vi.fn(),
  clearQueryCache: vi.fn(),
}));

vi.mock('@/lib/api/generated/endpoints/orderITYouthAdminAPI', () => ({
  useAuthControllerLogin: () => ({ mutateAsync: loginRequest, isPending: false }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ clear: clearQueryCache }),
}));

import {
  clearAuth,
  getAccessToken,
  getAuthUser,
  parseLoginResponse,
  saveAuth,
} from '@/src/lib/auth-storage';
import { useLogin } from '@/src/lib/hooks/useAuth';

const TOKEN_KEY = 'oiy_access_token';
const USER_KEY = 'oiy_user';
const TEST_PASSWORD = 'test-password';
const user = {
  id: 'user-1',
  full_name: 'Test User',
  email: 'audit@example.invalid',
  role: 'ADMIN',
};

beforeEach(() => {
  loginRequest.mockReset();
  clearQueryCache.mockReset();
  window.localStorage.clear();
});

describe('login session integration', () => {
  const credentials = { email: 'audit@example.invalid', password: TEST_PASSWORD };

  it('stores a validated login response and clears data from the previous session', async () => {
    const response = { access_token: 'test-token', user };
    loginRequest.mockResolvedValueOnce(response);
    const log = vi.spyOn(console, 'log');
    const { result } = renderHook(useLogin);

    await expect(result.current.mutateAsync(credentials)).resolves.toEqual(response);
    expect(loginRequest).toHaveBeenCalledWith({ data: credentials });
    expect(getAccessToken()).toBe('test-token');
    expect(getAuthUser()).toEqual(user);
    expect(clearQueryCache).toHaveBeenCalledOnce();
    expect(log).not.toHaveBeenCalled();
  });

  it('rejects an unsupported response without saving credentials or clearing the cache', async () => {
    loginRequest.mockResolvedValueOnce({ access_token: 'test-token', user: { ...user, role: 'UNKNOWN' } });
    const { result } = renderHook(useLogin);

    await expect(result.current.mutateAsync(credentials)).rejects.toThrow();
    expect(getAccessToken()).toBeNull();
    expect(getAuthUser()).toBeNull();
    expect(clearQueryCache).not.toHaveBeenCalled();
  });

  it('propagates request failure without storing a session or logging credentials', async () => {
    const error = new Error('Request failed');
    loginRequest.mockRejectedValueOnce(error);
    const log = vi.spyOn(console, 'log');
    const errorLog = vi.spyOn(console, 'error');
    const { result } = renderHook(useLogin);

    await expect(result.current.mutateAsync(credentials)).rejects.toBe(error);
    expect(getAccessToken()).toBeNull();
    expect(getAuthUser()).toBeNull();
    expect(clearQueryCache).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
  });

  it('does not treat an unsaved session as a successful login', async () => {
    loginRequest.mockResolvedValueOnce({ access_token: 'test-token', user });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    const { result } = renderHook(useLogin);

    await expect(result.current.mutateAsync(credentials)).rejects.toThrow('Không thể lưu phiên đăng nhập.');
    expect(getAccessToken()).toBeNull();
    expect(getAuthUser()).toBeNull();
    expect(clearQueryCache).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('login response validation', () => {
  it.each(['ADMIN', 'STAFF'])('accepts a complete response for %s', (role) => {
    const response = { access_token: 'test-token', user: { ...user, role } };
    expect(parseLoginResponse(response)).toEqual(response);
  });

  it.each([
    null,
    undefined,
    {},
    { access_token: '', user },
    { access_token: 'test-token' },
    { access_token: 'test-token', user: null },
    { access_token: 'test-token', user: { ...user, role: 'UNKNOWN' } },
    { access_token: 'test-token', user: { ...user, role: 'SHIPPER' } },
    { access_token: 'test-token', user: { ...user, email: 'invalid' } },
    { access_token: 'test-token', user: { ...user, id: '' } },
  ])('rejects malformed or unsupported authentication data %#', (response) => {
    expect(() => parseLoginResponse(response)).toThrow();
    expect(getAccessToken()).toBeNull();
    expect(getAuthUser()).toBeNull();
  });
});

describe('stored authentication', () => {
  it('round-trips a valid session and removes both entries on sign out', () => {
    saveAuth('test-token', user);
    expect(getAccessToken()).toBe('test-token');
    expect(getAuthUser()).toEqual(user);

    clearAuth();
    expect(getAccessToken()).toBeNull();
    expect(getAuthUser()).toBeNull();
  });

  it('returns no user when there is no stored session', () => {
    expect(getAuthUser()).toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it('normalizes a valid stored legacy delivery session to staff without changing its identity or token', () => {
    window.localStorage.setItem(TOKEN_KEY, 'existing-token');
    window.localStorage.setItem(USER_KEY, JSON.stringify({ ...user, role: 'SHIPPER' }));
    expect(getAuthUser()).toEqual({ ...user, role: 'STAFF' });
    expect(getAccessToken()).toBe('existing-token');
  });

  it('does not restore legacy staff routing without an access token or a valid identity', () => {
    window.localStorage.setItem(USER_KEY, JSON.stringify({ ...user, role: 'SHIPPER' }));
    expect(getAuthUser()).toBeNull();
    window.localStorage.setItem(TOKEN_KEY, 'existing-token');
    window.localStorage.setItem(USER_KEY, JSON.stringify({ ...user, role: 'SHIPPER', id: '' }));
    expect(getAuthUser()).toBeNull();
  });

  it.each([
    'not-json',
    'null',
    '[]',
    '{}',
    JSON.stringify({ ...user, role: 'UNKNOWN' }),
    JSON.stringify({ ...user, email: 'invalid' }),
  ])('treats corrupt or unsupported stored user data as signed out %#', (value) => {
    window.localStorage.setItem(TOKEN_KEY, 'existing-token');
    window.localStorage.setItem(USER_KEY, value);
    expect(getAuthUser()).toBeNull();
  });

  it('returns no session when browser storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    expect(getAccessToken()).toBeNull();
    expect(getAuthUser()).toBeNull();
  });

  it('cleans up a partially saved session and reports a useful storage failure', () => {
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === USER_KEY) throw new Error('Storage quota exceeded');
      setItem.call(this, key, value);
    });

    expect(() => saveAuth('test-token', user)).toThrow('Không thể lưu phiên đăng nhập.');
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(window.localStorage.getItem(USER_KEY)).toBeNull();
  });

  it('does not crash sign out when browser storage rejects removal', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    expect(() => clearAuth()).not.toThrow();
  });

  it('can be called during server rendering without accessing browser storage', () => {
    vi.stubGlobal('window', undefined);
    try {
      expect(getAccessToken()).toBeNull();
      expect(getAuthUser()).toBeNull();
      expect(() => saveAuth('test-token', user)).not.toThrow();
      expect(() => clearAuth()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
