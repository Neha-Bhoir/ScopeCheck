"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function PlanCards({ children }: { children: ReactNode }) {
  const cards = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-reveal", "");
        observer.unobserve(entry.target);
      }
    });
    // Leave already visible plans alone on direct links and restored pages.
    cards.current?.querySelectorAll("ul").forEach(list => {
      if (list.getBoundingClientRect().top >= innerHeight) observer.observe(list);
    });
    return () => observer.disconnect();
  }, []);
  return <div className="sc-plans" ref={cards}>{children}</div>;
}
