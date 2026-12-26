import { approve, day, statusAt, type Subscription } from "./subscription";
import type { AccountProfile } from "./account-profile";

export type Suspension = {at:number; review?:{name:string;message:string;at:number}; upheld?:boolean};
export type ModerationAction = "suspend"|"restore"|"uphold";
export type Outcome = "approved" | "declined" | "expired";
export type Decision = Exclude<Outcome,"expired">;
export type PlanEvent = { id:string; outcome:Outcome; at:number };
export type RequestRow = {
  id:string; user:string|null; state:Outcome|"pending"; expires:number; at:number|null;
  ownerMail:string; customerMail:string|null;
};
export function customer(data: { id:string; email:string; suspension?:Suspension|null; subscription?:Subscription|null; profile?:Partial<AccountProfile>|null; [key:string]:unknown }, now:number) {
  const status = statusAt(data.subscription ?? {},now);
  const profile = data.profile;
  return { suspension:data.suspension ?? null, id:data.id, email:data.email, name:[profile?.firstName,profile?.lastName].filter(Boolean).join(" "),
    phone:profile?.phone || "", plan:status.kind === "pending" ? "free" as const : status.kind,
    pending:status.kind === "pending", end:status.kind === "paid" || status.kind === "trial" ? status.end : null };
}
export type Customer = ReturnType<typeof customer>;
export function activeSubscriptions(users:Customer[]) {
  return users.filter(user=>user.end!==null && (user.plan==="trial" || user.plan==="paid"));
}

export function expirePlans(users:Customer[],now:number):Customer[] {
  return users.map(user=>user.end!==null && user.end<=now
    ? {...user,plan:"free" as const,end:null}
    : user);
}

export type AdminData = { asOf:number; users:Customer[]; requests:RequestRow[] };
export function totals(users:Customer[]) {
  const counts = {free:0,trial:0,paid:0,pending:0};
  for (const user of users) { counts[user.plan]++; if (user.pending) counts.pending++; }
  return counts;
}
export function paymentKey(value:unknown) {
  const key = typeof value === "string" ? value.replace(/[\s-]/g,"").toUpperCase() : "";
  if (!/^[A-Z0-9]{6,80}$/.test(key)) throw Error("Enter a valid payment reference.");
  return key;
}
export function decide(data:Subscription,id:string,decision:Decision,now:number):Subscription {
  if (decision === "approved") return approve(data,id,"owner",now);
  const status = statusAt(data,now);
  if (decision !== "declined" || status.kind !== "pending" || status.reference !== id) throw Error("Invalid or expired request.");
  return {trialEnd:data.trialEnd,payments:data.payments};
}
export function eventMessage(outcome:Outcome, at:number) {
  if (outcome === "approved") return { title:"Your Pro plan is active", description:"Access ends " + new Date(at+30*day).toISOString().slice(0,16).replace("T"," ") + " UTC." };
  return {title:outcome === "expired" ? "Pro request expired" : "Pro request declined",
    description:"Your projects are saved. Request Pro again in Settings. If you already paid, contact support before paying again."};
}
