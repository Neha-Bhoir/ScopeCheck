"use client";
import {startSync,preserveBase,type SyncState} from "../lib/sync-client";
import {CloudStatus} from "./cloud-status";
import {forgetOffline,generation,offlineRoute,passKey,rememberOffline,tellWorker} from "../lib/offline-workspace";
import { PlanContext, PlanNotice } from "./plan-controls";
import type { PlanStatus } from "../lib/subscription";


import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Columns3, FileChartColumn, Gem, Infinity as InfinityIcon, Inbox, LayoutDashboard, LayoutTemplate, Layers3, Menu, Plus, Settings, Sparkles, SquareCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { editableCopy, applyProjectAction, createProject, createProjectFromTemplate, type Project, type ProjectAction, type ProjectData } from "../lib/projects";
import { draftChecklist } from "../lib/draftChecklist";
import { completeDemoStages, createDemoProjects, freeProjectLimit, recordProjectAction } from "../lib/pro";
import { STORAGE_KEY, deleteStoredProject, loadProjects, saveProjects, updateStoredProjects } from "../lib/storage";
import { startTemplate, projectUsage, canAddProject, canChangeProject, saveTemplate } from "../lib/access";
import { ProLock } from "./pro-lock";
import { instantiateTemplate } from "../lib/workspace-ux";
import { UpgradeButton } from "./account-controls";
import { BriefUpload } from "./brief-upload";
import { EmptyState } from "./empty-state";
import { ProjectOverview } from "./project-overview";
import { WorkspaceList } from "./workspace-list";
import { ChangeInbox, Templates } from "./advanced-workspace";
import { WorkspaceAnalytics } from "./workspace-analytics";
import { workspaceView } from "../lib/workspace-navigation";
import { NotificationCenter } from "./notification-center";
import { type WorkspaceNotification } from "../lib/notifications";
import type { AccountProfile } from "../lib/account-profile";
import { WorkspaceAccountMenu } from "./workspace-account-menu";
import { accountDeletionSignalKey, clearLocalAccountData } from "../lib/account-storage";
import { DeliveryDatePicker } from "./delivery-date-picker";
import { ChangeDialog, TemplateDialog } from "./workspace-dialogs";

type WorkspaceAccount = { events?: import("../lib/admin").PlanEvent[]; status?: PlanStatus; id: string; email: string; plan: "free" | "pro"; demo: boolean; profile?: Pick<AccountProfile, "firstName" | "lastName"> };
const links = [[LayoutDashboard, "Overview", "/dashboard?view=list"], [Columns3, "Projects", "/dashboard"], [LayoutTemplate, "Templates", "/dashboard?view=templates"], [Inbox, "Change Requests", "/dashboard?view=changes"], [FileChartColumn, "Analytics", "/dashboard?view=reports"], [Settings, "Settings", "/settings"]] as const;

export function WorkspaceRouter({ account, children, mobileSettings }: { account: WorkspaceAccount; children: ReactNode; mobileSettings: ReactNode }) {
  const pathname = usePathname();
  const params = useParams<{ id?: string }>();
  const search = useSearchParams();
  const view = workspaceView(pathname, params.id, search.get("view"));
  return <Dashboard account={account} {...view} extract={search.get("extract") === "1"} settingsContent={children}
    mobileSettings={search.get("upgrade") === "1" ? undefined : mobileSettings} profilePage={pathname === "/profile"} />;
}

export function PlanCard({ account, count }: { account: WorkspaceAccount; count: number | null }) {
  const pro = account.plan === "pro";
  return <section className="workspace-plan-card" data-plan={account.plan} aria-label="Account plan">
    <div className="workspace-plan-title"><span className="workspace-plan-icon">{pro ? <Gem size={17} aria-hidden="true" /> : <Layers3 size={17} aria-hidden="true" />}</span><strong>{pro ? "Pro plan" : "Free plan"}</strong>{pro && <span className="workspace-plan-badge">{account.demo ? "Demo" : account.status?.kind === "trial" ? "Trial" : "Active"}</span>}</div>
    {pro ? <>
      {!account.demo && <div className="workspace-plan-usage"><span>Projects used</span><span className="workspace-plan-count">{count === null ? "–" : count}</span></div>}
      <div className="workspace-plan-benefits"><span><InfinityIcon size={15} aria-hidden="true" /> Unlimited projects</span><span><Sparkles size={15} aria-hidden="true" /> All Pro features</span></div>
    </> : <>
      <div className="workspace-plan-usage"><span>Projects used</span><span className="workspace-plan-count">{count === null ? "–" : count}<span> / {freeProjectLimit}</span></span></div>
      <div className="workspace-plan-meter" aria-hidden="true">{Array.from({ length: freeProjectLimit }, (_, i) => <span key={i} data-used={count !== null && i < count} />)}</div>
      <p className="workspace-plan-caption">{count === null ? "Loading usage…" : count >= freeProjectLimit ? "Project limit reached" : `${freeProjectLimit - count} ${freeProjectLimit - count === 1 ? "slot" : "slots"} available`}</p>
      {account.status?.kind === "pending" && <span>Payment pending</span>}
      <UpgradeButton />
    </>}
  </section>;
}

export function Dashboard({ account, projectId, initialView = "pipeline", reports = false, extract = false, localDemo = false, section, settings: settingsRoute = false, settingsContent, mobileSettings, profilePage = false, offlineShell=false }: {
  offlineShell?: boolean;
  mobileSettings?: ReactNode;
  account: WorkspaceAccount; projectId?: string; initialView?: "list" | "pipeline"; reports?: boolean; extract?: boolean; localDemo?: boolean; section?: "templates" | "changes"; settings?: boolean; settingsContent?: ReactNode; profilePage?: boolean;
}) {
  const [data, setData] = useState<ProjectData | null>(null);
  const sync=useRef<ReturnType<typeof startSync>|null>(null);
  const [syncState,setSyncState]=useState<SyncState>("Syncing…");
  const [storageNotice, setStorageNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [sectionError, setSectionError] = useState("");
  const [notes, setNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [projectViewReset, setProjectViewReset] = useState(0);
  const limit = useRef<HTMLDialogElement>(null);
  const [upgrade, setUpgrade] = useState(false);
  function showLimit() {
    if (account.demo) limit.current?.showModal();
    else setUpgrade(true);
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const accountDeleted = useRef(false);
  const router = useRouter();
  const [offline,setOffline]=useState(offlineShell);
  const [localView,setLocalView]=useState<ReturnType<typeof offlineRoute>>(null);
  const [networkNote,setNetworkNote]=useState(false);
  if(localView){
    ({projectId,initialView,reports,section}=localView);
    settingsRoute=false;
    profilePage=false;
    extract=false;
  }
  useEffect(()=>{
    if(account.demo)return;
    function update(){
      setOffline(!navigator.onLine);
      if(navigator.onLine)setNetworkNote(false);
    }
    function changeView(){
      setLocalView(location.hash.startsWith("#/")?offlineRoute(location.hash.slice(1)):null);
      setNetworkNote(false);
      window.scrollTo(0,0);
    }
    function follow(event:MouseEvent){
      if(navigator.onLine && !offlineShell && !location.hash.startsWith("#/"))return;
      const link=event.target instanceof Element && event.target.closest("a");
      if(!link || link.hasAttribute("download") || link.origin!==location.origin)return;
      event.preventDefault();
      event.stopPropagation();
      if(mobileMenu.current)mobileMenu.current.open=false;
      link.closest("details")?.removeAttribute("open");
      if(navigator.onLine)location.assign(link.href);
      else if(offlineRoute(link.pathname))location.hash=link.pathname+link.search;
      else setNetworkNote(true);
    }
    update();
    if(location.hash.startsWith("#/"))changeView();
    window.addEventListener("online",update);
    window.addEventListener("offline",update);
    window.addEventListener("hashchange",changeView);
    document.addEventListener("click",follow,true);
    return ()=>{
      window.removeEventListener("online",update);
      window.removeEventListener("offline",update);
      window.removeEventListener("hashchange",changeView);
      document.removeEventListener("click",follow,true);
    };
  },[account.demo,offlineShell]);
  function navigate(target:string,replace=false){
    if(!account.demo && !navigator.onLine){
      if(!offlineRoute(target))return setNetworkNote(true);
      if(replace)location.replace("#"+target);
      else location.hash=target;
    }else if(offlineShell || localView){
      if(replace)location.replace(target);
      else location.assign(target);
    }else if(replace)router.replace(target);
    else router.push(target);
  }
  const [openingSettings, startSettings] = useTransition();
  const [useReadyPanel, setUseReadyPanel] = useState(false);
  const settings = settingsRoute || openingSettings;
  const readyPanel = localDemo ? settingsContent : mobileSettings;
  function openMobileSettings(event: { preventDefault(): void }) {
    if (!readyPanel || settings || !window.matchMedia("(max-width: 820px)").matches) return;
    event.preventDefault();
    setUseReadyPanel(true);
    window.scrollTo({ top: 0, behavior: "instant" });
    startSettings(() => router.push(navigationHref("/settings"), { scroll: false }));
  }
  useEffect(() => {
    if (!settings) setUseReadyPanel(false);
  }, [settings]);
  const pro = account.plan === "pro";
  const workspace = localDemo ? "/demo" : "/dashboard";
  const projectUrl = (id: string) => localDemo ? `/demo?project=${encodeURIComponent(id)}` : `/projects/${encodeURIComponent(id)}`;
  const storage = useMemo(() => ({
    getItem: (key: string) => window.localStorage.getItem(account.id + ":" + key),
    setItem: (key: string, value: string) => {
      if (accountDeleted.current) throw Error("This account was deleted.");
      const fullKey=account.id+":"+key;
      window.localStorage.setItem(fullKey,account.demo?value:preserveBase(window.localStorage.getItem(fullKey),value));

    },
  }), [account.id,account.demo]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if(!account.demo && event.key===passKey && event.newValue===null){
        sync.current?.stop();
        setData(null);
        location.replace("/login");
        return;
      }
      if (event.key !== accountDeletionSignalKey(account.id) || event.newValue !== "1") return;
      accountDeleted.current = true;
      sync.current?.stop();
      let cleaned = false;
      try { cleaned = clearLocalAccountData(window.localStorage, account.id); } catch {}
      setData(null);
      router.replace(cleaned ? "/login?deleted=1" : "/login?deleted=1&storage=unavailable");
      router.refresh();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [account.id, account.demo, router]);

  useEffect(() => {
    if(!account.demo){
      setStorageNotice("");
      setSyncState("Syncing…");
      try{
        if(storage.getItem(STORAGE_KEY)!==null){
          const local=loadProjects(storage);
          if(local.ok)setData(local.data);
          else throw Error();
        }else setData(null);
      }catch{
        setStorageNotice("Device storage unavailable or damaged. Existing data has not been overwritten.");
        setData(null);setSyncState("Local storage error");return;
      }
      const session=generation();
      const client=startSync(account.id,storage,value=>{if(!accountDeleted.current)setData(value);},state=>{
        setSyncState(state);
        if(state==="Saved" && !offlineShell && session===generation())rememberOffline(account);
        if(state==="Sign in again"){
          forgetOffline(account.id);
          if(offlineShell){
            setData(null);
            location.replace("/login");
          }
        }
      });
      sync.current=client;
      return ()=>{client.stop();sync.current=null;};
    }
    const seed = () => account.demo ? createDemoProjects() : { projects: [], samplesLoaded: true };
    try {
      if (storage.getItem(STORAGE_KEY) === null && !saveProjects(seed(), storage)) throw Error("Storage unavailable");
      const result = loadProjects(storage);
      if (result.ok) {
        const data = account.demo ? completeDemoStages(result.data) : result.data;
        if (data !== result.data && !saveProjects(data, storage)) setStorageNotice("Changes are available for this session only.");
        setData(data);
        return;
      }
    } catch {}
    setData(seed());
    setStorageNotice("Browser storage could not be read. Changes are available for this session only.");
  }, [account, storage, offlineShell]);

  useEffect(()=>{
    if(!account.demo && !offlineShell && navigator.onLine)tellWorker({type:"prepare"});
  },[account.demo,offlineShell]);

  function persist(update: (current: ProjectData) => ProjectData) {
    if (accountDeleted.current) throw Error("This account was deleted.");
    if (!data) return;
    const saved = storageNotice ? null : updateStoredProjects(update, storage);
    setData(saved ?? update(data));
    if(saved)sync.current?.schedule();
    if (!saved) { sync.current?.stop(); setStorageNotice("Changes could not be saved. They are available for this session only."); }
  }

  function runAction(id: string, action: ProjectAction): string | undefined {
    if (!data) return "This project could not be found.";
    const now = new Date().toISOString();
    try {
      persist((current) => {
        const project = current.projects.find((entry) => entry.id === id);
        if (!project) throw Error("This project could not be found.");
        if (account.demo && project.preset) throw Error("Sample projects are read-only. Choose Edit this project to make a copy.");
        if (!canChangeProject(pro, project, action)) throw Error("This action requires Pro.");
        const updated = applyProjectAction(project, action);
        const recorded = updated === project ? project : recordProjectAction(updated, action, now);
        return { ...current, projects: current.projects.map((entry) => entry.id === id ? recorded : entry) };
      });
    } catch (error) {
      return error instanceof Error ? error.message : "This change could not be made.";
    }
  }

  function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const useAi = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "ai";
    try {
      if (useAi && !pro) throw Error("AI extraction requires Pro.");
      if (useAi && !notes.trim()) throw Error("Paste or upload requirements first.");
      const title = String(fields.get("title") ?? "");
      const project = createProject(title, useAi ? "" : notes);
      const deliveryDate = String(fields.get("deliveryDate") ?? "");
      const dated = deliveryDate ? applyProjectAction(project, { type: "set-delivery-date", date: deliveryDate }) : project;
      const next = useAi ? { ...dated, notes } : dated;
      if (!addProject(next)) return;
      dialog.current?.close();
      form.reset(); setNotes(""); setDeliveryDate(""); setFormError("");
      if (useAi && !localDemo) {
        try { sessionStorage.setItem("scopecheck:extract", project.id); }
        catch { /* Generate remains available in the project. */ }
      }
      navigate(projectUrl(project.id) + (useAi && !localDemo ? "?extract=1" : ""));
    } catch (error) { setFormError(error instanceof Error ? error.message : "The project could not be created."); }
  }

  function addProject(project: Project) {
    let blocked = false;
    persist((current) => {
      if (!canAddProject(pro && !account.demo, projectUsage(current.projects, account.demo))) {
        blocked = true;
        return current;
      }
      return { ...current, projects: [project, ...current.projects] };
    });
    if (blocked) {
      dialog.current?.close();
      showLimit();
    }
    return !blocked;
  }

  function deleteProject(id: string) {
    const saved = deleteStoredProject(id, storage);
    if (!saved) return "Could not delete the project from browser storage. Check that storage is available and try again.";
    setData(saved);
    sync.current?.schedule();
    navigate(workspace,true);
  }

  function useTemplate(create: () => Project) {
    try {
      const project = startTemplate(pro, create);
      if (!addProject({ ...project, preset: undefined })) return;
      setSectionError("");
      navigate(projectUrl(project.id));
    } catch (error) {
      setSectionError(error instanceof Error ? error.message : "Could not use this template.");
    }
  }

  const projects = data?.projects ?? [];
  const usage = projectUsage(projects, account.demo);
  const selected = projects.find((project) => project.id === projectId);
  const currentTarget = settings ? "/settings" : projectId ? "/dashboard" : section ? `/dashboard?view=${section}` : reports ? "/dashboard?view=reports" : initialView === "list" ? "/dashboard?view=list" : "/dashboard";
  const screenKey = settings ? currentTarget : projectId ? `project:${projectId}` : profilePage ? "/profile" : currentTarget;
  useEffect(() => { setSectionError(""); }, [screenKey]);
  const navigationHref = (target: string) => localDemo ? (target === "/settings" ? "/demo?view=settings" : target.replace("/dashboard", "/demo")) : target;
  useEffect(() => {
    // Mobile links are hidden until the drawer opens, so viewport prefetch alone is too late.
    if (!settings && navigator.onLine && window.matchMedia("(max-width: 820px)").matches) {
      router.prefetch(localDemo ? "/demo?view=settings" : "/settings");
    }
  }, [localDemo, router, settings]);
  const navigation = links.map(([Icon, label, target]) => (
    <Link key={target} href={navigationHref(target)} prefetch={target === "/settings" ? true : null}
      onNavigate={target === "/settings" ? openMobileSettings : undefined}
      onClick={() => { if (mobileMenu.current) mobileMenu.current.open = false; }}
      aria-current={target === currentTarget ? "page" : undefined}>
      <Icon size={18} strokeWidth={1.5} />{label}
    </Link>
  ));
  function openNotification(item: WorkspaceNotification) {
    if (item.kind === "subscription") { navigate("/settings"); return; }
    if (item.kind === "change" && pro) {
      navigate(workspace + "?view=changes");
      return;
    }
    if (item.projectId === projectId) setProjectViewReset((value) => value + 1);
    navigate(projectUrl(item.projectId));
  }
  return <PlanContext.Provider value={account}><div className="pro pro-workspace">
    {account.demo && <div className="demo-strip"><span><b>Demo account</b><span>Samples are read-only</span></span><Link href="/signup">Create account →</Link></div>}
    {!account.demo && <PlanNotice accountId={account.id}/>}
    {upgrade && <UpgradeButton initiallyOpen hiddenTrigger onDismiss={() => setUpgrade(false)}/>}
    <dialog ref={limit} className="pro-dialog" aria-labelledby="demo-cap">
      <h2 id="demo-cap">Demo limit reached</h2>
      <p className="pro-muted">You have 3 personal projects. Delete one or create your own account.</p>
      <div className="pro-actions"><button className="pro-button secondary" onClick={() => limit.current?.close()}>Not now</button><Link className="pro-button" href="/signup">Create your account</Link></div>
    </dialog>
    <aside className="workspace-sidebar">
      <Link href="/" className="pro-brand"><SquareCheck size={20} strokeWidth={1.5} />ScopeCheck</Link>
      <nav aria-label="Workspace" className="workspace-desktop-nav">{navigation}</nav>
      <details ref={mobileMenu} className="workspace-mobile-nav"><summary><Menu size={19} aria-hidden="true" /> Menu</summary><div className="workspace-drawer"><nav aria-label="Mobile workspace">{navigation}</nav><div className="workspace-drawer-profile"><PlanCard account={account} count={data ? usage : null} /><WorkspaceAccountMenu email={account.email} profile={account.profile} demo={account.demo} localDemo={localDemo} onSettings={openMobileSettings} onNavigate={() => { if (mobileMenu.current) mobileMenu.current.open = false; }} /></div></div></details>
      <div className="workspace-profile">
        <PlanCard account={account} count={data ? usage : null} />
        <WorkspaceAccountMenu email={account.email} profile={account.profile} demo={account.demo} localDemo={localDemo} />
      </div>
    </aside>
    <main className="workspace-main">
      <header className="workspace-header">
      {!account.demo && <CloudStatus state={storageNotice?"Local storage error":syncState} run={choice=>sync.current?.run(choice)}/> }
      {!settings && !section && !reports && <div className="workspace-top">
        {projectId && <Link href={workspace}>← All projects</Link>}
        {!projectId && <button type="button" className="pro-button" disabled={!data}
          onClick={() => { if (!canAddProject(pro && !account.demo, usage)) return showLimit(); setFormError(""); dialog.current?.showModal(); }}><Plus size={16} strokeWidth={1.5} /> New project</button>}
      </div>}
      {!settings && section === "templates" && data && <div className="workspace-top workspace-section-action">{pro ? <TemplateDialog onSave={(template) => {
        persist((current) => saveTemplate(current, template, pro));
        setSectionError("");
      }} /> : <UpgradeButton feature="Create template" />}</div>}
      {!settings && section === "changes" && data && <div className="workspace-top workspace-section-action">{pro ? <ChangeDialog projects={projects} onCreate={(id, action) => {
        const error = runAction(id, action);
        setSectionError("");
        return error;
      }} /> : <ProLock label="New change request" />}</div>}
      <NotificationCenter events={account.events} accountId={account.id} projects={projects} pro={pro} ready={data !== null} onOpen={openNotification} />
      </header>
      {networkNote && <p className="pro-muted" role="status">Connect to the internet to open this page.</p>}
      <div key={screenKey} className="workspace-screen">
      {settings ? (useReadyPanel && readyPanel ? readyPanel : settingsContent) : <>
      {storageNotice && <p role="status" className="pro-error">{storageNotice}</p>}
      {!data && !storageNotice && <p role="status" className="pro-muted">Loading projects…</p>}
      {data && !projectId && section === "templates" && <Templates pro={pro} error={sectionError} custom={data.templates ?? []}
        onCreate={(id) => useTemplate(() => createProjectFromTemplate(id))}
        onUseCustom={(template) => useTemplate(() => instantiateTemplate(template))} />}
      {data && !projectId && section === "changes" && <ChangeInbox pro={pro} projects={projects} projectUrl={projectUrl} error={sectionError}
        onReview={(projectId, id, decision) => setSectionError(runAction(projectId, { type: "review-change", id, decision }) ?? "")} />}
      {data && !projectId && reports && (pro ? <WorkspaceAnalytics projects={projects} projectUrl={projectUrl} /> :
        <section className="pro-board pro-suite"><h1>Analytics</h1><p className="pro-muted">Explore project stages, hours, and workspace activity with Pro.</p><UpgradeButton feature="View analytics" /></section>)}
      {data && !projectId && !section && !reports && <>
        <WorkspaceList pro={pro} key={initialView} projects={projects} initialView={initialView} projectUrl={projectUrl} />
      </>}
      {selected && sectionError && <p role="alert" className="pro-error">{sectionError}</p>}
      {selected && <ProjectOverview demo={account.demo} key={`${selected.id}:${projectViewReset}`} project={selected} pro={pro} aiEnabled={!localDemo && !offline} initialAi={extract} localDemo={localDemo} onAction={(action) => runAction(selected.id, action)} onEditPreset={() => useTemplate(() => editableCopy(selected))} onDelete={() => deleteProject(selected.id)} />}
      {data && projectId && !selected && <EmptyState title="Project unavailable" description="This project is not in this workspace."><Link className="pro-button" href={workspace}>Back to projects</Link></EmptyState>}
      </>}
      </div>
    </main>
    <nav className="workspace-bottom-nav" aria-label="Mobile navigation">
      {links.filter(([, label]) => label !== "Overview").map(([Icon, label, target]) => <Link key={target} href={navigationHref(target)}
        onNavigate={target === "/settings" ? openMobileSettings : undefined}
        onClick={() => { if (mobileMenu.current) mobileMenu.current.open = false; }}
        aria-current={currentTarget === target || (label === "Projects" && currentTarget === "/dashboard?view=list") ? "page" : undefined}>
        <Icon size={20} strokeWidth={1.65} aria-hidden="true" /><span>{label === "Change Requests" ? "Changes" : label}</span>
      </Link>)}
    </nav>
    <dialog ref={dialog} className="pro-dialog" aria-labelledby="new-project-heading">
      <form onSubmit={submitProject} className="pro-form">
        <h2 id="new-project-heading">New project</h2>
        <label>Project title<input name="title" required maxLength={160} /></label>
        <DeliveryDatePicker name="deliveryDate" value={deliveryDate} onChange={setDeliveryDate} />
        <label>Client notes<textarea rows={5} value={notes} maxLength={32000} onChange={(event) => setNotes(event.target.value)} /></label>
        {!pro && <div className="pro-actions"><ProLock label="Upload brief" /></div>}
        {pro && <BriefUpload allowPdf={!localDemo} onText={(text) => setNotes((previous) => (previous ? previous + "\n\n" + text : text).slice(0, 32000))} />}
        <p className="pro-muted">{draftChecklist(notes).length} detected items</p>
        {formError && <p role="alert" className="pro-error">{formError}</p>}
        <div className="pro-actions"><button type="button" className="pro-button secondary" onClick={() => dialog.current?.close()}>Cancel</button><button type="submit" className="pro-button">Quick parse</button>{pro && !localDemo && !offline && <button type="submit" value="ai" className="pro-button secondary" disabled={!notes.trim()}>Extract with AI</button>}</div>
      </form>
    </dialog>
  </div></PlanContext.Provider>;
}
