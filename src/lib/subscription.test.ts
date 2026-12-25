import { expect, it } from "vitest";
import { approve, beginTrial, requestPro, statusAt, day } from "./subscription";
import { createDemoProjects } from "./pro";
import { createProject, editableCopy } from "./projects";
import { projectUsage } from "./access";

it("excludes the nine seeds and releases a personal slot on deletion", () => {
  const seeds = createDemoProjects().projects;
  const projects = [...seeds, editableCopy(seeds[0]), createProject("A"), createProject("B")];
  expect(projectUsage(projects,true)).toBe(3);
  expect(projectUsage(projects.slice(0,-1),true)).toBe(2);
  expect(projectUsage(projects,false)).toBe(12);
});
it("allows one seven-day trial and no Pro access while pending", () => {
  const trial = beginTrial({}, 100);
  const end = 100 + 7*day;
  expect(statusAt(trial,end-1).kind).toBe("trial");
  expect(statusAt(trial,end).kind).toBe("free");
  expect(() => beginTrial(trial,end)).toThrow();
  const pending = requestPro(trial,"ref",end);
  expect(statusAt(pending,end).kind).toBe("pending");
  expect(requestPro(pending,"other",end+1)).toBe(pending);
  expect(statusAt(pending,end+day).kind).toBe("free");
  expect(() => approve(pending,"ref","admin",end+day)).toThrow();
  expect(() => approve(pending,"wrong","admin",end)).toThrow();
  const paid = approve(pending,"ref","admin",end+2);
  expect(() => approve(paid,"ref","admin",end+3)).toThrow();
  expect(statusAt(paid,end+30*day+1).kind).toBe("paid");
  expect(statusAt(paid,end+30*day+2).kind).toBe("free");
  expect(() => beginTrial(paid,end+31*day)).toThrow();
});
