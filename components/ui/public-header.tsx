import type { ReactNode } from "react";
import Link from "next/link";
import { HeartHandshake } from "lucide-react";

export function PublicHeader({ actions, subtitle = "Dệt Nắng Miền Quế" }: { actions?: ReactNode; subtitle?: string }) {
  return (
    <header className="workspace-bar">
      <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl">
          <HeartHandshake className="size-7 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0"><span className="block font-display text-lg font-bold leading-tight">Order IT Youth</span><span className="block text-xs text-muted-foreground">{subtitle}</span></span>
        </Link>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
