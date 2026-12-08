import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "../lib/projects";
import { projectStages } from "../lib/pro";
import { priorityLabels } from "../lib/scope";
import { workspaceAnalytics } from "../lib/workspace-ux";
import { EmptyState } from "./empty-state";

const chartWidth = 240;
const stageColors = ["#747784", "#8b9bd0", "#8baaff", "#87c5aa"];
const formatNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function ChartBars({ label, rows, colors }: { label: string; rows: readonly { name: string; value: number }[]; colors: readonly string[] }) {
  const largest = Math.max(1, ...rows.map((row) => row.value));
  return <ul className="pro-chart-bars" aria-label={label}>
    {rows.map((row, index) => <li key={row.name}>
      <div><span>{row.name}</span><strong>{formatNumber.format(row.value)}</strong></div>
      <svg aria-hidden="true" width="100%" height="8" viewBox={`0 0 ${chartWidth} 8`} preserveAspectRatio="none">
        <rect width={chartWidth} height="8" rx="4" fill="#313136" />
        <rect width={row.value / largest * chartWidth} height="8" rx="4" fill={colors[index]} />
      </svg>
    </li>)}
  </ul>;
}

export function WorkspaceAnalytics({ projects, projectUrl }: { projects: readonly Project[]; projectUrl: (id: string) => string }) {
  const { stages, completed, inProgress, originalHours, extraHours, totalChanges, week, month, upcoming } = workspaceAnalytics(projects);
  const totalHours = originalHours + extraHours;
  const originalWidth = totalHours ? originalHours / totalHours * chartWidth : 0;

  return <section className="pro-board pro-suite">
    <header className="pro-suite-header"><div><h1>Analytics</h1><p className="pro-muted">Track project delivery, scope changes, and the checklist work ahead.</p></div></header>
    <div className="pro-analytics-metrics">
      <div className="pro-card"><span>Completed projects</span><strong>{completed}</strong></div>
      <div className="pro-card"><span>In-progress projects</span><strong>{inProgress}</strong></div>
      <div className="pro-card"><span>Total changes</span><strong>{totalChanges}</strong></div>
    </div>
    <div className="pro-analytics-grid">
      <article className="pro-card pro-analytics-card">
        <h2>Projects by stage</h2>
        <ChartBars label="Projects by stage" rows={projectStages.map((name, index) => ({ name, value: stages[index] }))} colors={stageColors} />
      </article>
      <article className="pro-card pro-analytics-card">
        <h2>Hours breakdown</h2>
        <p className="pro-muted">Locked baseline and active extra scope</p>
        <strong className="pro-hours-total">{formatNumber.format(totalHours)} hrs</strong>
        <svg aria-hidden="true" width="100%" height="12" viewBox={`0 0 ${chartWidth} 12`} preserveAspectRatio="none" className="pro-hours-chart">
          <rect width={chartWidth} height="12" fill={totalHours ? "#87c5aa" : "#313136"} />
          <rect width={originalWidth} height="12" fill="#8baaff" />
        </svg>
        <dl className="pro-hours-legend">
          <div><dt>Original scope</dt><dd>{formatNumber.format(originalHours)} hrs</dd></div>
          <div><dt>Extra scope</dt><dd>{formatNumber.format(extraHours)} hrs</dd></div>
        </dl>
      </article>
      <article className="pro-card pro-analytics-card">
        <h2>Workspace activity</h2>
        <ChartBars label="Activity recorded by period" rows={[{ name: "This week", value: week.total }, { name: "This month", value: month.total }]} colors={["#8baaff", "#87c5aa"]} />
        <table className="pro-activity-table">
          <thead><tr><th scope="col">Activity</th><th scope="col">Week</th><th scope="col">Month</th></tr></thead>
          <tbody>{([
            ["Projects created", "created"], ["Changes added", "added"], ["Projects wrapped up", "wrapped"], ["Other audit events", "other"],
          ] as const).map(([label, key]) => <tr key={key}><th scope="row">{label}</th><td>{week[key]}</td><td>{month[key]}</td></tr>)}</tbody>
        </table>
      </article>
      <article className="pro-card pro-analytics-card">
        <h2>Upcoming checklist</h2>
        <p className="pro-muted">Open items in locked projects, ordered by priority.</p>
        {upcoming.length === 0 ? <EmptyState title="No upcoming items" description="Open items will appear here after you lock a project’s baseline." /> :
          <ul className="pro-upcoming-list">{upcoming.map(({ project, item }) => <li key={`${project.id}:${item.id}`}>
            <Link href={projectUrl(project.id)}><span><strong>{item.text}</strong><small>{project.title}</small></span><span className="pro-upcoming-priority">{priorityLabels[item.priority]} <ArrowUpRight size={15} /></span></Link>
          </li>)}</ul>}
      </article>
    </div>
  </section>;
}
