"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

export function LandingMotion() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (seconds: number) => lenis.raf(seconds * 1000);
    gsap.ticker.add(tick);
    const context = gsap.context(() => {
      for (const section of document.querySelectorAll("[data-reveal]")) {
        gsap.from(section.children, { y: 21, opacity: 0, stagger: .08, duration: .65, scrollTrigger: { trigger: section, start: "top 88%", once: true } });
      }
    });
    let disposed = false;
    let cleanScene: (() => void) | undefined;
    const target = host.current;
    void import("three").then((THREE) => {
      if (!target || disposed) return;
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
      if (!gl) return;
      const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(39, 1, .1, 100);
      camera.position.set(0, .2, 8.3);
      const lattice = new THREE.Group();
      scene.add(lattice);
      const geometry = new THREE.IcosahedronGeometry(.095, 0);
      const neutral = new THREE.MeshBasicMaterial({ color: "#8a8b98" });
      const accent = new THREE.MeshBasicMaterial({ color: "#5083ff" });
      const points: InstanceType<typeof THREE.Vector3>[] = [];
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
        const node = new THREE.Mesh(geometry, (x + y + z) % 3 === 0 ? accent : neutral);
        node.position.set(x * 1.15, y * 1.15, z * 1.15);
        points.push(node.position.clone()); lattice.add(node);
      }
      const edges = points.flatMap((point, index) => points.slice(index + 1).filter((other) => point.distanceTo(other) < 1.2).flatMap((other) => [point, other]));
      const lines = new THREE.BufferGeometry().setFromPoints(edges);
      const material = new THREE.LineBasicMaterial({ color: "#58606e", transparent: true, opacity: .52 });
      lattice.add(new THREE.LineSegments(lines, material));
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      function measure() {
        if (!target) return;
        const { width, height } = target.getBoundingClientRect();
        if (!width || !height) return;
        camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height);
      }
      const resize = new ResizeObserver(measure);
      measure();
      lattice.rotation.set(.4, .5, 0);
      renderer.render(scene, camera);
      target.append(canvas);
      target.dataset.rendered = "true";
      resize.observe(target);
      let offset = 0;
      const move = (event: PointerEvent) => { offset = (event.offsetX / target.clientWidth - .5) * .3; };
      const reset = () => { offset = 0; };
      target.addEventListener("pointermove", move); target.addEventListener("pointerleave", reset);
      renderer.setAnimationLoop((time) => {
        if (document.hidden) return;
        lattice.rotation.x = .34 + Math.sin(time * .00025) * .14;
        lattice.rotation.y += (time * .00016 + offset - lattice.rotation.y) * .04;
        renderer.render(scene, camera);
      });
      cleanScene = () => {
        resize.disconnect(); target.removeEventListener("pointermove", move); target.removeEventListener("pointerleave", reset);
        renderer.setAnimationLoop(null); geometry.dispose(); neutral.dispose(); accent.dispose(); lines.dispose(); material.dispose(); renderer.dispose(); canvas.remove();
        delete target.dataset.rendered;
      };
    }).catch(() => undefined);
    return () => { disposed = true; cleanScene?.(); gsap.ticker.remove(tick); lenis.destroy(); context.revert(); };
  }, []);
  return <div className="lattice" ref={host} aria-hidden="true" />;
}
