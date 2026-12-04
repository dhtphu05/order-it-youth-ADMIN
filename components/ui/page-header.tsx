import type { ReactNode } from "react";

type PageHeaderProps = {
  id?: string;
  title: string;
  description?: ReactNode;
  eyebrow?: string;
  area?: "Quản trị" | "Không gian đội";
  actions?: ReactNode;
};

export function PageHeader({ id, title, description, eyebrow, area = "Quản trị", actions }: PageHeaderProps) {
  return (
    <header>
      <div className="campaign-mast max-[800px]:-mx-4">
        <div className="min-w-0 self-center px-4 py-4 min-[801px]:px-6">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[.12em] text-[#754528]">
            {eyebrow || area} · Xuân tình nguyện 2027
          </p>
          <h1 id={id}>{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-sm leading-5 text-foreground/85">{description}</p>}
        </div>
        <div className="campaign-land" aria-hidden="true" />
      </div>
      {actions && <div className="mt-3 flex min-w-0 flex-wrap items-center justify-end gap-2">{actions}</div>}
    </header>
  );
}
