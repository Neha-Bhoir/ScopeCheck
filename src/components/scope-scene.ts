import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function mountScene(root: HTMLElement, reduced: boolean, home = false) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new T.WebGLRenderer({canvas, context, alpha:true, antialias:true, powerPreference:"high-performance"});
  const camera = new T.OrthographicCamera(-3.55,3.55,3.55,-3.55,.1,50);
  camera.position.set(0,0,12);
  const scene = new T.Scene();
  const stack = new T.Group();
  scene.add(stack);
  const plate = new RoundedBoxGeometry(4.15,.24,4.15,3,.12);
  const rim = new RoundedBoxGeometry(4.12,.055,4.12,2,.027);
  const metal = (color:number) => new T.MeshStandardMaterial({
    color, roughness:.26, metalness:.46,
  });
  const surfaces = [0x202944, 0x1646ff, 0x202944, 0x345cff].map(metal);
  const edges = surfaces.map(() => new T.MeshBasicMaterial({color:0x739cff}));
  const silver = new T.MeshStandardMaterial({color:0xffffff,emissive:0xb8d9ff,emissiveIntensity:.75});
  const layers = surfaces.map((material,i)=>{
    const layer = new T.Group();
    layer.renderOrder = i;
    layer.add(new T.Mesh(plate,material));
    const strip = new T.Mesh(rim,i===3 ? silver : edges[i]);
    strip.position.y = -.12;
    layer.add(strip);
    stack.add(layer);
    return layer;
  });
  const shape = new T.Shape();
  shape.moveTo(-1.22,0);
  shape.lineTo(-.92,.31);
  shape.lineTo(-.33,-.27);
  shape.lineTo(.94,1);
  shape.lineTo(1.26,.68);
  shape.lineTo(-.33,-.91);
  shape.closePath();
  const tick = new T.ExtrudeGeometry(shape,{depth:.11,bevelThickness:.035,bevelSize:.035,bevelSegments:2});
  const mark = new T.Mesh(tick,silver);
  mark.rotation.order = "YXZ";
  mark.rotation.set(-Math.PI/2,.68,0);
  mark.position.y=.13;
  layers[3].add(mark);
  scene.add(new T.HemisphereLight(0xcadfff,0x335aff,1.45));
  function light(color:number, intensity:number,x:number,y:number,z:number){
    const source = new T.DirectionalLight(color,intensity);
    source.position.set(x,y,z);
    scene.add(source);
    return source;
  }
  const key = light(0xffffff,3,-3,6,3);
  light(0x599cff,5,5,2,-4);
  light(0x658bff,3,-4,-2,3);

  gsap.registerPlugin(ScrollTrigger);
  const reflection = new T.PointLight(0x72baff,36,12);
  scene.add(reflection);
  const pose = {x:0,y:0,scroll:0};
  const restingGap = .57;
  const spacing = { gap: reduced ? restingGap : 1.16 };
  const center = (layers.length - 1) / 2;

  const sweep = {value:0};
  function draw(){
    stack.rotation.order = "XYZ";
    stack.rotation.set(.68+pose.y+pose.scroll*.27,-.68+pose.x+pose.scroll*.72,-.105);
    layers.forEach((layer,i)=>{
      // A shared gap keeps all three spaces equal as the outer plates move further.
      layer.position.y = (i - center) * (spacing.gap + pose.scroll * .21);
      layer.rotation.y = (i - center) * pose.scroll * .14;
    });
    key.position.x = -3 + pose.x*24;
    reflection.position.set(-4+8*sweep.value+pose.x*26,3.8,1.1+pose.scroll*4);
    renderer.render(scene,camera);
  }
  let frame: number | undefined;
  // Intro, reflection, scroll and tilt can all change in the same frame.
  function invalidate(){
    if (!home) return draw();
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      draw();
    });
  }
  let lastSize = "";
  let cachedBox = root.getBoundingClientRect();
  function fit(){
    const width = root.clientWidth;
    const height = root.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.25);
    const size = [width, height, ratio].join(":");
    cachedBox = root.getBoundingClientRect();
    if (home && lastSize === size) return;
    lastSize = size;
    if (home) renderer.setDrawingBufferSize(width, height, ratio);
    else {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    }
    draw();
  }
  // Render the entire open stack before starting the shared movement.
  renderer.compile(scene,camera);
  fit();
  const resize = new ResizeObserver(fit);
  resize.observe(root);
  root.append(canvas);
  const intro = reduced ? null : gsap.to(spacing,{
    gap:restingGap, duration:1.6, ease:"sine.inOut", onUpdate:invalidate,
  });
  const shine = reduced ? null : gsap.to(sweep,{
    value:1, duration:2.3, ease:"sine.inOut", onUpdate:invalidate,
  });
  const scroll = reduced ? null : ScrollTrigger.create({trigger:root,start:"top 20%",end:"bottom top",onUpdate:self=>{
    pose.scroll=self.progress;
    invalidate();
  }});
  function tilt(event?:PointerEvent){
    if(event?.pointerType==="touch") return;
    const box=cachedBox;
    if (!box.width || !box.height) return;
    const x=event?(event.clientX-box.left)/box.width-.5:0;
    const y=event?(event.clientY-box.top)/box.height-.5:0;
    gsap.to(pose,{x:x*.14,y:y*.14,duration:.65,overwrite:"auto",onUpdate:invalidate});
  }
  const reset=()=>tilt();
  if (!reduced) root.addEventListener("pointermove",tilt);
  if (!reduced) root.addEventListener("pointerleave",reset);
  canvas.addEventListener("webglcontextlost",()=>{
    root.toggleAttribute("data-fallback", true);
    canvas.remove();
  });
  return ()=>{
    if (frame !== undefined) cancelAnimationFrame(frame);
    resize.disconnect();
    root.removeEventListener("pointermove",tilt);
    root.removeEventListener("pointerleave",reset);
    shine?.kill();
    intro?.kill();
    scroll?.kill();
    gsap.killTweensOf(pose);
    [plate,rim,tick,...surfaces,...edges,silver].forEach(item=>item.dispose());
    renderer.dispose();
    canvas.remove();
  };
}
