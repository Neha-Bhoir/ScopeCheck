import { draftChecklist, type DraftChecklistFlag } from "./draftChecklist";
import {
  addWork, dropItem, lockBaseline, setItemStatus,
  type DraftScope, type LockedScope, type ScopeItemInput,
} from "./scope";

type ProjectDraft = DraftScope & {
  readonly items: readonly (ScopeItemInput & { readonly flags?: readonly DraftChecklistFlag[] })[];
};

export type Project = {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly createdAt: string;
  readonly scope: ProjectDraft | LockedScope;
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

function sampleProjects(): Project[] {
  const studioId = "sample-studio-bookings";
  const studioNotes = [
    "- Let clients book an available appointment online.",
    "- Send a confirmation email after booking.",
    "- Maybe add a text reminder before the appointment.",
  ].join("\n");

  const eventId = "sample-market-registration";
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
