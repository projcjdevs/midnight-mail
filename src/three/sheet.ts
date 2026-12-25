import * as THREE from 'three';
export const SHEET_W = 0.44, SHEET_H = 0.3;
/** A paper envelope that can roll itself into a tube. uRoll 0 is flat, 1 is a tight kwitis with about two turns. */
export function makeSheet(front: THREE.Texture, back: THREE.Texture) {
  const geo = new THREE.PlaneGeometry(SHEET_W, SHEET_H, 48, 6), u = { uRoll: { value: 0 }, uHeat: { value: 0 }, uBend: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ map: front, roughness: 0.82, side: THREE.DoubleSide });
  const bend = `
    uniform float uRoll; uniform float uBend;
    vec4 rollAt(vec2 p){ float s=p.x+${(SHEET_W / 2).toFixed(3)}, W=${SHEET_W.toFixed(3)}; float q=uRoll*uRoll*(3.-2.*uRoll); float k=max(q*${((2 * Math.PI * 2.1) / SHEET_W).toFixed(3)}+uBend,.0001); float a=k*s, m=k*W*.5;
      float thin=1.-.1*q*(s/W); vec2 c=vec2(sin(a),1.-cos(a))/k*thin; vec2 mid=mix(vec2(sin(m),1.-cos(m))/k, vec2(0.,1./k), q); vec2 r=c-mid; float t=-m*(1.-q); r=mat2(cos(t),sin(t),-sin(t),cos(t))*r; return vec4(r.x,p.y,-r.y,-(a+t)); }`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uBack: { value: back } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;' + bend)
      .replace('#include <beginnormal_vertex>', 'vec4 rr=rollAt(position.xy); vec3 objectNormal=vec3(-sin(rr.w),0.,cos(rr.w));')
      .replace('#include <begin_vertex>', 'vec3 transformed=rr.xyz; vY=position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBack; uniform float uHeat; varying float vY;')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n vec4 tx=gl_FrontFacing?texture2D(map,vMapUv):texture2D(uBack,vMapUv); diffuseColor*=tx;\n#endif')
      .replace('#include <emissivemap_fragment>', `float e=smoothstep(-.02,-${(SHEET_H / 2).toFixed(3)},vY); totalEmissiveRadiance+=vec3(1.,.42,.1)*uHeat*(pow(e,3.)*7.+.25);`);
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.frustumCulled = false; return { mesh, u, mat };
}
export type Sheet = ReturnType<typeof makeSheet>;
