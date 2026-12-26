import { expect, it } from "vitest";
import { activeSubscriptions, expirePlans, decide, paymentKey, totals, customer, eventMessage } from "./admin";
import { subscriptionNotifications } from "./notifications";
import { day, requestPro, statusAt } from "./subscription";

it("includes accounts without a subscription in the admin overview", () => {
  // PostgreSQL returns null for a missing JSON property.
  const row = {id:"u",email:"free@example.test",subscription:null,profile:null};
  expect(customer(row, 5)).toMatchObject({plan:"free", pending:false, end:null, name:"", phone:""});
});

it("counts pending as Free and never includes secrets in customer data", () => {
  const subs = [{}, requestPro({},"id",0), { trialEnd: 100 }, {payments:[{at:1,id:"p",by:"admin"}]}];
  const users = subs.map(subscription => customer({id:"u", email:"test@example.test", subscription, password:"hidden", encryptedKey:"hidden"}, 5));
  expect(totals(users)).toEqual({free:2,trial:1,paid:1,pending:1});
  expect(JSON.stringify(users)).not.toContain("hidden");
});
it("verifies reference and pending deadline for both decisions", () => {
  const pending = requestPro({},"one",0);
  expect(paymentKey(" ref-123 456 ")).toBe("REF123456");
  expect(() => paymentKey("")).toThrow();
  expect(() => decide(pending,"one","approved",day)).toThrow();
  expect(() => decide(pending,"two","declined",2)).toThrow();
  expect(statusAt(decide(pending,"one","declined",2),3).kind).toBe("free");
  expect(statusAt(decide(pending,"one","approved",2),3).kind).toBe("paid");
  expect(eventMessage("approved",2).description).toContain("1970-01-31");
  expect(eventMessage("expired",2).title).toContain("expired");
});

it("keeps one stable notification identity per request without project contents", () => {
  const items = subscriptionNotifications([{id:"test", outcome:"declined", at:1}]);
  expect(items).toMatchObject([{id:"plan:test",kind:"subscription",title:"Pro request declined"}]);
});

it("keeps all users while subscriptions show only current trials and paid plans",()=>{
  const now=31*day;
  const rows=[{},requestPro({},"pending",now),{trialEnd:now+1},{trialEnd:now},
    {payments:[{id:"expired",at:day,by:"owner"}]},
    {payments:[{id:"current",at:day+2,by:"owner"}]}]
    .map((subscription,i)=>customer({id:String(i),email:"fixture@example.test",subscription},now));
  expect(activeSubscriptions(rows).map(u=>u.id)).toEqual(["2","5"]);
  const afterTrial=expirePlans(rows,now+1);
  expect(activeSubscriptions(afterTrial).map(u=>u.id)).toEqual(["5"]);
  const afterPaid=expirePlans(afterTrial,now+2);
  expect(activeSubscriptions(afterPaid)).toEqual([]);
  expect(totals(afterPaid)).toEqual({free:6,trial:0,paid:0,pending:1});
  expect(rows[2].plan).toBe("trial");
});
