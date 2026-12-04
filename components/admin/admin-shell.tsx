"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  Package,
  PiggyBank,
  Search,
  ShoppingBag,
  Users,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/src/lib/useCurrentUser";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AdminNotifications } from "./admin-notifications";

const navigation = [
  {
    label: "Tổng quan",
    href: "/admin?tab=statistics",
    tab: "statistics",
    icon: Home,
  },
  {
    label: "Đơn hàng",
    href: "/admin?tab=orders",
    tab: "orders",
    icon: Package,
  },
  {
    label: "Ủng hộ học sinh",
    href: "/admin?tab=donations",
    tab: "donations",
    icon: PiggyBank,
  },
  {
    label: "Ủng hộ 2027",
    href: "/admin/campaigns/2027/donations",
    tab: "donations-2027",
    icon: HeartHandshake,
  },
  {
    label: "Sản phẩm",
    href: "/admin?tab=products",
    tab: "products",
    icon: ShoppingBag,
  },
  {
    label: "Đội bán hàng",
    href: "/admin/teams",
    tab: "teams",
    icon: UsersRound,
  },
  { label: "Tài khoản", href: "/admin/users", tab: "users", icon: Users },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const { user, logout } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  useEffect(() => {
    setSearch(new URLSearchParams(queryString).get("q") ?? "");
  }, [queryString]);
  const activeTab =
    pathname === "/admin/campaigns/2027/donations"
      ? "donations-2027"
      : pathname.startsWith("/admin/teams")
        ? "teams"
        : pathname.startsWith("/admin/users")
          ? "users"
          : searchParams.get("tab") || "statistics";
  const activeSection =
    navigation.find((item) => item.tab === activeTab) ?? navigation[0];
  const name = user?.full_name || user?.email || "Quản trị viên";
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const searchOrders = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams({ tab: "orders" });
    if (search.trim()) params.set("q", search.trim());
    router.push(`/admin?${params}`);
  };

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main-content"
        className="sr-only z-[100] rounded-lg bg-primary p-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Đến nội dung chính
      </a>
      <aside className="workspace-sidebar fixed inset-y-0 left-0 z-40 hidden w-[226px] flex-col overflow-y-auto min-[801px]:flex">
        <Link href="/admin" className="mx-3.5 border-b border-white/20 px-2.5 py-6">
          <div>
            <p className="font-display text-[26px] font-bold leading-tight">
              Order IT Youth
            </p>
            <p className="mt-2 text-xs text-[#eddcaa]">
              Xuân tình nguyện 2027
            </p>
          </div>
        </Link>
        <p className="px-6 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-widest text-[#c5dac7]">
          Quản trị
        </p>
        <nav aria-label="Điều hướng quản trị" className="space-y-1 px-3">
          {navigation.map(({ label, href, tab, icon: Icon }) => (
            <Link
              key={tab}
              href={href}
              aria-current={activeSection.tab === tab ? "page" : undefined}
              className="workspace-link"
            >
              <Icon
                className="size-4"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              {label}
            </Link>
          ))}
        </nav>
        <p className="px-6 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-widest text-[#c5dac7]">Không gian đội</p>
        <nav aria-label="Không gian đội" className="space-y-1 px-3">
          <Link href="/team/orders" className="workspace-link">Đơn của đội</Link>
          <Link href="/team/deliveries" className="workspace-link">Đơn tôi phụ trách</Link>
        </nav>
        <div className="mt-auto p-4">
          <div className="mb-2 flex items-center gap-3 rounded-lg bg-white/8 p-2">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" title={name}>
                {name}
              </p>
              <p className="mt-0.5 text-xs text-[#c5dac7]">
                Quản trị viên
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={logout}
            className="w-full justify-start"
          >
            <LogOut aria-hidden="true" />
            Đăng xuất
          </Button>
        </div>
      </aside>
      <div className="min-[801px]:pl-[226px]">
        <header className="workspace-bar sticky top-0 z-30">
          <div className="mx-auto flex min-h-13 max-w-[1194px] items-center justify-between gap-2 px-4 min-[801px]:px-6 xl:px-12">
            <div className="flex min-w-0 items-center gap-3">
              <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Mở menu điều hướng"
                    className="shrink-0 min-[801px]:hidden"
                  >
                    <Menu aria-hidden="true" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="workspace-sidebar top-0 left-0 flex h-dvh max-h-none w-[min(280px,85vw)] max-w-none translate-x-0 translate-y-0 flex-col gap-4 rounded-none border-t-0 bg-[var(--forest)] p-4 [&_[data-slot=dialog-close]]:text-[#fff4d7] [&_[data-slot=dialog-close]]:hover:bg-white/15">
                  <DialogHeader>
                    <DialogTitle>Điều hướng quản trị</DialogTitle>
                    <DialogDescription className="text-[#c5dac7]">
                      Chọn khu vực bạn muốn làm việc.
                    </DialogDescription>
                  </DialogHeader>
                  <nav
                    aria-label="Điều hướng quản trị trên di động"
                    className="space-y-1"
                  >
                    {navigation.map(({ label, href, tab, icon: Icon }) => (
                      <Link
                        key={tab}
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={
                          activeSection.tab === tab ? "page" : undefined
                        }
                        className="workspace-link"
                      >
                        <Icon className="size-5" aria-hidden="true" />
                        {label}
                      </Link>
                    ))}
                  </nav>
                  <nav aria-label="Không gian đội trên di động" className="space-y-1 border-t border-white/20 pt-3">
                    <Link href="/team/orders" onClick={() => setMenuOpen(false)} className="workspace-link">Đơn của đội</Link>
                    <Link href="/team/deliveries" onClick={() => setMenuOpen(false)} className="workspace-link">Đơn tôi phụ trách</Link>
                  </nav>
                </DialogContent>
              </Dialog>
              <p className="text-sm font-bold leading-tight">Dệt Nắng Miền Quê</p>
            </div>
            <div className="flex min-w-0 items-center gap-2 sm:gap-4">
              <form
                role="search"
                aria-label="Tìm đơn hàng toàn hệ thống"
                onSubmit={searchOrders}
                className="hidden h-11 w-60 items-center rounded-2xl bg-card px-3 shadow-[var(--shadow-control)] md:flex xl:w-80"
              >
                <button
                  type="submit"
                  aria-label="Tìm đơn"
                  className="flex size-11 shrink-0 items-center justify-center text-muted-foreground"
                >
                  <Search className="size-5" aria-hidden="true" />
                </button>
                <input
                  type="search"
                  aria-label="Tìm đơn hàng"
                  placeholder="Tìm mã đơn, tên khách…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-full min-w-0 flex-1 bg-transparent pr-2 text-sm outline-none placeholder:text-muted-foreground"
                />
              </form>
              <AdminNotifications />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Đăng xuất"
                onClick={logout}
                className="sm:hidden"
              >
                <LogOut aria-hidden="true" />
              </Button>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    aria-label={`Tài khoản của ${name}`}
                    className="hidden max-w-52 gap-2 px-2 sm:flex"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">
                      {initials}
                    </span>
                    <span className="hidden truncate text-sm font-semibold xl:block">
                      {name}
                    </span>
                    <ChevronDown
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  aria-label="Tài khoản quản trị"
                  align="end"
                  collisionPadding={16}
                  className="w-64 rounded-2xl border-0 p-4 shadow-[var(--shadow-surface)]"
                >
                  <p className="break-words font-semibold">{name}</p>
                  <p className="mt-1 break-words text-sm text-muted-foreground">
                    {user?.email}
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-4 w-full"
                    onClick={logout}
                  >
                    <LogOut aria-hidden="true" />
                    Đăng xuất tài khoản
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-[1194px] px-4 pb-8 outline-none min-[801px]:px-6 xl:px-12"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
