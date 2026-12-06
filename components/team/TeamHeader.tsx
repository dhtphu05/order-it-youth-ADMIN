'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Menu, Package, ShoppingBag, Trophy, UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CampaignLogo } from '@/components/ui/campaign-logo';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useCurrentUser } from '@/src/lib/useCurrentUser';
import { FUNDRAISER_NAME } from '@/src/lib/campaign-brand';
import { useTeamWarehouseAccess } from './warehouse-data';

export function TeamHeader() {
    const { user, logout } = useCurrentUser();
    const pathname = usePathname();
    const access = useTeamWarehouseAccess(user?.role === 'STAFF');
    if (!user) return null;

    const compact = pathname === '/team/my-orders' || pathname === '/team/orders' || pathname === '/team/warehouse';
    const isLead = access.data?.teams.some(team => team.canManage) ?? false;
    const role = user.role === 'ADMIN' ? 'Quản trị viên' : isLead ? 'Trưởng nhóm' : 'Nhân viên đội';
    const links = [
        { href: '/team/orders', label: 'Đơn của đội', icon: UsersRound },
        { href: '/team/deliveries', label: 'Tôi phụ trách', icon: UserRound },
        ...(user.role === 'STAFF' ? [{ href: '/team/my-orders', label: 'Đơn của tôi', icon: ShoppingBag }] : []),
        ...(user.role === 'STAFF' && isLead ? [{ href: '/team/warehouse', label: 'Kho đội', icon: Package }] : []),
        { href: user.role === 'ADMIN' ? '/admin/leaderboard' : '/team/leaderboard', label: 'Bảng vàng', icon: Trophy },
    ].map(link => ({ ...link, active: pathname === link.href || pathname.startsWith(`${link.href}/`) }));

    return (
        <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-xl">
            <div className={cn(
                'mx-auto grid max-w-7xl items-center px-4 py-2 sm:px-6 lg:px-8',
                compact
                    ? 'grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 lg:min-h-16 lg:gap-x-4'
                    : 'grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 xl:min-h-16 xl:grid-cols-[auto_minmax(0,1fr)_auto]',
            )}>
                {compact && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" aria-label="Mở điều hướng đội" className="text-muted-foreground lg:hidden">
                                <Menu aria-hidden="true" className="size-5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" sideOffset={8} className="min-w-52 rounded-xl border-border">
                            {links.map(({ href, label, icon: Icon, active }) => (
                                <DropdownMenuItem key={href} asChild className={cn('min-h-11 rounded-lg', active && 'bg-primary/10 font-semibold text-primary')}>
                                    <Link href={href} aria-current={active ? 'page' : undefined}>
                                        <Icon aria-hidden="true" className="size-4" />{label}
                                    </Link>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
                <Link href="/team/orders" className={cn(
                    'flex min-h-11 min-w-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    compact ? 'justify-self-center gap-2 lg:justify-self-start' : 'gap-3',
                )}>
                    <CampaignLogo className={compact ? 'size-8 rounded-full sm:size-9' : 'size-9 sm:size-10'} />
                    <span className="min-w-0">
                        <span className="block truncate text-base font-semibold tracking-tight text-primary sm:text-lg">{FUNDRAISER_NAME}</span>
                        {!compact && <span className="block text-xs text-muted-foreground">Không gian đội bán hàng</span>}
                    </span>
                </Link>
                <nav aria-label="Không gian đội" className={cn(
                    'min-w-0',
                    compact
                        ? 'hidden items-center justify-center gap-1 lg:flex'
                        : 'col-span-2 row-start-2 grid auto-cols-fr grid-flow-col gap-2 xl:col-span-1 xl:col-start-2 xl:row-start-1',
                )}>
                    {links.map(({ href, label, icon: Icon, active }) => (
                        <Link
                            key={href}
                            href={href}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'flex min-w-0 items-center text-center font-semibold leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none',
                                compact
                                    ? 'min-h-11 justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm xl:px-4'
                                    : 'min-h-14 flex-col justify-start gap-0.5 rounded-xl px-1 py-2 text-xs sm:min-h-11 sm:flex-row sm:justify-center sm:gap-1.5 sm:px-2 sm:py-1 sm:text-sm',
                                active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted',
                            )}
                        >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            <span className="min-w-0">{label}</span>
                        </Link>
                    ))}
                </nav>
                {compact ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="ghost" size="icon" aria-label="Tài khoản" className="justify-self-end rounded-full text-muted-foreground">
                                <UserRound aria-hidden="true" className="size-5" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" sideOffset={8} className="w-52 rounded-xl border-border">
                            <DropdownMenuLabel className="break-words">
                                <span className="block font-semibold">{user.full_name}</span>
                                <span className="block text-xs text-muted-foreground">{role}</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={logout} className="min-h-11 rounded-lg">
                                <LogOut aria-hidden="true" />Đăng xuất
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    <div className="col-start-2 row-start-1 flex min-w-0 items-center justify-self-end gap-2 sm:gap-3 xl:col-start-3">
                        <div className="hidden min-w-0 text-right sm:block">
                            <p className="max-w-32 truncate text-sm font-medium text-foreground 2xl:max-w-36">{user.full_name}</p>
                            <p className="text-xs text-muted-foreground">{role}</p>
                        </div>
                        <Button onClick={logout} variant="ghost" className="min-h-11 min-w-11 rounded-full bg-muted/60 px-3 text-muted-foreground hover:bg-primary/10 hover:text-primary" aria-label="Đăng xuất">
                            <LogOut className="size-5" aria-hidden="true" />
                            <span className="hidden md:inline">Đăng xuất</span>
                        </Button>
                    </div>
                )}
            </div>
        </header>
    );
}
