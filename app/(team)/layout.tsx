'use client';

import { ReactNode } from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';

import { TeamHeader } from '@/components/team/TeamHeader';

export default function TeamLayout({ children }: { children: ReactNode }) {
    return (
        <RoleGuard allowedRoles={['STAFF', 'ADMIN']}>
            <div className="min-h-dvh bg-background min-[801px]:pl-[226px]">
                <a href="#team-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:text-primary focus:shadow-lg">Đến nội dung chính</a>
                <TeamHeader />
                <main id="team-main" tabIndex={-1} className="mx-auto max-w-[1194px] px-4 pb-8 outline-none min-[801px]:px-6 xl:px-12">
                    {children}
                </main>
            </div>
        </RoleGuard>
    );
}
