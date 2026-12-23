"use client";

import { useEffect, useRef } from "react";

export function LandingMotion() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = host.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let dispose: (()=>void) | undefined;
    let version = 0;
    function setup() {
      const ticket = ++version;
      dispose?.();
      if (reduced.matches || !window.WebGL2RenderingContext) return;
      void import("./scope-scene").then(({mountScene})=>{
        if (version === ticket) dispose = mountScene(root);
      }).catch(()=>{ /* Keep the static mark if WebGL cannot start. */ });
    }
    setup();
    reduced.addEventListener("change", setup);
    return () => { version++; dispose?.(); reduced.removeEventListener("change", setup); };
  }, []);
  return <div ref={host} className="sc-art" aria-hidden="true">
    <svg viewBox="0 0 500 500">
      <defs>
        <linearGradient id="plate" x2="1" y2="1"><stop stopColor="#6597ff"/><stop offset=".48" stopColor="#193673"/><stop offset="1" stopColor="#071331"/></linearGradient>
        <path id="tile" d="M54 203 Q34 190 54 177 L230 67 Q250 54 270 67 L446 177 Q466 190 446 203 L270 313 Q250 326 230 313Z"/>
      </defs>
      {[132,88,44,0].map(y=><use key={y} href="#tile" y={y} fill="url(#plate)" stroke="#93beff" strokeWidth="2"/>)}
      <path d="M169 187l65 40 100-72" fill="none" stroke="white" strokeWidth="22" strokeLinejoin="round"/>
    </svg>
  </div>;
}
