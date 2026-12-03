import type { ReactNode } from "react";

export function EmptyState({ title, description, children }: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white px-5 py-8 text-center sm:py-10">
      <span aria-hidden="true" className="mb-3 grid size-9 place-items-center rounded-xl bg-soft text-lg font-semibold text-accent">–</span>
      <p className="text-base font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
