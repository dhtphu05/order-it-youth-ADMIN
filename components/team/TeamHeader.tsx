'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Package, ShoppingBag, Trophy, UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CampaignLogo } from '@/components/ui/campaign-logo';
import { cn } from '@/lib/utils';
import { useCurrentUser } from '@/src/lib/useCurrentUser';
import { FUNDRAISER_NAME } from '@/src/lib/campaign-brand';
import { useTeamWarehouseAccess } from './warehouse-data';

export function TeamHeader() {
    const { user, logout } = useCurrentUser();
    const pathname = usePathname();
    const access = useTeamWarehouseAccess(user?.role === 'STAFF');
    if (!user) return null;

    const isLead = access.data?.teams.some(team => team.canManage) ?? false;
    const links = [
        { href: '/team/orders', label: 'Đơn của đội', icon: UsersRound },
        { href: '/team/deliveries', label: 'Tôi phụ trách', icon: UserRound },
        ...(user.role === 'STAFF' ? [{ href: '/team/my-orders', label: 'Đơn của tôi', icon: ShoppingBag }] : []),
        ...(user.role === 'STAFF' && isLead ? [{ href: '/team/warehouse', label: 'Kho đội', icon: Package }] : []),
        { href: user.role === 'ADMIN' ? '/admin/leaderboard' : '/team/leaderboard', label: 'Bảng vàng', icon: Trophy },
    ];

    return (
        <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-xl">
            <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-2 sm:px-6 lg:px-8 xl:min-h-16 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
                <Link href="/team/orders" className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <CampaignLogo className="size-9 shrink-0 sm:size-10" />
                    <span className="min-w-0">
                        <span className="block truncate text-base font-semibold tracking-tight text-primary sm:text-lg">{FUNDRAISER_NAME}</span>
                        <span className="block text-xs text-muted-foreground">Không gian đội bán hàng</span>
                    </span>
                </Link>
                <nav aria-label="Không gian đội" className="col-span-2 row-start-2 grid min-w-0 auto-cols-fr grid-flow-col gap-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
                    {links.map(({ href, label, icon: Icon }) => {
                        const active = pathname === href || pathname.startsWith(`${href}/`);
                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-current={active ? 'page' : undefined}
                                className={cn(
                                    'flex min-h-14 min-w-0 flex-col items-center justify-start gap-0.5 rounded-xl px-1 py-2 text-center text-xs font-semibold leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none sm:min-h-11 sm:flex-row sm:justify-center sm:gap-1.5 sm:px-2 sm:py-1 sm:text-sm',
                                    active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted',
                                )}
                            >
                                <Icon className="size-4 shrink-0" aria-hidden="true" />
                                <span className="min-w-0">{label}</span>
                            </Link>
                        );
                    })}
                </nav>
                <div className="col-start-2 row-start-1 flex min-w-0 items-center justify-self-end gap-2 sm:gap-3 xl:col-start-3">
                    <div className="hidden min-w-0 text-right sm:block">
                        <p className="max-w-32 truncate text-sm font-medium text-foreground 2xl:max-w-36">{user.full_name}</p>
                        <p className="text-xs text-muted-foreground">{user.role === 'ADMIN' ? 'Quản trị viên' : isLead ? 'Trưởng nhóm' : 'Nhân viên đội'}</p>
                    </div>
                    <Button onClick={logout} variant="ghost" className="min-h-11 min-w-11 rounded-full bg-muted/60 px-3 text-muted-foreground hover:bg-primary/10 hover:text-primary" aria-label="Đăng xuất">
                        <LogOut className="size-5" aria-hidden="true" />
                        <span className="hidden md:inline">Đăng xuất</span>
                    </Button>
                </div>
            </div>
        </header>
    );
}
