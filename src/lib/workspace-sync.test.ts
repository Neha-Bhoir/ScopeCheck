import { verifiedCopy } from "./sync-client";
import {expect,it} from "vitest";
import {createProject,type ProjectData} from "./projects";
import {manifest,mergeWorkspace,allowedWrite} from "./workspace-sync";

const a=createProject("Website","Build login"),b=createProject("Launch","Send report");
const data=(...projects:ProjectData["projects"]):ProjectData=>({projects,samplesLoaded:true});
it("imports legacy work once, deduplicates and restores a cleared browser",async()=>{
  expect((await mergeWorkspace(data(a),data(a,b),{})).data.projects).toEqual([a,b]);
  expect((await mergeWorkspace(data(),data(a,b),{})).data.projects).toEqual([a,b]);
});
it("merges independent offline edits without resurrecting deleted records",async()=>{
  const base=await manifest(data(a,b));
  const edited={...a,title:"Updated"};
  const result=await mergeWorkspace(data(edited,b),data(a),base);
  expect(result.conflict).toBe(false);
  expect(result.data.projects).toEqual([edited]);
  expect((await mergeWorkspace(data(a),data(a,b),base)).data.projects).toEqual([a]);
});
it("raises conflicts for concurrent edits and edits versus deletion",async()=>{
  const base=await manifest(data(a));
  for(const remote of [data(),data({...a,title:"Other"})]){
    expect((await mergeWorkspace(data({...a,title:"Local"}),remote,base)).conflict).toBe(true);
  }
});
it("permits existing work after downgrade but blocks a fourth project",()=>{
  const c=createProject("C"),d=createProject("D");
  expect(allowedWrite(false,data(a,b,c),data(a,b,c,d))).toBe(false);
  expect(allowedWrite(false,data(a,b,c,d),data(a,b,c,d))).toBe(true);
  expect(allowedWrite(false,data(a,b,c,d),data(a,b,d))).toBe(true);
  expect(allowedWrite(true,data(),data(a,b,c,d))).toBe(true);
});

it("clears a device copy only when the complete cloud workspace matches",()=>{
  const raw=JSON.stringify({...data(a),version:1});
  expect(verifiedCopy(raw,data(a))).toBe(true);
  expect(verifiedCopy(raw,data({...a,notes:"new"}))).toBe(false);
  expect(verifiedCopy(raw,data())).toBe(false);
  expect(verifiedCopy("damaged",data())).toBe(false);
});
