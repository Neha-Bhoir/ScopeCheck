import { expect,it,vi } from "vitest";
import { authenticate, currentAccount, issueSession, updateSubscription } from "./accounts";
import { adminData, openRequest, planEvents, reviewRequest, store } from "./admin-store";
import { requestOwnerCode, resetOwner, authorize, enroll, invite, signInOwner } from "./admin-auth";
import { deliver, runQueue } from "./admin-mail";
import { randomUUID } from "node:crypto";

// Opt-in, disposable loopback database only. Never read the application database URL.
it.runIf(process.env.SC_TEST_POSTGRES === "local")("enrolls once, decides exactly once and delivers queued mail",async()=>{
  vi.stubEnv("DATABASE_URL","postgres://postgres@127.0.0.1:55487/postgres");
  vi.stubEnv("PASSWORD_RESET_PROVIDER","brevo");
  vi.stubEnv("PASSWORD_RESET_FROM","test@example.test");
  vi.stubEnv("BREVO_API_KEY","test-fixture");
  vi.stubEnv("SCOPECHECK_SESSION_SECRET",randomUUID());
  const messages:string[]=[];
  vi.stubGlobal("fetch",vi.fn(async (_url,options) => {
    messages.push(JSON.parse(options.body).textContent);
    return new Response(null,{status:201});
  }));
  const db=await store();
  try {
    await invite();
    const code=messages[0].split("\n").at(-1)!;
    const id=randomUUID(), password=randomUUID();
    expect(await enroll(code,id,password)).toBe(true);
    expect(await enroll(code,id,password)).toBe(false);
    expect(await signInOwner(id,randomUUID())).toBeNull();
    const token=await signInOwner(id,password);
    expect(await authorize(token!)).toBe(true);
    await authorize(token!,true);
    expect(await authorize(token!)).toBe(false);
    const userToken=issueSession(await authenticate(randomUUID()+"@example.test",randomUUID(),true));
    const user=(await currentAccount(userToken))!;
    const pending=await updateSubscription(user,"request-pro");
    if(pending.kind!=="pending") throw Error();
    expect(await openRequest(user)).toEqual(pending);
    expect((await adminData()).requests).toHaveLength(1);
    expect(messages).toHaveLength(2);
    const ref=randomUUID();
    const outcomes = await Promise.allSettled([reviewRequest(pending.reference,"approved",ref),reviewRequest(pending.reference,"approved",ref)]);
    expect(outcomes.filter(o=>o.status==="fulfilled")).toHaveLength(1);
    await expect(reviewRequest(pending.reference,"declined",null)).rejects.toThrow();
    expect((await currentAccount(userToken))?.plan).toBe("pro");
    vi.stubEnv("BREVO_API_KEY","");
    await deliver();
    expect((await adminData()).requests[0].customerMail).toBe("queued");
    vi.stubEnv("BREVO_API_KEY","test-fixture");
    await db`UPDATE sc_requests SET next_try=0`;
    await deliver();
    await deliver();
    expect(messages).toHaveLength(3);
    expect((await planEvents(user.id))[0].outcome).toBe("approved");
    const other=(await currentAccount(issueSession(await authenticate(randomUUID()+"@example.test",randomUUID(),true))))!;
    const next=await openRequest(other);
    await expect(reviewRequest(next.reference,"approved",ref)).rejects.toMatchObject({code:"23505"});
    await reviewRequest(next.reference,"declined",null);
    await runQueue();
    expect((await planEvents(other.id))[0].outcome).toBe("declined");
    const last=await openRequest(other);
    await db`UPDATE sc_requests SET expires=1 WHERE id=${last.reference}`;
    await runQueue();
    expect((await planEvents(other.id)).some(e=>e.outcome==="expired")).toBe(true);
    expect(messages).toHaveLength(5);
    const active = await signInOwner(id,password);
    expect(await requestOwnerCode("wrong-id")).toBe(false);
    expect(await requestOwnerCode(id)).toBe(true);
    await expect(requestOwnerCode(id)).rejects.toThrow("60 seconds");
    const otp=messages.at(-1)!.match(/\b[0-9]{6}\b/)![0];
    const nextPass=randomUUID();
    expect(await resetOwner("wrong-id",otp,nextPass)).toBe(false);
    expect(await resetOwner(id,otp,nextPass)).toBe(true);
    expect(await resetOwner(id,otp,password)).toBe(false);
    expect(await authorize(active!)).toBe(false);
    expect(await signInOwner(id,password)).toBeNull();
    expect(await signInOwner(id,nextPass)).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();vi.unstubAllEnvs();await db.end();
  }
},30000);
