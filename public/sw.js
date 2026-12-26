const cacheName = "scopecheck-shell-v2";
const offline = "/offline.html";
const shell = "/offline-workspace";
const tag = "workspace-save";

// Cache a public, data-free document. Publish it only after its assets are complete.
let preparing;
function prepare(){
  if (!preparing) preparing = (async () => {
    const cache = await caches.open(cacheName);
    const response = await fetch(shell, {cache:"no-store", credentials:"omit"});
    if (!response.ok || response.redirected) throw Error("Shell unavailable");
    const html = await response.clone().text();
    const assets = new Set();
    for (const [,path] of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g)) {
      const url = new URL(path, self.location.origin);
      if (url.pathname.startsWith("/_next/static/")) assets.add(url.pathname+url.search);
    }
    if (!assets.size) throw Error("Missing app files");
    await cache.addAll([...assets]);
    await cache.put(shell, response);
    for (const req of await cache.keys()) {
      const url = new URL(req.url);
      if (url.pathname.startsWith("/_next/static/") && !assets.has(url.pathname+url.search)) await cache.delete(req);
    }
  })().finally(()=>{preparing=undefined;});
  return preparing;
}
self.addEventListener("install", event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.add(offline);
    await prepare();
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith("scopecheck-shell-") && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin || url.pathname.startsWith("/api/"))return;
  if(url.pathname.startsWith("/_next/static/")){
    event.respondWith(caches.match(request,{cacheName}).then(hit=>hit||fetch(request)));
    return;
  }
  if(request.mode!=="navigate")return;
  const workspace=/^\/(?:launch|dashboard|offline-workspace|projects\/[^/]+)?$/.test(url.pathname);
  event.respondWith(fetch(request).catch(()=>caches.match(workspace?shell:offline,{cacheName})));
});

// A single pending snapshot for the signed-in account. Never store credentials.
let database;
function openQueue(){
  if(!database) database=new Promise((resolve,reject)=>{
    const req=indexedDB.open("scopecheck-outbox",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("pending");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  }).catch(error=>{database=undefined;throw error;});
  return database;
}
async function pending(update){
  const db=await openQueue();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("pending","readwrite");
    const store=tx.objectStore("pending");
    const current=store.get("workspace");
    current.onsuccess=()=>update?.(store,current.result);
    tx.oncomplete=()=>resolve(current.result);
    tx.onabort=()=>reject(tx.error);
  });
}
self.addEventListener("message",event=>{
  const message=event.data;
  if(message?.type==="prepare")event.waitUntil(prepare().catch(()=>{}));
  if(message?.type==="forget")event.waitUntil(pending((store,item)=>{
    if(!message.account || item?.account===message.account)store.delete("workspace");
  }));
  if(message?.type==="queue" && self.registration.sync && Number.isSafeInteger(message.revision)){
    const {account,revision,data}=message;
    const body=JSON.stringify({account,revision,data});
    event.waitUntil(pending(store=>store.put({account,body},"workspace"))
      .then(()=>self.registration.sync.register(tag)));
  }
});
self.addEventListener("sync",event=>{
  if(event.tag!==tag)return;
  event.waitUntil((async()=>{
    const item=await pending();
    if(!item)return;
    // Server checks session, account, plan and exact revision as for foreground saves.
    const response=await fetch("/api/workspace",{method:"POST",credentials:"same-origin",
      headers:{"content-type":"application/json"},body:item.body});
    if(response.status>=500 || response.status===429)throw Error("Retry later");
    // Never retry a conflict with a newer revision. The client merges on return.
    await pending((store,current)=>{
      if(current?.body===item.body)store.delete("workspace");
    });
  })());
});
