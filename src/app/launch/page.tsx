"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { accountHeaders } from "../../lib/app-mode";
import { forgetOffline } from "../../lib/offline-workspace";
import "./launch.css";

export default function Launch() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    let transition: number | undefined;
    async function resume() {
      try {
        const response = await fetch("/api/account", {
          method: "POST", headers: accountHeaders(), body: JSON.stringify({ action: "resume" }),
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const { signedIn } = await response.json();
        if (disposed) return;
        if(!signedIn)forgetOffline();
        const destination = signedIn ? "/dashboard" : "/";
        router.prefetch(destination);
        transition = window.setTimeout(() => router.replace(destination),
          reduced ? 0 : Math.max(0, 1050 - (performance.now() - started)));
      } catch {
        if (!disposed) setFailed(true);
      } finally { clearTimeout(timeout); }
    }
    void resume();
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(transition);
    };
  }, [router]);

  return <main className="app-launch">
    <svg width="116" height="116" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="launch-blue" x2="1" y2="1">
          <stop stopColor="#729dff"/><stop offset=".55" stopColor="#3659f9"/><stop offset="1" stopColor="#1432a5"/>
        </linearGradient>
        <path id="launch-layer" d="M54 7Q60 3 66 7L109 33Q116 38 109 43L66 69Q60 73 54 69L11 43Q4 38 11 33Z"/>
      </defs>
      {[39,26,13,0].map((y,i) => <g key={y} transform={`translate(0 ${y})`}>
        <g className="launch-tile">
          <use href="#launch-layer" fill={i % 2 ? "url(#launch-blue)" : "#182547"} stroke="#91b8ff"/>
          {i === 3 && <path className="launch-check" d="m37 38 16 10 30-20" stroke="white" strokeWidth="7" fill="none"/>}
        </g>
      </g>)}
    </svg>
    <strong>ScopeCheck</strong>
    {failed && <div role="alert">Couldn’t connect. <button onClick={() => window.location.reload()}>Try again</button></div>}
    <noscript><a href="/">Open ScopeCheck</a></noscript>
  </main>;
}
