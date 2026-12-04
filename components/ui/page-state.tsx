import type { ReactNode } from "react";
import { CircleAlert, Loader2, type LucideIcon } from "lucide-react";

export function PageState({ title, description, icon: Icon = CircleAlert, actions, loading = false }: {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  loading?: boolean;
}) {
  const StateIcon = loading ? Loader2 : Icon;
  return (
    <section role={loading ? "status" : undefined} aria-busy={loading || undefined} className="surface mx-auto flex w-full max-w-lg flex-col items-center overflow-hidden px-6 pb-8 text-center sm:px-10 sm:pb-10">
      <div aria-hidden="true" className="campaign-land mb-5 h-20 w-[calc(100%+3rem)] sm:w-[calc(100%+5rem)]" />
      <span className="mb-6 flex size-16 items-center justify-center rounded-3xl bg-secondary text-primary"><StateIcon className={`size-8 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /></span>
      <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
      {description && <p className="mt-3 max-w-sm break-words text-sm leading-6 text-muted-foreground">{description}</p>}
      {actions && <div className="mt-7 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">{actions}</div>}
    </section>
  );
}
