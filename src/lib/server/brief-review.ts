import { AI_ITEM_LIMIT, AI_ITEM_TEXT_LIMIT, readDraftSuggestions } from "../ai-draft";
import type { DraftChecklistItem } from "../draftChecklist";

// Match only whole subjects. "No dashboard" must not remove "Track visits without a dashboard".
const excludedEnd = /\s+(?:(?:is|are|was|were|will be)\s+)?(?:out of scope|not (?:in|part of) (?:this|the current) (?:phase|release)|can wait|abhi nahi(?: chahiye)?|अभी नहीं(?: चाहिए)?)$/iu;
const excludedStart = /^(?:no|exclude|skip|do not include|don't include|out of scope:)\s+/i;
const clientInput = /^(?:we(?:'ll| will)|client (?:will|to)) (?:provide|send|supply|share)\s+/i;

function subject(text:string) {
  return text.toLowerCase().replace(/^(?:a|an|the)\s+/, "").trim();
}

function nonTasks(clauses:string[]) {
  const excluded = new Set<string>();
  const inputs = new Set<string>();
  for (const line of clauses) {
    if (clientInput.test(line)) {
      const assets = line.replace(clientInput,"");
      inputs.add(subject(assets));
      for (const asset of assets.split(/ and /i)) inputs.add(subject(asset));
    } else if (excludedStart.test(line) || excludedEnd.test(line)) {
      const topic = line.replace(excludedStart,"").replace(excludedEnd,"");
      for (const part of topic.split(/\s+(?:and|or|aur|और)\s+/iu)) excluded.add(subject(part));
      excluded.add(subject(topic));
    } else {
      const correction = /^(?:correction:?\s*|actually\s+)?(?:please\s+)?(?:include|build|add|enable|implement)\s+(.+)$/i.exec(line);
      if (correction) excluded.delete(subject(correction[1]));
    }
  }
  return (item:DraftChecklistItem) => {
    if (item.flags.includes("conflict")) return false;
    const line = item.text.replace(/[.!।]+$/u,"").replaceAll("’","'");
    const topic = line.replace(excludedStart,"").replace(excludedEnd,"")
      .replace(/ from (?:this|the current) (?:phase|release)$/i,"")
      .replace(/^(?:defer|postpone) (.+?) (?:to|until) (?:the |a )?(?:next|later) (?:phase|release)$/i,"$1")
      .replace(/^(?:build|add|implement|integrate|include|create|enable|defer|develop|support)\s+/i,"");
    if (excluded.has(subject(topic))) return true;
    return inputs.has(subject(line.replace(clientInput,"").replace(/^(?:provide|send|supply|share|write|create)\s+/i,"")));
  };
}

const month = String.raw`(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)`;
const day = String.raw`(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?`;
const date = String.raw`(?:(?:${month}\s+${day}|${day}\s+${month})(?:,?\s+\d{4})?|(?:next )?(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|tomorrow|\d{4}-\d{2}-\d{2})`;
const delivery = new RegExp(String.raw`^(?:please )?((?:send|share|deliver|submit) (?:(?:us|me) )?(?:(?:a|the|your) )?(?:first |initial )?(draft|proofs?|preview|mockups?|prototype) (?:by|before) ${date})$`,"i");
const hinglish = new RegExp(String.raw`^(${date}) tak (draft|preview|prototype) (?:bhej(?:na|o| dena)|send kar(?:na|o))$`,"i");
const revision = /^(?:(?:please|then|with|include|allow|and|complete)\s+)*((?:one|two|three|four|five|\d{1,2}) (?:rounds? of )?(?:revisions?|corrections?|edits?) (?:after|following) (?:client |our |your )?(?:feedback|approval|review))$/i;
const hindiRevision = /^(feedback ke baad (?:ek|do|teen|\d{1,2}) (?:revisions?|corrections?|edits?))$/i;
const hasDate = new RegExp(String.raw`\b${date}\b|\b(?:by|before|due|tak)\b|\d+[/.-]\d+`,"i");
const capital = (s:string) => s[0].toUpperCase()+s.slice(1);

export function reviewBrief(source:string, generated:DraftChecklistItem[]):DraftChecklistItem[] {
  const normalized = source.replaceAll("’","'").replace(/^\s*\[[\d: /-]+\]\s*[^:\n]{1,40}:\s*/gm,"");
  const sentences = normalized.split(/[.;!।\n]+/u).map(s=>s.trim().replace(/\s+/g," ")).filter(Boolean);
  const clauses = sentences.flatMap(s=>s.split(/,? but |, (?!\d{4}\b)/i));
  const reject = nonTasks(clauses);
  const items = generated.filter(item=>!reject(item));
  // Limit automatic recovery to explicit, unambiguous handoffs. Leave corrections
  // and conflicting dates to the model rather than reintroducing superseded work.
  const uncertain = /\b(?:if|unless|possibly|maybe|optional|out of scope|not|no|without|we'll|we will|client will)\b|\?$/i;
  const revised = sentences.some(s=>/\b(?:draft|preview|proofs?|prototype|mockups?|revisions?|deadline|feedback)\b/i.test(s)
    && /\b(?:cancel|instead|actually|scratch that|not anymore|ignore|disregard|correction|replaced|reschedule)\b/i.test(s));
  if (revised || /\b(?:scratch that|ignore the above|disregard that)\b/i.test(normalized)) return items;
  const milestones = sentences.filter(s=>!uncertain.test(s))
    .flatMap(line=>line.split(/, (?!\d{4}\b)| (?=(?:with|then|and) (?:one|two|three|\d+) (?:revision|round))/i));
  const add = (text:string)=>{
    if(items.length < AI_ITEM_LIMIT && text.length<=AI_ITEM_TEXT_LIMIT)
      items.push({text,priority:"high",flags:[]});
  };
  for (const line of milestones) {
    const en = delivery.exec(line);
    const hi = hinglish.exec(line);
    const handoff = en ?? hi;
    if (handoff) {
      const noun = handoff[2];
      const nounPattern = new RegExp("\\b"+noun+"\\b","i");
      const matches = items.filter(i=>nounPattern.test(i.text) &&
        /^(?:send|share|deliver|submit|create|prepare|provide|present|draft|first draft|initial draft)\b|\bbhej(?:na|o)\b/i.test(i.text));
      if (!matches.length) add(en ? capital(en[1]) : capital(noun)+" "+handoff[1]+" tak bhejna");
      else if (en && matches.length===1 && !hasDate.test(matches[0].text) && !matches[0].flags.includes("conflict")) {
        const suffix = en[1].match(/ (?:by|before) .+$/i)![0];
        const text = matches[0].text.replace(/[.!]+$/,"")+suffix;
        if(text.length<=AI_ITEM_TEXT_LIMIT)items[items.indexOf(matches[0])]={...matches[0],text};
      }
    }
    const round = revision.exec(line);
    const hindi = hindiRevision.exec(line);
    const commitment = round ?? hindi;
    if (!commitment) continue;
    const wording = round ? "Complete "+round[1] : capital(commitment[1]);
    const existing = items.findIndex(i=>/\b(?:revis(?:e|ions?)|corrections?|(?:edits?|changes?) (?:after|following)|(?:apply|incorporate) (?:client )?feedback)\b|संशोधन/iu.test(i.text));
    if (existing===-1) add(wording);
    else if (!items[existing].flags.includes("conflict") &&
      /^(?:revise|(?:make|complete|provide|apply) (?:revisions?|changes|edits))(?: after (?:client )?feedback)?[.!]?$/i.test(items[existing].text)) {
      items[existing]={...items[existing],text:wording};
    }
  }
  return readDraftSuggestions({items}) ?? generated;
}
