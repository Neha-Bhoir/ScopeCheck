import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function mountScene(root: HTMLElement) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new T.WebGLRenderer({canvas, context, alpha:true, antialias:true});
  const camera = new T.OrthographicCamera(-3.55,3.55,3.55,-3.55,.1,50);
  camera.position.set(0,0,12);
  const scene = new T.Scene();
  const stack = new T.Group();
  scene.add(stack);
  const plate = new RoundedBoxGeometry(4.15,.24,4.15,6,.12);
  const rim = new RoundedBoxGeometry(4.12,.055,4.12,4,.027);
  const metal = (color:number) => new T.MeshPhysicalMaterial({
    color, roughness:.26, metalness:.46, clearcoat:.85, clearcoatRoughness:.19,
  });
  const dark = metal(0x202944), blue = metal(0x1646ff), top = metal(0x345cff);
  const glow = new T.MeshBasicMaterial({color:0x739cff});
  const silver = new T.MeshStandardMaterial({color:0xffffff,emissive:0xb8d9ff,emissiveIntensity:.75});
  const layers = [dark,blue,dark,top].map((material,i)=>{
    const layer = new T.Group();
    layer.add(new T.Mesh(plate,material));
    const strip = new T.Mesh(rim,i===3 ? silver : glow);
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
  const tick = new T.ExtrudeGeometry(shape,{depth:.11,bevelThickness:.035,bevelSize:.035,bevelSegments:4});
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
  const pose = {x:0,y:0,spread:1.32,scroll:0,turn:-.52};

  const sweep = {value:0};
  function draw(){
    stack.rotation.order = "XYZ";
    stack.rotation.set(.68+pose.y+pose.scroll*.27,-.68+pose.x+pose.scroll*.72+pose.turn,-.105);
    layers.forEach((layer,i)=>{
      layer.position.y=(i-1.5)*(.57+pose.scroll*.21)*pose.spread;
      layer.rotation.y=(i-1.5)*(.055+pose.scroll*.14);
    });
    key.position.x = -3 + pose.x*24;
    reflection.position.set(-4+8*sweep.value+pose.x*26,3.8,1.1+pose.scroll*4);
    renderer.render(scene,camera);
  }
  const resize = new ResizeObserver(()=>{
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.setSize(root.clientWidth,root.clientHeight,false);
    draw();
  });
  resize.observe(root);
  root.append(canvas);
  const intro = gsap.to(pose,{spread:1,turn:0,duration:1.55,ease:"power3.out",onUpdate:draw});
  const shine = gsap.to(sweep,{value:1,duration:3.5,ease:"sine.inOut",onUpdate:draw});
  const scroll = ScrollTrigger.create({trigger:root,start:"top 20%",end:"bottom top",onUpdate:self=>{
    pose.scroll=self.progress;
    draw();
  }});
  function tilt(event?:PointerEvent){
    if(event?.pointerType==="touch") return;
    const box=root.getBoundingClientRect();
    const x=event?(event.clientX-box.left)/box.width-.5:0;
    const y=event?(event.clientY-box.top)/box.height-.5:0;
    gsap.to(pose,{x:x*.14,y:y*.14,duration:.65,overwrite:"auto",onUpdate:draw});
  }
  const reset=()=>tilt();
  root.addEventListener("pointermove",tilt);
  root.addEventListener("pointerleave",reset);
  canvas.addEventListener("webglcontextlost",()=>canvas.remove());
  return ()=>{
    resize.disconnect();
    root.removeEventListener("pointermove",tilt);
    root.removeEventListener("pointerleave",reset);
    shine.kill();
    intro.kill();
    scroll.kill();
    gsap.killTweensOf(pose);
    [plate,rim,tick,dark,blue,top,glow,silver].forEach(item=>item.dispose());
    renderer.dispose();
    canvas.remove();
  };
}
