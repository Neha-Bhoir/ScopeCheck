"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download } from "lucide-react";

type InstallEvent = Event & { prompt(): Promise<unknown> };
const InstallContext = createContext<{ installed: boolean; prompt?: InstallEvent }>({ installed: false });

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
    const detect = () => setInstalled(standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    detect();
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    const finish = () => { setInstalled(true); setPrompt(undefined); };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", finish);
    standalone.addEventListener("change", detect);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", finish);
      standalone.removeEventListener("change", detect);
    };
  }, []);

  return <InstallContext.Provider value={{ installed, prompt }}>{children}</InstallContext.Provider>;
}

export function InstallCard() {
  const { installed, prompt } = useContext(InstallContext);
  const [used, setUsed] = useState<InstallEvent>();
  if (installed) return null;
  const available = prompt && prompt !== used;
  return <section className="pro-card account-security-card">
    <div className="account-settings-row">
      <div>
        <h2>Install ScopeCheck</h2>
        {available ? <p className="pro-muted">Open your workspace directly from your device.</p> :
          <p className="pro-muted">In Chrome, open ⋮ and choose Install app or Add to Home screen. On iPhone, use Safari → Share → Add to Home Screen.</p>}
      </div>
      {available && <button type="button" className="pro-button secondary" onClick={async () => {
        setUsed(prompt);
        try { await prompt.prompt(); } catch { /* Browser menu instructions remain available. */ }
      }}><Download size={16} /> Install app</button>}
    </div>
  </section>;
}
