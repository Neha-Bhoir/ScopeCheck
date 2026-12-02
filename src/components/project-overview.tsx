import type { DraftChecklistFlag } from "../lib/draftChecklist";
import type { Project } from "../lib/projects";
import { getReadiness, getScopeCounts, type ScopeCounts, type ScopeItem } from "../lib/scope";

const statuses = ["done", "open", "dropped"] as const;
const statusLabels = { done: "Done", open: "Open", dropped: "Dropped" };
const statusColors = { done: "bg-soft text-accent", open: "bg-canvas text-muted", dropped: "bg-amber-50 text-amber-900" };

type DisplayItem = Omit<ScopeItem, "status"> & {
  readonly status?: ScopeItem["status"];
  readonly flags?: readonly DraftChecklistFlag[];
  readonly additionReason?: string;
};

function CountCard({ title, counts }: { title: string; counts: ScopeCounts }) {
  return (
    <section aria-label={`${title} counts`} className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5">
      <h3 className="text-sm font-semibold sm:text-base">{title}</h3>
      <dl className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-3">
        {statuses.map((status) => (
          <div className="flex flex-col-reverse gap-0.5" key={status}>
            <dt className="text-xs text-muted">{statusLabels[status]}</dt>
            <dd className="text-xl font-semibold tabular-nums sm:text-2xl">{counts[status]}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Checklist({ title, items, empty }: { title: string; items: readonly DisplayItem[]; empty: string }) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-2xl border border-line bg-white">
      <h3 className="px-4 py-4 text-base font-semibold sm:px-5">{title}</h3>
      {items.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((item) => {
            const status = item.status ?? "open";
            return (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5 px-4 py-3.5 sm:flex-nowrap sm:px-5">
                <div className="min-w-0 basis-full sm:flex-1">
                  <p className="text-sm leading-relaxed font-medium [overflow-wrap:anywhere]">{item.text}</p>
                  {item.dropReason && <p className="mt-1 text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">{item.dropReason}</p>}
                  {item.additionReason && <p className="mt-1 text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">{item.additionReason}</p>}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs sm:justify-end">
                  {item.flags?.map((flag) => (
                    <span key={flag} className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-900">
                      {flag === "vague" ? "Needs detail" : "Conflict"}
                    </span>
                  ))}
                  <span className="px-1 text-muted">{item.priority === "must-have" ? "Must-have" : "Nice-to-have"}</span>
                  <span className={`rounded-full px-2 py-1 font-semibold ${statusColors[status]}`}>{statusLabels[status]}</span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-line px-4 py-4 text-sm text-muted sm:px-5">{empty}</p>
      )}
    </section>
  );
}

export function ProjectOverview({ project }: { project: Project }) {
  const { scope } = project;
  const locked = scope.phase === "locked";
  const readiness = getReadiness(scope);
  const counts = getScopeCounts(scope);

  return (
    <article aria-labelledby="project-title">
      <header className="mb-6 sm:mb-7">
        <p className="mb-2.5 inline-flex items-center gap-2 rounded-full bg-soft px-3 py-1 text-xs font-semibold text-accent">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" /> {locked ? "Baseline locked" : "Draft checklist"}
        </p>
        <h2 id="project-title" className="max-w-4xl text-[1.8rem] leading-tight font-semibold tracking-[-0.035em] [overflow-wrap:anywhere] sm:text-[2.65rem]">{project.title}</h2>
      </header>

      <div className="mb-7 grid grid-cols-2 gap-2.5 min-[53rem]:grid-cols-[1.2fr_1fr_1fr] sm:gap-3 lg:gap-4">
        <section aria-label="Overall readiness" className="col-span-2 min-w-0 rounded-2xl border border-[#cbded0] bg-soft p-4 min-[53rem]:col-span-1 sm:p-5">
          <h3 className="text-sm font-semibold text-accent sm:text-base">Overall readiness</h3>
          <p className={readiness.percentage === null ? "mt-3 text-lg font-semibold text-accent" : "mt-2 text-4xl leading-none font-semibold tracking-tight text-accent tabular-nums"}>
            {readiness.label}
          </p>
          {readiness.percentage !== null && (
            <progress aria-label="Overall readiness" value={readiness.percentage} max={100} className="mt-3 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-[#d2e2d5] [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-[#d2e2d5] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-accent" />
          )}
        </section>
        <CountCard title="Original scope" counts={counts.original} />
        <CountCard title="Added work" counts={counts.added} />
      </div>

      <div className="space-y-4">
        <Checklist title={locked ? "Original checklist" : "Draft checklist"} items={locked ? scope.baseline : scope.items} empty="No checklist items yet." />
        <Checklist title="Added work" items={locked ? scope.addedWork : []} empty="No work added yet." />
        {project.notes.trim() && (
          <details className="rounded-2xl border border-line bg-white px-4 py-4 sm:px-5">
            <summary className="cursor-pointer text-sm font-semibold text-accent">Original notes</summary>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{project.notes}</p>
          </details>
        )}
      </div>
    </article>
  );
}
