import { freeProjectLimit } from "./pro";
import type { Project, ProjectAction, ProjectData } from "./projects";
import type { CustomTemplate } from "./workspace-ux";

export const freeAiLimit = 5;
export const proPrice = "₹99";

export function startTemplate(pro: boolean, create: () => Project) {
  if (!pro) throw Error("Using templates requires Pro.");
  return create();
}

export function projectUsage(projects: readonly Project[], demo: boolean) {
  return demo ? projects.filter(project => !project.preset).length : projects.length;
}

export function canAddProject(pro: boolean, count: number) {
  return pro || count < freeProjectLimit;
}

export function canChangeProject(pro: boolean, project: Project, action: ProjectAction) {
  if (pro) return true;
  switch (action.type) {
    case "add-work":
    case "review-change":
    case "set-scope-rate":
      return false;
    case "set-status":
    case "drop-item":
      return project.scope.phase === "locked" && project.scope.baseline.some((item) => item.id === action.id);
    case "add-draft-item":
    case "edit-draft-item":
      return action.hours === undefined;
    default:
      return true;
  }
}

export function saveTemplate(data: ProjectData, template: CustomTemplate, pro: boolean): ProjectData {
  if (!pro) throw Error("Creating custom templates requires Pro.");
  return { ...data, templates: [template, ...(data.templates ?? [])] };
}
