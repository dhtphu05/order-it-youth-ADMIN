'use client';

import { ReactNode } from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';

import { TeamHeader } from '@/components/team/TeamHeader';

export default function TeamLayout({ children }: { children: ReactNode }) {
    return (
        <RoleGuard allowedRoles={['STAFF', 'ADMIN']}>
            <div className="min-h-screen bg-background">
                <a href="#team-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:text-primary focus:shadow-lg">Đến nội dung chính</a>
                <TeamHeader />
                <main id="team-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8">
                    {children}
                </main>
            </div>
        </RoleGuard>
    );
}
