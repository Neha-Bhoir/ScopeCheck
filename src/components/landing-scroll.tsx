"use client";

import Lenis from "lenis";
import { useEffect, useRef, useState } from "react";
import { stageAt, stepTarget } from "../lib/story-scroll";

function measure(section: HTMLElement) {
  const count = Number(section.dataset.story);
  const panel = section.lastElementChild as HTMLElement;
  const stride = (section.offsetHeight - panel.offsetHeight) / (count - 1);
  return { count, stride, top: window.scrollY + section.getBoundingClientRect().top };
}

export function useStory(count: number) {
  const track = useRef<HTMLElement>(null);
  const [index, select] = useState(0);
  useEffect(() => {
    const section = track.current!;
    function sync() {
      const { top, stride } = measure(section);
      if (stride > 0) select(stageAt(window.scrollY - top, stride, count));
    }
    const resize = new ResizeObserver(sync);
    resize.observe(section);
    resize.observe(section.lastElementChild!);
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", sync);
    };
  }, [count]);

  function choose(step: number) {
    const section = track.current!;
    const { top, stride } = measure(section);
    if (stride <= 0) return select(step);
    const destination = top + step * stride;
    const event = new CustomEvent("scope-step", { detail: destination, cancelable: true });
    if (window.dispatchEvent(event)) window.scrollTo({ top: destination, behavior: "smooth" });
  }
  return { track, index, choose };
}

export function StoryStops({ count }: { count: number }) {
  return Array.from({length: count}, (_, i) =>
    <span className="sc-stop" key={i} aria-hidden="true" style={{ top: (100 * i / count) + "%" }}/>);
}

export function LandingScroll() {
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let dispose: (() => void) | undefined;
    function setup() {
      dispose?.();
      if (!motion.matches) return;
      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-story]"));
      let lastWheel = -Infinity;
      let lastStep = -Infinity;
      let direction = 0;
      let amount = 0;
      const engine = new Lenis({
        autoRaf: true,
        lerp: 0.115,
        syncTouch: false,
        virtualScroll({ event, deltaY, deltaX }) {
          if (!(event instanceof WheelEvent)) return true;
          if (!event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
              Math.abs(deltaX) >= Math.abs(deltaY)) return false;
          const now = performance.now();
          const sign = Math.sign(deltaY);
          const burst = sign === direction && now - lastWheel < 155 && now - lastStep < 560;
          direction = sign;
          lastWheel = now;
          if (!burst) amount = 0;
          if (amount === Infinity) {
            event.preventDefault();
            return false;
          }
          const position = engine.targetScroll;
          // When a long gesture crosses several panels, stop at the nearest one.
          const ordered = sign > 0 ? sections : [...sections].reverse();
          for (const section of ordered) {
            const { top, stride, count } = measure(section);
            const target = stepTarget(position - top, deltaY, stride, count);
            if (target === null) continue;
            event.preventDefault();
            amount += Math.abs(deltaY);
            if (amount >= 10) {
              amount = Infinity;
              lastStep = now;
              glide(top + target);
            }
            return false;
          }
          return true;
        },
      });
      function glide(top: number) {
        engine.scrollTo(top, {
          duration: 0.68,
          easing: t => 1 - (1 - t) ** 4,
          programmatic: false,
        });
      }
      function jump(event: Event) {
        event.preventDefault();
        amount = 0;
        glide((event as CustomEvent<number>).detail);
      }
      window.addEventListener("scope-step", jump);
      dispose = () => {
        window.removeEventListener("scope-step", jump);
        engine.destroy();
      };
    }
    setup();
    motion.addEventListener("change", setup);
    return () => {
      motion.removeEventListener("change", setup);
      dispose?.();
    };
  }, []);
  return null;
}
