import {accountDatabase,type Account} from "./accounts";
import {statusAt} from "../subscription";
import {allowedWrite,emptyWorkspace,type Snapshot} from "../workspace-sync";
import {isProjectData} from "../storage";

let ready:Promise<unknown>|undefined;
async function workspaceDb(account:Account){
  const db=await accountDatabase();
  if(!db || account.demo)throw Error("Unavailable");
  ready??=db`CREATE TABLE IF NOT EXISTS sc_workspace (
    account text PRIMARY KEY REFERENCES scopecheck_accounts(id) ON DELETE CASCADE,
    revision integer NOT NULL, content jsonb NOT NULL, previous jsonb, updated_at timestamptz NOT NULL DEFAULT now()
  )`.catch(error=>{ready=undefined;throw error;});
  await ready;
  return db;
}

export async function previousWorkspace(account:Account){
  const db=await workspaceDb(account);
  const [row]=await db`SELECT previous FROM sc_workspace WHERE account=${account.id}`;
  return row?.previous??null;
}

export async function syncWorkspace(account:Account,write?:Snapshot,known?:number){
  const db=await workspaceDb(account);
  if(!write){
    const [row]=await db`SELECT revision, CASE WHEN revision=${known??-1} THEN NULL ELSE content END AS data
      FROM sc_workspace WHERE account=${account.id}`;
    return {status:200,body:row??{revision:0,data:emptyWorkspace}};
  }
  return db.begin(async sql=>{
    const [owner]=await sql`SELECT data FROM scopecheck_accounts WHERE id=${account.id} FOR UPDATE`;
    const user=typeof owner?.data==="string"?JSON.parse(owner.data):owner?.data;
    if(!user || user.suspension || user.sessionVersion!==account.sessionVersion)return {status:401,body:{}};
    const [row]=await sql`SELECT revision,content FROM sc_workspace WHERE account=${account.id}`;
    if(write.revision!==(row?.revision??0))return {status:409,body:{}};
    const previous=row?.content??emptyWorkspace;
    if(!isProjectData(previous))throw Error("Invalid workspace");
    const plan=statusAt(user.subscription??{});
    // Preserve pre-sync work from accounts that previously had Pro access.
    const migrating=!row && Boolean(user.subscription?.trialEnd || user.subscription?.payments?.length);
    if(!migrating && !allowedWrite(plan.kind==="trial"||plan.kind==="paid",previous,write.data))
      return {status:422,body:{}};
    const revision=write.revision+1;
    const ids=new Set(write.data.projects.map(p=>p.id));
    const removed=previous.projects.some(p=>!ids.has(p.id));
    await sql`INSERT INTO sc_workspace(account,revision,content) VALUES(${account.id},${revision},${sql.json(write.data)}::jsonb)
      ON CONFLICT(account) DO UPDATE SET previous=CASE WHEN ${removed} THEN NULL ELSE sc_workspace.content END,
      revision=excluded.revision,content=excluded.content,updated_at=now()`;
    return {status:200,body:{revision}};
  });
}
