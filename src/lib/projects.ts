import { draftChecklist, flagChecklistItems, trimChecklistText, type DraftChecklistFlag } from "./draftChecklist";
import { readDraftSuggestions } from "./ai-draft";
import { isDeliveryDate } from "./delivery-date";
import type { ProjectTracking } from "./pro";
import { reviewScopeChange, setScopeRate, type ChangeDecision, type Currency, type ScopeDetails } from "./advanced-scope";
import type { CustomTemplate } from "./workspace-ux";
import {
  addWork, dropItem, lockBaseline, setItemStatus,
  type DraftScope, type LockedScope, type ScopeItemInput,
} from "./scope";

export type ProjectDraftItem = ScopeItemInput & { readonly flags?: readonly DraftChecklistFlag[] };
type ProjectDraft = Omit<DraftScope, "items"> & { readonly items: readonly ProjectDraftItem[] };

export type Project = {
  readonly preset?: true;
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly createdAt: string;
  readonly scope: ProjectDraft | LockedScope;
  readonly wrappedAt?: string;
  readonly deliveryDate?: string;
  readonly tracking?: ProjectTracking;
  readonly scopeDetails?: ScopeDetails;
};

export type ProjectData = {
  readonly projects: readonly Project[];
  readonly samplesLoaded: boolean;
  readonly demoStagesLoaded?: boolean;
  readonly templates?: readonly CustomTemplate[];
};

function draftScope(notes: string, projectId: string): ProjectDraft {
  return makeDraft(draftChecklist(notes), projectId);
}

function makeDraft(items: readonly Omit<ProjectDraftItem, "id">[], projectId: string): ProjectDraft {
  return { phase: "draft", items: items.map((item, index) => ({ ...item, id: `${projectId}-item-${index + 1}` })) };
}

export function createProject(title: string, notes = ""): Project {
  const projectTitle = title.trim();
  if (!projectTitle) throw new Error("A project title is required.");

  const id = globalThis.crypto.randomUUID();
  return {
    id,
    title: projectTitle,
    notes,
    createdAt: new Date().toISOString(),
    scope: draftScope(notes, id),
  };
}

export const projectTemplates = [
  { id: "website", title: "Client Website", description: "A focused marketing site with a clear handoff.", notes: "- Design the homepage and service pages\n- Build a contact form with name and email\n- Set page titles and meta descriptions\n- Verify the site on mobile before handoff" },
  { id: "saas", title: "SaaS MVP", description: "An account flow and the first useful product workflow.", notes: "- Build email signup and login\n- Create an onboarding checklist\n- Track the primary workflow in a dashboard\n- Provide an account settings page" },
  { id: "mobile", title: "Mobile App", description: "An onboarding flow and a testable first release.", notes: "- Design an onboarding flow\n- Build navigation for the core screens\n- Implement sign-in and error states\n- Test the release on iOS and Android" },
  { id: "api", title: "API Integration", description: "A connection with clear boundaries and failure handling.", notes: "- Configure provider authentication\n- Map the provider response to application records\n- Handle rate limits and retries\n- Add integration tests with mocked responses" },
] as const;

export function createProjectFromTemplate(id: string): Project {
  const template = projectTemplates.find((candidate) => candidate.id === id);
  if (!template) throw Error("Project template not found.");
  return { ...createProject(template.title, template.notes), preset: true };
}

export function editableCopy(source: Project): Project {
  const project = createProject(source.title + " (copy)");
  const rows = source.scope.phase === "draft" ? source.scope.items
    : [...source.scope.baseline, ...source.scope.addedWork].filter((item) => item.status !== "dropped");
  const scope = makeDraft(rows.map(({ text, priority, flags }) => ({ text, priority, flags })), project.id);
  const hours: Record<string, number> = {};
  scope.items.forEach((item, index) => {
    const estimate = source.tracking?.hours[rows[index].id];
    if (estimate !== undefined) hours[item.id] = estimate;
  });
  return { ...project, scope, notes: source.notes, tracking: { hours, events: [] } };
}

export function isPreset(project: Project) {
  return project.preset === true || isSampleProject(project.id);
}

export type ProjectAction =
  | { type: "save-notes"; notes: string }
  | { type: "set-delivery-date"; date: string | null }
  | { type: "generate-draft" | "lock" }
  | { type: "apply-ai-draft"; notes: string; expectedItems: readonly ProjectDraftItem[]; items: readonly Omit<ProjectDraftItem, "id">[] }
  | ({ type: "add-draft-item" | "edit-draft-item"; hours?: number } & ScopeItemInput)
  | { type: "remove-draft-item"; id: string }
  | { type: "set-status"; id: string; status: "done" | "open" }
  | ({ type: "add-work"; at: string; reason?: string; hours?: number } & ScopeItemInput)
  | { type: "drop-item"; id: string; reason: string }
  | { type: "review-change"; id: string; decision: ChangeDecision }
  | { type: "set-scope-rate"; hourlyRate: number | null; currency: Currency }
  | { type: "wrap-up"; at: string };

function requireDraft(project: Project): ProjectDraft {
  if (project.scope.phase !== "draft") throw new Error("The baseline is locked.");
  return project.scope;
}

function withDraftItems(project: Project, items: readonly ProjectDraftItem[], previous: readonly ProjectDraftItem[]): Project {
  const reviewed = flagChecklistItems(items.map((item) => item.text));
  const oldFlags = flagChecklistItems(previous.map((item) => item.text));
  const extraFlags = new Map(previous.map((item, index) => [item.id, item.flags?.filter((flag) => !oldFlags[index].flags.includes(flag)) ?? []]));
  return {
    ...project,
    scope: { phase: "draft", items: items.map((item, index) => ({
      ...item,
      flags: [...new Set([...reviewed[index].flags, ...(item.flags ? extraFlags.get(item.id) ?? [] : [])])],
    })) },
  };
}

export function applyProjectAction(project: Project, action: ProjectAction): Project {
  if (project.wrappedAt) {
    if (action.type === "wrap-up") return project;
    throw new Error("This project is already wrapped up.");
  }

  switch (action.type) {
    case "set-delivery-date":
      if (action.date !== null && !isDeliveryDate(action.date)) throw Error("Enter a valid delivery date.");
      return { ...project, deliveryDate: action.date ?? undefined };
    case "review-change":
      return reviewScopeChange(project, action.id, action.decision);
    case "set-scope-rate":
      return setScopeRate(project, action.hourlyRate, action.currency);
    case "save-notes":
      requireDraft(project);
      return { ...project, notes: action.notes };
    case "generate-draft": {
      requireDraft(project);
      if (!trimChecklistText(project.notes)) throw new Error("Paste your requirements notes first.");
      const scope = draftScope(project.notes, project.id);
      if (!scope.items.length) throw new Error("No checklist items were found. Revise the notes or add an item manually.");
      return { ...project, scope };
    }
    case "apply-ai-draft": {
      const draft = requireDraft(project);
      if (project.notes !== action.notes || JSON.stringify(draft.items) !== JSON.stringify(action.expectedItems)) {
        throw new Error("The notes or checklist changed. Generate a new draft.");
      }
      const items = readDraftSuggestions({ items: action.items });
      if (!items?.length) throw new Error("There are no actionable AI suggestions to apply.");
      return { ...project, scope: makeDraft(items, project.id) };
    }
    case "add-draft-item":
    case "edit-draft-item":
    case "remove-draft-item": {
      const { items } = requireDraft(project);
      const exists = items.some((item) => item.id === action.id);
      if (action.type === "add-draft-item" ? exists : !exists) {
        throw new Error(action.type === "add-draft-item" ? "This item already exists." : "This draft item could not be found.");
      }
      if (action.type === "remove-draft-item") {
        return withDraftItems(project, items.filter((item) => item.id !== action.id), items);
      }
      const text = trimChecklistText(action.text);
      if (!text) throw new Error("Enter wording for the checklist item.");
      const item = { id: action.id, text, priority: action.priority };
      return withDraftItems(project, action.type === "add-draft-item"
        ? [...items, item]
        : items.map((existing) => existing.id === item.id ? (existing.text === text ? { ...existing, priority: item.priority } : item) : existing), items);
    }
    case "lock":
      return { ...project, scope: lockBaseline(project.scope) };
    case "set-status":
      return { ...project, scope: setItemStatus(project.scope, action.id, action.status) };
    case "add-work": {
      const item = { id: action.id, text: trimChecklistText(action.text), priority: action.priority };
      if (!item.text) throw new Error("Enter wording for the added work.");
      return { ...project, scope: addWork(project.scope, item, action.at, action.reason) };
    }
    case "drop-item":
      return { ...project, scope: dropItem(project.scope, action.id, action.reason) };
    case "wrap-up":
      if (project.scope.phase !== "locked") throw new Error("Lock the baseline before wrapping up.");
      return { ...project, wrappedAt: action.at };
  }
}

const studioId = "sample-studio-bookings";
const eventId = "sample-market-registration";

export function isSampleProject(id: string): boolean {
  return id === studioId || id === eventId;
}

function sampleProjects(): Project[] {
  const studioNotes = [
    "- Let clients book an available appointment online.",
    "- Send a confirmation email after booking.",
    "- Maybe add a text reminder before the appointment.",
  ].join("\n");

  const eventNotes = [
    "- Publish a registration form for market vendors.",
    "- Send acceptance emails to approved vendors.",
    "- Collect booth fees during registration.",
  ].join("\n");
  const baseline = lockBaseline(draftScope(eventNotes, eventId));
  const published = setItemStatus(baseline, baseline.baseline[0].id, "done");
  const revised = dropItem(published, baseline.baseline[2].id, "The venue will collect fees at check-in.");
  const eventScope = addWork(revised, {
    id: `${eventId}-export`,
    text: "Export the vendor list for the check-in team.",
    priority: "medium",
  }, "2026-11-20T10:00:00.000Z", "Requested by the event coordinator after registration opened.");

  return [
    {
      id: studioId,
      title: "Pottery studio bookings",
      notes: studioNotes,
      createdAt: "2026-11-24T09:00:00.000Z",
      scope: draftScope(studioNotes, studioId),
    },
    {
      id: eventId,
      title: "Winter market vendor registration",
      notes: eventNotes,
      createdAt: "2026-11-12T09:00:00.000Z",
      scope: eventScope,
    },
  ];
}

export function loadSampleProjects(data: ProjectData): ProjectData {
  if (data.samplesLoaded) return data;

  const existingIds = new Set(data.projects.map((project) => project.id));
  const samples = sampleProjects().filter((project) => !existingIds.has(project.id));
  return { ...data, projects: [...data.projects, ...samples], samplesLoaded: true };
}

export function resetSampleProjects(data: ProjectData): ProjectData {
  const samples = sampleProjects();
  return {
    ...data,
    projects: [...data.projects.filter((project) => !isSampleProject(project.id)), ...samples],
    samplesLoaded: true,
  };
}
