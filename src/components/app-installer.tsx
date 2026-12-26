"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download, RefreshCw } from "lucide-react";
import { isStandalone } from "../lib/app-mode";

type InstallEvent = Event & { prompt(): Promise<unknown> };
const InstallContext = createContext<{ installed: boolean; prompt?: InstallEvent; consume: () => void }>({ installed: false, consume: () => {} });

export function AppInstaller({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent>();

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
        console.warn("ScopeCheck offline screen unavailable.");
      });
    }
    const standalone = window.matchMedia("(display-mode: standalone)");
    const detect = () => setInstalled(isStandalone());
    detect();
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    const finish = () => { setInstalled(true); setPrompt(undefined); };
    window.addEventListener("beforeinstallprompt", offer);
    const early = window as Window & { scopeCheckCapture?: EventListener; scopeCheckPrompt?: InstallEvent };
    if (early.scopeCheckCapture) window.removeEventListener("beforeinstallprompt", early.scopeCheckCapture);
    if (early.scopeCheckPrompt) setPrompt(early.scopeCheckPrompt);
    delete early.scopeCheckCapture;
    delete early.scopeCheckPrompt;
    window.addEventListener("appinstalled", finish);
    standalone.addEventListener("change", detect);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", finish);
      standalone.removeEventListener("change", detect);
    };
  }, []);

  return <InstallContext.Provider value={{ installed, prompt, consume: () => setPrompt(undefined) }}>{children}</InstallContext.Provider>;
}

export function InstallCard() {
  const { installed, prompt, consume } = useContext(InstallContext);
  const [help, setHelp] = useState(false);
  if (installed) return <section className="pro-card account-security-card">
    <div className="account-settings-row">
      <div><h2>ScopeCheck installed</h2><p className="pro-muted">Updates are automatic. Restart to load the latest version.</p></div>
      <a className="pro-button secondary" href="/launch"><RefreshCw size={16}/> Restart app</a>
    </div>
  </section>;
  return <section className="pro-card account-security-card">
    <div className="account-settings-row">
      <div>
        <h2>Install ScopeCheck</h2>
        <p className="pro-muted">Open ScopeCheck from your home screen.</p>
      </div>
      <button type="button" className="pro-button secondary" aria-expanded={prompt ? undefined : help} onClick={async () => {
        if (!prompt) { setHelp(!help); return; }
        consume();
        try { await prompt.prompt(); } catch { setHelp(true); }
      }}><Download size={16} /> {prompt ? "Install app" : "How to install"}</button>
    </div>
    {help && !prompt && <div className="pro-muted mt-3 text-sm">
      <p>Chrome · Open ⋮ → Add to Home screen → Install.</p>
      <p>iPhone · Open Safari → Share → Add to Home Screen.</p>
      <p>Already installed? Close the app and reopen it from your home screen.</p>
      <a className="underline text-[#9cbbfe]" href="/launch">Preview app launch</a>
    </div>}
  </section>;
}
