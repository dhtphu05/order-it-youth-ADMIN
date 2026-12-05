'use client';

import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CampaignLogo } from '@/components/ui/campaign-logo';
import { FUNDRAISER_NAME } from '@/src/lib/campaign-brand';
import { ShipperOrdersList } from './shipper-orders-list';
import { ShipperStats } from './shipper-stats';

interface ShipperDashboardProps {
    user: { id: string; email: string; role: string; full_name: string };
    onLogout: () => void;
}

export function ShipperDashboard({ user, onLogout }: ShipperDashboardProps) {
    return (
        <div className="min-h-screen bg-background">
            <a href="#shipper-orders" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">Đến danh sách giao hàng</a>
            <header className="sticky top-0 z-40 bg-white/75 backdrop-blur-xl">
                <div className="mx-auto flex min-h-20 max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <CampaignLogo className="size-10" />
                        <div><p className="font-bold tracking-tight text-primary">{FUNDRAISER_NAME}</p><p className="text-xs text-slate-500">Không gian giao hàng</p></div>
                    </div>
                    <Button variant="ghost" className="min-h-11 min-w-11" onClick={onLogout} aria-label="Đăng xuất"><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Đăng xuất</span></Button>
                </div>
            </header>
            <main id="shipper-orders" className="mx-auto max-w-5xl space-y-7 px-4 py-6 sm:px-6 sm:py-8">
                <ShipperStats userName={user.full_name} />
                <ShipperOrdersList />
            </main>
        </div>
    );
}
