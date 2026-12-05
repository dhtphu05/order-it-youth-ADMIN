import type { ReactNode } from "react";
import Link from "next/link";
import { FUNDRAISER_NAME } from "@/src/lib/campaign-brand";
import { CampaignLogo } from "./campaign-logo";

export function PublicHeader({ actions, subtitle = "Mỗi đơn hàng, một điều tử tế." }: { actions?: ReactNode; subtitle?: string }) {
  return (
    <header className="mx-3 mt-3 rounded-3xl bg-card shadow-[var(--shadow-surface)] sm:mx-5">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl">
          <CampaignLogo className="size-11" />
          <span className="min-w-0"><span className="block text-base font-bold tracking-tight text-foreground sm:text-xl">{FUNDRAISER_NAME}</span><span className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{subtitle}</span></span>
        </Link>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
