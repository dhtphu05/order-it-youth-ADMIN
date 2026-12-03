'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useCurrentUser } from '@/src/lib/useCurrentUser';
import { getRedirectPathForRole } from '@/src/lib/auth-storage';
import { PageState } from '@/components/ui/page-state';

interface RoleGuardProps {
    allowedRoles: string[]; // e.g. ['ADMIN'], ['STAFF', 'ADMIN']
    children: ReactNode;
}

const LOGIN_PATH = '/login';

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
    const router = useRouter();
    const pathname = usePathname();
    const { user, isReady } = useCurrentUser();

    useEffect(() => {
        if (!isReady) return;

        // Not logged in -> go to login
        if (!user) {
            if (pathname !== LOGIN_PATH) {
                router.replace(LOGIN_PATH);
            }
            return;
        }

        // Logged in but role is not allowed -> redirect by role or fallback
        if (!allowedRoles.includes(user.role)) {
            const redirectPath = getRedirectPathForRole(user.role) || LOGIN_PATH;
            // Avoid redirect loop if already at the redirect path
            if (pathname !== redirectPath) {
                router.replace(redirectPath);
            }
        }
    }, [isReady, user, allowedRoles, router, pathname]);

    if (!isReady) {
        return (
            <div className="flex min-h-dvh items-center bg-background p-4">
                <PageState loading title="Đang kiểm tra phiên đăng nhập…" description="Đang chuẩn bị không gian làm việc của bạn." />
            </div>
        );
    }

    if (!user || !allowedRoles.includes(user.role)) {
        // While redirecting, render nothing
        return null;
    }

    return <>{children}</>;
}
