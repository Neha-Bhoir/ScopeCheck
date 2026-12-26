import {apiJson,getAccount,sameOrigin} from "../../../lib/server/session";
import {readBoundedJson,JsonTooLarge} from "../../../lib/server/bounded-json";
import {previousWorkspace,syncWorkspace} from "../../../lib/server/workspace";
import {isProjectData} from "../../../lib/storage";
import {maxWorkspaceBytes} from "../../../lib/workspace-sync";
import {consumeLimit} from "../../../lib/server/accounts";

export async function POST(request:Request){
  if(!request.headers.get("origin") || !sameOrigin(request) || request.headers.get("content-type")?.split(";")[0]!=="application/json")return apiJson({},403);
  try{
    const account=await getAccount();
    if(!account)return apiJson({},401);
    const input=await readBoundedJson(request,maxWorkspaceBytes) as Record<string,unknown>|null;
    if(!input || account.demo || input.account!==account.id)return apiJson({},403);
    if(input.backup===true)return apiJson({data:await previousWorkspace(account)});
    const {data,revision,known}=input;
    if(data!==undefined || revision!==undefined){
      if(typeof revision!=="number" || !Number.isSafeInteger(revision) || revision<0 || !isProjectData(data) || !data.samplesLoaded || data.projects.some(p=>p.preset))return apiJson({},400);
      if(!await consumeLimit("workspace:"+account.id,90,Date.now(),60000))return apiJson({},429);
      const result=await syncWorkspace(account,{revision,data});
      return apiJson(result.body,result.status);
    }
    const result=await syncWorkspace(account,undefined,typeof known==="number"&&Number.isSafeInteger(known)?known:undefined);
    return apiJson(result.body,result.status);
  }catch(error){return apiJson({},error instanceof JsonTooLarge?413:error instanceof SyntaxError?400:503);}
}
