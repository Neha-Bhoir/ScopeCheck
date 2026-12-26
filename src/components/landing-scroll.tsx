"use client";

import Lenis from "lenis";
import { useEffect, useRef, useState } from "react";
import { dragPosition, stageAt, stepTarget, swipeEnd, type Story } from "../lib/story-scroll";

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
    const panel = section.lastElementChild as HTMLElement;
    let syncFrame: number | undefined;
    function sync() {
      if (syncFrame !== undefined) return;
      syncFrame = requestAnimationFrame(() => {
        syncFrame = undefined;
        const offset = -section.getBoundingClientRect().top;
        const stride = (section.offsetHeight - panel.offsetHeight) / (count - 1);
        if (stride > 0) select(stageAt(offset, stride, count));
      });
    }
    const resize = new ResizeObserver(sync);
    resize.observe(section);
    resize.observe(section.lastElementChild!);
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      if (syncFrame !== undefined) cancelAnimationFrame(syncFrame);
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
      let finger: {
        x: number; y: number; start: number; stories: Story[];
        lastY: number; time: number; speed: number; dragging: boolean;
      } | undefined;
      function cancelTouch() {
        finger = undefined;
      }
      function touch(event: TouchEvent) {
        if (event.touches.length > 1) {
          cancelTouch();
          return;
        }
        if (event.type === "touchstart") {
          cancelTouch();
          if (event.target instanceof HTMLInputElement && event.target.type === "range") return;
          const point = event.touches[0];
          if (!point || window.getSelection()?.isCollapsed === false) return;
          const stories = sections.map(measure).filter(story => story.stride > 0);
          if (!stories.length) return;
          finger = {
            x: point.clientX, y: point.clientY, start: window.scrollY, stories,
            lastY: point.clientY, time: event.timeStamp, speed: 0, dragging: false,
          };
          return;
        }
        if (!finger) return;
        const point = event.touches[0] ?? event.changedTouches[0];
        if (!point) return;
        const distance = finger.y - point.clientY;
        if (event.type === "touchend") {
          if (finger.dragging) {
            const momentum = event.timeStamp - finger.time < 100 ? finger.speed * 245 : 0;
            const end = swipeEnd(finger.stories, finger.start, distance, momentum);
            glide(end, true);
          }
          cancelTouch();
          return;
        }
        if (!event.cancelable || (!finger.dragging && Math.abs(point.clientX - finger.x) > Math.abs(distance))) {
          cancelTouch();
          return;
        }
        event.preventDefault();
        finger.dragging = true;
        const elapsed = Math.max(12, event.timeStamp - finger.time);
        finger.speed = .4 * finger.speed + .6 * (finger.lastY - point.clientY) / elapsed;
        finger.time = event.timeStamp;
        finger.lastY = point.clientY;
        // Follow the finger directly. Settle only once, on release.
        engine.scrollTo(dragPosition(finger.stories, finger.start, distance), { immediate: true });
      }
      const engine = new Lenis({
        autoRaf: true,
        lerp: 0.095,
        syncTouch: false,
        virtualScroll({ event, deltaY, deltaX }) {
          if (!(event instanceof WheelEvent)) {
            touch(event);
            return false;
          }
          if (!event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
              Math.abs(deltaX) >= Math.abs(deltaY)) return false;
          const now = performance.now();
          const sign = Math.sign(deltaY);
          const burst = sign === direction && now - lastWheel < 100 && (amount !== Infinity || now - lastStep < 480);
          direction = sign;
          lastWheel = now;
          if (!burst) amount = 0;
          if (amount === Infinity) {
            event.preventDefault();
            return false;
          }
          const position = engine.targetScroll;
          const delta = sign * Math.min(Math.abs(deltaY), innerHeight * 1.2);
          // When a long gesture crosses several panels, stop at the nearest one.
          const ordered = sign > 0 ? sections : [...sections].reverse();
          for (const section of ordered) {
            const { top, stride, count } = measure(section);
            const target = stepTarget(position - top, delta, stride, count);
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
          if (delta !== deltaY) {
            event.preventDefault();
            glide(position + delta);
            return false;
          }
          return true;
        },
      });
      function glide(top: number, fromTouch = false) {
        const screens = Math.min(1, Math.abs(top - window.scrollY) / innerHeight);
        engine.scrollTo(top, {
          duration: fromTouch ? .28 + .42 * screens : .32 + .43 * screens,
          easing: t => 1 - (1 - t) ** 2.4,
          programmatic: false,
        });
      }
      function jump(event: Event) {
        event.preventDefault();
        amount = 0;
        glide((event as CustomEvent<number>).detail);
      }
      function explore(event: MouseEvent) {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const workflow = document.getElementById("workflow");
        if (!workflow) return;
        event.preventDefault();
        if (location.hash !== "#workflow") history.pushState(null, "", "#workflow");
        glide(window.scrollY + workflow.getBoundingClientRect().top);
      }
      const link = document.querySelector<HTMLAnchorElement>(".sc-scroll");
      link?.addEventListener("click", explore);
      window.addEventListener("touchcancel", cancelTouch);
      window.addEventListener("scope-step", jump);
      dispose = () => {
        link?.removeEventListener("click", explore);
        window.removeEventListener("touchcancel", cancelTouch);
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
