// The 3D universe: a realistic sky, the home globe and one world per domain. Loaded after first paint.
// All names and labels come from src/data/site.ts (passed in as `data`).
import * as THREE from 'three';
import type { SceneData } from '../../data/site';
import type { Hooks } from './index';
import { LAND } from './land';

type V3 = THREE.Vector3;
type Label = { el: HTMLElement; target: THREE.Object3D | V3; stop: number; kind: string; off: [number, number]; left: boolean; shown: boolean; w: number; h: number; alt: number; altA: number; minW: number; r: number; center?: THREE.Object3D; path?: [V3, V3] };
type World = { g: THREE.Group; p: THREE.Mesh; gl: THREE.Sprite; act: number; hide: number; coreR: number; tick: (t: number, dt: number, act: number) => void };

const GOLD = '#E3B866';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// Yields to the browser between build steps so no single task blocks input for long.
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

export async function startScene(stage: HTMLElement, data: SceneData, hooks: Hooks) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const canvas = stage.querySelector<HTMLCanvasElement>('#uni')!;
  const fx = stage.querySelector<HTMLCanvasElement>('#fx')!;
  const fctx = fx.getContext('2d')!;
  const sticky = stage.querySelector<HTMLElement>('#stage-sticky')!;
  const labelsEl = stage.querySelector<HTMLElement>('#labels')!;
  const stops = [...stage.querySelectorAll<HTMLElement>('.stop')];
  const N = stops.length;
  const staticMode = reduce || stage.classList.contains('static');

  // Colours are authored in sRGB and passed straight through, so custom shaders and built-ins match.
  THREE.ColorManagement.enabled = false;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    stage.classList.add('static', 'no-gl');
    return;
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const small = innerWidth < 720;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setClearColor('#0B0B0B', 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 6000);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const C = (h: string | number) => new THREE.Color(h);
  const timeU = { value: 0 };
  const prU = { value: renderer.getPixelRatio() };
  const NEUTRAL = 0xece9e3;
  const hitProxies: THREE.Mesh[] = [];

  /* ---------- Shared pieces ---------- */
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const glow = (scale: number, opacity: number, colour: string | number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: C(colour), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(scale);
    return s;
  };
  const PV = 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
  const PF = 'uniform vec3 uRimCol; uniform vec3 uBase; uniform float uRim; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.2); float l = max(dot(vN, normalize(vec3(-0.55, 0.5, 0.65))), 0.0); vec3 col = uBase * (0.2 + 0.95 * l) + uRimCol * f * 1.25 * uRim; gl_FragColor = vec4(col, 1.0); }';
  const planet = (r: number, rim: string, base: [number, number, number] = [0.15, 0.15, 0.16]) =>
    new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({ uniforms: { uRimCol: { value: C(rim) }, uBase: { value: V(...base) }, uRim: { value: 1 } }, vertexShader: PV, fragmentShader: PF }));
  const moon = (r: number, mat: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
  const circleGeo = (r: number, seg = 160) => { const p: V3[] = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(V(Math.cos(a) * r, 0, Math.sin(a) * r)); } return new THREE.BufferGeometry().setFromPoints(p); };
  const orbit = (r: number, opacity: number, dashed: boolean, colour: string | number = NEUTRAL) => {
    if (dashed) { const l = new THREE.Line(circleGeo(r), new THREE.LineDashedMaterial({ color: C(colour), transparent: true, opacity, dashSize: 1.1, gapSize: 1.3 })); l.computeLineDistances(); return l; }
    return new THREE.Line(circleGeo(r), new THREE.LineBasicMaterial({ color: C(colour), transparent: true, opacity }));
  };
  /* Steady dots (globe land and sea, the research cloud): no twinkle */
  const DOT_V = 'uniform float uPR; uniform float uSize; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, 1.0); gl_PointSize = clamp(uSize * uPR * 240.0 / d, 0.6, 5.0 * uPR); }';
  const DOT_F = 'uniform vec3 uCol; uniform float uAlpha; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5) discard; gl_FragColor = vec4(uCol, smoothstep(0.5, 0.12, r) * uAlpha); }';
  const dots = (positions: Float32Array, colour: string, size: number, alpha: number) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPR: prU, uSize: { value: size }, uAlpha: { value: alpha }, uCol: { value: C(colour) } }, vertexShader: DOT_V, fragmentShader: DOT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  };

  /* ---------- Realistic sky ----------
     Stars sit on a far sphere that follows the camera, so like real stars they show no parallax.
     Brightness follows a magnitude spread (many faint, few bright); colours run from blue-white to orange. */
  const sky = new THREE.Group(); scene.add(sky);
  const SKY_R = 2600;
  const SKY_V = 'attribute float aSize; attribute float aAlpha; attribute vec3 aCol; attribute float aSeed; uniform float uTime; uniform float uPR; varying float vA; varying vec3 vC; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); float sc = 1.0 + 0.07 * sin(uTime * (1.3 + fract(aSeed * 7.1) * 2.0) + aSeed * 6.2831) * step(0.6, aAlpha); gl_PointSize = aSize * uPR; vA = aAlpha * sc; vC = aCol; }';
  const SKY_F = 'varying float vA; varying vec3 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float r2 = dot(c, c) * 4.0; float a = (exp(-r2 * 7.0) + 0.22 * exp(-r2 * 1.8)) * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC, a); }';
  const BV: [number, number, number, number][] = [
    // weight, r, g, b (sRGB colour of a star by type)
    [0.1, 0.66, 0.75, 1.0], [0.16, 0.8, 0.86, 1.0], [0.24, 0.97, 0.97, 1.0], [0.24, 1.0, 0.95, 0.88], [0.16, 1.0, 0.88, 0.74], [0.08, 1.0, 0.79, 0.6], [0.02, 1.0, 0.71, 0.5],
  ];
  const pickColour = () => { let u = Math.random(); for (const [w, r, g, b] of BV) { if ((u -= w) <= 0) return [r, g, b]; } return [1, 1, 1]; };
  // Tilted so the Milky Way crosses the opening view diagonally, through the left side
  const bandN = V(-0.53, 0.75, 0.39).normalize();
  const ax1 = V(1, 0, 0).cross(bandN).normalize();
  const ax2 = bandN.clone().cross(ax1);
  const k = 0.45;
  const sampleMag = (lo: number, hi: number) => { const a = 10 ** (k * lo), b = 10 ** (k * hi); return Math.log10(Math.random() * (b - a) + a) / k; };
  const buildSky = (count: number, band: boolean, magLo: number, magHi: number) => {
    const pos = new Float32Array(count * 3), size = new Float32Array(count), alpha = new Float32Array(count), col = new Float32Array(count * 3), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let d: V3;
      if (band) {
        const a = Math.random() * Math.PI * 2, lat = gauss() * 0.11 * (0.7 + 0.5 * Math.cos(a * 2));
        d = ax1.clone().multiplyScalar(Math.cos(a) * Math.cos(lat)).add(ax2.clone().multiplyScalar(Math.sin(a) * Math.cos(lat))).add(bandN.clone().multiplyScalar(Math.sin(lat)));
      } else {
        const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        d = V(s * Math.cos(th), u, s * Math.sin(th));
      }
      d.multiplyScalar(SKY_R);
      pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
      const m = sampleMag(magLo, magHi), b = 10 ** (-0.4 * (m + 1));
      alpha[i] = clamp(0.07 + 0.93 * b ** 0.28, 0, 1);
      size[i] = 1.1 + 3.4 * b ** 0.45;
      const [r, g, bl] = pickColour(), sat = 0.35 + 0.65 * b ** 0.2;
      col[i * 3] = 1 + (r - 1) * sat; col[i * 3 + 1] = 1 + (g - 1) * sat; col[i * 3 + 2] = 1 + (bl - 1) * sat;
      seed[i] = Math.random() * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uTime: timeU, uPR: prU }, vertexShader: SKY_V, fragmentShader: SKY_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.renderOrder = -2; sky.add(pts);
  };
  buildSky(small ? 2000 : 8500, false, -1.2, 6.8);
  await pause();
  buildSky(small ? 2400 : 10000, true, 4.2, 8);
  await pause();
  // The Milky Way's faint glow: soft, low-opacity clouds along the band
  for (let i = 0; i < (small ? 36 : 70); i++) {
    const a = Math.random() * Math.PI * 2, lat = gauss() * 0.06;
    const d = ax1.clone().multiplyScalar(Math.cos(a) * Math.cos(lat)).add(ax2.clone().multiplyScalar(Math.sin(a) * Math.cos(lat))).add(bandN.clone().multiplyScalar(Math.sin(lat))).multiplyScalar(SKY_R * 0.98);
    const s = glow(380 + Math.random() * 560, 0.03 + Math.random() * 0.035, Math.random() < 0.5 ? '#D9E2FF' : '#FFE9D2');
    s.position.copy(d); s.renderOrder = -3; sky.add(s);
  }
  // Faint nebulae, placed mostly on the left of the opening view where the text sits
  // Two small distant galaxies on the left: a soft oval disk with a brighter core
  ([[V(-0.77, 0.06, -0.63), 0.5, 1], [V(-0.79, -0.24, -0.6), -0.3, 0.75]] as [V3, number, number][]).forEach(([dir, rot, k]) => {
    const pos = dir.normalize().multiplyScalar(SKY_R * 0.95);
    const disk = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: C('#F2E6D6'), transparent: true, opacity: 0.4 * k, depthWrite: false, blending: THREE.AdditiveBlending, rotation: rot }));
    disk.scale.set(380 * k, 115 * k, 1); disk.position.copy(pos); disk.renderOrder = -3; sky.add(disk);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: C('#9FB4E0'), transparent: true, opacity: 0.12 * k, depthWrite: false, blending: THREE.AdditiveBlending, rotation: rot }));
    halo.scale.set(620 * k, 220 * k, 1); halo.position.copy(pos); halo.renderOrder = -3; sky.add(halo);
    const core = glow(60 * k, 0.6 * k, '#FFF1DC'); core.position.copy(pos); core.renderOrder = -3; sky.add(core);
  });
  ([[V(-0.5, 0.14, -0.86), '#3E6AA8', 1500, 0.16], [V(-0.62, -0.24, -0.75), '#A8744A', 1200, 0.1], [V(-0.3, 0.36, -0.88), '#5A78B0', 1100, 0.08], [V(-0.72, 0.3, -0.62), '#6A5A9C', 1000, 0.06], [V(0.7, -0.45, -0.55), '#4A6E9E', 900, 0.05]] as [V3, string, number, number][]).forEach(([dir, c, s, o]) => {
    const n = glow(s, o, c); n.position.copy(dir.normalize().multiplyScalar(SKY_R * 0.96)); n.renderOrder = -3; sky.add(n);
  });
  // A sparse near layer gives depth when flying or moving the mouse
  const NEAR = small ? 700 : 1500, np = new Float32Array(NEAR * 3);
  for (let i = 0; i < NEAR; i++) { np[i * 3] = (Math.random() - 0.5) * 1400; np[i * 3 + 1] = (Math.random() - 0.5) * 900; np[i * 3 + 2] = 450 - Math.random() * 1800; }
  scene.add(dots(np, '#F2F0EA', 0.9, 0.55));

  /* ---------- Labels: HTML text projected from 3D positions ---------- */
  const labels: Label[] = [];
  // `center` is the world a moon label belongs to: the label goes on the side facing away from it, clear of its rings
  const addLabel = (target: THREE.Object3D | V3, html: string, stop: number, kind = 'detail', off: [number, number] = [14, -10], colour?: string, left = false, minW = 0, center?: THREE.Object3D) => {
    const el = document.createElement('span'); el.className = `ul ${kind}`; el.innerHTML = html;
    if (colour) el.style.setProperty('--d', colour);
    labelsEl.appendChild(el);
    // World radius of what the label names, so the label can sit outside it at any distance
    let r = 0;
    const t = target as THREE.Mesh & THREE.Sprite;
    if (t.isMesh && t.geometry) { t.geometry.computeBoundingSphere(); r = (t.geometry.boundingSphere?.radius ?? 0) * Math.max(t.scale.x, t.scale.y, t.scale.z); }
    else if (t.isSprite) r = t.scale.x * 0.22;
    labels.push({ el, target, stop, kind, off, left, shown: false, w: 0, h: 0, alt: 0, altA: 0, minW, r, center });
  };
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const lbl = (name: string, sub?: string) => `<b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;

  await pause();
  /* ---------- Home globe ---------- */
  const GR = 32, SEA = '#4EA8F5', DEG = Math.PI / 180;
  const bits = Uint8Array.from(atob(LAND), (ch) => ch.charCodeAt(0));
  const isLand = (lat: number, lon: number) => { const i = clamp(Math.floor(90 - lat), 0, 179) * 360 + clamp(Math.floor(lon + 180), 0, 359); return (bits[i >> 3] >> (7 - (i & 7))) & 1; };
  const ll = (lat: number, lon: number, r: number) => { const ph = (90 - lat) * DEG, th = (lon + 180) * DEG; return V(-r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)); };
  const globeTilt = new THREE.Group(); globeTilt.rotation.x = 0.32; scene.add(globeTilt);
  const globe = new THREE.Group(); globe.rotation.y = -0.87; globeTilt.add(globe);
  const globeBody = planet(GR * 0.985, SEA, [0.03, 0.08, 0.17]); globe.add(globeBody);
  const AF = 'uniform vec3 uCol; varying vec3 vN; varying vec3 vV; void main(){ float d = dot(vN, vV); float i = pow(clamp(-d * 1.9, 0.0, 1.0), 1.6) * 0.8; gl_FragColor = vec4(uCol, i); }';
  globeTilt.add(new THREE.Mesh(new THREE.SphereGeometry(GR * 1.14, 48, 32), new THREE.ShaderMaterial({ uniforms: { uCol: { value: C(SEA) } }, vertexShader: PV, fragmentShader: AF, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  await pause();
  const GN = small ? 8000 : 18000, landPts: number[] = [], seaPts: number[] = [];
  for (let i = 0; i < GN; i++) {
    const y = 1 - ((i + 0.5) / GN) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.399963;
    const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
    const lat = Math.asin(y) / DEG; let lon = Math.atan2(z, -x) / DEG - 180; if (lon < -180) lon += 360;
    if (isLand(lat, lon)) landPts.push(x * GR, y * GR, z * GR); else if (i % 3 === 0) seaPts.push(x * GR, y * GR, z * GR);
  }
  globe.add(dots(new Float32Array(landPts), GOLD, 0.75, 0.95));
  globe.add(dots(new Float32Array(seaPts), SEA, 0.5, 0.3));
  const pin = (lat: number, lon: number, colour: string, scale: number) => { const o = new THREE.Object3D(); o.position.copy(ll(lat, lon, GR * 1.01)); globe.add(o); o.add(glow(scale, 1, colour)); return o; };
  const homeP = ll(data.home.lat, data.home.lon, GR * 1.01);
  addLabel(pin(data.home.lat, data.home.lon, '#B8262B', 5), lbl(data.home.name, data.home.sub), 0, 'pin', [12, -30]);
  const ARC_V = 'varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const ARC_F = 'uniform vec3 uCol; uniform float uTime; uniform float uOff; varying float vU; void main(){ float head = fract(uTime * 0.22 + uOff); float d = vU - head; float trail = smoothstep(-0.3, 0.0, d) * (1.0 - smoothstep(0.0, 0.015, d)); gl_FragColor = vec4(uCol, 0.18 + 0.95 * trail); }';
  data.places.forEach((p, k) => {
    const end = ll(p.lat, p.lon, GR * 1.01);
    if (p.arc) {
      const ang = homeP.angleTo(end);
      const mid = homeP.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(GR * (1.08 + ang * 0.28));
      const m = new THREE.ShaderMaterial({ uniforms: { uCol: { value: C(p.colour) }, uTime: timeU, uOff: { value: k * 0.19 } }, vertexShader: ARC_V, fragmentShader: ARC_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      globe.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(homeP, mid, end), 64, 0.22, 6, false), m));
    }
    // On narrow screens only the home label shows; the other pins stay as lights
    addLabel(pin(p.lat, p.lon, p.colour, 3.4), lbl(p.name, p.sub), 0, 'pin', p.left ? [12, -6] : [12, k === 0 ? 4 : -10], p.colour, p.left, 600);
  });
  addLabel(globeTilt, lbl('Home', 'Ontario, Canada'), 0, 'sys', [GR * 1.1 + 12, -18], SEA);
  const gHit = new THREE.Mesh(new THREE.SphereGeometry(GR, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
  gHit.userData = { stop: 0, planet: globeBody }; globeTilt.add(gHit); hitProxies.push(gHit);
  let globeVel = 0;

  await pause();
  /* ---------- Worlds ---------- */
  // Close together, so each trip between worlds is short
  const WP = [V(70, 0, -120), V(-70, 8, -220), V(60, -4, -320), V(-65, 6, -420), V(45, 0, -520), V(-60, 4, -620)];
  const worlds: World[] = [];
  const makeWorld = (i: number, radius: number) => {
    const d = data.worlds[i];
    const g = new THREE.Group(); g.position.copy(WP[i]); scene.add(g);
    const p = planet(radius, d.colour); g.add(p);
    const gl = glow(radius * 5.5, 0.4, d.colour); g.add(gl);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(radius + 10, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData = { stop: i + 1, planet: p }; g.add(hit); hitProxies.push(hit);
    addLabel(g, lbl(d.name, d.sub), i + 1, 'sys', [radius * 1.3 + 12, -18], d.colour);
    const moonMat = new THREE.MeshBasicMaterial({ color: C('#BDB9B2').lerp(C(d.colour), 0.45) });
    const w: World = { g, p, gl, act: 0, hide: 0, coreR: radius * 1.3, tick: () => {} };
    worlds.push(w);
    return { w, d, moonMat };
  };
  const ringOf = (parent: THREE.Object3D, items: { name: string; sub?: string; big?: boolean }[], r: number, stop: number, mat: THREE.Material, phase = 0, size = 1.1, labelled = true) =>
    items.forEach((it, k) => {
      const m = moon(it.big ? size * 1.45 : size, mat);
      const a = (k / items.length) * Math.PI * 2 + phase;
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); parent.add(m);
      if (labelled) addLabel(m, lbl(it.name, it.sub), stop, 'detail', [14, -10], undefined, false, 0, parent.parent ?? parent);
    });

  // Fitness: activity rings that close as you arrive
  (() => {
    const { w, d, moonMat } = makeWorld(0, 6);
    w.coreR = 15.2; // the activity rings: moon labels stay off them
    const RV = 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    const RF = 'uniform vec3 uCol; uniform float uFill; varying vec3 vP; void main(){ float a = atan(vP.y, vP.x); float t = fract((1.5707963 - a) / 6.2831853); if (t > uFill) discard; gl_FragColor = vec4(uCol, 1.0); }';
    const rings = ([[10, d.colour, 0.86], [12.2, GOLD, 0.72], [14.4, '#8F8B85', 0.58]] as [number, string, number][]).map(([r, col, target]) => {
      const track = new THREE.Mesh(new THREE.TorusGeometry(r, 0.62, 12, 140), new THREE.MeshBasicMaterial({ color: 0x262626 }));
      const mat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: C(col) }, uFill: { value: 0.1 } }, vertexShader: RV, fragmentShader: RF });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.62, 12, 140), mat);
      arc.position.z = 0.05; w.g.add(track); w.g.add(arc);
      return { mat, target };
    });
    const orb = new THREE.Group(); orb.rotation.x = 0.35; w.g.add(orb); orb.add(orbit(20, 0.18, false, d.colour));
    ringOf(orb, d.moons, 20, 1, moonMat);
    w.tick = (t, _dt, act) => { rings.forEach((r) => { r.mat.uniforms.uFill.value = r.target * (0.12 + 0.88 * smooth(act)); }); orb.rotation.y = t * 0.08; };
  })();

  await pause();
  // Health: Charti and the health preprints, with a heartbeat glow
  (() => {
    const { w, d, moonMat } = makeWorld(1, 6.5);
    const orb = new THREE.Group(); orb.rotation.x = 0.42; orb.rotation.z = -0.12; w.g.add(orb); orb.add(orbit(17, 0.18, false, d.colour));
    ringOf(orb, d.moons, 17, 2, moonMat, 0.4, 1);
    const base = 6.5 * 5.5;
    w.tick = (t, _dt, act) => {
      const ph = t % 1.15;
      const beat = Math.exp(-((ph - 0.12) ** 2) * 420) + 0.65 * Math.exp(-((ph - 0.34) ** 2) * 420);
      w.gl.scale.setScalar(base * (1 + 0.28 * beat * (0.35 + 0.65 * act)));
      (w.gl.material as THREE.SpriteMaterial).opacity = 0.4 + 0.3 * beat * act;
      orb.rotation.y = t * 0.06;
    };
  })();

  await pause();
  // LLMs: Charti's pipeline as a ring with tokens flowing through its steps
  (() => {
    const { w, d, moonMat } = makeWorld(2, 4);
    const pipe = new THREE.Group(); pipe.rotation.x = 1.08; w.g.add(pipe);
    pipe.add(orbit(14, 0.3, false, d.colour));
    const steps = 'steps' in d ? (d.steps as string[]) : [];
    steps.forEach((n, k) => { const a = -Math.PI / 2 + (k * Math.PI * 2) / steps.length; const m = moon(1.25, moonMat); m.position.set(Math.cos(a) * 14, 0, Math.sin(a) * 14); pipe.add(m); addLabel(m, `<small>Step ${k + 1}</small><b>${esc(n)}</b>`, 3, 'detail', [14, -10], undefined, false, 0, w.g); });
    const TN = 42, tp = new Float32Array(TN * 3);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
    const tm = new THREE.PointsMaterial({ size: 1.6, map: glowTex, color: C(d.colour), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    pipe.add(new THREE.Points(tg, tm));
    // The outer ring holds still, with its moons upper right and lower left, clear of the step labels
    const outer = new THREE.Group(); outer.rotation.x = 0.6; w.g.add(outer); outer.add(orbit(22, 0.18, true, d.colour));
    ringOf(outer, d.moons, 22, 3, moonMat, -0.75);
    w.tick = (t, _dt, act) => {
      const speed = 0.35 + 0.5 * act;
      for (let i = 0; i < TN; i++) { const a = -Math.PI / 2 + t * speed - i * 0.045 - Math.floor(i / 7) * 0.5; tp[i * 3] = Math.cos(a) * 14; tp[i * 3 + 1] = 0; tp[i * 3 + 2] = Math.sin(a) * 14; }
      tg.attributes.position.needsUpdate = true;
      tm.opacity = 0.4 + 0.6 * act;
    };
  })();

  await pause();
  // Robotics: the Robot Trust studies around a silver gimbal
  (() => {
    const { w, d, moonMat } = makeWorld(3, 5.5);
    const gm = new THREE.MeshBasicMaterial({ color: C(d.colour), transparent: true, opacity: 0.6 });
    const g1 = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.14, 8, 120), gm);
    const g2 = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.14, 8, 120), gm);
    w.g.add(g1); w.g.add(g2);
    const orb = new THREE.Group(); orb.rotation.x = 0.32; w.g.add(orb); orb.add(orbit(19, 0.18, false, d.colour));
    ringOf(orb, d.moons, 19, 4, moonMat, 0.8, 1);
    w.tick = (t) => { g1.rotation.x = t * 0.35; g1.rotation.y = 0.6; g2.rotation.y = t * 0.28; g2.rotation.x = 1.2 + Math.sin(t * 0.4) * 0.3; orb.rotation.y = t * 0.06; };
  })();

  await pause();
  // Research interests: the Scholar interests in an uncertainty cloud
  (() => {
    const { w, d } = makeWorld(4, 3);
    const NN = small ? 700 : 1500, cp = new Float32Array(NN * 3);
    for (let i = 0; i < NN; i++) { cp[i * 3] = gauss() * 9; cp[i * 3 + 1] = gauss() * 6; cp[i * 3 + 2] = gauss() * 8; }
    const neb = dots(cp, d.colour, 0.5, 0.55); w.g.add(neb);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(15, 1), new THREE.MeshBasicMaterial({ color: C('#C3CAD3'), wireframe: true, transparent: true, opacity: 0.12 }));
    w.g.add(shell);
    const spots = [V(0, 9, 2), V(10, 3, -2), V(6, -7, 3), V(-8, -6, 2), V(-11, 3, -1)];
    d.moons.forEach((m, k) => { const sg = glow(3.4, 0.95, d.colour); sg.position.copy(spots[k % spots.length]); w.g.add(sg); addLabel(sg, lbl(m.name), 5, 'detail', [14, -10], undefined, false, 0, w.g); });
    w.tick = (t, _dt, act) => { shell.scale.setScalar(1 + 0.04 * Math.sin(t * 0.9)); shell.rotation.y = t * 0.05; neb.rotation.y = -t * 0.03; (shell.material as THREE.MeshBasicMaterial).opacity = 0.07 + 0.12 * act; };
  })();

  await pause();
  // RedWEYL: the studio, its products and lab ideas
  (() => {
    const { w, d, moonMat } = makeWorld(5, 5.5);
    const inner = new THREE.Group(); inner.rotation.x = 0.4; w.g.add(inner); inner.add(orbit(13, 0.25, false, d.colour));
    ringOf(inner, d.moons, 13, 6, moonMat, 0.3);
    const lab = new THREE.Group(); lab.rotation.x = 0.15; lab.rotation.z = 0.2; w.g.add(lab); lab.add(orbit(23, 0.18, true, d.colour));
    const ideas = 'lab' in d ? (d.lab as string[]).map((name) => ({ name, sub: 'lab idea' })) : [];
    // Lab ideas are listed in the panel, so their moons stay unlabelled to keep the view clear
    ringOf(lab, ideas, 23, 6, moonMat, 1, 0.6, false);
    w.tick = (t) => { inner.rotation.y = t * 0.09; lab.rotation.y = -t * 0.04; };
  })();

  await pause();
  /* ---------- Bridges: work that spans two domains ---------- */
  const bridges: THREE.LineBasicMaterial[] = [];
  data.bridges.forEach((b) => {
    const geo = new THREE.BufferGeometry().setFromPoints([WP[b.from], WP[b.to]]);
    const ca = C(data.worlds[b.from].colour), cb = C(data.worlds[b.to].colour);
    geo.setAttribute('color', new THREE.Float32BufferAttribute([ca.r, ca.g, ca.b, cb.r, cb.g, cb.b], 3));
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.05 });
    scene.add(new THREE.Line(geo, m)); bridges.push(m);
    addLabel(WP[b.from].clone().lerp(WP[b.to], 0.5), lbl(b.name, b.sub), N - 1, 'bridge', [8, -8]);
    labels[labels.length - 1].path = [WP[b.from], WP[b.to]];
  });

  /* ---------- Camera path ----------
     The camera never turns between stops: it keeps one viewing direction and glides sideways and forward,
     which is much easier on the eyes than swinging round. Only the last step tilts gently to show the whole map. */
  const FWD = V(0, -6, -58).normalize();
  let camPts: V3[] = [], finalDir = FWD.clone(), viewDist = 58, curve: THREE.CatmullRomCurve3 | null = null, wideLayout: boolean | null = null;
  const buildPath = (wide: boolean) => {
    if (wide === wideLayout) return;
    wideLayout = wide;
    viewDist = wide ? 58 : 110;
    const back = (d: number) => FWD.clone().multiplyScalar(-d);
    camPts = [back(wide ? 118 : 292)];
    WP.forEach((p) => camPts.push(p.clone().add(back(viewDist))));
    const endCam = wide ? V(0, 225, 175) : V(0, 150, 225), endLook = wide ? V(0, 0, -175) : V(0, 0, -300);
    camPts.push(endCam);
    finalDir = endLook.clone().sub(endCam).normalize();
    curve = new THREE.CatmullRomCurve3(camPts, false, 'centripetal');
  };

  let W = 1, H = 1;
  /* ---------- Domain tint: faint glows fixed to the view, coloured by the stop you are at ----------
     One full-screen pass draws all three soft glows behind the scene, so the colour fade is nearly free.
     (A CSS overlay repainted the whole page each frame; separate sprites blended almost three screens.) */
  const tints = stops.map((s) => C(s.dataset.tint || SEA));
  // [x, y] centre as a fraction of the screen, [w, h] size as a fraction of the screen, opacity
  const TINT_WIDE = [[0.72, 0.5, 1.05, 1.25, 0.17], [0.1, 0.9, 0.9, 1.0, 0.1], [0.22, 0.06, 0.75, 0.75, 0.07]];
  const TINT_NARROW = [[0.5, 0.25, 1.5, 0.75, 0.17], [0.12, 0.95, 1.2, 0.7, 0.1], [0.9, 0.62, 1.0, 0.6, 0.06]];
  const tintU = {
    uTint: { value: C(SEA) }, uRes: { value: new THREE.Vector2(1, 1) },
    uC: { value: [0, 1, 2].map(() => new THREE.Vector2()) }, uR: { value: [0, 1, 2].map(() => new THREE.Vector2(1, 1)) }, uO: { value: [0, 0, 0] },
  };
  const tintCol = tintU.uTint.value;
  const TINT_V = 'void main(){ gl_Position = vec4(position.xy, 0.9999, 1.0); }';
  // Falloff close to the glow texture's; a touch of noise stops banding in the dark gradient
  const TINT_F = 'uniform vec3 uTint; uniform vec2 uRes; uniform vec2 uC[3]; uniform vec2 uR[3]; uniform float uO[3]; void main(){ vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y); float a = 0.0; for (int i = 0; i < 3; i++) { float f = 1.0 - min(length((uv - uC[i]) / uR[i]), 1.0); a += uO[i] * f * f * (0.55 + 0.45 * f); } a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(uTint, max(a, 0.0)); }';
  const tintMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: tintU, vertexShader: TINT_V, fragmentShader: TINT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  tintMesh.frustumCulled = false; tintMesh.renderOrder = -10; scene.add(tintMesh);
  const placeTint = (wide: boolean) => {
    renderer.getDrawingBufferSize(tintU.uRes.value);
    (wide ? TINT_WIDE : TINT_NARROW).forEach(([x, y, w, h, o], i) => { tintU.uC.value[i].set(x, y); tintU.uR.value[i].set(w / 2, h / 2); tintU.uO.value[i] = o; });
  };

  /* ---------- Travel ----------
     targetP follows the scroll. goalOf() slows the camera near each stop so it settles there (a tiny flat zone
     absorbs scroll jitter, but the first wheel tick still moves it), then a critically damped spring with a speed
     limit carries the camera (curP) smoothly towards it. Shaping before the spring, not after, means passing
     several stops in one go never stutters. */
  const DWELL = 0.04, EASE = 0.6, SPRING = 6.5, VMAX = 3, AMAX = 9;
  // hold[k]: the share of segment k, right after stop k, spent scrolling a tall section's text (see Reading area)
  const over = stops.map(() => 0), hold = stops.map(() => 0);
  const goalOf = (p: number) => {
    const k = Math.min(N - 2, Math.floor(p)), h = hold[k];
    const v = Math.max(0, p - k - h) / (1 - h), u = clamp((v - DWELL) / (1 - 2 * DWELL), 0, 1);
    return k + u + (smooth(u) - u) * EASE;
  };
  let curP = 0, curV = 0, targetP = 0, goal = 0, t = 0, activeStop = 0, shownStop = -2;
  let hovered: THREE.Object3D | null = null, wantPick = false;
  let panelBox: { l: number; t: number; r: number; b: number } | null = null;
  let dragging = false, lastX = 0, lastY = 0, moved = 0, orbitYaw = 0, orbitPitch = 0;
  const look = V(0, 0, 0), par = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
  const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), tmp3 = V(0, 0, 0), off = V(0, 0, 0), dirNow = V(0, 0, -1), sph = new THREE.Spherical();

  const inners = stops.map((s) => s.querySelector<HTMLElement>('.stop-inner')!);
  const measurePanel = () => {
    const s = staticMode ? stops[0] : stops.find((x) => x.classList.contains('on'));
    if (!s) { panelBox = null; return; }
    // A tall section moves inside its clipped area, so the area is what labels must avoid
    const c = canvas.getBoundingClientRect(), r = (s.classList.contains('tall') ? s : inners[stops.indexOf(s)]).getBoundingClientRect();
    panelBox = { l: r.left - c.left - 12, t: r.top - c.top - 18, r: r.right - c.left + 12, b: r.bottom - c.top + 12 };
  };

  /* ---------- Reading area ----------
     A section's text must fit between the top nav and the bottom of the stage. One that is taller is clipped to
     that area, and the first stretch of scroll after its stop moves the text up while the camera holds still
     (hold[] in goalOf). Segments grow when needed so the text never moves faster than the scroll. */
  const navEl = sticky.querySelector<HTMLElement>('.nav');
  const sideNav = sticky.querySelector<HTMLElement>('.stops');
  const probe = document.createElement('div'); probe.className = 'seg-probe'; probe.setAttribute('aria-hidden', 'true'); stage.appendChild(probe);
  // The iPhone home-indicator strip is part of the page here (viewport-fit=cover); text stays above it
  const safeProbe = document.createElement('div'); safeProbe.className = 'seg-probe'; safeProbe.style.height = 'env(safe-area-inset-bottom, 0px)'; stage.appendChild(safeProbe);
  let segPx = innerHeight * 0.85, extraPx = 0, navBoxes: number[] = [];
  let offStop = -1, offNow = 0, offWant = 0, fadeT = '', fadeB = '';
  const layoutPanels = () => {
    if (staticMode) return;
    const sr = sticky.getBoundingClientRect(), SH = sticky.clientHeight, wide = innerWidth >= 880;
    // Labels keep clear of the whole top nav (it wraps onto two lines on phones) and of the side nav
    navBoxes = [];
    const box = (el: Element) => { const b = el.getBoundingClientRect(); if (b.width) navBoxes.push(b.left - sr.left, b.top - sr.top, b.right - sr.left, b.bottom - sr.top); };
    if (navEl) box(navEl);
    if (sideNav) box(sideNav);
    const navB = navEl ? navEl.getBoundingClientRect().bottom - sr.top : 64;
    const top = Math.round(navB + (wide ? 14 : 8)), bottom = wide ? 24 : 28, avail = SH - top - bottom - safeProbe.offsetHeight;
    let need = 0;
    stops.forEach((s, i) => {
      const h = inners[i].offsetHeight, x = Math.max(0, Math.ceil(h - avail));
      over[i] = x;
      if (i < N - 1) need = Math.max(need, x);
      s.classList.toggle('tall', x > 0);
      // Wide screens centre a section on the stage; one that fits but would reach under the nav when centred
      // starts just below the nav instead
      s.classList.toggle('topped', !x && wide && (SH - h) / 2 < top);
      s.style.setProperty('--pt', `${top}px`); s.style.setProperty('--pb', `${bottom}px`);
      if (!x) inners[i].style.transform = '';
    });
    // At most 60% of a segment goes to reading; past that, segments get longer
    stage.style.setProperty('--segmin', `${Math.ceil(need / 0.6)}px`);
    stage.style.setProperty('--extra', `${over[N - 1]}px`);
    segPx = probe.offsetHeight || innerHeight * 0.85;
    extraPx = over[N - 1];
    stops.forEach((_, i) => { hold[i] = i < N - 1 ? over[i] / segPx : 0; });
    stage.dataset.seg = String(segPx);
    offStop = -1;
  };
  // Where the text of tall section i should sit for scroll position p (0 = top of its text showing)
  const offFor = (i: number, p: number) => {
    if (!over[i]) return 0;
    const f = i < N - 1 ? (hold[i] ? (p - i) / hold[i] : 0) : (extraPx ? ((p - i) * segPx) / extraPx : 0);
    return -over[i] * clamp(f, 0, 1);
  };
  const applyOffset = (dt: number) => {
    const a = activeStop;
    if (a < 0 || !over[a]) { offWant = offNow; return; }
    offWant = offFor(a, targetP);
    const fresh = a !== offStop;
    if (fresh) { offStop = a; offNow = offWant; } else offNow += (offWant - offNow) * Math.min(1, dt * 16);
    if (Math.abs(offWant - offNow) < 0.3) offNow = offWant;
    inners[a].style.transform = `translateY(${offNow.toFixed(1)}px)`;
    // Fade an edge only where more text continues past it
    const ft = offNow < -2 ? '18px' : '0px', fb = offNow > -over[a] + 2 ? '22px' : '0px';
    if (fresh || ft !== fadeT || fb !== fadeB) { stops[a].style.setProperty('--ft', ft); stops[a].style.setProperty('--fb', fb); fadeT = ft; fadeB = fb; }
  };
  // Keyboard: tabbing to a link in the clipped part scrolls the page until that link is in view
  stops.forEach((s, i) => s.addEventListener('focusin', (e) => {
    if (!over[i] || staticMode) return;
    const el = e.target as HTMLElement, inner = inners[i];
    const relTop = el.getBoundingClientRect().top - inner.getBoundingClientRect().top;
    const relBottom = el.getBoundingClientRect().bottom - inner.getBoundingClientRect().top;
    const cur = -offFor(i, targetP), area = s.clientHeight;
    if (relTop >= cur + 4 && relBottom <= cur + area - 4) return;
    const want = clamp(relBottom - area + 16, 0, over[i]);
    const f = want / over[i], p = i < N - 1 ? i + f * hold[i] : i + (f * extraPx) / segPx;
    scrollTo({ top: stage.getBoundingClientRect().top + scrollY + p * segPx + 1, behavior: 'auto' });
  }));
  const resize = () => {
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const wide = innerWidth >= 880;
    if (wide) camera.setViewOffset(W, H, -W * 0.23, 0, W, H);
    else camera.setViewOffset(W, H, 0, H * 0.25, W, H);
    camera.updateProjectionMatrix();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildPath(wide);
    placeTint(wide);
    layoutPanels();
    measurePanel();
  };

  // Labels are placed in the order they were made, so a world's name comes before its moons and the home pin
  // before other pins. Each label tries its usual side, then the other side, then a line lower or higher, and
  // keeps last frame's choice while it still fits so labels do not hop. Only a label with no free spot fades out.
  const placed: number[] = [];
  // Spots to try: usual side, other side, a line lower/higher; map labels (world names, bridges) also try two lines away
  const CX = [0, 1, 0, 0, 1, 1, 0, 0, 1, 1], CY = [0, 0, 1, -1, 1, -1, 2, -2, 2, -2];
  let focalPx = 1;
  let core: [number, number, number] | null = null, planetCore: [number, number, number] | null = null;
  const boxHitsCircle = (l: number, t: number, r: number, b: number, c: [number, number, number]) => {
    const dx = c[0] - clamp(c[0], l, r), dy = c[1] - clamp(c[1], t, b);
    return dx * dx + dy * dy < c[2] * c[2];
  };
  const placeLabels = () => {
    const overview = activeStop === N - 1 || activeStop === -1;
    focalPx = H / 2 / Math.tan(((camera.fov * Math.PI) / 180) / 2);
    core = null; planetCore = null;
    const aw = activeStop >= 1 && activeStop <= N - 2 ? worlds[activeStop - 1] : undefined;
    if (aw) {
      aw.g.getWorldPosition(tmp3);
      const d = Math.max(0.001, tmp3.distanceTo(camera.position));
      tmp3.project(camera);
      if (tmp3.z < 1) {
        const sx = (tmp3.x * 0.5 + 0.5) * W, sy = (-tmp3.y * 0.5 + 0.5) * H;
        core = [sx, sy, (aw.coreR * focalPx) / d + 4];
        planetCore = [sx, sy, ((aw.p.geometry.boundingSphere?.radius ?? 5) * 1.08 * focalPx) / d + 2];
      }
    }
    const edge = W - (W >= 880 ? 110 : 40);
    placed.length = 0;
    for (const v of navBoxes) placed.push(v);
    for (const L of labels) {
      if ((L.target as THREE.Object3D).isObject3D) (L.target as THREE.Object3D).getWorldPosition(tmp); else tmp.copy(L.target as V3);
      const dist = Math.max(0.001, tmp.distanceTo(camera.position));
      let facing = true;
      if (L.kind === 'pin') { tmp2.subVectors(tmp, globeTilt.position).normalize(); tmp3.subVectors(camera.position, tmp).normalize(); facing = tmp2.dot(tmp3) > 0.2; }
      tmp.project(camera);
      let op = 0;
      if (facing && W >= L.minW && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05) {
        if (L.kind === 'sys') op = overview ? (activeStop === -1 ? 0.55 : 0.95) : 0;
        else op = activeStop === L.stop ? 1 : 0;
      }
      let x = 0, y = 0;
      if (op > 0) {
        if (!L.w) L.w = L.el.offsetWidth || 120;
        if (!L.h) L.h = L.el.offsetHeight || 30;
        const ax0 = (tmp.x * 0.5 + 0.5) * W, ay0 = (-tmp.y * 0.5 + 0.5) * H + L.off[1];
        // Clear of the moon itself: its radius on screen plus a margin
        const gap = Math.max(L.off[0], L.r ? (L.r * focalPx) / dist + 8 : 0);
        // A bridge label may sit anywhere along its line, not only at the midpoint: more room on small screens
        const anchors: number[] = [ax0, ay0];
        if (L.path) {
          for (const f of [0.36, 0.64, 0.22, 0.78]) {
            tmp2.copy(L.path[0]).lerp(L.path[1], f).project(camera);
            if (tmp2.z < 1) anchors.push((tmp2.x * 0.5 + 0.5) * W, (-tmp2.y * 0.5 + 0.5) * H + L.off[1]);
          }
        }
        const tries = L.kind === 'bridge' || L.kind === 'sys' ? 10 : 6;
        // Globe pins sit close together (Thunder Bay, Ontario, Montreal): give their labels more air
        const padX = L.kind === 'pin' ? 16 : 6, padY = L.kind === 'pin' ? 9 : 3;
        let found = -1, firstX = 0;
        const na = anchors.length / 2;
        for (let m = 0; m < na && found < 0; m++) {
          const a = m === 0 ? L.altA : m <= L.altA ? m - 1 : m;
          if (a >= na) continue;
          const ax = anchors[a * 2], ay = anchors[a * 2 + 1];
          const right = ax + gap, left = ax - gap - L.w;
          // Moons: put the label on the side away from their world, so it never lies across the rings
          let outwardLeft = L.left;
          if (L.center) { L.center.getWorldPosition(tmp2).project(camera); outwardLeft = ax < (tmp2.x * 0.5 + 0.5) * W; }
          const first = outwardLeft || right + L.w > edge ? left : right, second = first === right ? left : right;
          if (m === 0) firstX = first;
          // Moons: outward side, then centred above or below the moon, then a line off, and the inward side last
          const cands: number[] = [];
          if (L.r) {
            const pxR = (L.r * focalPx) / dist, cxC = ax - L.w / 2, ayRaw = ay - L.off[1];
            const out = outwardLeft ? left : right, inw = outwardLeft ? right : left;
            cands.push(out, ay, cxC, ayRaw - pxR - L.h - 3, cxC, ayRaw + pxR + 3, out, ay + L.h + 4, out, ay - L.h - 4, inw, ay, inw, ay + L.h + 4, inw, ay - L.h - 4);
            if (L.kind === 'pin') cands.push(out, ay + 2 * (L.h + 6), out, ay - 2 * (L.h + 6), inw, ay + 2 * (L.h + 6), inw, ay - 2 * (L.h + 6));
          } else {
            for (let j = 0; j < tries; j++) cands.push(CX[j] ? second : first, ay + CY[j] * (L.h + 4));
          }
          const nc = cands.length / 2;
          for (let pass = 0; pass < 2 && found < 0; pass++) {
          const avoid = pass === 0 ? core : planetCore;
          for (let n = 0; n < nc && found < 0; n++) {
            const j = n === 0 ? Math.min(L.alt, nc - 1) : n <= L.alt ? n - 1 : n;
            const cx = cands[j * 2], cy = cands[j * 2 + 1], r = cx + L.w, b = cy + L.h;
            // A label reaching right of its anchor stays clear of the side nav; one wholly to the left only needs to stay on screen
            if (cx < 4 || r > (r <= ax - gap + 1 ? W - 4 : edge) || cy < 2 || b > H - 2) continue;
            if (panelBox && cx < panelBox.r && r > panelBox.l && cy < panelBox.b && b > panelBox.t) continue;
            // Moon labels of the world on show: first pass keeps off its rings/glow, second only off the planet itself
            if (avoid && L.stop === activeStop && boxHitsCircle(cx, cy, r, b, avoid)) continue;
            let clear = true;
            for (let i = 0; i < placed.length; i += 4) {
              if (cx < placed[i + 2] + padX && r + padX > placed[i] && cy < placed[i + 3] + padY && b + padY > placed[i + 1]) { clear = false; break; }
            }
            if (clear) { found = j; L.altA = a; x = cx; y = cy; }
          }
          }
        }
        // Map labels (world names, bridges) are worth keeping: as a last resort, slide one inside the viewport
        if (found < 0 && (L.kind === 'bridge' || L.kind === 'sys')) {
          const cx = clamp(firstX, 4, edge - L.w), cy = clamp(ay0, 2, H - L.h - 2), r = cx + L.w, b = cy + L.h;
          let clear = !(panelBox && cx < panelBox.r && r > panelBox.l && cy < panelBox.b && b > panelBox.t);
          for (let i = 0; clear && i < placed.length; i += 4) {
            if (cx < placed[i + 2] + 6 && r + 6 > placed[i] && cy < placed[i + 3] + 3 && b + 3 > placed[i + 1]) clear = false;
          }
          if (clear) { found = L.alt; x = cx; y = cy; }
        }
        if (found < 0) op = 0;
        else { L.alt = found; placed.push(x, y, x + L.w, y + L.h); }
      }
      if (op < 0.01) { if (L.shown) { L.el.style.opacity = '0'; L.shown = false; } continue; }
      L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      L.el.style.opacity = op.toFixed(2); L.shown = true;
    }
  };

  const syncStops = () => {
    if (activeStop === shownStop) return;
    shownStop = activeStop;
    hooks.onStop(activeStop);
    measurePanel();
  };

  let finAct = 0;
  const update = (dt: number) => {
    timeU.value = t;
    // Spring towards the goal. The speed limit keeps a long jump (say, home to contact) a calm glide, and
    // speeding up is gentle so a trip never starts with a jolt; braking is not limited, so it never overshoots.
    // Small fixed substeps keep the motion the same on slow and fast screens.
    goal = goalOf(targetP);
    for (let s = Math.ceil(dt / 0.016), h = dt / s; s > 0; s--) {
      let acc = SPRING * SPRING * (goal - curP) - 2 * SPRING * curV;
      if (acc * curV >= 0) acc = clamp(acc, -AMAX, AMAX);
      curV = clamp(curV + acc * h, -VMAX, VMAX);
      curP = clamp(curP + curV * h, 0, N - 1);
    }
    if (Math.abs(goal - curP) < 1e-4 && Math.abs(curV) < 1e-3) { curP = goal; curV = 0; }
    const k = Math.min(N - 2, Math.floor(curP)), e = clamp(curP - k, 0, 1);
    curve!.getPoint(curP / (N - 1), camera.position);
    if (!dragging) { par.x += (pointer.x - par.x) * 0.04; par.y += (pointer.y - par.y) * 0.04; }
    camera.position.x += par.x * 1.2; camera.position.y += par.y * 0.7;
    // One fixed viewing direction; only the final step eases towards the map view
    dirNow.copy(FWD);
    if (k === N - 2) dirNow.lerp(finalDir, smooth(e)).normalize();
    look.copy(camera.position).addScaledVector(dirNow, viewDist);
    tintCol.copy(tints[k]).lerp(tints[k + 1], e);
    if (!dragging && Math.abs(goal - curP) > 0.02) {
      const f = 0.08 ** dt; orbitYaw *= f; orbitPitch *= f;
      if (Math.abs(orbitYaw) + Math.abs(orbitPitch) < 0.001) orbitYaw = orbitPitch = 0;
    }
    if (orbitYaw !== 0 || orbitPitch !== 0) {
      off.subVectors(camera.position, look); sph.setFromVector3(off);
      sph.theta += orbitYaw; sph.phi = clamp(sph.phi - orbitPitch, 0.12, Math.PI - 0.12);
      off.setFromSpherical(sph); camera.position.copy(look).add(off);
    }
    camera.lookAt(look);
    sky.position.copy(camera.position);
    if (!dragging) { globeVel *= 0.04 ** dt; globe.rotation.y += 0.07 * dt + globeVel; }
    const near = Math.round(curP);
    activeStop = Math.abs(curP - near) < 0.3 ? near : -1;
    worlds.forEach((w, i) => { w.act += ((activeStop === i + 1 ? 1 : 0) - w.act) * Math.min(1, dt * 2.5); w.tick(t, dt, w.act); });
    // Background worlds stay out of the text column: one that drifts behind the visible panel shrinks away and
    // grows back once clear. The world being shown and the overview map (contact) are never hidden.
    const fh = H / 2 / Math.tan(((camera.fov * Math.PI) / 180) / 2);
    worlds.forEach((w, i) => {
      let behind = false;
      if (panelBox && activeStop !== N - 1 && activeStop !== i + 1) {
        w.g.getWorldPosition(tmp3);
        const d = Math.max(0.001, tmp3.distanceTo(camera.position));
        tmp3.project(camera);
        if (tmp3.z < 1) {
          const sx = (tmp3.x * 0.5 + 0.5) * W, sy = (-tmp3.y * 0.5 + 0.5) * H, sr = ((w.p.geometry.boundingSphere?.radius ?? 5) * 2.2 * fh) / d;
          behind = sx + sr > panelBox.l - 10 && sx - sr < panelBox.r + 10 && sy + sr > panelBox.t - 10 && sy - sr < panelBox.b + 10;
        }
      }
      w.hide += ((behind ? 1 : 0) - w.hide) * Math.min(1, dt * 6);
      if (w.hide < 0.002) w.hide = 0;
      const k = 1 - smooth(clamp(w.hide, 0, 1));
      w.g.scale.setScalar(Math.max(0.001, k));
      w.g.visible = k > 0.01;
    });
    finAct += ((activeStop === N - 1 ? 1 : 0) - finAct) * Math.min(1, dt * 2.5);
    bridges.forEach((m) => { m.opacity = 0.05 + 0.7 * finAct; });
    hitProxies.forEach((h) => { const u = ((h.userData.planet as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uRim; u.value += ((h === hovered ? 2 : 1) - u.value) * 0.15; });
  };
  const draw = () => { placeLabels(); renderer.render(scene, camera); };
  // Dev only: lets the motion checks read the camera's progress. Removed from production builds.
  if (import.meta.env.DEV) (window as unknown as { __uni: () => object }).__uni = () => ({ curP, curV, goal, targetP, activeStop, segPx, extraPx, over, hold, offNow, offWant });

  /* ---------- Static: one still frame of the whole map ---------- */
  if (staticMode) {
    curP = targetP = goal = N - 1; t = 14;
    const once = () => { resize(); update(1); activeStop = N - 1; finAct = 1; bridges.forEach((m) => { m.opacity = 0.75; }); draw(); };
    resize(); update(1);
    await renderer.compileAsync(scene, camera);
    new ResizeObserver(once).observe(canvas);
    once();
    stage.classList.add('ready');
    return;
  }

  /* ---------- Interaction ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    canvas.classList.add('dragging'); poke();
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (curP < 0.5) { globeVel = dx * 0.006; globe.rotation.y += dx * 0.006; globeTilt.rotation.x = clamp(globeTilt.rotation.x + dy * 0.004, -0.5, 1.1); }
      else { orbitYaw -= dx * 0.005; orbitPitch = clamp(orbitPitch + dy * 0.004, -0.8, 0.8); }
    } else wantPick = true;
    poke();
  });
  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false; canvas.classList.remove('dragging');
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    poke();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { if (!dragging) { hovered = null; canvas.style.cursor = ''; poke(); } });
  canvas.addEventListener('click', (e) => {
    if (moved >= 6) return;
    const stop = hovered?.userData.stop as number | undefined;
    if (hovered && stop !== Math.round(curP)) { hooks.goTo(stop!); return; }
    if (!hovered) { const r = canvas.getBoundingClientRect(); spawnStreak(e.clientX - r.left, e.clientY - r.top); }
  });
  // The pointer gently shifts the view, so near objects move against the far sky
  sticky.addEventListener('pointermove', (e) => {
    if (!fine.matches || dragging) return;
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    poke();
  });
  sticky.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; poke(); });

  /* ---------- Render loop: full speed while moving; when calm it keeps the universe alive (globe turning, worlds
     animating) at a low frame rate, 30 fps on desktop and 20 on touch devices. It pauses only when the universe is
     scrolled out of view or the tab is hidden (IntersectionObserver and visibilitychange below). ---------- */
  let running = false, last = 0, prev = 0, lastPoke = performance.now(), inView = true;
  const calmMs = matchMedia('(pointer: coarse)').matches ? 50 : 33;
  const frame = (now: number) => {
    if (!running) return;
    requestAnimationFrame(frame);
    const moving = dragging || Math.abs(globeVel) > 0.0004 || Math.abs(goalOf(targetP) - curP) > 0.0005 || curV !== 0 || Math.abs(offWant - offNow) > 0.3 || now - lastPoke < 1500;
    if (!moving && now - last < calmMs) return;
    const dt = Math.min(0.1, prev ? (now - prev) / 1000 : 0.016); prev = now; last = now; t += dt;
    if (wantPick && !dragging) {
      ray.setFromCamera(ndc, camera);
      const h = ray.intersectObjects(hitProxies, false)[0];
      hovered = h ? h.object : null;
      canvas.style.cursor = hovered && hovered.userData.stop !== Math.round(curP) ? 'pointer' : '';
      wantPick = false;
    }
    update(dt); syncStops(); applyOffset(dt); draw();
  };
  function poke() {
    lastPoke = performance.now();
    if (!running && inView && !document.hidden) { running = true; prev = 0; requestAnimationFrame(frame); }
  }
  const readScroll = () => {
    // Stop i sits at i segments down the stage; past the last stop is the reading room for its text, if any
    targetP = clamp(-stage.getBoundingClientRect().top / segPx, 0, N - 1 + extraPx / segPx);
    poke();
  };
  addEventListener('scroll', readScroll, { passive: true });
  new ResizeObserver(() => { resize(); readScroll(); }).observe(canvas);
  // If the nav changes height (wrapping, the photo sliding in), the reading area and label no-go boxes move with it
  if (navEl) new ResizeObserver(() => { layoutPanels(); measurePanel(); readScroll(); }).observe(navEl);
  // Section heights change when the web fonts arrive, so measure the reading area again then
  document.fonts?.ready.then(() => { layoutPanels(); measurePanel(); readScroll(); });
  new IntersectionObserver((es) => { inView = es[0].isIntersecting; if (inView) poke(); else running = false; }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else poke(); });

  /* ---------- Shooting stars: thin, fast, white, like real meteors. A light 2D layer that only draws while one flies. ---------- */
  type Streak = { x: number; y: number; vx: number; vy: number; age: number; life: number; len: number; c: string };
  const streaks: Streak[] = [];
  let fxRaf = 0, fxPrev = 0;
  const fxFrame = (now: number) => {
    const dt = Math.min(0.05, fxPrev ? (now - fxPrev) / 1000 : 0.016); fxPrev = now;
    fctx.clearRect(0, 0, W, H);
    fctx.globalCompositeOperation = 'lighter';
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.age >= s.life) { streaks.splice(i, 1); continue; }
      const k = s.age / s.life, fade = Math.min(1, k * 8) * Math.min(1, (1 - k) * 2.5);
      const n = Math.hypot(s.vx, s.vy), tx = s.x - (s.vx / n) * s.len, ty = s.y - (s.vy / n) * s.len;
      const g = fctx.createLinearGradient(tx, ty, s.x, s.y);
      g.addColorStop(0, `rgba(${s.c},0)`); g.addColorStop(1, `rgba(${s.c},${(0.85 * fade).toFixed(3)})`);
      fctx.strokeStyle = g; fctx.lineWidth = 1.1; fctx.lineCap = 'round';
      fctx.beginPath(); fctx.moveTo(tx, ty); fctx.lineTo(s.x, s.y); fctx.stroke();
      fctx.fillStyle = `rgba(255,255,255,${(0.75 * fade).toFixed(3)})`;
      fctx.beginPath(); fctx.arc(s.x, s.y, 1.2, 0, 6.2832); fctx.fill();
    }
    fctx.globalCompositeOperation = 'source-over';
    if (streaks.length) fxRaf = requestAnimationFrame(fxFrame); else { fxRaf = 0; fxPrev = 0; fctx.clearRect(0, 0, W, H); }
  };
  const spawnStreak = (x?: number, y?: number) => {
    const fromClick = x !== undefined && y !== undefined;
    const a = 0.3 + Math.random() * 0.45, speed = 1000 + Math.random() * 700, dir = fromClick && Math.random() < 0.5 ? 1 : -1;
    streaks.push({
      x: fromClick ? x : W * (0.3 + Math.random() * 0.8), y: fromClick ? y : H * (-0.05 + Math.random() * 0.35),
      vx: dir * Math.cos(a) * speed, vy: Math.sin(a) * speed, age: 0, life: 0.45 + Math.random() * 0.45,
      len: 90 + Math.random() * 120, c: Math.random() < 0.75 ? '255,255,255' : '205,225,255',
    });
    if (!fxRaf) { fxPrev = 0; fxRaf = requestAnimationFrame(fxFrame); }
  };
  let streakTimer = 0;
  const scheduleStreak = () => {
    clearTimeout(streakTimer);
    streakTimer = window.setTimeout(() => { if (inView && !document.hidden) spawnStreak(); scheduleStreak(); }, 4000 + Math.random() * 6000);
  };
  scheduleStreak();

  resize(); update(0);
  await renderer.compileAsync(scene, camera);
  readScroll();
  stage.classList.add('ready');
}
