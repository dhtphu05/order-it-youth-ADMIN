'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getAuthUser, getAccessToken, clearAuth, AuthUser } from '@/src/lib/auth-storage';
import { useQueryClient } from '@tanstack/react-query';

export function useCurrentUser() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [user, setUser] = useState<AuthUser | null>(null);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        const stored = getAccessToken() ? getAuthUser() : null;
        setUser(stored ?? null);
        setIsReady(true);
    }, []);

    const logout = () => {
        clearAuth();
        queryClient.clear();
        setUser(null);
        router.push('/login');
    };

    return { user, isReady, logout };
}
