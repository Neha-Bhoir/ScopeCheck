import { draftChecklist, flagChecklistItems, trimChecklistText, type DraftChecklistFlag } from "./draftChecklist";
import {
  addWork, dropItem, lockBaseline, setItemStatus,
  type DraftScope, type LockedScope, type ScopeItemInput,
} from "./scope";

export type ProjectDraftItem = ScopeItemInput & { readonly flags?: readonly DraftChecklistFlag[] };
type ProjectDraft = Omit<DraftScope, "items"> & { readonly items: readonly ProjectDraftItem[] };

export type Project = {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly createdAt: string;
  readonly scope: ProjectDraft | LockedScope;
  readonly wrappedAt?: string;
};

export type ProjectData = {
  readonly projects: readonly Project[];
  readonly samplesLoaded: boolean;
};

function draftScope(notes: string, projectId: string): ProjectDraft {
  return {
    phase: "draft",
    items: draftChecklist(notes).map((item, index) => ({
      ...item,
      id: `${projectId}-item-${index + 1}`,
      priority: "must-have",
    })),
  };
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

export type ProjectAction =
  | { type: "save-notes"; notes: string }
  | { type: "generate-draft" | "lock" }
  | ({ type: "add-draft-item" | "edit-draft-item" } & ScopeItemInput)
  | { type: "remove-draft-item"; id: string }
  | { type: "set-status"; id: string; status: "done" | "open" }
  | ({ type: "add-work"; at: string; reason?: string } & ScopeItemInput)
  | { type: "drop-item"; id: string; reason: string }
  | { type: "wrap-up"; at: string };

function requireDraft(project: Project): ProjectDraft {
  if (project.scope.phase !== "draft") throw new Error("The baseline is locked.");
  return project.scope;
}

function withDraftItems(project: Project, items: readonly ScopeItemInput[]): Project {
  const reviewed = flagChecklistItems(items.map((item) => item.text));
  return {
    ...project,
    scope: { phase: "draft", items: items.map((item, index) => ({ ...item, flags: reviewed[index].flags })) },
  };
}

export function applyProjectAction(project: Project, action: ProjectAction): Project {
  if (project.wrappedAt) {
    if (action.type === "wrap-up") return project;
    throw new Error("This project is already wrapped up.");
  }

  switch (action.type) {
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
    case "add-draft-item":
    case "edit-draft-item":
    case "remove-draft-item": {
      const { items } = requireDraft(project);
      const exists = items.some((item) => item.id === action.id);
      if (action.type === "add-draft-item" ? exists : !exists) {
        throw new Error(action.type === "add-draft-item" ? "This item already exists." : "This draft item could not be found.");
      }
      if (action.type === "remove-draft-item") {
        return withDraftItems(project, items.filter((item) => item.id !== action.id));
      }
      const text = trimChecklistText(action.text);
      if (!text) throw new Error("Enter wording for the checklist item.");
      const item = { id: action.id, text, priority: action.priority };
      return withDraftItems(project, action.type === "add-draft-item"
        ? [...items, item]
        : items.map((existing) => existing.id === item.id ? item : existing));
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
    priority: "nice-to-have",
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
  return { projects: [...data.projects, ...samples], samplesLoaded: true };
}

export function resetSampleProjects(data: ProjectData): ProjectData {
  const samples = sampleProjects();
  return {
    projects: [...data.projects.filter((project) => !isSampleProject(project.id)), ...samples],
    samplesLoaded: true,
  };
}
