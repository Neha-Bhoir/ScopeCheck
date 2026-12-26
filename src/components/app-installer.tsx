"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Check, Download } from "lucide-react";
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
  const unavailable = installed ? "Already installed" : !prompt ? "Installation unavailable in this browser right now" : undefined;
  return <section className="pro-card account-security-card">
    <div className="account-settings-row">
      <h2>Install ScopeCheck</h2>
      <button type="button" className="pro-button secondary" disabled={installed || !prompt}
        title={unavailable} aria-description={unavailable} onClick={async () => {
        if (!prompt || installed) return;
        consume();
        try { await prompt.prompt(); } catch { /* Wait for a fresh browser prompt. */ }
      }}>{installed ? <Check size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />} Install app</button>
    </div>
  </section>;
}
