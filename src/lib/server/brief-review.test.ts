import {expect,it} from "vitest";
import {reviewBrief} from "./brief-review";
import type {DraftChecklistItem} from "../draftChecklist";

const item=(text:string):DraftChecklistItem=>({text,priority:"high",flags:[]});
const texts=(brief:string,...items:string[])=>reviewBrief(brief,items.map(item)).map(i=>i.text);

it("recovers separate milestones in a noisy forwarded brief without duplicating an existing draft",()=>{
  expect(texts("[9:17] A: hey!! share first draft by 21 Feb, then 2 rounds of revisions after client feedback. thx", "Share first draft")).toEqual([
    "Share first draft by 21 Feb","Complete 2 rounds of revisions after client feedback",
  ]);
});
it("handles Hinglish dates, feedback and explicitly excluded work",()=>{
  expect(texts("checkout banao. coupons abhi nahi chahiye. 8 March tak draft bhejna, feedback ke baad 1 revision.", "Build checkout","Add coupons")).toEqual([
    "Build checkout","Draft 8 March tak bhejna","Feedback ke baad 1 revision",
  ]);
});
it("keeps explicit optional work and constraints on real tasks, drops standalone exclusions",()=>{
  expect(texts("No analytics dashboard. Add CSV export without phone numbers. Dark mode if possible.", "Build analytics dashboard", "Add CSV export without phone numbers", "Dark mode")).toEqual(["Add CSV export without phone numbers","Dark mode"]);
  expect(texts("No blog. No translations. Payments are out of scope.", "No blog", "Exclude translations", "Implement payments")).toEqual([]);
});
it("keeps a correction, real removal requests and flagged disagreements",()=>{
  expect(texts("No blog. Correction: include the blog. Remove legacy checkout.", "Build blog", "Remove legacy checkout")).toEqual(["Build blog","Remove legacy checkout"]);
  const conflict={...item("Exclude search"),flags:["conflict" as const]};
  expect(reviewBrief("No search. Search required.",[conflict])).toEqual([conflict]);
});
it("separates a draft deadline from draft-mode functionality and an explicit exclusion",()=>{
  expect(texts("Add draft mode. Blog is not in this phase. Send a draft by April 9.",
    "Enable draft mode","Exclude the blog from this phase")).toEqual(["Enable draft mode","Send a draft by April 9"]);
});
it("does not mistake unrelated edits for the feedback round or re-add cancelled scope",()=>{
  expect(texts("Support inline edits. Include two revisions after feedback.","Allow inline edits")).toEqual(["Allow inline edits","Complete two revisions after feedback"]);
  expect(texts("Send draft by Monday. Scratch that.")).toEqual([]);
});
it("does not invent work from client promises, negations, questions or previous milestones",()=>{
  for(const brief of ["We'll send a draft by May 3. No revisions after feedback.","Don't send a draft by Jan 15. No 1 revision after feedback.","Did you send a draft by Jan 15?","Please send a draft by May 5. Actually cancel the draft.","The old quote included one revision after feedback.","Please send a draft by Jan 15, not anymore."]){
    expect(texts(brief)).toEqual([]);
  }
});
it("preserves equivalent existing milestones and never guesses a new year or revision count",()=>{
  const complete=["Deliver the draft by 15 January","Revise once after feedback"];
  expect(texts("Send draft by Jan 15 with one revision after feedback.",...complete)).toEqual(complete);
  expect(texts("Please send draft by Friday.")).toEqual(["Send draft by Friday"]);
});
it("respects provider item and text limits and never replaces other work to fit a new item",()=>{
  const all=Array.from({length:24},(_,i)=>item("Create sample "+i));
  expect(reviewBrief("Send draft by Monday.",all)).toEqual(all);
});

it("restores missing counts and an explicit year without discarding existing flags",()=>{
  const result=reviewBrief("Please deliver the prototype by June 7, 2028, with 2 revisions after feedback.",[
    item("Deliver prototype"),{...item("Revise after feedback"),priority:"urgent",flags:["vague"]},
  ]);
  expect(result).toEqual([item("Deliver prototype by June 7, 2028"),{...item("Complete 2 revisions after feedback"),priority:"urgent",flags:["vague"]}]);
});
it("keeps unrelated cancellation features and skips superseded dates",()=>{
  expect(texts("Let users cancel orders. Send proofs by Monday.", "Enable order cancellation")).toEqual(["Enable order cancellation","Send proofs by Monday"]);
  expect(texts("Send draft by Jan 11. Correction: send draft by Jan 18.", "Send draft by Jan 18")).toEqual(["Send draft by Jan 18"]);
});
it("keeps excluded, conditional and client-owned milestones out of the repair pass",()=>{
  for(const note of ["We'll send a draft by May 3, with one revision after feedback.","If approved, send draft by Tuesday.","Out of scope: send draft by Friday, one revision after feedback.","Send a draft by June 6, but only if budget permits."]){
    expect(texts(note)).toEqual([]);
  }
});
it("recognizes standalone deferral wording and Hindi exclusions without dropping a related positive task",()=>{
  expect(texts("ब्लॉग अभी नहीं चाहिए। Add product pages but no checkout. The newsletter can wait.","ब्लॉग अभी नहीं चाहिए", "Add product pages","Implement checkout","Defer newsletter to the next phase")).toEqual(["Add product pages"]);
});
