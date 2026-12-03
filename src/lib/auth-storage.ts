import { z } from 'zod';

const ACCESS_TOKEN_KEY = 'oiy_access_token';
const USER_KEY = 'oiy_user';

export interface AuthUser {
    id: string;
    full_name: string;
    email: string;
    role: string; // backend user_role enum as string
}

const authUserSchema = z.object({
    id: z.string().min(1),
    full_name: z.string(),
    email: z.string().email(),
    role: z.enum(['ADMIN', 'STAFF']),
});

const storedAuthUserSchema = authUserSchema.extend({
    role: z.enum(['ADMIN', 'STAFF', 'SHIPPER']).transform(role => role === 'SHIPPER' ? 'STAFF' : role),
});

export function parseLoginResponse(value: unknown) {
    return z.object({ access_token: z.string().min(1), user: authUserSchema }).parse(value);
}

export function saveAuth(accessToken: string, user: AuthUser) {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
        window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
        clearAuth();
        throw new Error('Không thể lưu phiên đăng nhập.');
    }
}

export function getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    try {
        return window.localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
        return null;
    }
}

export function getAuthUser(): AuthUser | null {
    if (typeof window === 'undefined') return null;
    try {
        if (!getAccessToken()) return null;
        const raw = window.localStorage.getItem(USER_KEY);
        if (!raw) return null;
        // Legacy routing stays compatible; API permissions come from the persisted user.
        const result = storedAuthUserSchema.safeParse(JSON.parse(raw));
        return result.success ? result.data : null;
    } catch {
        return null;
    }
}

export function clearAuth() {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(ACCESS_TOKEN_KEY);
        window.localStorage.removeItem(USER_KEY);
    } catch {
        // ignore
    }
}

export function getRedirectPathForRole(role: string): string {
    switch (role) {
        case 'ADMIN':
            return '/admin';
        case 'STAFF':
            return '/team';
        case 'SHIPPER':
            return '/team/deliveries';
        default:
            return '/login';
    }
}
