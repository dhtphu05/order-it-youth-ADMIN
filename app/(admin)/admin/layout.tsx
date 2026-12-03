'use client';

import { Suspense, type ReactNode } from 'react';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { AdminShell } from '@/components/admin/admin-shell';

export default function AdminProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <Suspense fallback={<div className="flex min-h-dvh items-center justify-center text-sm text-slate-600" role="status">Đang tải không gian quản trị…</div>}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </RoleGuard>
  );
}
