import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Configuration, ProductDefinition } from './types';
import { renderSection } from './render';

export interface ViewerHandle { snapshot(): string | undefined }

// Model-specific settings. The supplied GLB is scaled to a 10 unit (10 ft) footprint.
const MODEL = { url: `${import.meta.env.BASE_URL}models/tent.glb`, width: 10, outer: 'fabric_Mat', inner: 'Inner_fabric' };
const PANELS = ['roofFront', 'roofRight', 'roofBack', 'roofLeft'];
const WALLS: Record<string, [x: number, z: number, rotY: number, heightRatio: number]> = {
  back: [0, -1, Math.PI, 1], left: [-1, 0, -Math.PI / 2, 1], right: [1, 0, Math.PI / 2, 1],
  halfLeft: [-1, 0, -Math.PI / 2, 0.5], halfRight: [1, 0, Math.PI / 2, 0.5],
};

/** The GLB has no UVs: split the canopy into four sides and project each one flat. */
function mapCanopy(mesh: THREE.Mesh) {
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const pos = source.getAttribute('position');
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const sides = PANELS.map(() => ({ position: [] as number[], uv: [] as number[] }));
  for (let i = 0; i < pos.count; i += 3) {
    const tri = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(pos, i + k).applyMatrix4(mesh.matrixWorld));
    const mx = (tri[0].x + tri[1].x + tri[2].x) / 3 - centre.x;
    const mz = (tri[0].z + tri[1].z + tri[2].z) / 3 - centre.z;
    const side = Math.abs(mz) >= Math.abs(mx) ? (mz > 0 ? 0 : 2) : mx > 0 ? 1 : 3;
    for (const p of tri) {
      const across = [p.x - centre.x, centre.z - p.z, centre.x - p.x, p.z - centre.z][side];
      sides[side].position.push(p.x, p.y, p.z);
      sides[side].uv.push(across / size.x + 0.5, (p.y - box.min.y) / size.y);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(sides.flatMap(s => s.position), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(sides.flatMap(s => s.uv), 2));
  let start = 0;
  sides.forEach((s, i) => { geometry.addGroup(start, s.position.length / 3, i); start += s.position.length / 3; });
  geometry.computeVertexNormals();
  return { geometry, eave: box.min.y };
}

function texture(product: ProductDefinition, config: Configuration, id: string) {
  const canvas = document.createElement('canvas');
  renderSection(canvas, product.sections.find(s => s.id === id)!, config.sections[id]);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function clear(group: THREE.Group) {
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    const m = o.material as THREE.MeshLambertMaterial;
    m.map?.dispose();
    m.dispose();
  });
  group.clear();
}

interface Stage {
  draw: () => void; canvas: HTMLCanvasElement; walls: THREE.Group;
  panels: THREE.MeshLambertMaterial[]; inner: THREE.MeshLambertMaterial[];
  frame: THREE.Mesh[]; eave: number; loaded: boolean;
}
interface Props { product: ProductDefinition; config: Configuration; revision: number }

export default forwardRef<ViewerHandle, Props>(function Viewer3D({ product, config, revision }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useImperativeHandle(ref, () => ({
    snapshot: () => {
      const s = stage.current;
      if (!s?.loaded) return undefined;
      s.draw();
      return s.canvas.toDataURL('image/png');
    },
  }));

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#eef1f4');
    const sun = new THREE.DirectionalLight('#ffffff', 1);
    sun.position.set(6, 12, 9);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b0b0b0', 2.5), sun, new THREE.GridHelper(20, 20, '#aaaaaa', '#cccccc'));
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    camera.position.set(14, 11, 21);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 5, 0);
    controls.maxPolarAngle = Math.PI / 2;
    controls.update();
    const draw = () => renderer.render(scene, camera); // on demand: no idle render loop
    controls.addEventListener('change', draw);
    const observer = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      draw();
    });
    observer.observe(el);
    const walls = new THREE.Group();
    scene.add(walls);
    const current: Stage = { draw, canvas: renderer.domElement, walls, panels: [], inner: [], frame: [], eave: 0, loaded: false };
    stage.current = current;
    let cancelled = false;

    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(MODEL.url, ({ scene: model }) => {
      if (cancelled) return;
      const raw = new THREE.Box3().setFromObject(model);
      model.scale.setScalar(MODEL.width / raw.getSize(new THREE.Vector3()).x);
      model.updateMatrixWorld(true);
      const meshes: THREE.Mesh[] = [];
      model.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
      for (const mesh of meshes) {
        const name = (mesh.material as THREE.Material).name;
        if (name === MODEL.outer) {
          const { geometry, eave } = mapCanopy(mesh);
          current.panels = PANELS.map(() => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
          current.eave = eave;
          scene.add(new THREE.Mesh(geometry, current.panels));
          mesh.visible = false;
        } else if (name === MODEL.inner) {
          const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2 });
          mesh.material = material;
          current.inner.push(material);
        } else current.frame.push(mesh);
      }
      scene.add(model);
      current.loaded = true;
      setStatus('ready');
    }, undefined, () => setStatus('error'));

    return () => {
      cancelled = true;
      observer.disconnect();
      controls.dispose();
      clear(walls);
      renderer.dispose();
      el.replaceChildren();
    };
  }, []);

  useEffect(() => {
    const s = stage.current;
    if (!s?.loaded) return;
    s.panels.forEach((m, i) => {
      m.map?.dispose();
      m.map = texture(product, config, PANELS[i]);
      m.needsUpdate = true;
    });
    s.inner.forEach(m => m.color.set(config.sections.roofFront.color));
    s.frame.forEach(mesh => {
      mesh.visible = config.options.frame !== 'canopy';
      (mesh.material as THREE.MeshStandardMaterial).emissive.set(config.options.frame === 'light' ? '#6b5200' : '#000000');
    });
    clear(s.walls);
    product.sections.filter(d => WALLS[d.id] && d.visible(config.options)).forEach(d => {
      const [x, z, rotY, ratio] = WALLS[d.id];
      const height = s.eave * ratio;
      const double = d.id.startsWith('half') ? config.options.half === 'd' : config.options.walls.startsWith('d');
      const front = new THREE.Mesh(new THREE.PlaneGeometry(MODEL.width, height), new THREE.MeshLambertMaterial({ map: texture(product, config, d.id) }));
      const back = new THREE.Mesh(front.geometry.clone(), new THREE.MeshLambertMaterial(
        double ? { map: texture(product, config, d.id) } : { color: config.sections[d.id].color }));
      back.rotation.y = Math.PI;
      back.position.z = -0.02;
      const wall = new THREE.Group();
      wall.add(front, back);
      wall.position.set((x * MODEL.width) / 2, height / 2, (z * MODEL.width) / 2);
      wall.rotation.y = rotY;
      s.walls.add(wall);
    });
    s.draw();
  }, [product, config, revision, status]);

  return (
    <div className="stage">
      <div className="viewer" ref={host} />
      {status !== 'ready' && <p role="status">{status === 'loading' ? 'Loading 3D model…' : 'The 3D model could not be loaded. Reload the page to try again.'}</p>}
    </div>
  );
});
