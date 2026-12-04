'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/src/lib/useCurrentUser';

export function TeamHeader() {
    const { user, logout } = useCurrentUser();
    const pathname = usePathname();
    if (!user) return null;

    return (
        <header className="z-40 min-[801px]:sticky min-[801px]:top-0">
            <div className="workspace-sidebar min-[801px]:fixed min-[801px]:inset-y-0 min-[801px]:left-0 min-[801px]:flex min-[801px]:w-[226px] min-[801px]:flex-col min-[801px]:overflow-y-auto">
                <div className="flex items-center justify-between gap-2 px-4 min-[801px]:mx-3.5 min-[801px]:flex-col min-[801px]:items-stretch min-[801px]:border-b min-[801px]:border-white/20 min-[801px]:px-2.5 min-[801px]:py-5">
                    <Link href="/team/orders" className="min-w-0 py-2">
                        <span className="block font-display text-lg font-bold leading-tight min-[801px]:text-[26px]">Order IT Youth</span>
                        <span className="block text-xs text-[#eddcaa] min-[801px]:mt-2">Xuân tình nguyện 2027</span>
                    </Link>
                    <p className="hidden break-words text-xs text-[#c5dac7] min-[801px]:block">{user.full_name}</p>
                    <Button onClick={logout} variant="ghost" className="shrink-0 min-[801px]:justify-start" aria-label="Đăng xuất"><LogOut aria-hidden="true" /><span className="hidden min-[801px]:inline">Đăng xuất</span></Button>
                </div>
                <p className="hidden px-6 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-widest text-[#c5dac7] min-[801px]:block">Không gian đội</p>
                <nav aria-label="Không gian đội" className="mb-auto flex gap-1 px-4 pb-2 min-[801px]:flex-col">
                    {[{ href: '/team/orders', label: 'Đơn của đội', icon: UsersRound }, { href: '/team/deliveries', label: 'Tôi phụ trách', icon: UserRound }].map(({ href, label, icon: Icon }) => {
                        const active = pathname === href || pathname.startsWith(`${href}/`);
                        return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className="workspace-link flex-1 justify-center min-[801px]:justify-start"><Icon className="size-4" aria-hidden="true" />{label}</Link>;
                    })}
                </nav>
            </div>
            <div className="workspace-bar hidden min-[801px]:block"><p className="mx-auto flex min-h-13 max-w-[1194px] items-center px-6 text-sm font-bold xl:px-12">Dệt Nắng Miền Quế</p></div>
        </header>
    );
}
