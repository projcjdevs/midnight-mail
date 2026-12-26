/** Builds many small painted shapes into a few meshes, so a jeepney or a nipa hut costs the phone three drawings instead of a hundred. */
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
type V = [number, number, number]; type Stuff = 'matte' | 'metal' | 'glow';
export interface Put { p?: V; r?: V; s?: V | number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export class Kit {
  private parts: Record<Stuff, THREE.BufferGeometry[]> = { matte: [], metal: [], glow: [] };
  /** `lit`: how much of its own colour a thing keeps in the dark, so it can be made out without another lamp. */
  constructor(private lit = 0.1) {}
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, o: Put = {}, stuff: Stuff = 'matte', bright = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose(); g.deleteAttribute('uv'); const s = o.s ?? 1; M.compose(P.set(...(o.p ?? [0, 0, 0])), Q.setFromEuler(E.set(...(o.r ?? [0, 0, 0]))), typeof s === 'number' ? S.setScalar(s) : S.set(...s)); g.applyMatrix4(M);
    const c = new THREE.Color(color).multiplyScalar(bright), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts[stuff].push(g); return this;
  }
  box(color: THREE.ColorRepresentation, w: number, h: number, d: number, p: V, r?: V, stuff?: Stuff, bright?: number) { return this.add(new THREE.BoxGeometry(w, h, d), color, { p, r }, stuff, bright); }
  rod(color: THREE.ColorRepresentation, a: V, b: V, r = 0.02, r2 = r, stuff?: Stuff, sides = 7) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), sides); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); A.add(B).multiplyScalar(0.5); return this.add(g, color, { p: [A.x, A.y, A.z] }, stuff); }
  ball(color: THREE.ColorRepresentation, r: number, p: V, s: V | number = 1, stuff?: Stuff, bright?: number, rot?: V) { return this.add(new THREE.SphereGeometry(r, 14, 10), color, { p, s, r: rot }, stuff, bright); }
  /** A wire or rope that sags between two points. */
  sag(color: THREE.ColorRepresentation, a: V, b: V, drop: number, r = 0.008) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = A.clone().add(B).multiplyScalar(0.5); m.y -= drop * 2; return this.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, m, B), 18, r, 4), color); }
  bake(o: { shadow?: boolean; receive?: boolean } = {}) {
    const g = new THREE.Group(), lit = { value: this.lit }; for (const k of ['matte', 'metal', 'glow'] as const) { if (!this.parts[k].length) continue; const geo = mergeGeometries(this.parts[k])!; this.parts[k].forEach((x) => x.dispose());
      const m = k === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...(k === 'metal' ? { roughness: 0.34, metalness: 0.85 } : { roughness: 0.82 }) });
      if (k !== 'glow') { m.onBeforeCompile = (s) => { s.uniforms.uLit = lit; s.fragmentShader = `uniform float uLit;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uLit;')}`; }; m.customProgramCacheKey = () => 'kit'; /* one shader for every kit */ }
      const mesh = new THREE.Mesh(geo, m); if (k !== 'glow') { mesh.castShadow = !!o.shadow; mesh.receiveShadow = !!o.receive; } g.add(mesh); } return g;
  }
}
/** Lets go of everything a piece of scenery used. */
export function scrap(o: THREE.Object3D) { o.removeFromParent(); o.traverse((x) => { if (x instanceof THREE.InstancedMesh) x.dispose(); const m = x as THREE.Mesh; m.geometry?.dispose(); for (const t of [m.material ?? []].flat()) { for (const v of Object.values(t)) if (v instanceof THREE.Texture) v.dispose(); t.dispose(); } }); }
