import { randomUUID } from "node:crypto";
import type { ModerationAction, Suspension } from "../admin";
import { readSessionToken } from "./accounts";
import { store } from "./admin-store";

function field(value: unknown, limit:number) {
  return typeof value==="string" && value.length<=limit && !value.includes("\0") ? value.trim() : "";
}

export async function appeal(input:Record<string,unknown>) {
  const subject=readSessionToken(field(input.ticket,1024));
  const [purpose,id,version,expires]=subject?.split(":") ?? [];
  const name=field(input.name,100), message=field(input.message,1000);
  const email=field(input.email,254).toLowerCase();
  if(purpose!=="review" || !version || !(Number(expires)>Date.now()) || !name || !message || !email)return false;
  return change(id,"review",{name,message,email,version});
}

export function moderate(id:string,action:ModerationAction,expected:unknown) {
  return change(id,action,{expected});
}

async function change(id:string,event:ModerationAction|"review",input:{
  expected?:unknown;name?:string;message?:string;email?:string;version?:string;
}) {
  const db=await store();
  return db.begin(async sql=>{
    const [row]=await sql`SELECT data FROM scopecheck_accounts WHERE id=${id} FOR UPDATE`;
    if(!row)return false;
    const data=typeof row.data==="string"?JSON.parse(row.data):row.data;
    const prior:Suspension|undefined=data.suspension;
    if(event==="review"){
      if(!prior || prior.review || prior.upheld || data.email!==input.email || data.sessionVersion!==input.version)return false;
      prior.review={name:input.name!,message:input.message!,at:Date.now()};
    }else{
      if((prior?.at??null)!==input.expected)return false;
      if(event==="uphold"){
        if(!prior?.review)return false;
        data.suspension={at:prior.at,upheld:true};
      }else{
        if((event==="suspend")===Boolean(prior))return false;
        if(event==="suspend")data.suspension={at:Date.now()};
        else delete data.suspension;
        data.sessionVersion=randomUUID();
        data.sessionBound=true;
      }
    }
    await sql`UPDATE scopecheck_accounts SET data=${sql.json(data)}::jsonb WHERE id=${id}`;
    await sql`INSERT INTO sc_access_mail(id,account,event) VALUES(${randomUUID()},${id},${event})`;
    return true;
  });
}
