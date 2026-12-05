'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HeartHandshake, LogOut, Trophy, UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/src/lib/useCurrentUser';

export function TeamHeader() {
    const { user, logout } = useCurrentUser();
    const pathname = usePathname();
    if (!user) return null;

    return (
        <header className="sticky top-0 z-40 bg-white/80 shadow-[0_1px_12px_rgb(15_23_42/0.025)] backdrop-blur-xl">
            <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6 lg:px-8">
                <Link href="/team/orders" className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center text-primary"><HeartHandshake className="h-8 w-8" aria-hidden="true" /></span>
                    <span className="min-w-0"><span className="block truncate text-[17px] font-semibold tracking-tight text-primary sm:text-lg">Order IT Youth</span><span className="block text-xs text-slate-500">Không gian đội bán hàng</span></span>
                </Link>
                <nav aria-label="Không gian đội" className="order-last flex w-full gap-1 pb-3 sm:gap-2 lg:order-none lg:mr-auto lg:w-auto lg:pb-0">
                    {[{ href: '/team/orders', label: 'Đơn của đội', icon: UsersRound }, { href: '/team/deliveries', label: 'Tôi phụ trách', icon: UserRound }, { href: user.role === 'ADMIN' ? '/admin/leaderboard' : '/team/leaderboard', label: 'Bảng vàng', icon: Trophy }].map(({ href, label, icon: Icon }) => {
                        const active = pathname === href || pathname.startsWith(`${href}/`);
                        return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold sm:gap-2 sm:px-4 sm:text-sm lg:flex-none ${active ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-muted'}`}><Icon className="hidden size-4 shrink-0 sm:block" aria-hidden="true" /><span className="whitespace-nowrap">{label}</span></Link>;
                    })}
                </nav>
                <div className="flex items-center gap-3 sm:gap-4">
                    <div className="hidden text-right sm:block"><p className="max-w-48 truncate text-sm font-medium text-slate-900">{user.full_name}</p><p className="text-xs text-slate-500">{user.role === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên đội'}</p></div>
                    <Button onClick={logout} variant="ghost" className="min-h-11 min-w-11 rounded-full bg-muted/60 px-3 text-slate-600 hover:bg-primary/8 hover:text-primary" aria-label="Đăng xuất"><LogOut className="h-5 w-5" aria-hidden="true" /><span className="hidden md:inline">Đăng xuất</span></Button>
                </div>
            </div>
        </header>
    );
}
