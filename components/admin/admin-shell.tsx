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
  Trophy,
  Users,
  UsersRound,
  Warehouse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampaignLogo } from "@/components/ui/campaign-logo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCurrentUser } from "@/src/lib/useCurrentUser";
import { FUNDRAISER_NAME } from "@/src/lib/campaign-brand";
import { cn } from "@/lib/utils";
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
    label: "Bảng vàng",
    href: "/admin/leaderboard",
    tab: "leaderboard",
    icon: Trophy,
  },
  {
    label: "Đơn hàng",
    href: "/admin?tab=orders",
    tab: "orders",
    icon: Package,
  },
  {
    label: "Bàn giao kho",
    href: "/admin/warehouse",
    tab: "warehouse",
    icon: Warehouse,
  },
  {
    label: "Ủng hộ",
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
  const activeSection =
    navigation.find(({ href }) =>
      !href.includes("?") && (pathname === href || pathname.startsWith(`${href}/`)),
    ) ??
    navigation.find(({ tab }) => tab === searchParams.get("tab")) ??
    navigation[0];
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
      <aside className="glass-bar fixed bottom-3 left-3 top-3 z-40 hidden w-60 flex-col rounded-3xl shadow-[var(--shadow-surface)] lg:flex">
        <Link href="/admin" className="flex h-24 items-center gap-2.5 px-5">
          <CampaignLogo className="size-11" />
          <div>
            <p className="text-lg font-extrabold tracking-tight">
              {FUNDRAISER_NAME}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Mỗi đơn hàng, một điều tử tế.
            </p>
          </div>
        </Link>
        <p className="px-5 pb-3 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Không gian quản trị
        </p>
        <nav aria-label="Điều hướng quản trị" className="min-h-0 space-y-1 overflow-y-auto px-3">
          {navigation.map(({ label, href, tab, icon: Icon }) => (
            <Link
              key={tab}
              href={href}
              aria-current={activeSection.tab === tab ? "page" : undefined}
              className={cn(
                "flex min-h-13 items-center gap-3.5 rounded-2xl px-4 text-[15px] font-semibold transition-colors",
                activeSection.tab === tab
                  ? "bg-secondary text-secondary-foreground"
                  : "text-foreground/80 hover:bg-muted/70 hover:text-foreground",
              )}
            >
              <Icon
                className="size-[22px]"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-4">
          <div className="mb-2 flex items-center gap-3 rounded-2xl bg-muted/50 p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" title={name}>
                {name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quản trị viên
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={logout}
            className="w-full justify-start text-slate-600"
          >
            <LogOut aria-hidden="true" />
            Đăng xuất
          </Button>
        </div>
      </aside>
      <div className="lg:pl-66">
        <header className="glass-bar sticky top-0 z-30 lg:mr-5 lg:rounded-b-2xl">
          <div className="mx-auto flex min-h-[72px] max-w-screen-2xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Mở menu điều hướng"
                    className="shrink-0 lg:hidden"
                  >
                    <Menu aria-hidden="true" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-sm">
                  <DialogHeader>
                    <DialogTitle>Điều hướng quản trị</DialogTitle>
                    <DialogDescription>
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
                        className={cn(
                          "flex min-h-12 items-center gap-3 rounded-2xl px-4 text-sm font-semibold transition-colors",
                          activeSection.tab === tab
                            ? "bg-secondary text-secondary-foreground"
                            : "text-muted-foreground hover:bg-muted",
                        )}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                        {label}
                      </Link>
                    ))}
                  </nav>
                </DialogContent>
              </Dialog>
              <div className="flex min-w-0 items-center gap-2 lg:gap-3">
                <CampaignLogo className="size-8 rounded-lg lg:hidden" />
                <Home
                  className="hidden size-5 text-muted-foreground lg:block"
                  aria-hidden="true"
                />
                <span className="hidden text-muted-foreground/50 lg:block">
                  /
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight text-primary sm:text-sm lg:hidden">
                    {FUNDRAISER_NAME}
                  </p>
                  <p className="truncate text-sm font-medium text-muted-foreground lg:text-base">
                    {activeSection.label}
                  </p>
                </div>
              </div>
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
          className="mx-auto max-w-screen-2xl p-4 outline-none sm:p-6 lg:pb-8 lg:pl-3 lg:pr-5"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
