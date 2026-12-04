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
    <section role={loading ? "status" : undefined} aria-busy={loading || undefined} className="surface mx-auto flex w-full max-w-lg flex-col items-center px-6 py-10 text-center sm:px-10 sm:py-12">
      <span className="mb-6 flex size-16 items-center justify-center rounded-3xl bg-secondary text-primary"><StateIcon className={`size-8 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /></span>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      {description && <p className="mt-3 max-w-sm break-words text-sm leading-6 text-muted-foreground">{description}</p>}
      {actions && <div className="mt-7 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">{actions}</div>}
    </section>
  );
}
