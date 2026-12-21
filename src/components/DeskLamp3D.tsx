import { useEffect, useRef, useState } from "react";
import { Download, Lamp } from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../data/courses";

interface DeskLamp3DProps {
  language: Language;
}

const EXPORT_NAME = "desk-lamp";
const STAGE_BG = "#f0eee6";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const mat = (name: string, color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  Object.assign(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), { name });

/** The desk lamp model, in real-world meters, y-up, standing on the origin. */
function buildLamp(): THREE.Group {
  const walnut = mat("walnut", 0x5a3722, 0.55);
  const brass = mat("brass", 0xd2a64e, 0.32, 0.35);
  const enamel = mat("enamel_green", 0x2f5a4a, 0.4, 0, { side: THREE.DoubleSide });
  const bulbMat = mat("bulb", 0xfff4d6, 0.2, 0, { emissive: 0xffe2a0, emissiveIntensity: 0.9 });
  const rubber = mat("rubber", 0x1c1c1c, 0.85);

  const lamp = new THREE.Group();
  lamp.name = "desk_lamp";

  const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Material, pos?: THREE.Vector3, parent: THREE.Object3D = lamp) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = name;
    if (pos) mesh.position.copy(pos);
    parent.add(mesh);
    return mesh;
  };
  const rod = (name: string, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, parent?: THREE.Object3D) => {
    const len = a.distanceTo(b);
    const mesh = add(name, new THREE.CylinderGeometry(r, r, len, 24), m, a.clone().add(b).multiplyScalar(0.5), parent);
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    return mesh;
  };

  // Base: walnut disc with a chamfered lathe profile, rubber foot, brass cap
  const baseProfile = [[0, 0], [0.098, 0], [0.1, 0.004], [0.1, 0.022], [0.094, 0.03], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
  add("base", new THREE.LatheGeometry(baseProfile, 64), walnut, V(0, 0.003, 0));
  add("foot", new THREE.CylinderGeometry(0.092, 0.092, 0.003, 64), rubber, V(0, 0.0015, 0));
  add("base_cap", new THREE.CylinderGeometry(0.022, 0.026, 0.012, 48), brass, V(0, 0.039, 0));

  // Arms (in the XY plane)
  const p0 = V(0, 0.045, 0), p1 = V(-0.11, 0.33, 0), p2 = V(0.16, 0.45, 0);
  add("base_pivot", new THREE.SphereGeometry(0.014, 32, 16), brass, p0);
  rod("lower_arm", p0, p1, 0.0075, brass);
  add("elbow_hub", new THREE.CylinderGeometry(0.016, 0.016, 0.03, 32), walnut, p1).rotation.x = Math.PI / 2;
  add("elbow_knob_front", new THREE.CylinderGeometry(0.009, 0.009, 0.008, 24), brass, V(p1.x, p1.y, 0.019)).rotation.x = Math.PI / 2;
  add("elbow_knob_back", new THREE.CylinderGeometry(0.009, 0.009, 0.008, 24), brass, V(p1.x, p1.y, -0.019)).rotation.x = Math.PI / 2;
  rod("upper_arm", p1, p2, 0.0065, brass);
  add("shade_pivot", new THREE.SphereGeometry(0.012, 32, 16), brass, p2);

  // Shade: tilted down-forward, built along local -Y
  const shade = new THREE.Group();
  shade.name = "shade_assembly";
  shade.position.copy(p2);
  shade.rotation.z = 0.55;
  lamp.add(shade);
  add("shade_neck", new THREE.CylinderGeometry(0.014, 0.018, 0.04, 32), brass, V(0, -0.02, 0), shade);
  const shadeProfile = [[0.018, 0], [0.03, -0.012], [0.055, -0.05], [0.085, -0.11], [0.088, -0.115]].map(([x, y]) => new THREE.Vector2(x, y));
  add("shade", new THREE.LatheGeometry(shadeProfile, 64), enamel, V(0, -0.04, 0), shade);
  add("shade_rim", new THREE.TorusGeometry(0.0885, 0.0025, 12, 64), brass, V(0, -0.155, 0), shade).rotation.x = Math.PI / 2;
  add("bulb", new THREE.SphereGeometry(0.03, 32, 24), bulbMat, V(0, -0.1, 0), shade);

  // Switch on the base
  add("switch", new THREE.CylinderGeometry(0.006, 0.006, 0.01, 24), brass, V(0.065, 0.037, 0));

  return lamp;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Unique materials of the model; every mesh and material is already named. */
function collectMaterials(object: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const mats: THREE.MeshStandardMaterial[] = [];
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) if (m && !mats.includes(m)) mats.push(m);
  });
  return mats;
}

async function exportObj(object: THREE.Object3D) {
  const { OBJExporter } = await import("three/addons/exporters/OBJExporter.js");
  const obj = `mtllib ${EXPORT_NAME}.mtl\n` + new OBJExporter().parse(object);
  let mtl = "# Exported by CyberAI Academy desk lamp viewer\n";
  for (const m of collectMaterials(object)) {
    const c = m.color;
    mtl += `newmtl ${m.name}\n`;
    mtl += `Kd ${c.r.toFixed(4)} ${c.g.toFixed(4)} ${c.b.toFixed(4)}\n`;
    mtl += "Ks 0.2000 0.2000 0.2000\n";
    mtl += `Ns ${Math.round((1 - m.roughness) * 200)}\n`;
    mtl += `d ${m.opacity.toFixed(4)}\n\n`;
  }
  download(new Blob([obj], { type: "text/plain" }), `${EXPORT_NAME}.obj`);
  download(new Blob([mtl], { type: "text/plain" }), `${EXPORT_NAME}.mtl`);
}

async function exportGlb(object: THREE.Object3D) {
  const { GLTFExporter } = await import("three/addons/exporters/GLTFExporter.js");
  const buf = (await new GLTFExporter().parseAsync(object, { binary: true })) as ArrayBuffer;
  download(new Blob([buf], { type: "model/gltf-binary" }), `${EXPORT_NAME}.glb`);
}

export default function DeskLamp3D({ language }: DeskLamp3DProps) {
  const t = UI_TRANSLATIONS[language];
  const mountRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<THREE.Group | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (err) {
      setError(`3D view could not start.\n${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = "block outline-none";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 500);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    // Neutral studio: soft sky/ground wash, a shadow-casting key light,
    // and a dim fill from behind so silhouettes never go black.
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0002;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xfff4e6, 0.5);
    fill.position.set(-5, 3, -4);
    scene.add(fill);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.18 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Slow turntable until the user interacts — off when Reduce Motion is on.
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let userInteracted = false;
    controls.autoRotateSpeed = 1.2;
    const syncAutoRotate = () => {
      controls.autoRotate = !userInteracted && !reduceMotion.matches;
    };
    syncAutoRotate();
    reduceMotion.addEventListener("change", syncAutoRotate);
    controls.addEventListener("start", () => {
      userInteracted = true;
      syncAutoRotate();
    });

    // Add the lamp, rest it on the ground, and frame the camera to its bounds.
    const lamp = buildLamp();
    lamp.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(lamp);
    ground.position.y = box.min.y;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const dist = (sphere.radius / Math.tan((camera.fov * Math.PI) / 360)) * 1.35;
    camera.position.copy(sphere.center).add(new THREE.Vector3(1, 0.55, 1.25).normalize().multiplyScalar(dist));
    camera.near = Math.max(dist / 100, 0.01);
    camera.far = dist * 100;
    camera.updateProjectionMatrix();
    controls.target.copy(sphere.center);
    controls.update();
    const span = sphere.radius * 3;
    Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
    key.shadow.camera.updateProjectionMatrix();
    scene.add(lamp);
    lampRef.current = lamp;

    const fit = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(mount);
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });
    setReady(true);

    return () => {
      setReady(false);
      lampRef.current = null;
      renderer.setAnimationLoop(null);
      ro.disconnect();
      reduceMotion.removeEventListener("change", syncAutoRotate);
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const runExport = (format: "obj" | "glb") => {
    const lamp = lampRef.current;
    if (!lamp) return;
    (format === "obj" ? exportObj(lamp) : exportGlb(lamp)).catch((err) => console.error(`Desk lamp ${format} export failed:`, err));
  };

  const buttonClass =
    "inline-flex items-center gap-1.5 rounded-lg border border-[#141413]/20 bg-white/90 px-3 py-2 text-[12.5px] font-medium leading-none text-[#1a1915] hover:bg-white active:translate-y-px disabled:pointer-events-none disabled:opacity-50";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-cyan-950 border border-cyan-500/30 rounded-xl text-cyan-400">
          <Lamp className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">{t.deskLamp}</h2>
          <p className="text-sm text-slate-400">Walnut, brass and green enamel — rotate it, then download it for any 3D tool.</p>
        </div>
      </div>

      <div
        className="relative h-[70vh] min-h-[420px] w-full overflow-hidden rounded-2xl border border-slate-800"
        style={{ background: STAGE_BG }}
      >
        <div ref={mountRef} className="absolute inset-0" role="img" aria-label="Interactive 3D model of a desk lamp" />

        {error && (
          <div className="absolute inset-0 flex items-center justify-center whitespace-pre-line p-6 text-center text-sm font-medium leading-relaxed text-[#8a2f20]">
            {error}
          </div>
        )}

        <div className="pointer-events-none absolute bottom-4 left-4 max-w-[60%] select-none text-xs leading-normal text-[#1a1915]/70">
          Drag to orbit · scroll to zoom · right-drag to pan
        </div>

        <div className="absolute bottom-4 right-4 flex gap-2">
          <button type="button" className={buttonClass} disabled={!ready} onClick={() => runExport("obj")}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download OBJ + MTL
          </button>
          <button type="button" className={buttonClass} disabled={!ready} onClick={() => runExport("glb")}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download GLB
          </button>
        </div>
      </div>
    </div>
  );
}
