"use client";

import { useEffect, useRef } from "react";
import { mountScene } from "./scope-scene";

export function LandingMotion({ home = false }: { home?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = host.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let dispose: (() => void) | undefined;
    function setup() {
      dispose?.();
      try {
        dispose = mountScene(root, reduced.matches, home);
        root.toggleAttribute("data-fallback", !dispose);
      } catch {
        root.toggleAttribute("data-fallback", true);
      }
    }
    setup();
    reduced.addEventListener("change", setup);
    return () => { dispose?.(); reduced.removeEventListener("change", setup); };
  }, [home]);
  return <div ref={host} className="sc-art" data-home-motion={home || undefined} aria-hidden="true">
    <svg className="sc-orbits" viewBox="0 0 500 500" fill="none">
      <g transform="rotate(-32 250 250)">
        <ellipse cx="250" cy="250" rx="325" ry="125"/>
        <ellipse className="sc-trail" cx="250" cy="250" rx="325" ry="125" pathLength="100"/>
      </g>
      <g transform="rotate(-37 250 250)">
        <ellipse cx="250" cy="250" rx="360" ry="110"/>
        <ellipse className="sc-trail" cx="250" cy="250" rx="360" ry="110" pathLength="100"/>
      </g>
    </svg>
    <div className="sc-backup"><i/><i/><i/><i><span>✓</span></i></div>
    <noscript><style>{".sc-art .sc-backup{display:grid}"}</style></noscript>
  </div>;
}
