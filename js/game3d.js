/* =========================================================
   LE QG D'AUDREY — version 3D (Three.js)
   - Le décor (murs, sols, meubles) est construit par le code.
   - Les personnages sont des humains réalistes Mixamo (fichiers .fbx
     dans assets/characters/ et assets/animations/, voir
     assets/LISEZMOI-PERSONNAGES.md). Tant qu'un fichier manque,
     un mannequin le remplace automatiquement.
   ========================================================= */
import * as THREE from "../vendor/three/three.module.min.js";
import { FBXLoader } from "../vendor/three/FBXLoader.js";
import { GLTFLoader } from "../vendor/three/GLTFLoader.js";
import { clone as cloneSkinned } from "../vendor/three/SkeletonUtils.js";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js";
import { Sky } from "../vendor/three/Sky.js";
import { EffectComposer } from "../vendor/three/EffectComposer.js";
import { RenderPass } from "../vendor/three/RenderPass.js";
import { ShaderPass } from "../vendor/three/ShaderPass.js";
import { UnrealBloomPass } from "../vendor/three/UnrealBloomPass.js";
import { GTAOPass } from "../vendor/three/GTAOPass.js";
import { OutputPass } from "../vendor/three/OutputPass.js";

/* ---------------------------------------------------------
   DISTRIBUTION : un fichier .fbx par personnage
   look = apparence du mannequin de remplacement
   --------------------------------------------------------- */
const CAST = {
  player:    { model: "assets/characters/audrey.glb",     look: { gender: "f", skin: "#c98b62", hair: "#2a1d17", eye: "#4a2e1d", top: "#2f8f57", bottom: "#2a2d42", shoes: "#ece7dc", outfit: "hoodie", style: "ponytail", phones: true } },
  guard:     { model: "assets/characters/garde.glb",      look: { gender: "m", skin: "#7a4b32", hair: "#141217", eye: "#2a1a12", top: "#2b3d6e", bottom: "#1c2238", shoes: "#151515", sole: "#151515", outfit: "uniform", style: "cap", hat: "#1f2d52" } },
  dev:       { model: "assets/characters/collegue.glb",   look: { gender: "m", skin: "#e0b391", hair: "#141217", eye: "#3b5a7a", top: "#6a4fb3", bottom: "#3a3f55", shoes: "#d8d4cc", outfit: "hoodie", style: "short", glasses: true } },
  orga:      { model: "assets/characters/orga.glb",       look: { gender: "f", skin: "#e8b48f", hair: "#7a4a2a", eye: "#4f6b3a", top: "#e07a3a", bottom: "#2d4a6e", shoes: "#ece7dc", outfit: "tshirt", style: "long" } },
  gardener:  { model: "assets/characters/jardinier.glb",  look: { gender: "m", skin: "#d9a27d", hair: "#9a9a9a", eye: "#3b5a7a", top: "#5e8f3e", bottom: "#6b4f2e", shoes: "#3a2a1c", sole: "#2a1d14", outfit: "overalls", style: "hat", hat: "#e3c46b", beard: true } },
  recruiter: { model: "assets/characters/recruteuse.glb", look: { gender: "f", skin: "#b5794f", hair: "#2e1c12", eye: "#2a1a12", top: "#2c3550", bottom: "#1f2433", shoes: "#1a1822", sole: "#1a1822", outfit: "blazer", style: "bun" } },
};
const ANIM_FILES = {
  idle: "assets/animations/idle.fbx",
  walk: "assets/animations/walk.fbx",
  typing: "assets/animations/typing.fbx",
  talk: "assets/animations/talk.fbx",
  wave: "assets/animations/wave.fbx",
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/* =========================================================
   LA CARTE (1 case = 1 mètre)
   # mur · , parquet · ; carrelage · : moquette · . hall
   l labo · x arène · d porte · g herbe · p chemin
   ========================================================= */
const W = 37, H = 26;
const grid = Array.from({ length: H }, () => Array(W).fill("g"));
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) grid[y][x] = c; };
const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
rect(0, 0, 36, 21, "#");
rect(1, 1, 11, 7, ",");  rect(13, 1, 23, 7, ";");  rect(25, 1, 35, 7, ":");
rect(1, 9, 35, 12, ".");
rect(1, 14, 11, 20, "l"); rect(13, 14, 23, 20, "x"); rect(25, 14, 35, 20, ",");
[[6, 8], [18, 8], [30, 8], [6, 13], [18, 13], [30, 13], [18, 21]].forEach(([x, y]) => set(x, y, "d"));
rect(17, 22, 19, 25, "p");
const FLOOR = new Set([",", ";", ":", ".", "l", "x", "d", "g", "p"]);
const tileAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? "#" : grid[y][x];

const ROOMS = [
  { name: "Le Bureau", x0: 1, y0: 1, x1: 11, y1: 7 },
  { name: "L'Atelier", x0: 13, y0: 1, x1: 23, y1: 7 },
  { name: "La Salle des trophées", x0: 25, y0: 1, x1: 35, y1: 7 },
  { name: "Le Hall", x0: 1, y0: 8, x1: 35, y1: 13 },
  { name: "Le Labo", x0: 1, y0: 14, x1: 11, y1: 20 },
  { name: "L'Arène CTF", x0: 13, y0: 14, x1: 23, y1: 20 },
  { name: "La Bibliothèque", x0: 25, y0: 14, x1: 35, y1: 20 },
  { name: "Le jardin", x0: 0, y0: 21, x1: 36, y1: 25 },
];
const roomAt = (x, y) => ROOMS.find(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) || null;

const O = (type, x, y, o = {}) => ({ type, x, y, w: o.w || 1, act: o.act || null, label: o.label || "", items: o.items || [], solid: o.solid !== false });
const DESK_LAB = { act: "projects", label: "Explorer mes projets", items: ["monitor", "monitor"] };
const SHELF_LIB = { act: "writeups", label: "Lire mes writeups" };
const RACK = { act: "restore", label: "Isoler le serveur compromis" };
const OBJECTS = [
  O("shelf", 1, 1, { w: 2 }), O("plant", 11, 1),
  O("desk", 4, 3, { w: 3, act: "about", label: "Lire ma fiche", items: ["mug", "monitor", "plant"] }),
  O("plant", 1, 6), O("floorlamp", 10, 6),
  O("workbench", 15, 2, { w: 4, act: "skills", label: "Ouvrir la boîte à outils" }),
  O("toolbox", 20, 2, { act: "skills", label: "Ouvrir la boîte à outils" }),
  O("shelf", 22, 1, { w: 2 }), O("crate", 13, 6), O("crate", 14, 6), O("plant", 23, 6),
  O("case", 25, 1, { w: 3 }), O("case", 33, 1, { w: 3 }),
  O("pedestal", 30, 4, { act: "certifications", label: "Voir mes certifications" }),
  O("plant", 25, 6), O("plant", 35, 6),
  O("plant", 1, 9), O("plant", 35, 9), O("plant", 1, 12), O("plant", 35, 12),
  O("vending", 12, 9), O("bench", 9, 12, { w: 2 }), O("bench", 26, 12, { w: 2 }),
  O("socwall", 21, 9, { w: 5 }),   // grand écran de supervision (SOC)
  // portes vitrées automatiques (verrouillées par l'intrigue)
  ...[[6, 8], [18, 8], [30, 8], [6, 13], [18, 13], [30, 13]].map(([x, y]) => O("door", x, y, { solid: false })),
  O("desk", 1, 15, { w: 3, ...DESK_LAB }), O("desk", 8, 15, { w: 3, ...DESK_LAB }),
  O("desk", 1, 18, { w: 3, ...DESK_LAB }), O("desk", 8, 18, { w: 3, ...DESK_LAB }),
  O("chair", 9, 16, { solid: false }),
  // baies serveurs au fond du Labo : la finale de l'enquête
  O("rack", 3, 20, RACK), O("rack", 5, 20, RACK), O("rack", 7, 20, RACK), O("rack", 9, 20, RACK),
  O("flag", 18, 17, { act: "ctf", label: "Capturer le drapeau" }),
  O("screen", 14, 14, { w: 2, act: "ctf", label: "Voir le classement" }),
  O("screen", 21, 14, { w: 2, act: "ctf", label: "Voir le classement" }),
  O("bench", 14, 19, { w: 3 }), O("bench", 20, 19, { w: 3 }),
  O("shelf", 25, 15, { w: 4, ...SHELF_LIB }), O("shelf", 32, 15, { w: 4, ...SHELF_LIB }),
  O("shelf", 25, 17, { w: 4, ...SHELF_LIB }), O("shelf", 32, 17, { w: 4, ...SHELF_LIB }),
  O("desk", 29, 19, { w: 3, act: "writeups", label: "Lire mes writeups", items: ["book", "lamp"] }),
  O("mailbox", 21, 23, { act: "contact", label: "M'envoyer un message" }),
  O("sign", 15, 23, { act: "welcome", label: "Lire le panneau" }),
  O("lamp", 16, 22), O("lamp", 20, 22),
  O("tree", 2, 23), O("tree", 6, 25), O("tree", 10, 23), O("tree", 27, 23), O("tree", 31, 24), O("tree", 35, 23),
  O("bush", 13, 24), O("bush", 24, 25), O("bush", 33, 22),
];
const occ = Array.from({ length: H }, () => Array(W).fill(null));
OBJECTS.forEach(o => { for (let i = 0; i < o.w; i++) occ[o.y][o.x + i] = o; });
const firstOfAct = {};
OBJECTS.forEach(o => { if (o.act && !firstOfAct[o.act]) firstOfAct[o.act] = o; });

/* =========================================================
   SONS 8-BIT (synthétisés)
   ========================================================= */
const Sound = {
  on: true, ac: null, alt: false,
  ctx() {
    if (!this.on) return null;
    try {
      if (!this.ac) this.ac = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ac.state === "suspended") this.ac.resume();
    } catch { return null; }
    return this.ac;
  },
  tone(freq, dur, type = "square", vol = 0.03, slide = 0, delay = 0) {
    const ac = this.ctx();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  },
  step() { this.alt = !this.alt; this.tone(this.alt ? 110 : 96, 0.05, "triangle", 0.03); },
  blip(p = 1) { this.tone((480 + Math.random() * 100) * p, 0.03, "triangle", 0.02); },
  ding() { this.tone(880, 0.07, "triangle", 0.04); this.tone(1320, 0.14, "triangle", 0.03, 0, 0.06); },
  jingle() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.14, "triangle", 0.04, 0, i * 0.08)); },
  alarm() { this.tone(880, 0.3, "sawtooth", 0.008, -260); this.tone(660, 0.3, "sawtooth", 0.008, -200, 0.34); },
  unlock() { this.tone(523, 0.08, "triangle", 0.04); this.tone(784, 0.14, "triangle", 0.04, 0, 0.09); },
  clue() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.12, "triangle", 0.035, 0, i * 0.07)); },
  power() { this.tone(180, 0.7, "sawtooth", 0.03, -140); },
  locked() { this.tone(150, 0.12, "square", 0.025); },
  pop() { this.tone(rand(300, 420), 0.5, "sine", 0.03, 900); this.tone(rand(900, 1200), 0.35, "triangle", 0.012, -600, 0.45); },
  fanfare() { [[523, 0], [523, 0.12], [523, 0.24], [659, 0.36], [784, 0.62], [659, 0.86], [784, 0.98], [1047, 1.1]].forEach(([f, d], i) => this.tone(f, i === 7 ? 0.7 : 0.16, "triangle", 0.045, 0, d)); },
};
const PITCH = { guard: 0.75, dev: 0.9, orga: 1.15, gardener: 0.7, recruiter: 1.25 };

/* =========================================================
   MOTEUR 3D
   ========================================================= */
let renderer, scene, camera, clock, hooks = {}, canvasEl;
let sun, hemi, moon;
// rendu "cinéma" : occlusion ambiante, halo lumineux, étalonnage des couleurs
let composer = null, bloom = null, gtao = null, grade = null, envDay = null, envNight = null;
const HQ = !window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) >= 700;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uAlarm: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uNight; uniform float uAlarm; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      // virage des couleurs : ombres bleutées, lumières chaudes (look "film")
      vec3 shadowTint = mix(vec3(0.92, 1.0, 1.08), vec3(0.82, 0.92, 1.25), uNight);
      vec3 highTint   = mix(vec3(1.10, 1.0, 0.88), vec3(1.05, 0.95, 1.08), uNight);
      c.rgb *= mix(shadowTint, highTint, smoothstep(0.02, 0.9, l));
      // vignette (rouge et pulsée pendant l'alerte)
      vec2 d = vUv - 0.5; c.rgb *= 1.0 - dot(d, d) * 1.05;
      // alerte adoucie : pulsation lente et peu marquée, bord rouge discret
      float al = uAlarm * (0.75 + 0.25 * sin(uTime * 3.0));
      c.rgb = mix(c.rgb, c.rgb * vec3(1.08, 0.93, 0.94), uAlarm * 0.3);
      c.rgb += vec3(0.11, 0.0, 0.01) * al * smoothstep(0.12, 0.55, dot(d, d) * 2.0);
      // grain de pellicule très léger
      c.rgb += (rnd(vUv * 900.0) - 0.5) * 0.012;
      gl_FragColor = c;
    }`,
};
const nightLights = [];          // lumières allumées la nuit
const animated = { flags: [], leds: [], markers: [], trees: [] };
const doors = {};                // portes coulissantes ("x,y" -> état)
const isLocked = (x, y) => { const d = doors[`${x},${y}`]; return !!(d && d.locked); };
const interactive = [];          // objets cliquables (pour le rayon de la souris)
let codeTex, codeCtx, scoreTex, scoreCtx;
let isNight = null;

const MATS = new Map();
function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!MATS.has(key)) {
    MATS.set(key, new THREE.MeshStandardMaterial({
      color, roughness: o.r ?? 0.8, metalness: o.m ?? 0,
      emissive: o.e ? new THREE.Color(o.e) : new THREE.Color(0), emissiveIntensity: o.ei ?? 1,
      transparent: o.op !== undefined, opacity: o.op ?? 1, flatShading: !!o.flat,
    }));
  }
  return MATS.get(key);
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const GEO = new Map();
const geo = (key, make) => { if (!GEO.has(key)) GEO.set(key, make()); return GEO.get(key); };
function mesh(parent, g, m, x = 0, y = 0, z = 0, shadow = true) {
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z);
  me.castShadow = shadow; me.receiveShadow = true;
  parent.add(me);
  return me;
}
// boîte posée : y = bas de la boîte
const box = (p, w, h, d, color, x, y, z, o) => { const m = mesh(p, BOX, mat(color, o), x, y + h / 2, z); m.scale.set(w, h, d); return m; };
const cyl = (p, rt, rb, h, color, x, y, z, o, seg = 16) => mesh(p, geo(`c${rt}_${rb}_${h}_${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat(color, o), x, y + h / 2, z);
const ball = (p, r, color, x, y, z, o, det = 1) => mesh(p, geo(`i${r}_${det}`, () => new THREE.IcosahedronGeometry(r, det)), mat(color, o), x, y, z);

/* ---------- textures réalistes dessinées en code (couleur + relief) ---------- */
let maxAniso = 8;
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  draw(x, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = maxAniso;
  return t;
}
// carte de relief (normal map) calculée à partir de la luminosité de la texture
function normalFrom(tex, strength = 2) {
  const src = tex.image, s = src.width;
  const d = src.getContext("2d").getImageData(0, 0, s, s).data;
  const h = new Float32Array(s * s);
  for (let i = 0; i < s * s; i++) h[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const c = document.createElement("canvas"); c.width = c.height = s;
  const ctx = c.getContext("2d"), out = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const l = h[y * s + ((x - 1 + s) % s)], r = h[y * s + ((x + 1) % s)];
    const u = h[((y - 1 + s) % s) * s + x], dn = h[((y + 1) % s) * s + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const o = (y * s + x) * 4;
    out.data[o] = (nx * 0.5 + 0.5) * 255; out.data[o + 1] = (ny * 0.5 + 0.5) * 255; out.data[o + 2] = (nz * 0.5 + 0.5) * 255; out.data[o + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.copy(tex.repeat);
  t.anisotropy = maxAniso;
  return t;
}
// taches douces (aspect organique, pas de "pixels")
function blots(x, s, colors, n, rMin, rMax, aMin = 0.04, aMax = 0.12) {
  for (let i = 0; i < n; i++) {
    const px = Math.random() * s, py = Math.random() * s, r = rMin + Math.random() * (rMax - rMin);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    const col = colors[i % colors.length];
    g.addColorStop(0, col); g.addColorStop(1, "transparent");
    x.globalAlpha = aMin + Math.random() * (aMax - aMin);
    x.fillStyle = g;
    // dessin "enroulé" pour que la texture se répète sans couture
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      if (px + ox + r < 0 || px + ox - r > s || py + oy + r < 0 || py + oy - r > s) continue;
      x.save(); x.translate(ox, oy); x.fillRect(px - r, py - r, r * 2, r * 2); x.restore();
    }
  }
  x.globalAlpha = 1;
}
function speckle(x, s, colors, n, size = 1.2, a = 0.35) {
  for (let i = 0; i < n; i++) {
    x.globalAlpha = Math.random() * a;
    x.fillStyle = colors[i % colors.length];
    x.beginPath(); x.arc(Math.random() * s, Math.random() * s, Math.random() * size + 0.3, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
}
const S = 512;
const FLOOR_TEX = {
  ",": () => canvasTex(S, (x, s) => {   // parquet chêne : 4 lames, veinage, joints
    const tones = ["#8a5a36", "#97663f", "#7f5232", "#a06d44", "#8d5d39"];
    const ph = s / 4;
    for (let i = 0; i < 4; i++) {
      const y0 = i * ph, cut = (i * 211 + 97) % s;
      for (const [a, b] of [[0, cut], [cut, s]]) {
        x.fillStyle = tones[(i * 3 + (a ? 1 : 0)) % tones.length]; x.fillRect(a, y0, b - a, ph);
        // veinage du bois
        for (let k = 0; k < 26; k++) {
          x.strokeStyle = Math.random() < 0.5 ? "rgba(60,35,18,.16)" : "rgba(190,140,90,.10)";
          x.lineWidth = 0.6 + Math.random() * 1.4;
          const yy = y0 + 4 + Math.random() * (ph - 8), amp = 1 + Math.random() * 3, f = 0.004 + Math.random() * 0.01;
          x.beginPath();
          for (let xx = a; xx <= b; xx += 6) x.lineTo(xx, yy + Math.sin(xx * f + k) * amp);
          x.stroke();
        }
        // noeud occasionnel
        if (Math.random() < 0.5) { const kx = a + Math.random() * (b - a), ky = y0 + ph / 2; const g = x.createRadialGradient(kx, ky, 0, kx, ky, 10); g.addColorStop(0, "rgba(50,28,12,.5)"); g.addColorStop(1, "transparent"); x.fillStyle = g; x.fillRect(kx - 12, ky - 12, 24, 24); }
        x.fillStyle = "rgba(30,16,8,.85)"; x.fillRect(b - 1, y0, 2, ph);                   // joint de bout
      }
      x.fillStyle = "rgba(30,16,8,.9)"; x.fillRect(0, y0 + ph - 2, s, 2);                   // joint long
      x.fillStyle = "rgba(255,220,170,.10)"; x.fillRect(0, y0, s, 2);                       // arête claire
    }
    blots(x, s, ["#000", "#fff"], 40, 30, 90, 0.02, 0.05);
  }),
  ";": () => canvasTex(S, (x, s) => {   // carrelage clair (grands carreaux, joints)
    x.fillStyle = "#d9d3c8"; x.fillRect(0, 0, s, s);
    const n = 2, t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      x.fillStyle = ["#ddd7cc", "#d3cdc1", "#d8d1c5", "#dfd9ce"][(i + j * 2) % 4]; x.fillRect(i * t, j * t, t, t);
    }
    blots(x, s, ["#b8b0a2", "#f2ede4", "#c9c0b1"], 60, 20, 80, 0.05, 0.14);
    for (let k = 0; k < 10; k++) {   // veines légères (marbre)
      x.strokeStyle = "rgba(150,140,125,.18)"; x.lineWidth = 0.8; x.beginPath();
      let px = Math.random() * s, py = Math.random() * s; x.moveTo(px, py);
      for (let q = 0; q < 8; q++) { px += Math.random() * 60 - 30; py += Math.random() * 60 - 30; x.lineTo(px, py); }
      x.stroke();
    }
    x.fillStyle = "#9d968a";
    for (let i = 0; i <= n; i++) { x.fillRect(i * t - 3, 0, 6, s); x.fillRect(0, i * t - 3, s, 6); }
  }),
  ":": () => canvasTex(S, (x, s) => {   // moquette (fibres)
    x.fillStyle = "#24584a"; x.fillRect(0, 0, s, s);
    blots(x, s, ["#2f6d5b", "#1b4639", "#2a6352"], 120, 20, 60, 0.08, 0.2);
    speckle(x, s, ["#3b8270", "#173d32", "#2e6b59"], 26000, 0.9, 0.5);
  }),
  ".": () => canvasTex(S, (x, s) => {   // béton ciré
    x.fillStyle = "#8f9097"; x.fillRect(0, 0, s, s);
    blots(x, s, ["#7d7e86", "#a3a4ab", "#878890", "#6f7078"], 160, 30, 120, 0.05, 0.16);
    speckle(x, s, ["#5f6068", "#b5b6bc"], 9000, 1, 0.4);
    x.fillStyle = "rgba(60,60,66,.7)"; x.fillRect(0, s - 2, s, 2); x.fillRect(s - 2, 0, 2, s);
  }),
  "l": () => canvasTex(S, (x, s) => {   // sol de labo (résine claire)
    x.fillStyle = "#c9d3d6"; x.fillRect(0, 0, s, s);
    blots(x, s, ["#bcc7ca", "#d8e0e2", "#c2cdd0"], 90, 30, 120, 0.06, 0.16);
    speckle(x, s, ["#9aa8ac", "#e8eef0", "#7f8f94"], 7000, 1, 0.35);
    x.fillStyle = "rgba(120,135,140,.6)"; x.fillRect(0, s - 2, s, 2); x.fillRect(s - 2, 0, 2, s);
  }),
  "x": () => canvasTex(S, (x, s) => {   // dalles sombres brillantes (arène)
    x.fillStyle = "#1d1c26"; x.fillRect(0, 0, s, s);
    const t = s / 2;
    [[0, 0], [1, 1]].forEach(([i, j]) => { x.fillStyle = "#262433"; x.fillRect(i * t, j * t, t, t); });
    blots(x, s, ["#34324a", "#121119", "#2b2940"], 70, 30, 110, 0.06, 0.18);
    x.fillStyle = "#0b0a10";
    for (let i = 0; i <= 2; i++) { x.fillRect(i * t - 2, 0, 4, s); x.fillRect(0, i * t - 2, s, 4); }
  }),
  "d": () => FLOOR_TEX[","](),
  "g": () => canvasTex(S, (x, s) => {   // herbe : milliers de brins
    const g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, "#4d8a35"); g.addColorStop(1, "#447d2f");
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    blots(x, s, ["#5f9e3e", "#3a6e28", "#6aa646", "#7a8f3a"], 140, 20, 70, 0.08, 0.22);
    const blades = ["#6fb04a", "#5a9a3c", "#3f7a2b", "#82c15a", "#4c8a33", "#9bbf5a"];
    for (let i = 0; i < 16000; i++) {
      const px = Math.random() * s, py = Math.random() * s, l = 3 + Math.random() * 6, a = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
      x.strokeStyle = blades[i % blades.length]; x.globalAlpha = 0.35 + Math.random() * 0.5; x.lineWidth = 0.7 + Math.random() * 0.8;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    x.globalAlpha = 1;
  }, 1),
  "p": () => canvasTex(S, (x, s) => {   // dallage de pierres
    x.fillStyle = "#6f6455"; x.fillRect(0, 0, s, s);
    const n = 4, t = s / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const off = j % 2 ? t / 2 : 0, px = i * t + off, py = j * t;
      const tone = ["#cdb892", "#c2ad87", "#d6c39d", "#b9a37c", "#c8b38c"][(i * 7 + j * 3) % 5];
      for (const ox of [0, -s]) {
        x.fillStyle = tone;
        x.beginPath(); x.roundRect(px + ox + 4, py + 4, t - 8, t - 8, 10); x.fill();
      }
    }
    blots(x, s, ["#a8946e", "#e2d2b0", "#8f7d5c"], 120, 12, 50, 0.06, 0.18);
    speckle(x, s, ["#7d6c50", "#efe2c6"], 6000, 1, 0.35);
  }),
};
// relief de chaque sol (force du relief) et brillance
const FLOOR_LOOK = { ",": [2.2, 0.55], ";": [3, 0.35], ":": [1.2, 0.95], ".": [1.4, 0.6], "l": [1.2, 0.3], "x": [2, 0.22], "d": [2.2, 0.55], "g": [1.6, 0.95], "p": [3, 0.85] };

function buildFloors() {
  const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
  const byType = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = grid[y][x]; if (c !== "#") (byType[c] = byType[c] || []).push([x, y]); }
  const m4 = new THREE.Matrix4();
  for (const [c, cells] of Object.entries(byType)) {
    const map = FLOOR_TEX[c](), [bump, rough] = FLOOR_LOOK[c] || [1.5, 0.8];
    const inst = new THREE.InstancedMesh(plane, new THREE.MeshStandardMaterial({ map, normalMap: normalFrom(map, bump), roughness: rough, metalness: 0 }), cells.length);
    cells.forEach(([x, y], i) => { m4.makeTranslation(x + 0.5, 0, y + 0.5); inst.setMatrixAt(i, m4); });
    inst.receiveShadow = true;
    scene.add(inst);
  }
  // pelouse autour de la carte
  const gt = FLOOR_TEX.g(); gt.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: gt, normalMap: normalFrom(gt, 1.6), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, -0.02, H / 2); ground.receiveShadow = true;
  scene.add(ground);
  // tapis du bureau
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.7), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(128, (x, s) => {
    x.fillStyle = "#7a2f3a"; x.fillRect(0, 0, s, s); x.fillStyle = "#a84a4a"; x.fillRect(8, 8, s - 16, s - 16);
    x.fillStyle = "#e0b84a"; for (let i = 14; i < s - 14; i += 14) x.fillRect(i, s / 2 - 3, 7, 6);
  }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(6.5, 0.006, 6); rug.receiveShadow = true;
  scene.add(rug);
}

/* ---------- bâtiment moderne : façades béton, cloisons vitrées, bandeaux LED ---------- */
let ledStripMat = null, windowMat = null, glassMat = null;
const GLASS_H = 2.45;
function buildWalls() {
  const isW = (x, y) => { const c = tileAt(x, y); return c === "#" || c === "d"; };
  const outer = (x, y) => y === 0 || x === 0 || x === 36;
  const solid = [], glassH = [], glassV = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (grid[y][x] !== "#") continue;
    if (outer(x, y)) { solid.push([x, y]); continue; }
    const hor = isW(x - 1, y) || isW(x + 1, y), ver = isW(x, y - 1) || isW(x, y + 1);
    if (hor || !ver) glassH.push([x, y]);
    if (ver) glassV.push([x, y]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const inst = (mat, list, place, shadow = true) => {
    const im = new THREE.InstancedMesh(BOX, mat, list.length);
    list.forEach((c, i) => { const [px, py, pz, sx, sy, sz] = place(c); m4.compose(p.set(px, py, pz), q, sc.set(sx, sy, sz)); im.setMatrixAt(i, m4); });
    im.castShadow = shadow; im.receiveShadow = shadow;
    scene.add(im);
    return im;
  };
  // façades en béton clair (murs du fond et des côtés)
  const conc = canvasTex(256, (x, s) => { x.fillStyle = "#cfd2d5"; x.fillRect(0, 0, s, s); blots(x, s, ["#bfc3c7", "#dde0e2", "#b5b9be"], 70, 15, 60, 0.04, 0.12); speckle(x, s, ["#a9adb2", "#eceef0"], 3000, 0.8, 0.25); x.fillStyle = "rgba(90,95,100,.35)"; x.fillRect(0, s - 2, s, 2); });
  const wallMat = new THREE.MeshStandardMaterial({ map: conc, normalMap: normalFrom(conc, 1.4), roughness: 0.85 });
  inst(wallMat, solid, ([x, y]) => [x + 0.5, 1.4, y + 0.5, 1, 2.8, 1]);
  inst(new THREE.MeshStandardMaterial({ color: "#2a2f36", roughness: 0.35, metalness: 0.7 }), solid, ([x, y]) => [x + 0.5, 2.83, y + 0.5, 1.02, 0.06, 1.02]);

  // cloisons vitrées (intérieur + façade avant)
  glassMat = new THREE.MeshStandardMaterial({ color: "#c8ecf6", roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.08, depthWrite: false, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const alu = new THREE.MeshStandardMaterial({ color: "#2b3138", roughness: 0.3, metalness: 0.75 });
  ledStripMat = new THREE.MeshStandardMaterial({ color: "#0d1b22", emissive: new THREE.Color("#22d3ee"), emissiveIntensity: 2.2 });
  // la façade avant (face à la caméra) n'est qu'un garde-corps vitré : on voit l'intérieur sans obstacle
  const hOf = y => (y === 21 ? 1.0 : GLASS_H);
  const panel = (list, horiz) => {
    if (!list.length) return;
    const L = (a, b) => horiz ? a : b;
    const posts = list.filter(([x, y]) => (horiz ? x : y) % 3 === 0);
    inst(glassMat, list, ([x, y]) => [x + 0.5, 0.1 + hOf(y) / 2, y + 0.5, L(1, 0.04), hOf(y), L(0.04, 1)], false);
    inst(alu, list, ([x, y]) => [x + 0.5, 0.05, y + 0.5, L(1, 0.1), 0.1, L(0.1, 1)]);                          // rail bas
    inst(alu, list, ([x, y]) => [x + 0.5, hOf(y) + 0.12, y + 0.5, L(1, 0.1), 0.07, L(0.1, 1)]);               // rail haut
    inst(alu, posts, ([x, y]) => [L(x, x + 0.5), 0.1 + hOf(y) / 2, L(y + 0.5, y), 0.045, hOf(y), 0.045]);    // montants espacés
    inst(ledStripMat, list, ([x, y]) => [x + 0.5, hOf(y) + 0.07, y + 0.5, L(1, 0.025), 0.025, L(0.025, 1)], false); // bandeau LED
  };
  panel(glassH, true);
  panel(glassV, false);
  // sol en béton sous les cloisons (sinon on voit la pelouse)
  const under = [...new Map([...glassH, ...glassV].map(c => [c.join(","), c])).values()];
  inst(new THREE.MeshStandardMaterial({ color: "#5b6068", roughness: 0.7 }), under, ([x, y]) => [x + 0.5, 0.004, y + 0.5, 1, 0.008, 1], false).receiveShadow = true;

  // fenêtres sur le mur du fond + affiches
  windowMat = new THREE.MeshStandardMaterial({ color: "#0b1220", emissive: new THREE.Color("#a9cdf0"), emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.3 });
  const POSTERS = { 6: ["SECURITY", "FIRST", "#22d3ee"], 18: ["HACK", "THE PLANET", "#fb923c"], 30: ["CAPTURE", "THE FLAG", "#3ddc84"] };
  for (let x = 1; x < 36; x++) {
    if (POSTERS[x]) {
      const [a, b, col] = POSTERS[x];
      const t = canvasTex(256, (c, s) => {
        c.fillStyle = "#0c1118"; c.fillRect(0, 0, s, s);
        c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(14, 14, s - 28, s - 28);
        c.fillStyle = col; c.font = "800 42px 'Archivo', 'Space Grotesk', sans-serif"; c.textAlign = "center";
        c.fillText(a, s / 2, s / 2 - 8); c.fillStyle = "#e4f6fb"; c.font = "700 30px 'Space Grotesk', sans-serif"; c.fillText(b, s / 2, s / 2 + 34);
      });
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      mesh(scene, geo("poster", () => new THREE.PlaneGeometry(0.8, 0.8)), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), x + 0.5, 1.55, 1.012, false);
    } else if (x % 2 === 1) {
      box(scene, 0.86, 1.36, 0.03, "#2b3138", x + 0.5, 0.87, 1.0, { m: 0.7, r: 0.3 });
      mesh(scene, geo("window", () => new THREE.PlaneGeometry(0.78, 1.28)), windowMat, x + 0.5, 1.55, 1.02, false);
    }
  }
}
/* ---------- enseignes lumineuses : le nom de chaque salle au-dessus de son entrée ---------- */
function buildRoomSigns() {
  // [salle, x centre, hauteur centre, z, largeur, sur pieds ?]
  const SIGNS = [
    ["Le Bureau", 6.5, 2.42, 1.03, 2.4],
    ["L'Atelier", 18.5, 2.42, 1.03, 2.4],
    ["La Salle des trophées", 30.5, 2.42, 1.03, 3.4],
    ["Le Hall", 12.5, 2.86, 8.57, 2.2],
    ["Le Labo", 6.5, 2.86, 13.57, 2.2],
    ["L'Arène CTF", 18.5, 2.86, 13.57, 2.6],
    ["La Bibliothèque", 30.5, 2.86, 13.57, 3.0],
    ["Le jardin", 13.5, 1.25, 21.75, 2.2, true],
  ];
  const H = 0.42, PX = 256;                    // 256 px par mètre
  const FRAME = { m: 0.75, r: 0.3 };
  const draw = (cv, name) => {
    const c = cv.getContext("2d"), w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#0a1016"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#22d3ee"; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#22d3ee"; c.fillRect(30, h / 2 - 7, 14, 14);              // petit repère
    c.fillRect(w - 44, h / 2 - 7, 14, 14);
    c.fillStyle = "#e4f6fb"; c.textAlign = "center"; c.textBaseline = "middle";
    let fs = 64; const txt = name.toUpperCase();
    do { c.font = `800 ${fs}px 'Archivo', 'Space Grotesk', sans-serif`; fs -= 2; } while (c.measureText(txt).width > w - 130 && fs > 20);
    c.fillText(txt, w / 2, h / 2 + 3);
  };
  for (const [name, x, y, z, w, onPosts] of SIGNS) {
    const cv = document.createElement("canvas"); cv.width = Math.round(w * PX); cv.height = Math.round(H * PX);
    draw(cv, name);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    // les polices web peuvent arriver après la construction : on redessine dès qu'elles sont prêtes
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { draw(cv, name); t.needsUpdate = true; });
    const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.55, roughness: 0.5 });
    box(scene, w + 0.06, H + 0.06, 0.05, "#2b3138", x, y - H / 2 - 0.03, z - 0.03, FRAME);
    mesh(scene, new THREE.PlaneGeometry(w, H), m, x, y, z + 0.001, false);
    if (onPosts) [-1, 1].forEach(s => box(scene, 0.06, y - H / 2, 0.06, "#2b3138", x + s * (w / 2 - 0.15), 0, z - 0.03, FRAME));
  }
}
/* ---------- écrans animés (textures partagées) : normaux ou piratés selon l'intrigue ---------- */
let socTex, socCtx;
function makeScreens() {
  const c1 = document.createElement("canvas"); c1.width = 256; c1.height = 160; codeCtx = c1.getContext("2d");
  codeTex = new THREE.CanvasTexture(c1); codeTex.colorSpace = THREE.SRGBColorSpace;
  const c2 = document.createElement("canvas"); c2.width = 256; c2.height = 160; scoreCtx = c2.getContext("2d");
  scoreTex = new THREE.CanvasTexture(c2); scoreTex.colorSpace = THREE.SRGBColorSpace;
  const c3 = document.createElement("canvas"); c3.width = 512; c3.height = 160; socCtx = c3.getContext("2d");
  socTex = new THREE.CanvasTexture(c3); socTex.colorSpace = THREE.SRGBColorSpace;
  drawScreens(0);
}
let codeScroll = 0;
function drawScreens(t) {
  const alarm = alarmOn(), blink = Math.floor(t * 2) % 2;
  // postes de travail
  const x = codeCtx;
  x.fillStyle = alarm ? "#1d0a0d" : "#07141c"; x.fillRect(0, 0, 256, 160);
  codeScroll++;
  for (let i = 0; i < 12; i++) {
    const r = hash(i + codeScroll, 3), indent = Math.floor(hash(i + codeScroll, 7) * 4) * 12;
    x.fillStyle = alarm ? (r < 0.3 ? "#ffb4b4" : "#ff4d6d") : (r < 0.2 ? "#fb923c" : r < 0.35 ? "#9fd9ff" : "#22d3ee");
    x.globalAlpha = alarm ? 0.45 : 1;
    x.fillRect(12 + indent, 10 + i * 12, 30 + r * 170, 5);
  }
  x.globalAlpha = 1;
  if (alarm) {
    if (blink) { x.fillStyle = "#ff2a3a"; x.fillRect(0, 56, 256, 46); }
    x.fillStyle = blink ? "#fff" : "#ff4d6d"; x.font = "bold 22px monospace"; x.textAlign = "center";
    x.fillText("INTRUSION", 128, 86); x.textAlign = "left";
  } else if (blink) { x.fillStyle = "#e6fbff"; x.fillRect(12, 150, 8, 6); }
  codeTex.needsUpdate = true;
  // tableau des scores de l'Arène
  const s = scoreCtx;
  s.fillStyle = alarm ? "#1d0a0d" : "#07141c"; s.fillRect(0, 0, 256, 160);
  s.font = "bold 20px monospace";
  if (alarm) {
    s.fillStyle = "#ff4d6d"; s.fillText(blink ? "HACKED BY" : "HACKED BY_", 14, 30);
    s.fillStyle = "#fff"; s.font = "bold 34px monospace"; s.fillText("SHADOW", 14, 72 + (hash(1, Math.floor(t * 8)) < 0.2 ? 3 : 0));
    for (let i = 0; i < 6; i++) { s.fillStyle = "#ff4d6d"; s.globalAlpha = 0.4; s.fillRect(14 + i * 40, 150 - hash(i, Math.floor(t * 6)) * 50, 30, 50); }
    s.globalAlpha = 1;
  } else {
    s.fillStyle = "#22d3ee"; s.fillText("SCOREBOARD", 14, 26);
    for (let i = 0; i < 6; i++) { const v = 0.3 + 0.7 * hash(i, Math.floor(t / 2)); s.fillStyle = i === 0 ? "#fb923c" : "#22d3ee"; s.fillRect(14 + i * 40, 150 - v * 105, 30, v * 105); }
  }
  scoreTex.needsUpdate = true;
  // grand écran de supervision (SOC) du hall
  const c = socCtx, Wd = 512;
  c.fillStyle = alarm ? "#14070a" : "#04111a"; c.fillRect(0, 0, Wd, 160);
  c.strokeStyle = alarm ? "rgba(255,77,109,.15)" : "rgba(34,211,238,.15)"; c.lineWidth = 1;
  for (let gx = 0; gx < Wd; gx += 24) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, 160); c.stroke(); }
  for (let gy = 0; gy < 160; gy += 24) { c.beginPath(); c.moveTo(0, gy); c.lineTo(Wd, gy); c.stroke(); }
  const nodes = [[60, 50], [140, 100], [210, 40], [300, 90], [380, 50], [450, 110], [250, 130]];
  nodes.forEach(([nx, ny], i) => { c.fillStyle = alarm && i % 3 === 0 ? "#ff4d6d" : "#22d3ee"; c.beginPath(); c.arc(nx, ny, 4, 0, 7); c.fill(); });
  if (alarm) {
    const k = (t * 0.7) % 1;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = nodes[(i * 2) % nodes.length], [bx, by] = nodes[3];
      c.strokeStyle = "#ff4d6d"; c.lineWidth = 2; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 40, bx, by); c.stroke();
      const px = ax + (bx - ax) * k, py = ay + (by - ay) * k - Math.sin(k * Math.PI) * 30;
      c.fillStyle = "#fff"; c.beginPath(); c.arc(px, py, 3, 0, 7); c.fill();
    }
    c.fillStyle = blink ? "#ff2a3a" : "#ff4d6d"; c.font = "bold 22px monospace"; c.fillText("INTRUSION EN COURS", 14, 28);
    c.fillStyle = "#ffb4b4"; c.font = "14px monospace"; c.fillText(`ÉTAPE D'ENQUÊTE ${Math.min(step + 1, STEPS.length - 1)}/${STEPS.length - 1}`, 14, 150);
  } else {
    c.fillStyle = "#3ddc84"; c.font = "bold 22px monospace"; c.fillText("✓ SYSTÈME SÉCURISÉ", 14, 28);
    c.fillStyle = "#9fd9ff"; c.font = "14px monospace"; c.fillText("MENACES ACTIVES : 0", 14, 150);
  }
  socTex.needsUpdate = true;
}
/* =========================================================
   MEUBLES & DÉCOR (construits en primitives, PBR)
   Chaque objet regarde vers +z (vers la caméra)
   ========================================================= */
let BOOKS = [];
function buildObject(o) {
  const g = new THREE.Group();
  const W = o.w;
  const againstWall = tileAt(o.x, o.y - 1) === "#";
  g.position.set(o.x + W / 2, 0, o.y + 0.5 + (againstWall && ["shelf", "case", "vending", "workbench"].includes(o.type) ? -0.28 : 0));
  const wood = "#8b5e3c", darkWood = "#5a3922";
  switch (o.type) {
    case "desk": case "workbench": {
      const ww = W * 0.94, top = o.type === "desk" ? wood : "#7d6a55";
      box(g, ww, 0.05, 0.72, top, 0, 0.72, 0, { r: 0.55 });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, 0.05, 0.72, 0.05, darkWood, a * (ww / 2 - 0.06), 0, b * 0.3));
      const items = o.type === "workbench" ? ["tools", "laptop", "tools2"] : o.items;
      items.forEach((it, i) => {
        const x = (i + 0.5) * ww / items.length - ww / 2;
        if (it === "monitor") {
          box(g, 0.2, 0.02, 0.14, "#222228", x, 0.77, -0.16);
          box(g, 0.04, 0.2, 0.04, "#222228", x, 0.79, -0.18);
          box(g, 0.6, 0.36, 0.04, "#1c1c22", x, 0.92, -0.18, { r: 0.4 });
          const sc = mesh(g, geo("screen", () => new THREE.PlaneGeometry(0.54, 0.3)), new THREE.MeshBasicMaterial({ map: codeTex, toneMapped: false }), x, 1.1, -0.157, false);
          sc.userData.light = true;
          box(g, 0.44, 0.02, 0.15, "#d8d4cc", x, 0.77, 0.12, { r: 0.5 });
          box(g, 0.07, 0.02, 0.1, "#d8d4cc", x + 0.32, 0.77, 0.14);
        } else if (it === "mug") { cyl(g, 0.045, 0.04, 0.1, "#ece7dc", x, 0.77, 0.08, { r: 0.4 }); }
        else if (it === "plant") { cyl(g, 0.07, 0.06, 0.12, "#b5653e", x, 0.77, -0.1); leaves(g, 0.12, "#5a9447", x, 0.99, -0.1, 9); }
        else if (it === "book") { box(g, 0.28, 0.05, 0.2, "#c0533b", x, 0.77, 0.05); box(g, 0.25, 0.04, 0.18, "#3d7bb5", x, 0.82, 0.05); }
        else if (it === "lamp") {
          cyl(g, 0.08, 0.1, 0.03, "#2b2a3a", x, 0.77, -0.1); cyl(g, 0.015, 0.015, 0.4, "#2b2a3a", x, 0.8, -0.1);
          cyl(g, 0.08, 0.14, 0.14, "#f2c14e", x, 1.16, -0.1, { e: "#f2c14e", ei: 0.4 });
          addNightLight(g, x, 1.1, -0.05, "#ffd38a", 3, 4);
        } else if (it === "tools" || it === "tools2") {
          box(g, 0.32, 0.03, 0.05, "#8b5e3c", x - 0.1, 0.77, 0.05); box(g, 0.08, 0.06, 0.12, "#8c8a96", x + 0.08, 0.77, 0.05, { m: 0.8, r: 0.4 });
          box(g, 0.28, 0.02, 0.04, "#aaa8b4", x, 0.77, -0.15, { m: 0.8, r: 0.35 });
          cyl(g, 0.02, 0.02, 0.16, it === "tools" ? "#3ddc84" : "#c0533b", x + 0.25, 0.77, -0.05);
        } else if (it === "laptop") {
          box(g, 0.4, 0.02, 0.28, "#b7b9c4", x, 0.77, 0.02, { m: 0.6, r: 0.3 });
          const lid = box(g, 0.4, 0.26, 0.015, "#b7b9c4", x, 0.78, -0.12, { m: 0.6, r: 0.3 });
          lid.rotation.x = -0.25;
          const sc = mesh(g, geo("lscreen", () => new THREE.PlaneGeometry(0.36, 0.22)), new THREE.MeshBasicMaterial({ map: codeTex, toneMapped: false }), x, 0.92, -0.105, false);
          sc.rotation.x = -0.25;
        }
      });
      break;
    }
    case "chair": {
      box(g, 0.46, 0.06, 0.46, "#2b2a3a", 0, 0.45, 0.05);
      box(g, 0.46, 0.5, 0.06, "#2b2a3a", 0, 0.5, 0.27);
      cyl(g, 0.03, 0.03, 0.42, "#6b6a72", 0, 0.03, 0.05, { m: 0.8, r: 0.3 });
      cyl(g, 0.22, 0.22, 0.03, "#6b6a72", 0, 0, 0.05, { m: 0.8, r: 0.3 }, 5);
      break;
    }
    case "shelf": {
      const ww = W * 0.96, hh = 2.0, d = 0.38;
      box(g, ww, hh, 0.03, "#3e2918", 0, 0, -d / 2 + 0.015);
      box(g, 0.04, hh, d, "#5a3b25", -ww / 2 + 0.02, 0, 0); box(g, 0.04, hh, d, "#5a3b25", ww / 2 - 0.02, 0, 0);
      [0, 0.5, 0.98, 1.46, 1.96].forEach(y => box(g, ww, 0.04, d, "#6b4429", 0, y, 0));
      const COLS = ["#c0533b", "#3d7bb5", "#d9a63a", "#3f9e63", "#8a5aa8", "#e6dfd0", "#2b2840", "#b84a6a"];
      [0.04, 0.54, 1.02, 1.5].forEach((y0, row) => {
        let x = -ww / 2 + 0.06;
        while (x < ww / 2 - 0.08) {
          const bw = 0.03 + hash(o.x * 13 + x * 100, row, 1) * 0.04, bh = 0.24 + hash(o.y + x * 50, row, 2) * 0.16;
          if (hash(o.x + x * 31, row, 5) > 0.9) { x += 0.08; continue; }
          BOOKS.push({ x: g.position.x + x + bw / 2, y: y0 + bh / 2, z: g.position.z + 0.02, w: bw, h: bh, d: 0.24, c: COLS[Math.floor(hash(x * 77, o.y + row * 11, 3) * COLS.length)], tilt: hash(x, row, 8) > 0.92 ? 0.15 : 0 });
          x += bw + 0.005;
        }
      });
      break;
    }
    case "plant": {
      cyl(g, 0.2, 0.15, 0.36, "#b5653e", 0, 0, 0, { r: 0.7 });
      cyl(g, 0.18, 0.18, 0.02, "#3a2a1c", 0, 0.34, 0);
      leaves(g, 0.3, "#4a8040", 0, 0.72, 0, 6); leaves(g, 0.22, "#5a9447", 0.1, 0.98, 0.05, 7); leaves(g, 0.18, "#538c44", -0.12, 0.92, -0.05, 8);
      break;
    }
    case "floorlamp": {
      cyl(g, 0.16, 0.18, 0.04, "#2b2a3a", 0, 0, 0); cyl(g, 0.02, 0.02, 1.5, "#2b2a3a", 0, 0.04, 0);
      cyl(g, 0.16, 0.24, 0.3, "#f2e3b0", 0, 1.45, 0, { e: "#ffe7a8", ei: 0.25 });
      addNightLight(g, 0, 1.5, 0, "#ffd38a", 6, 7);
      break;
    }
    case "toolbox": box(g, 0.55, 0.3, 0.3, "#c0533b", 0, 0, 0, { r: 0.4, m: 0.3 }); box(g, 0.25, 0.04, 0.04, "#2b2a3a", 0, 0.36, 0); box(g, 0.04, 0.08, 0.04, "#2b2a3a", -0.11, 0.3, 0); box(g, 0.04, 0.08, 0.04, "#2b2a3a", 0.11, 0.3, 0); break;
    case "crate": box(g, 0.8, 0.72, 0.8, "#a0703f", 0, 0, 0, { r: 0.9 }); box(g, 0.82, 0.08, 0.82, "#7a5230", 0, 0.66, 0); box(g, 0.82, 0.08, 0.82, "#7a5230", 0, 0, 0); break;
    case "case": {
      const ww = W * 0.96;
      box(g, ww, 0.45, 0.42, "#6b4429", 0, 0, 0); box(g, ww, 0.06, 0.42, "#6b4429", 0, 1.75, 0);
      box(g, 0.05, 1.3, 0.42, "#6b4429", -ww / 2 + 0.025, 0.45, 0); box(g, 0.05, 1.3, 0.42, "#6b4429", ww / 2 - 0.025, 0.45, 0);
      box(g, ww - 0.1, 0.03, 0.38, "#6b4429", 0, 1.1, 0);
      box(g, ww - 0.1, 1.3, 0.38, "#bfe3f2", 0, 0.45, 0, { op: 0.18, r: 0.05 });
      for (let i = 0; i < W * 2; i++) {
        const x = (i + 0.5) * (ww - 0.2) / (W * 2) - (ww - 0.2) / 2;
        trophy(g, x, 0.48, 0, 0.5); medal(g, x, 1.14, 0);
      }
      break;
    }
    case "pedestal": {
      box(g, 0.55, 0.95, 0.55, "#e9e5dc", 0, 0, 0, { r: 0.4 });
      box(g, 0.62, 0.05, 0.62, "#d4cfc4", 0, 0.95, 0, { r: 0.4 });
      trophy(g, 0, 1.0, 0, 1.2);
      addNightLight(g, 0, 2.2, 0.4, "#ffe2a0", 4, 4);
      break;
    }
    case "vending": {
      box(g, 0.85, 1.95, 0.72, "#2f5f9e", 0, 0, 0, { r: 0.35, m: 0.2 });
      box(g, 0.55, 1.15, 0.02, "#cfeaf7", -0.08, 0.6, 0.36, { e: "#bfe3f2", ei: 0.5 });
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(g, 0.1, 0.1, 0.02, ["#c0533b", "#f2c14e", "#3ddc84", "#e6dfd0"][(r + c) % 4], -0.24 + c * 0.16, 0.7 + r * 0.25, 0.375);
      box(g, 0.12, 0.3, 0.02, "#1a2440", 0.3, 1.1, 0.37);
      addNightLight(g, 0, 1.2, 0.6, "#bfe3ff", 2.5, 3.5);
      break;
    }
    case "bench": {
      const ww = W * 0.9;
      box(g, ww, 0.06, 0.4, wood, 0, 0.42, 0, { r: 0.6 });
      for (let i = 0; i <= Math.max(1, W - 1); i++) box(g, 0.06, 0.42, 0.34, darkWood, -ww / 2 + 0.08 + i * (ww - 0.16) / Math.max(1, W - 1), 0, 0);
      break;
    }
    case "rack": {
      box(g, 0.62, 1.95, 0.8, "#24242c", 0, 0, 0, { r: 0.45, m: 0.4 });
      for (let i = 0; i < 7; i++) {
        box(g, 0.54, 0.18, 0.02, "#30303a", 0, 0.15 + i * 0.25, 0.41);
        const led = box(g, 0.03, 0.03, 0.02, "#3ddc84", -0.2, 0.22 + i * 0.25, 0.425, { e: "#3ddc84", ei: 2 });
        led.material = led.material.clone();
        animated.leds.push(led);
      }
      break;
    }
    case "flag": {
      box(g, 0.6, 0.18, 0.6, "#6b6a72", 0, 0, 0, { r: 0.5, m: 0.3 });
      cyl(g, 0.03, 0.035, 2.8, "#d8d4cc", 0, 0.18, 0, { m: 0.8, r: 0.25 });
      ball(g, 0.06, "#f2c14e", 0, 3.0, 0, { m: 1, r: 0.2 }, 2);
      const clothGeo = new THREE.PlaneGeometry(1.1, 0.65, 18, 8); clothGeo.translate(0.55, 0, 0);
      const cloth = mesh(g, clothGeo, new THREE.MeshStandardMaterial({ color: "#3ddc84", side: THREE.DoubleSide, roughness: 0.8 }), 0.03, 2.55, 0);
      cloth.userData.base = clothGeo.attributes.position.array.slice();
      animated.flags.push(cloth);
      addNightLight(g, 0.5, 2.4, 0.6, "#9dffcb", 5, 6);
      break;
    }
    case "screen": {
      const ww = W * 0.9;
      box(g, 0.06, 1.0, 0.06, "#2b2a3a", -ww / 2 + 0.3, 0, 0); box(g, 0.06, 1.0, 0.06, "#2b2a3a", ww / 2 - 0.3, 0, 0);
      box(g, ww, 1.0, 0.08, "#1c1c22", 0, 1.0, 0, { r: 0.4 });
      mesh(g, geo(`score${ww}`, () => new THREE.PlaneGeometry(ww - 0.1, 0.9)), new THREE.MeshBasicMaterial({ map: scoreTex, toneMapped: false }), 0, 1.5, 0.045, false);
      addNightLight(g, 0, 1.4, 0.8, "#9dffcb", 3, 4);
      break;
    }
    case "mailbox": {
      cyl(g, 0.05, 0.05, 1.0, "#6b4429", 0, 0, 0);
      box(g, 0.42, 0.34, 0.58, "#2f9e5b", 0, 1.0, 0, { r: 0.4, m: 0.3 });
      cyl(g, 0.21, 0.21, 0.58, "#2f9e5b", 0, 1.05, 0, { r: 0.4, m: 0.3 }).rotation.x = Math.PI / 2;
      box(g, 0.03, 0.3, 0.03, "#c0533b", 0.23, 1.2, 0.1); box(g, 0.03, 0.1, 0.16, "#c0533b", 0.23, 1.4, 0.17);
      break;
    }
    case "sign": {
      box(g, 0.07, 1.0, 0.07, "#6b4429", -0.4, 0, 0); box(g, 0.07, 1.0, 0.07, "#6b4429", 0.4, 0, 0);
      box(g, 1.1, 0.62, 0.06, "#b8834a", 0, 0.75, 0);
      const t = canvasTex(256, (x) => {
        x.fillStyle = "#b8834a"; x.fillRect(0, 0, 256, 256);
        x.fillStyle = "#3a2516"; x.textAlign = "center";
        x.font = "bold 46px sans-serif"; x.fillText("AUDREY", 128, 96);
        x.font = "bold 34px sans-serif"; x.fillText("— HQ —", 128, 146);
        x.font = "24px sans-serif"; x.fillText("Cybersécurité & CTF", 128, 196);
      });
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      mesh(g, geo("signface", () => new THREE.PlaneGeometry(1.0, 0.54)), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), 0, 1.06, 0.035, false);
      break;
    }
    case "lamp": {
      cyl(g, 0.05, 0.08, 3.2, "#2b2a3a", 0, 0, 0, { m: 0.6, r: 0.4 });
      box(g, 0.32, 0.12, 0.32, "#2b2a3a", 0, 3.2, 0, { m: 0.6, r: 0.4 });
      box(g, 0.24, 0.05, 0.24, "#fff2c2", 0, 3.15, 0, { e: "#ffe7a8", ei: 0.6 });
      addNightLight(g, 0, 3.0, 0, "#ffc985", 11, 10);
      break;
    }
    case "door": {
      // porte coulissante vitrée : deux vantaux, voyant rouge (verrouillée) / vert (ouverte)
      const frame = "#2b3138";
      box(g, 0.07, GLASS_H + 0.1, 0.12, frame, -0.5, 0, 0, { m: 0.75, r: 0.3 });
      box(g, 0.07, GLASS_H + 0.1, 0.12, frame, 0.5, 0, 0, { m: 0.75, r: 0.3 });
      box(g, 1.06, 0.14, 0.14, frame, 0, GLASS_H + 0.02, 0, { m: 0.75, r: 0.3 });
      const L = new THREE.Group(), R = new THREE.Group(); g.add(L, R);
      for (const [grp, sx] of [[L, -0.24], [R, 0.24]]) {
        const leaf = mesh(grp, BOX, glassMat, sx, 0.05 + GLASS_H / 2, 0, false); leaf.scale.set(0.47, GLASS_H - 0.05, 0.03);
        const band = box(grp, 0.47, 0.1, 0.035, "#dfe8ec", sx, 1.05, 0, { r: 0.4, op: 0.55 }); band.castShadow = false;
        box(grp, 0.025, GLASS_H - 0.05, 0.05, frame, sx + (sx < 0 ? 0.225 : -0.225), 0.05, 0, { m: 0.75, r: 0.3 });
      }
      const led = box(g, 0.09, 0.16, 0.05, "#ff2a3a", 0.62, 1.15, 0.1, { e: "#ff2a3a", ei: 3 });
      led.material = led.material.clone();
      const led2 = mesh(g, BOX, led.material, 0.62, 1.23, -0.1, false); led2.scale.set(0.09, 0.16, 0.05);
      doors[`${o.x},${o.y}`] = { o, L, R, led, open: 0, locked: false };
      break;
    }
    case "socwall": {
      const ww = W * 0.96;
      box(g, 0.08, 0.95, 0.08, "#2b3138", -ww / 2 + 0.5, 0, -0.3, { m: 0.7, r: 0.3 });
      box(g, 0.08, 0.95, 0.08, "#2b3138", ww / 2 - 0.5, 0, -0.3, { m: 0.7, r: 0.3 });
      box(g, ww, 1.5, 0.1, "#111318", 0, 0.9, -0.32, { r: 0.35, m: 0.3 });
      const sc = mesh(g, geo(`soc${ww}`, () => new THREE.PlaneGeometry(ww - 0.12, 1.38)), new THREE.MeshBasicMaterial({ map: socTex, toneMapped: false }), 0, 1.65, -0.265, false);
      sc.userData.light = true;
      addNightLight(g, 0, 1.6, 0.5, "#9fe8ff", 4, 5);
      break;
    }
    case "tree": {
      cyl(g, 0.14, 0.22, 1.7, "#6b4429", 0, 0, 0, { r: 0.95 });
      const c1 = leaves(g, 1.05, "#4c7d3a", 0, 2.25, 0, 1), c2 = leaves(g, 0.78, "#5a8f42", 0.3, 2.95, 0.15, 2), c3 = leaves(g, 0.6, "#628f45", -0.4, 2.7, -0.2, 3);
      [c1, c2, c3].forEach(c => { c.material = c.material.clone(); c.material.transparent = true; });
      animated.trees.push({ o, crowns: [c1, c2, c3] });
      break;
    }
    case "bush": leaves(g, 0.45, "#4a7a38", 0, 0.38, 0, 4); leaves(g, 0.3, "#5a8f42", 0.2, 0.55, 0.1, 5); break;
  }
  g.traverse(m => { m.userData.target = o.act ? o : null; });
  if (o.act) interactive.push(g);
  scene.add(g);
  o.group = g;
}
function trophy(p, x, y, z, s) {
  const pts = [[0, 0], [0.09, 0], [0.09, 0.02], [0.03, 0.04], [0.025, 0.12], [0.06, 0.15], [0.1, 0.25], [0.11, 0.32], [0.1, 0.33]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  const tg = geo(`trophy${s}`, () => new THREE.LatheGeometry(pts, 24));
  mesh(p, tg, mat("#f2c14e", { m: 1, r: 0.22 }), x, y, z);
}
function medal(p, x, y, z) {
  box(p, 0.03, 0.12, 0.01, "#3d7bb5", x, y + 0.06, z);
  const m = mesh(p, geo("medal", () => new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20)), mat("#d9d9e3", { m: 1, r: 0.25 }), x, y + 0.04, z + 0.01);
  m.rotation.x = Math.PI / 2;
}
/* ---------- feuillage organique (remplace les boules à facettes) ---------- */
let leafTex = null, leafNorm = null;
const LEAF_MATS = new Map();
function leafMat(color) {
  if (!leafTex) {
    leafTex = canvasTex(256, (x, s) => {
      x.fillStyle = "#c8d6b8"; x.fillRect(0, 0, s, s);
      for (let i = 0; i < 3200; i++) {
        const px = Math.random() * s, py = Math.random() * s, v = 120 + Math.random() * 135 | 0;
        x.save(); x.translate(px, py); x.rotate(Math.random() * Math.PI);
        x.fillStyle = `rgb(${v * 0.82 | 0},${v},${v * 0.68 | 0})`;
        x.beginPath(); x.ellipse(0, 0, 4 + Math.random() * 4, 1.8 + Math.random() * 1.8, 0, 0, Math.PI * 2); x.fill();
        x.restore();
      }
    }, 2);
    leafNorm = normalFrom(leafTex, 3.5);
  }
  if (!LEAF_MATS.has(color)) LEAF_MATS.set(color, new THREE.MeshStandardMaterial({ color, map: leafTex, normalMap: leafNorm, roughness: 0.85 }));
  return LEAF_MATS.get(color);
}
function leaves(p, r, color, x, y, z, seed = 1) {
  const g = geo(`leaf${r}_${seed}`, () => {
    const sg = new THREE.SphereGeometry(r, 40, 28), pa = sg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i);
      const n = Math.sin(v.x * 9 / r + seed) * Math.sin(v.y * 7 / r + seed * 2.1) * Math.sin(v.z * 8 / r + seed * 3.3)
              + 0.5 * Math.sin(v.x * 23 / r + seed * 5) * Math.sin(v.z * 19 / r + seed);
      v.multiplyScalar(1 + n * 0.11);
      if (v.y < -r * 0.35) v.y = -r * 0.35 + (v.y + r * 0.35) * 0.4;   // dessous un peu aplati
      pa.setXYZ(i, v.x, v.y, v.z);
    }
    sg.computeVertexNormals();
    return sg;
  });
  return mesh(p, g, leafMat(color), x, y, z);
}

function addNightLight(parent, x, y, z, color, intensity, dist) {
  const l = new THREE.PointLight(color, 0, dist, 1.6);
  l.position.set(x, y, z);
  l.userData.on = intensity;
  parent.add(l);
  nightLights.push(l);
}
function buildBooks() {
  const inst = new THREE.InstancedMesh(BOX, new THREE.MeshStandardMaterial({ roughness: 0.8 }), BOOKS.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  BOOKS.forEach((b, i) => {
    e.set(0, 0, b.tilt); q.setFromEuler(e);
    m4.compose(p.set(b.x, b.y, b.z), q, s.set(b.w, b.h, b.d)); inst.setMatrixAt(i, m4);
    inst.setColorAt(i, c.set(b.c));
  });
  inst.castShadow = true; inst.receiveShadow = true;
  scene.add(inst);
}

/* =========================================================
   PERSONNAGES
   ========================================================= */
const fbx = new FBXLoader();
const CLIPS = {};
// modèles humains libres (exemples officiels three.js, issus de Mixamo) : utilisés
// quand les fichiers Mixamo personnels (assets/characters/*.fbx) ne sont pas là
const gltfLoader = new GLTFLoader();
const FREE = { michelle: "assets/characters/libres/michelle.glb", soldier: "assets/characters/libres/soldier.glb", xbot: "assets/characters/libres/xbot.glb" };
const FREE_CACHE = {};
// désactivé : on garde les personnages générés en code (6 personnes différentes) tant qu'il n'y a pas de vrais modèles Mixamo
const FREE_ENABLED = false;
const loadFree = name => FREE_ENABLED ? (FREE_CACHE[name] = FREE_CACHE[name] || gltfLoader.loadAsync(FREE[name])) : Promise.reject(new Error("off"));
// on ne garde que les rotations des os : les animations passent d'un modèle à l'autre sans décalage
// animations libres : { état: { clip, src (squelette d'origine) } }
const FREE_ANIMS = {};
// transfert d'animation entre deux squelettes Mixamo dont la pose de repos diffère :
// rotation cible = repos cible × (repos source)⁻¹ × rotation source
function retarget(clip, srcRoot, dstRoot) {
  const c = clip.clone(), qa = new THREE.Quaternion(), qs = new THREE.Quaternion(), off = new THREE.Quaternion();
  c.tracks = c.tracks.filter(t => /\.quaternion$/.test(t.name)).map(t => {
    const name = t.name.slice(0, t.name.lastIndexOf("."));
    const s = srcRoot.getObjectByName(name), d = dstRoot.getObjectByName(name);
    if (!s || !d) return null;
    off.copy(d.userData.restQ || d.quaternion).multiply(qs.copy(s.userData.restQ || s.quaternion).invert());
    const v = Float32Array.from(t.values);
    for (let i = 0; i < v.length; i += 4) { qa.fromArray(v, i); qa.premultiply(off); qa.toArray(v, i); }
    return new THREE.QuaternionKeyframeTrack(t.name, t.times, v);
  }).filter(Boolean);
  return c;
}
const DIR_ANGLE = { down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };

/* ---------------------------------------------------------
   HUMAINS PROCÉDURAUX (remplaçants des modèles Mixamo)
   Corps sculpté (tour, poitrine, taille, hanches), visage complet,
   cheveux, vêtements, mains à doigts. Repère : le personnage regarde +z.
   --------------------------------------------------------- */
const latheGeo = (key, pts, seg = 32) => geo(key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg));
const limbGeo = (r1, r2, len) => geo(`limb${r1}_${r2}_${len}`, () => { const g = new THREE.CylinderGeometry(r1, r2, len, 20, 1); g.translate(0, -len / 2, 0); return g; });
const upGeo = (r1, r2, len) => geo(`up${r1}_${r2}_${len}`, () => { const g = new THREE.CylinderGeometry(r1, r2, len, 20, 1); g.translate(0, len / 2, 0); return g; });
const sph = (r, a = 22, b = 16) => geo(`s${r}_${a}`, () => new THREE.SphereGeometry(r, a, b));
const headGeo = () => geo("headShape", () => {
  const g = new THREE.SphereGeometry(0.1, 40, 30), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) { const k = Math.min(1, -y / 0.1); x *= 1 - k * 0.34; z *= 1 - k * 0.1; if (z < 0) z *= 1 - k * 0.25; }   // mâchoire, menton
    if (z > 0 && y > -0.02) z *= 1.04;                                                                                         // front
    p.setXYZ(i, x * 0.88, y * 1.16, z);
  }
  g.computeVertexNormals();
  return g;
});

function makeHuman(look) {
  const f = look.gender !== "m";
  const root = new THREE.Group(), j = { eyes: [] };
  root.scale.setScalar(f ? 1 : 1.05);
  const P = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const M = (parent, g, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(g, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
  const skin = mat(look.skin, { r: 0.48 }), top = mat(look.top, { r: 0.88 }), bottom = mat(look.bottom, { r: 0.82 });
  const hairM = mat(look.hair, { r: 0.62 }), shoeM = mat(look.shoes, { r: 0.55 }), soleM = mat(look.sole || "#efeae0", { r: 0.7 });
  const lipM = mat(look.lips || new THREE.Color(look.skin).multiplyScalar(0.72).getStyle(), { r: 0.45 });
  const accent = mat("#3ddc84", { r: 0.35 }), dark = mat("#1a1822", { r: 0.4 });

  /* ----- bassin & jambes ----- */
  const hips = P(root, 0, 0.93, 0); j.hips = hips;
  const pelvisPts = f ? [[0.001, -0.1], [0.1, -0.095], [0.152, -0.04], [0.168, 0.03], [0.15, 0.1]] : [[0.001, -0.1], [0.1, -0.095], [0.14, -0.04], [0.152, 0.03], [0.146, 0.1]];
  M(hips, latheGeo("pelvis" + f, pelvisPts), bottom).scale.z = 0.74;
  for (const s of [-1, 1]) {
    const L = s < 0 ? "L" : "R";
    const thigh = P(hips, s * 0.086, -0.05, 0); j["thigh" + L] = thigh;
    M(thigh, sph(0.08), bottom);
    M(thigh, limbGeo(f ? 0.082 : 0.084, 0.056, 0.41), bottom);
    const knee = P(thigh, 0, -0.41, 0); j["knee" + L] = knee;
    M(knee, sph(0.057), bottom);
    M(knee, limbGeo(0.056, 0.04, 0.4), look.shorts ? skin : bottom);
    const ankle = P(knee, 0, -0.4, 0); j["ankle" + L] = ankle;
    M(ankle, limbGeo(0.042, 0.045, 0.04), shoeM, 0, 0.02, 0);
    const up = M(ankle, sph(0.06), shoeM, 0, -0.025, 0.055); up.scale.set(0.84, 0.66, 1.95);
    const sole = M(ankle, BOX, soleM, 0, -0.058, 0.05); sole.scale.set(0.1, 0.022, 0.27);
  }

  /* ----- buste ----- */
  const spine = P(hips, 0, 0.08, 0); j.spine = spine;
  const torsoPts = f
    ? [[0.15, 0.0], [0.134, 0.08], [0.118, 0.16], [0.126, 0.24], [0.145, 0.32], [0.15, 0.38], [0.145, 0.43], [0.112, 0.47], [0.06, 0.5], [0.001, 0.505]]
    : [[0.148, 0.0], [0.142, 0.08], [0.14, 0.16], [0.152, 0.24], [0.17, 0.32], [0.178, 0.38], [0.174, 0.43], [0.135, 0.47], [0.065, 0.5], [0.001, 0.505]];
  M(spine, latheGeo("torso" + f, torsoPts), top).scale.z = 0.66;
  if (f) for (const s of [-1, 1]) { const b = M(spine, sph(0.05), top, s * 0.05, 0.335, 0.048); b.scale.set(1, 0.85, 0.62); }
  // détails de tenue
  if (look.outfit === "hoodie") {
    const hood = M(spine, geo("hood", () => new THREE.TorusGeometry(0.08, 0.036, 10, 20, Math.PI)), top, 0, 0.46, -0.015); hood.rotation.set(-Math.PI / 2 + 0.35, 0, 0);
    const pocket = M(spine, BOX, mat(new THREE.Color(look.top).multiplyScalar(0.85).getStyle(), { r: 0.9 }), 0, 0.1, 0.087); pocket.scale.set(0.18, 0.09, 0.012);
    for (const s of [-1, 1]) M(spine, limbGeo(0.0045, 0.0045, 0.11), mat("#f1ece4", { r: 0.6 }), s * 0.035, 0.46, 0.098).rotation.x = 0.1;
  }
  if (look.outfit === "uniform") {
    M(spine, geo("belt", () => new THREE.TorusGeometry(0.148, 0.016, 8, 30)), dark, 0, 0.02, 0).rotation.x = Math.PI / 2;
    M(spine, BOX, mat("#f2c14e", { m: 0.9, r: 0.3 }), -0.07, 0.36, 0.118).scale.set(0.04, 0.05, 0.01);
    M(spine, BOX, dark, 0, 0.3, 0.118).scale.set(0.008, 0.3, 0.004);
  }
  if (look.outfit === "blazer") {
    const shirt = M(spine, BOX, mat("#f4f1ec", { r: 0.7 }), 0, 0.39, 0.098); shirt.scale.set(0.07, 0.15, 0.01);
    for (const s of [-1, 1]) { const lap = M(spine, BOX, mat(new THREE.Color(look.top).multiplyScalar(0.8).getStyle(), { r: 0.8 }), s * 0.045, 0.37, 0.1); lap.scale.set(0.035, 0.17, 0.01); lap.rotation.z = s * 0.35; }
  }
  if (look.outfit === "overalls") {
    const bib = M(spine, BOX, bottom, 0, 0.22, 0.09); bib.scale.set(0.17, 0.2, 0.02);
    for (const s of [-1, 1]) { const st = M(spine, BOX, bottom, s * 0.07, 0.36, 0.08); st.scale.set(0.03, 0.2, 0.02); st.rotation.x = -0.25; }
  }

  /* ----- bras & mains ----- */
  const sleeveLong = look.outfit !== "tshirt";
  for (const s of [-1, 1]) {
    const L = s < 0 ? "L" : "R";
    const sh = P(spine, s * (f ? 0.152 : 0.172), 0.415, 0); j["sh" + L] = sh;
    M(sh, sph(f ? 0.05 : 0.058), top).scale.set(1, 0.9, 0.9);
    M(sh, limbGeo(f ? 0.049 : 0.057, 0.04, 0.27), top);
    const el = P(sh, 0, -0.27, 0); j["el" + L] = el;
    M(el, sph(0.041), sleeveLong ? top : skin);
    M(el, limbGeo(0.04, 0.031, 0.23), sleeveLong ? top : skin);
    if (!sleeveLong) { const sl = M(sh, limbGeo(0.058, 0.052, 0.12), top); sl.position.y = 0; }
    const wr = P(el, 0, -0.235, 0); j["wr" + L] = wr;
    const palm = M(wr, sph(0.034), skin, 0, -0.045, 0); palm.scale.set(0.95, 1.3, 0.55);
    for (let k = 0; k < 4; k++) { const fi = M(wr, limbGeo(0.0085, 0.0068, 0.045 - Math.abs(k - 1.5) * 0.006), skin, (k - 1.5) * 0.0135, -0.083, 0.004); fi.rotation.x = -0.25; }
    const th = M(wr, limbGeo(0.009, 0.007, 0.04), skin, -s * 0.03, -0.035, 0.012); th.rotation.z = -s * 0.7;
  }

  /* ----- cou & tête ----- */
  const neck = P(spine, 0, 0.485, 0); j.neck = neck;
  M(neck, upGeo(0.05, 0.044, 0.08), skin);
  const head = P(neck, 0, 0.065, 0); j.head = head;
  const HC = 0.1;                                    // centre de la tête
  M(head, headGeo(), skin, 0, HC, 0.005);
  for (const s of [-1, 1]) {                         // oreilles
    const ear = M(head, sph(0.024, 14, 10), skin, s * 0.086, HC - 0.005, -0.005); ear.scale.set(0.38, 1, 0.66);
  }
  for (const s of [-1, 1]) {                         // yeux (blanc, iris, pupille) — clignent
    const eye = P(head, s * 0.033, HC + 0.012, 0.085); j.eyes.push(eye);
    M(eye, sph(0.0165, 16, 12), mat("#f4f1ec", { r: 0.25 })).scale.set(1.15, 0.85, 0.7);
    M(eye, sph(0.0095, 14, 10), mat(look.eye || "#4a2e1d", { r: 0.3 }), 0, 0, 0.0085);
    M(eye, sph(0.0048, 10, 8), mat("#0d0b0c", { r: 0.2 }), 0, 0, 0.0128);
    const brow = M(head, BOX, hairM, s * 0.034, HC + 0.037, 0.09); brow.scale.set(0.03, 0.0055, 0.008); brow.rotation.z = -s * 0.08;
  }
  const nose = M(head, geo("nose", () => new THREE.ConeGeometry(0.0125, 0.036, 12)), skin, 0, HC - 0.012, 0.1); nose.rotation.x = Math.PI / 2 + 0.25;
  const lipU = M(head, geo("lip", () => new THREE.CapsuleGeometry(0.0062, 0.02, 4, 10)), lipM, 0, HC - 0.045, 0.087); lipU.rotation.z = Math.PI / 2; lipU.scale.set(1, 1, 0.7);
  const lipL = M(head, geo("lip", () => new THREE.CapsuleGeometry(0.0062, 0.02, 4, 10)), lipM, 0, HC - 0.054, 0.085); lipL.rotation.z = Math.PI / 2; lipL.scale.set(1.1, 1, 0.7);
  j.lip = lipL; j.lipY = lipL.position.y;

  /* ----- cheveux & accessoires ----- */
  const capHair = () => { const c = M(head, geo("hairCap", () => new THREE.SphereGeometry(0.106, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.5)), hairM, 0, HC + 0.006, -0.012); c.scale.set(0.94, 1.17, 1.08); c.rotation.x = -0.55; return c; };
  const backHair = (low = 0.62) => { const b = M(head, geo(`hairBack${low}`, () => new THREE.SphereGeometry(0.108, 32, 16, Math.PI, Math.PI, Math.PI * 0.3, Math.PI * low)), hairM, 0, HC, -0.004); b.scale.set(0.95, 1.18, 1.08); return b; };
  if (look.style === "ponytail") {
    capHair(); backHair();
    const tie = M(head, geo("tie", () => new THREE.TorusGeometry(0.022, 0.007, 8, 16)), accent, 0, HC + 0.03, -0.108);
    const pony = P(head, 0, HC + 0.03, -0.11); j.pony = pony;
    [0.032, 0.034, 0.031, 0.026, 0.02, 0.013].forEach((r, i) => { const b = M(pony, sph(r), hairM, 0, -0.03 - i * 0.032, -0.012 - i * 0.006); b.scale.set(1, 1.3, 1); });
    tie.rotation.x = 0.4;
  } else if (look.style === "long") {
    capHair(); backHair(0.7);
    const back = M(head, BOX, hairM, 0, HC - 0.13, -0.075); back.scale.set(0.17, 0.25, 0.035);
    for (const s of [-1, 1]) { const lock = M(head, BOX, hairM, s * 0.086, HC - 0.07, 0.005); lock.scale.set(0.028, 0.2, 0.075); }
  } else if (look.style === "bun") {
    capHair(); backHair(0.55);
    M(head, sph(0.042), hairM, 0, HC + 0.07, -0.085);
  } else if (look.style === "short") {
    capHair();
    const fr = M(head, BOX, hairM, 0, HC + 0.07, 0.068); fr.scale.set(0.15, 0.03, 0.04); fr.rotation.x = -0.45;
  } else if (look.style === "cap") {
    capHair();
    const hat = mat(look.hat, { r: 0.6 });
    const cr = M(head, geo("capCrown", () => new THREE.SphereGeometry(0.112, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.45)), hat, 0, HC + 0.02, 0); cr.scale.set(0.95, 1.05, 1.05);
    const visor = M(head, BOX, hat, 0, HC + 0.055, 0.105); visor.scale.set(0.13, 0.012, 0.09); visor.rotation.x = 0.2;
  } else if (look.style === "hat") {
    capHair();
    const straw = mat(look.hat, { r: 0.92 });
    M(head, geo("brim", () => new THREE.CylinderGeometry(0.2, 0.2, 0.012, 32)), straw, 0, HC + 0.075, 0);
    M(head, geo("crown", () => new THREE.CylinderGeometry(0.088, 0.104, 0.09, 28)), straw, 0, HC + 0.125, 0);
    M(head, geo("band", () => new THREE.CylinderGeometry(0.105, 0.105, 0.022, 28)), mat("#7a4a2a", { r: 0.7 }), 0, HC + 0.092, 0);
  }
  if (look.beard) { const b = M(head, geo("beard", () => new THREE.SphereGeometry(0.103, 28, 14, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.4)), hairM, 0, HC, 0.004); b.scale.set(0.9, 1.16, 1.06); }
  if (look.glasses) for (const s of [-1, 1]) {
    M(head, geo("lens", () => new THREE.TorusGeometry(0.019, 0.0032, 8, 20)), dark, s * 0.034, HC + 0.012, 0.096);
    if (s > 0) { const br = M(head, BOX, dark, 0, HC + 0.014, 0.097); br.scale.set(0.03, 0.004, 0.004); }
  }
  if (look.phones) {
    M(head, geo("band", () => new THREE.TorusGeometry(0.112, 0.012, 10, 28, Math.PI)), dark, 0, HC + 0.01, -0.005);
    for (const s of [-1, 1]) {
      const cup = M(head, geo("cup", () => new THREE.CylinderGeometry(0.042, 0.042, 0.032, 22)), accent, s * 0.104, HC - 0.005, -0.005); cup.rotation.z = Math.PI / 2;
      const pad = M(head, geo("pad", () => new THREE.CylinderGeometry(0.036, 0.036, 0.012, 20)), dark, s * 0.088, HC - 0.005, -0.005); pad.rotation.z = Math.PI / 2;
    }
  }
  return { root, j, seed: Math.random() * 10 };
}

// Animation procédurale (utilisée tant qu'il n'y a pas de fichiers Mixamo)
function poseMannequin(m, state, t, phase) {
  const j = m.j, sideOf = L => (L === "L" ? -1 : 1);
  j.hips.position.set(0, 0.93, 0); j.hips.rotation.set(0, 0, 0);
  j.spine.rotation.set(0, 0, 0); j.neck.rotation.set(0, 0, 0); j.head.rotation.set(0, 0, 0);
  for (const L of ["L", "R"]) {
    j["thigh" + L].rotation.set(0, 0, 0); j["knee" + L].rotation.set(0, 0, 0); j["ankle" + L].rotation.set(0, 0, 0);
    j["sh" + L].rotation.set(0, 0, sideOf(L) * 0.1); j["el" + L].rotation.set(0, 0, 0); j["wr" + L].rotation.set(0, 0, 0);
  }
  if (state === "walk") {
    for (const L of ["L", "R"]) {
      const ph = phase + (L === "R" ? Math.PI : 0), s = Math.sin(ph), c = Math.cos(ph);
      const thigh = -s * 0.44, knee = 0.08 + Math.max(0, c) * 0.9;
      j["thigh" + L].rotation.x = thigh;
      j["knee" + L].rotation.x = knee;
      j["ankle" + L].rotation.x = -(thigh + knee) * 0.5 - (s > 0.5 ? 0.15 : 0);
      j["sh" + L].rotation.x = s * 0.4;
      j["el" + L].rotation.x = -0.22 - Math.max(0, -s) * 0.4;
    }
    j.hips.position.y = 0.91 + Math.abs(Math.cos(phase)) * 0.035;
    j.hips.rotation.y = Math.sin(phase) * 0.1; j.hips.rotation.z = Math.sin(phase) * 0.035;
    j.spine.rotation.y = -Math.sin(phase) * 0.17; j.spine.rotation.x = 0.04;
    j.head.rotation.y = Math.sin(phase) * 0.06;
  } else if (state === "typing") {
    j.hips.position.y = 0.52;
    for (const L of ["L", "R"]) {
      j["thigh" + L].rotation.x = -1.52; j["knee" + L].rotation.x = 1.5; j["ankle" + L].rotation.x = 0.05;
      j["sh" + L].rotation.x = -0.62; j["sh" + L].rotation.z = sideOf(L) * 0.2;
      j["el" + L].rotation.x = -0.95 + Math.sin(t * 16 + (L === "R" ? 1.7 : 0)) * 0.05;
      j["wr" + L].rotation.x = 0.3;
    }
    j.spine.rotation.x = 0.1; j.head.rotation.x = 0.2 + Math.sin(t * 1.1) * 0.03;
  } else {
    const br = Math.sin(t * 1.7), sway = Math.sin(t * 0.45 + m.seed);
    j.hips.position.x = sway * 0.012; j.hips.rotation.z = sway * 0.02; j.spine.rotation.z = -sway * 0.02;
    j.spine.rotation.x = br * 0.012;
    j[sway > 0 ? "kneeL" : "kneeR"].rotation.x = 0.06;
    for (const L of ["L", "R"]) { j["sh" + L].rotation.x = br * 0.02; j["el" + L].rotation.x = -0.12; }
    // regard qui se promène
    j.head.rotation.y = Math.sin(t * 0.31 + m.seed) * 0.28 * Math.max(0, Math.sin(t * 0.13 + m.seed));
    j.head.rotation.x = Math.sin(t * 0.23 + m.seed) * 0.05;
    if (state === "talk") {
      j.shR.rotation.x = -0.5 + Math.sin(t * 4) * 0.12; j.shR.rotation.z = 0.28;
      j.elR.rotation.x = -1.0 + Math.sin(t * 5) * 0.2; j.wrR.rotation.z = Math.sin(t * 6) * 0.3;
      j.shL.rotation.x = -0.18 + Math.sin(t * 3.3) * 0.1; j.elL.rotation.x = -0.55;
      j.head.rotation.x = Math.sin(t * 6) * 0.05;
    }
    if (state === "wave") {
      j.shR.rotation.z = 2.75; j.shR.rotation.x = -0.15;
      j.elR.rotation.z = 0.45 + Math.sin(t * 11) * 0.45;
    }
  }
  // queue de cheval qui se balance
  if (j.pony) {
    j.pony.rotation.x = 0.22 + Math.sin(t * 2) * 0.04 + (state === "walk" ? Math.abs(Math.sin(phase)) * 0.18 : 0);
    j.pony.rotation.z = state === "walk" ? Math.sin(phase) * 0.18 : Math.sin(t * 1.3) * 0.04;
  }
  // bouche qui parle, yeux qui clignent
  j.lip.position.y = j.lipY - (state === "talk" ? Math.abs(Math.sin(t * 13)) * 0.007 : 0);
  const blink = ((t + m.seed) % 4.3) < 0.12 ? 0.12 : 1;
  j.eyes.forEach(e => { e.scale.y = blink; });
}
class Actor {
  constructor(id, o) {
    Object.assign(this, { id, x: 0, y: 0, fx: 0, fy: 0, t: 1, moving: false, dir: "down", heading: 0, state: "idle", phase: 0, dist: 0 }, o);
    this.root = new THREE.Group();
    this.def = CAST[this.cast];
    this.mann = makeHuman(this.def.look);
    this.root.add(this.mann.root);
    this.root.traverse(m => { m.userData.actor = this; });
    this.heading = DIR_ANGLE[this.dir];
    this.root.rotation.y = this.heading;
    scene.add(this.root);
    this.place();
  }
  place() {
    const k = this.moving ? this.t : 1;
    const x = this.moving ? this.fx + (this.x - this.fx) * k : this.x;
    const y = this.moving ? this.fy + (this.y - this.fy) * k : this.y;
    this.root.position.set(x + 0.5, 0, y + 0.5 + (this.sitOffset || 0));
  }
  async loadModel() {
    try {
      let obj = null, free = false;
      // sans animations (idle au minimum), un vrai personnage resterait figé en T : on garde le mannequin
      if (!CLIPS.idle && !this.def.free) return false;
      const src = this.def.model;
      // .glb (version optimisée) en priorité, sinon le .fbx d'origine
      try { obj = (await gltfLoader.loadAsync(src)).scene; obj.scale.setScalar(0.01); } catch { obj = null; }
      if (!obj) { try { obj = await fbx.loadAsync(src.replace(/\.glb$/, ".fbx")); obj.scale.setScalar(0.01); } catch { obj = null; } }
      if (!obj && this.def.free) { obj = cloneSkinned((await loadFree(this.def.free)).scene); free = true; }
      if (!obj) return false;
      if (free) {
        // mise à l'échelle automatique à la taille voulue, pieds posés au sol
        obj.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(obj), h = b.max.y - b.min.y || 1, k = (this.def.height || 1.72) / h;
        obj.scale.multiplyScalar(k);
        obj.position.y = -b.min.y * k;
        this.baseY = obj.position.y;
      }
      obj.traverse(m => {
        if (m.isMesh) {
          m.castShadow = true; m.receiveShadow = true;
          m.frustumCulled = false;
          const ms = Array.isArray(m.material) ? m.material : [m.material];
          const out = ms.map(mt => {
            if (!mt) return mt;
            if (free) {
              mt = mt.clone();   // chaque personnage a sa propre teinte de vêtements
              if (this.def.tint && !/visor/i.test(mt.name)) mt.color.multiply(new THREE.Color(this.def.tint));
              mt.envMapIntensity = 0.8;
            } else mt.shininess = Math.min(mt.shininess ?? 30, 30);
            if (mt.map) mt.map.colorSpace = THREE.SRGBColorSpace;
            return mt;
          });
          m.material = Array.isArray(m.material) ? out : out[0];
        }
        m.userData.actor = this;
        m.name = m.name.replace(/^mixamorig\d+/, "mixamorig");   // mixamorig1:Hips, mixamorig2:Hips… → mixamorigHips
      });
      if (free) this.bones = {
        lUp: obj.getObjectByName("mixamorigLeftUpLeg"), rUp: obj.getObjectByName("mixamorigRightUpLeg"),
        lLeg: obj.getObjectByName("mixamorigLeftLeg"), rLeg: obj.getObjectByName("mixamorigRightLeg"),
        lArm: obj.getObjectByName("mixamorigLeftArm"), rArm: obj.getObjectByName("mixamorigRightArm"),
        lFore: obj.getObjectByName("mixamorigLeftForeArm"), rFore: obj.getObjectByName("mixamorigRightForeArm"),
      };
      this.root.remove(this.mann.root);
      this.root.add(obj);
      this.model = obj;
      this.mixer = new THREE.AnimationMixer(obj);
      this.actions = {};
      for (const [k, clip] of Object.entries(CLIPS)) if (clip) this.actions[k] = this.mixer.clipAction(clip);
      if (free) {
        // 1) animations propres au modèle s'il en a (ex. Soldier : Idle / Walk)
        const own = (await loadFree(this.def.free)).animations;
        const ownClip = n => own.find(a => a.name.toLowerCase() === n);
        for (const k of ["idle", "walk"]) if (!this.actions[k] && ownClip(k)) this.actions[k] = this.mixer.clipAction(ownClip(k));
        // 2) sinon, animations transférées depuis Xbot (posture neutre, hochements de tête)
        for (const [k, a] of Object.entries(FREE_ANIMS)) {
          if (this.actions[k]) continue;
          if ((k === "talk" || k === "wave") && own.length > 2) continue;   // modèle avec ses propres anims : on reste naturel
          this.actions[k] = this.mixer.clipAction(retarget(a.clip, a.src, obj));
        }
      }
      this.current = null;
      this.applyState(true);
      return true;
    } catch { return false; }   // fichier absent : on garde le mannequin
  }
  setState(s) { if (s !== this.state) { this.state = s; this.applyState(); } }
  applyState(force) {
    if (!this.mixer) return;
    const want = this.actions[this.state] || (this.state === "talk" || this.state === "wave" ? this.actions.idle : null) || this.actions.idle;
    if (!want || (want === this.current && !force)) return;
    if (!this.current) want.reset().setEffectiveWeight(1).play();   // 1re animation : immédiate (pas de pose en T)
    else { want.reset().fadeIn(0.25).play(); if (this.current !== want) this.current.fadeOut(0.25); }
    this.current = want;
  }
  update(dt, t) {
    // orientation douce vers la direction de marche
    let target = DIR_ANGLE[this.dir], d = target - this.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.heading += d * Math.min(1, dt * 12);
    this.root.rotation.y = this.heading;
    if (this.mixer) {
      if (this.actions.walk) this.actions.walk.timeScale = this.walkScale || 1;
      this.mixer.update(dt);
      // pas d'animation "assis au clavier" : on plie la pose debout (jambes, bras vers le clavier)
      if (this.state === "typing" && !CLIPS.typing && this.bones && this.bones.lUp) {
        const B = this.bones, tt = t * 9;
        B.lUp.rotateX(-1.5); B.rUp.rotateX(-1.5);
        B.lLeg.rotateX(1.55); B.rLeg.rotateX(1.55);
        if (B.lArm) { B.lArm.rotateX(-0.9); B.rArm.rotateX(-0.9); }
        if (B.lFore) { B.lFore.rotateX(-0.25 + Math.sin(tt) * 0.06); B.rFore.rotateX(-0.25 + Math.sin(tt + 2) * 0.06); }
        this.model.position.y = (this.baseY || 0) - (this.def.height || 1.72) * 0.25;
      } else if (this.model && this.baseY !== undefined) this.model.position.y = this.baseY;
    } else {
      if (this.state === "walk") this.phase += dt * (this.stepRate || 13);
      poseMannequin(this.mann, this.state, t, this.phase);
    }
  }
}

/* =========================================================
   ÉTAT DU JEU (déplacements case par case, comme avant)
   ========================================================= */
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const STEP_MS = 360;
let player, npcs = [];
let held = [], paused = true, running = false;
let found = new Set(), lastRoom = null;
const coarse = window.matchMedia("(pointer: coarse)").matches;

const blocked = (x, y, who) => {
  if (!FLOOR.has(tileAt(x, y))) return true;
  if (isLocked(x, y)) return true;
  const o = occ[y] && occ[y][x];
  if (o && o.solid) return true;
  for (const n of npcs) if (n !== who && n.x === x && n.y === y) return true;
  if (player && who !== player && player.x === x && player.y === y) return true;
  return false;
};
function startStep(ent, dir) {
  const [dx, dy] = DIRS[dir];
  ent.dir = dir;
  if (blocked(ent.x + dx, ent.y + dy, ent)) return false;
  ent.fx = ent.x; ent.fy = ent.y; ent.x += dx; ent.y += dy;
  ent.moving = true; ent.t = 0;
  return true;
}
function bfs(sx, sy, goals, who, limit = 4000) {
  const key = (x, y) => y * W + x;
  const prev = new Map([[key(sx, sy), null]]);
  const q = [[sx, sy]];
  const isGoal = (x, y) => goals.some(([gx, gy]) => gx === x && gy === y);
  while (q.length && prev.size < limit) {
    const [x, y] = q.shift();
    if (isGoal(x, y)) {
      const path = []; let k = key(x, y);
      while (k !== key(sx, sy)) { path.unshift([k % W, Math.floor(k / W)]); k = prev.get(k); }
      return path;
    }
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (prev.has(k) || blocked(nx, ny, who)) continue;
      prev.set(k, key(x, y)); q.push([nx, ny]);
    }
  }
  return null;
}
const dirBetween = (ax, ay, bx, by) => bx > ax ? "right" : bx < ax ? "left" : by > ay ? "down" : "up";

function goInteract(target) {
  const cells = target.cast ? [[target.x, target.y]] : Array.from({ length: target.w }, (_, i) => [target.x + i, target.y]);
  const goals = [];
  cells.forEach(([x, y]) => Object.values(DIRS).forEach(([dx, dy]) => { if (!blocked(x + dx, y + dy, player) || (player.x === x + dx && player.y === y + dy)) goals.push([x + dx, y + dy]); }));
  const path = bfs(player.x, player.y, goals, player);
  if (!path) return;
  player.path = path;
  player.onArrive = () => {
    const [cx, cy] = target.cast ? [target.x, target.y] : cells.reduce((b, c) => Math.abs(c[0] - player.x) + Math.abs(c[1] - player.y) < Math.abs(b[0] - player.x) + Math.abs(b[1] - player.y) ? c : b);
    player.dir = dirBetween(player.x, player.y, cx, cy);
    interact();
  };
}
function facing() {
  const [dx, dy] = DIRS[player.dir];
  const fx = player.x + dx, fy = player.y + dy;
  const n = npcs.find(n => n.x === fx && n.y === fy);
  if (n) return n;
  const o = occ[fy] && occ[fy][fx];
  return o && o.act ? o : null;
}
function interact() {
  const t = facing();
  if (!t) return;
  if (t.cast) { if (!storyTalk(t)) talkTo(t); return; }
  Sound.ding();
  if (t.act === "restore") { storyRestore(); return; }   // la finale n'ouvre pas de section du portfolio
  // étape avec mini-jeu : il faut le réussir avant d'ouvrir la section
  const s = STEPS[step];
  if (storyOn() && s.act === t.act && s.game) { runGame(s.game, () => hooks.onInteract && hooks.onInteract(t.act)); return; }
  if (hooks.onInteract) hooks.onInteract(t.act);          // (main.js prévient l'enquête via Game.storyAct)
}
function updatePrompt() {
  const el = hooks.prompt;
  if (!el) return;
  const t = (!player.moving && !paused) ? facing() : null;
  if (!t) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = `<kbd>${coarse ? "Toucher" : "E"}</kbd><span>${t.label}</span>`;
}
let toastTimer = 0;
function toast(html, ms = 2200) {
  const el = hooks.toast;
  if (!el) return;
  el.innerHTML = html;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

/* ---------- bulles de dialogue ---------- */
function say(n, text) {
  if (!hooks.bubbles) return;
  if (!n.el) { n.el = document.createElement("div"); n.el.className = "bubble"; hooks.bubbles.appendChild(n.el); }
  n.say = { text, i: 0, acc: 0, until: performance.now() + 2400 + text.length * 55 };
  n.el.textContent = "";
  n.el.hidden = false;
}
function talkTo(n) {
  if (!n.moving && n.behavior !== "sit") n.dir = dirBetween(n.x, n.y, player.x, player.y);
  n.li = (n.li + 1) % n.lines.length;
  say(n, n.lines[n.li]);
  n.talkIn = 9000 + Math.random() * 9000;
}
const speaking = () => npcs.filter(n => n.say).length;
const tmpV = new THREE.Vector3();
function screenPos(x, y, z) {
  tmpV.set(x, y, z).project(camera);
  return [(tmpV.x * 0.5 + 0.5) * canvasEl.clientWidth, (-tmpV.y * 0.5 + 0.5) * canvasEl.clientHeight, tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1];
}
function updateSpeech(n, dt) {
  if (n.say) {
    const s = n.say;
    s.acc += dt * 1000;
    while (s.acc > 32 && s.i < s.text.length) { s.i++; s.acc -= 32; if (s.i % 3 === 0) Sound.blip(PITCH[n.cast] || 1); }
    n.el.textContent = s.text.slice(0, s.i);
    if (performance.now() > s.until) { n.say = null; n.el.hidden = true; }
  }
  n.talkIn -= dt * 1000;
  if (n.talkIn <= 0) {
    n.talkIn = 10000 + Math.random() * 12000;
    const [, , vis] = screenPos(n.root.position.x, 1.9, n.root.position.z);
    if (!paused && !n.say && speaking() < 2 && vis) say(n, n.lines[(n.li = (n.li + 1 + Math.floor(Math.random() * 2)) % n.lines.length)]);
  }
}

/* ---------- comportements ---------- */
const inArea = (n, x, y) => !n.area || (x >= n.area[0] && y >= n.area[1] && x <= n.area[2] && y <= n.area[3]);
function updateNpc(n, dt, t) {
  if (n.moving) {
    n.t += dt * 1000 / (STEP_MS * n.speed);
    if (n.t >= 1) { n.moving = false; n.t = 1; }
  } else if (n.behavior !== "sit") {
    n.next -= dt * 1000;
    if (n.next <= 0 && !n.say) {
      n.next = n.wait[0] + Math.random() * n.wait[1];
      if (n.behavior === "patrol") {
        let [gx, gy] = n.patrol[n.pi];
        if (n.x === gx && n.y === gy) { n.pi = (n.pi + 1) % n.patrol.length; n.next = 2200; }
        else if (!startStep(n, dirBetween(n.x, n.y, gx, gy))) n.next = 800;
        else n.next = 0;
      } else {
        const dirs = Object.keys(DIRS).sort(() => Math.random() - 0.5);
        for (const d of dirs) { const [dx, dy] = DIRS[d]; if (inArea(n, n.x + dx, n.y + dy) && tileAt(n.x + dx, n.y + dy) !== "d" && startStep(n, d)) break; }
      }
    }
  }
  n.walkScale = 1 / n.speed;
  n.stepRate = 13 / n.speed;
  n.setState(n.behavior === "sit" ? "typing" : n.moving ? "walk" : n.say ? "talk" : "idle");
  n.place();
  n.update(dt, t);
  updateSpeech(n, dt);
}

/* =========================================================
   L'INTRIGUE : « OPÉRATION ZERO-DAY »
   Le QG d'Audrey est piraté. Chaque indice (= une partie du portfolio)
   déverrouille la salle suivante, jusqu'à démasquer « SHADOW ».
   ========================================================= */
// (l'Arène CTF sert de hall d'entrée depuis le jardin : sa porte reste toujours ouverte)
const DOOR_OF = { about: "6,8", skills: "18,8", certifications: "30,8", projects: "6,13", writeups: "30,13" };
const ROOM_NAME = { about: "Le Bureau", skills: "L'Atelier", certifications: "La Salle des trophées", projects: "Le Labo", ctf: "L'Arène CTF", writeups: "La Bibliothèque" };
const STEPS = [
  { goal: "Trouve l'agent de sécurité dans le hall", npc: "guard", unlock: "about",
    talk: "Alerte ! Le QG a été piraté il y a dix minutes. J'ai tout verrouillé. La connexion suspecte vient de TON compte : commence par ton bureau." },
  { goal: "Fouille ton bureau (au fond à gauche)", act: "about", unlock: "skills", game: "logs",
    clue: "Journal de connexion : quelqu'un a ouvert ta session à 03:12… depuis l'Atelier." },
  { goal: "Récupère tes outils d'analyse dans l'Atelier", act: "skills", unlock: "projects", game: "pcap",
    clue: "Capture réseau : un flux chiffré part vers le Labo, sur le port 4444." },
  { goal: "Inspecte les postes du Labo", act: "projects", unlock: "certifications", event: "blackout",
    clue: "Un script signé « SHADOW » a été déposé sur un poste. Il est entré avec un badge cloné…" },
  { goal: "Vérifie les badges dans la Salle des trophées", act: "certifications",
    clue: "Le badge cloné a ouvert l'Arène CTF. SHADOW y a laissé un défi." },
  { goal: "Relève le défi de SHADOW dans l'Arène CTF", act: "ctf", unlock: "writeups", game: "cipher",
    clue: "Message déchiffré : « Ma technique est décrite dans votre propre bibliothèque. »" },
  { goal: "Identifie la technique de SHADOW à la Bibliothèque", act: "writeups",
    clue: "Technique identifiée ! Isole vite le serveur compromis : baies au fond du Labo." },
  { goal: "Isole le serveur compromis (baies au fond du Labo)", act: "restore", event: "resolve", game: "firewall",
    clue: "Serveur isolé, alarme coupée. Mais qui est SHADOW ? La visiteuse du hall a l'air bien calme…" },
  { goal: "Parle à la visiteuse dans le hall", npc: "recruiter",
    talk: "Bien joué… SHADOW, c'est moi : auditrice Red Team, engagée pour tester le QG. Ta réaction a été parfaite. Envoie ton rapport, je le transmets !" },
  { goal: "Envoie ton rapport d'incident (boîte aux lettres du jardin)", act: "contact", event: "finale",
    clue: "Rapport envoyé. Opération ZERO-DAY terminée : le QG est sécurisé !" },
  { goal: "Mission accomplie ! Explore librement le QG." },
];
const LAST = STEPS.length - 1, RESTORE = STEPS.findIndex(s => s.act === "restore");
const LINES = {
  alarm: {
    guard: ["Toutes les salles sont verrouillées. Suis l'enquête !", "Personne ne sort du hall tant que ce n'est pas réglé."],
    dev: ["Mon poste a lancé un script tout seul !", "Le port 4444 est ouvert… très mauvais signe.", "Quelqu'un a utilisé un badge cloné, j'en suis sûr."],
    orga: ["L'intrus a piraté le scoreboard !", "Il a laissé un drapeau… et un défi.", "Signé SHADOW. Quel cinéma."],
    gardener: ["J'ai vu une silhouette entrer cette nuit…", "Les caméras du jardin ont été coupées à 3 h.", "J'arrose, toi tu enquêtes."],
    recruiter: ["Une cyberattaque ? Comme c'est… intéressant.", "Ne faites pas attention à moi, je ne fais que passer.", "Je prends des notes. Pour l'entretien, bien sûr."],
  },
  calm: {
    guard: ["Alarme coupée. Beau travail !", "Badge vérifié ✓ Bonne visite !", "Le mot de passe « admin » ? Refusé."],
    dev: ["Tout est propre, j'ai relancé les scans.", "Ça compile ! …ah non.", "Café d'abord, exploit ensuite."],
    orga: ["Le scoreboard est revenu !", "Prête pour le prochain CTF ?", "Rappel : le format, c'est FLAG{...}"],
    gardener: ["Ces plantes sont mieux protégées que certains serveurs.", "J'arrose, tu patches.", "Belle journée pour un CTF, non ?"],
    recruiter: ["Une réaction exemplaire. Je recommande Audrey.", "Le rapport m'intéresse beaucoup.", "SHADOW vous salue !"],
  },
};
let step = 0, lastClue = "", queue = [], clueTimer = 0, blackoutT = 0, alarmBeep = 1;
let beacons = [], alarmLights = [], npcMarker = null;
const storyOn = () => step < LAST;
const alarmOn = () => step <= RESTORE;
const clueNo = () => STEPS.slice(0, step).filter(s => s.clue).length;
try { step = clamp(parseInt(localStorage.getItem("zeroday") || "0", 10) || 0, 0, LAST); } catch { step = 0; }
const saveStory = () => { try { localStorage.setItem("zeroday", String(step)); } catch { /* ignore */ } };

// état des portes, répliques et panneau de mission selon l'avancement
function applyStory() {
  const open = new Set(STEPS.slice(0, step).map(s => s.unlock).filter(Boolean));
  Object.entries(DOOR_OF).forEach(([act, k]) => { if (doors[k]) doors[k].locked = storyOn() && !open.has(act); });
  const set = alarmOn() ? LINES.alarm : LINES.calm;
  npcs.forEach(n => { n.lines = set[n.cast] || n.lines; n.li = 0; });
  updateMission();
}
function updateMission() {
  const el = hooks.mission;
  if (!el) return;
  const s = STEPS[step];
  el.innerHTML = `<p class="mission__tag"><i></i>Opération ZERO-DAY · ${storyOn() ? `étape ${step + 1}/${LAST}` : "terminée"}</p>
    <p class="mission__goal">${s.goal}</p>${lastClue && storyOn() ? `<p class="mission__clue">${lastClue}</p>` : ""}`;
  el.classList.toggle("is-alarm", alarmOn());
  el.classList.toggle("is-done", !storyOn());
}
function showCard(kind, title, text, ms = 6500) {
  const el = hooks.clue;
  if (!el) return;
  el.className = `clue clue--${kind}`;
  el.innerHTML = `<p class="clue__tag">${title}</p><p class="clue__text">${text}</p>`;
  void el.offsetWidth;
  el.classList.add("show");
  clearTimeout(clueTimer);
  clueTimer = setTimeout(() => el.classList.remove("show"), ms);
}
// une étape est accomplie : effets mis en file (joués quand le joueur reprend la main)
function completeStep(delay = 0) {
  const s = STEPS[step], at = performance.now() + delay;
  step++; saveStory();
  if (s.clue) { lastClue = s.clue; queue.push({ at, kind: "clue", n: clueNo(), text: s.clue }); }
  if (s.unlock) queue.push({ at: at + 400, kind: "unlock", act: s.unlock });
  if (s.event) queue.push({ at: at + 1200, kind: s.event });
  queue.push({ at: at + 300, kind: "refresh" });
}
function runQueue() {
  const now = performance.now();
  while (queue.length && !paused && queue[0].at <= now) {
    const q = queue.shift();
    if (q.kind === "clue") { Sound.clue(); showCard("clue", `Indice #${q.n}`, q.text); }
    else if (q.kind === "unlock") {
      const d = doors[DOOR_OF[q.act]];
      if (d) d.locked = false;
      Sound.unlock(); toast(`<b>${ROOM_NAME[q.act]}</b> déverrouillé`, 2600);
    } else if (q.kind === "blackout") { blackoutT = 2.4; Sound.power(); toast("<b>Coupure de courant !</b> SHADOW tente d'effacer ses traces…", 3000); }
    else if (q.kind === "resolve") { Sound.jingle(); toast("✓ <b>Alarme coupée</b> — le QG est hors de danger", 3000); burst(player.root.position); }
    else if (q.kind === "finale") {
      // grand final : fanfare, confettis, feux d'artifice… puis la carte de victoire
      setTimeout(() => { Sound.fanfare(); API.celebrate(); fireworks(player.root.position, 9); }, 600);
      setTimeout(() => burst(player.root.position, { n: 120, speed: 1.2 }), 1500);
      setTimeout(() => { if (hooks.onVictory) hooks.onVictory(stats()); else showCard("done", "Mission accomplie", "Merci d'avoir enquêté au QG d'Audrey !", 8000); }, 3400);
      npcs.forEach((n, i) => setTimeout(() => say(n, ["Bravo !", "Rapport reçu ✓", "Quelle enquête !", "Chapeau !", "Je recommande !"][i % 5]), 1200 + i * 300));
    } else if (q.kind === "refresh") applyStory();
  }
}
// l'objet de l'étape en cours a été consulté (appelé par main.js à l'ouverture d'une section)
function storyAct(act) {
  if (storyOn() && STEPS[step].act === act) completeStep(250);
}
function storyRestore() {
  if (storyOn() && STEPS[step].act === "restore") { runGame("firewall", () => completeStep(0)); return; }
  toast(alarmOn() ? "Baies protégées : termine d'abord l'enquête" : "✓ Serveurs opérationnels", 2400);
}
let lockedAt = 0;
function lockedHint() {
  const now = performance.now();
  if (now - lockedAt < 2500) return;
  lockedAt = now; Sound.locked();
  toast(`Porte verrouillée — ${STEPS[step].goal}`, 2600);
}
// répliques liées à l'enquête (sinon : bavardage normal)
function storyTalk(n) {
  const s = STEPS[step];
  if (!storyOn()) return false;
  if (!n.moving && n.behavior !== "sit") n.dir = dirBetween(n.x, n.y, player.x, player.y);
  if (s.npc === n.cast) {
    say(n, s.talk);
    n.talkIn = 15000;
    completeStep(Math.min(6000, 1500 + s.talk.length * 25));
    return true;
  }
  if (n.cast === "guard") { say(n, `Ton objectif : ${s.goal.charAt(0).toLowerCase()}${s.goal.slice(1)}.`); n.talkIn = 12000; return true; }
  return false;
}

/* ---------- ambiance d'alerte : gyrophares, lumières rouges, LED, coupure ---------- */
function buildAlarm() {
  const beamGeo = new THREE.ConeGeometry(0.75, 3.4, 24, 1, true);
  beamGeo.translate(0, -1.7, 0); beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: "#ff2a3a", transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const domeMat = new THREE.MeshStandardMaterial({ color: "#ff2a3a", emissive: new THREE.Color("#ff2a3a"), emissiveIntensity: 3, roughness: 0.3 });
  [[3.5, 8.5], [14.5, 8.5], [27.5, 8.5], [9.5, 13.5], [24.5, 13.5]].forEach(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, GLASS_H + 0.16, z);
    cyl(g, 0.09, 0.11, 0.06, "#2b3138", 0, 0, 0, { m: 0.7, r: 0.3 });
    const dome = mesh(g, geo("dome", () => new THREE.SphereGeometry(0.085, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), domeMat, 0, 0.06, 0, false);
    const rot = new THREE.Group(); rot.position.y = 0.1; rot.rotation.y = i * 1.3; g.add(rot);
    rot.add(new THREE.Mesh(beamGeo, beamMat));
    scene.add(g);
    beacons.push({ g, rot, dome });
  });
  [[9, 10.5], [27, 10.5], [18, 17]].forEach(([x, z]) => {
    const l = new THREE.PointLight("#ff2030", 0, 11, 1.6); l.position.set(x, 2.3, z); scene.add(l); alarmLights.push(l);
  });
  // repère "!" au-dessus du personnage à qui parler
  npcMarker = new THREE.Sprite(animated.markers[0].sprite.material);
  npcMarker.scale.set(0.5, 0.5, 1); npcMarker.renderOrder = 10; npcMarker.visible = false;
  scene.add(npcMarker);
}
function updateAmbience(dt, t) {
  const alarm = alarmOn(), pulse = 0.5 + 0.5 * Math.sin(t * 7);
  beacons.forEach(b => { b.g.visible = alarm; b.rot.rotation.y += dt * 4.2; });
  alarmLights.forEach((l, i) => { l.intensity = alarm ? (isNight ? 9 : 5) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 7 + i * 2))) : 0; });
  if (ledStripMat) {
    if (alarm) ledStripMat.emissive.setRGB(1, 0.08, 0.12).multiplyScalar(0.35 + pulse * 0.9);
    else ledStripMat.emissive.set(isNight ? "#22d3ee" : "#7fe9ff");
  }
  if (grade) grade.uniforms.uAlarm.value += ((alarm ? 1 : 0) - grade.uniforms.uAlarm.value) * Math.min(1, dt * 2);
  // lumières qui vacillent pendant l'alerte, et coupure de courant
  if (blackoutT > 0) blackoutT -= dt;
  const cut = blackoutT > 0 && !(blackoutT < 0.6 && hash(1, Math.floor(t * 14)) > 0.5);
  renderer.toneMappingExposure = (isNight ? 1.0 : 0.95) * (cut ? 0.12 : 1);
  if (isNight) nightLights.forEach((l, i) => { l.intensity = cut ? 0 : l.userData.on * (alarm && hash(i, Math.floor(t * 9)) < 0.06 ? 0.15 : 1); });
  // sirène discrète
  if (alarm && !paused && (alarmBeep -= dt) <= 0) { alarmBeep = 3.6; Sound.alarm(); }
  // repères : seulement la cible de l'étape en cours (après l'enquête : les flags restants)
  const s = STEPS[step];
  animated.markers.forEach(m => {
    m.sprite.visible = storyOn() ? s.act === m.act : (m.act !== "welcome" && m.act !== "restore" && !found.has(m.act));
  });
  const target = storyOn() && s.npc ? npcs.find(n => n.cast === s.npc) : null;
  if (npcMarker) {
    npcMarker.visible = !!target;
    if (target) npcMarker.position.set(target.root.position.x, 2.45 + Math.sin(t * 3) * 0.1, target.root.position.z);
  }
  // portes automatiques
  Object.values(doors).forEach(d => {
    const cx = d.o.x + 0.5, cz = d.o.y + 0.5;
    const near = !d.locked && [player, ...npcs].some(a => Math.abs(a.root.position.x - cx) < 0.9 && Math.abs(a.root.position.z - cz) < 1.7);
    d.open += ((near ? 1 : 0) - d.open) * Math.min(1, dt * 7);
    d.L.position.x = -d.open * 0.45; d.R.position.x = d.open * 0.45;
    const c = d.locked ? (0.4 + 0.6 * pulse) : 1;
    d.led.material.emissive.set(d.locked ? "#ff2a3a" : "#2bff9a").multiplyScalar(c);
    d.led.material.color.set(d.locked ? "#ff2a3a" : "#2bff9a");
  });
  runQueue();
}

/* =========================================================
   EXPÉRIENCE : mini-jeux, cinématique, mini-carte, guidage, musique
   ========================================================= */
const ui = {};
let cine = null, shakeT = 0, gameBusy = false;
const shake = s => { shakeT = Math.max(shakeT, s); };
const T0_KEY = "zeroday_t0";

// lance un mini-jeu (le monde se fige), puis la suite si réussi
function runGame(id, onWin) {
  if (gameBusy) return;
  if (!window.MiniGames) { onWin(); return; }
  gameBusy = true; API.pause(true); Sound.ding();
  window.MiniGames.run(id).then(ok => {
    gameBusy = false; API.pause(false);
    canvasEl.focus({ preventScroll: true });
    if (ok) { shake(0.3); Sound.clue(); onWin(); }
    else toast("Analyse interrompue — reviens quand tu veux", 2200);
  });
}

// éléments d'interface du jeu : cinématique, mini-carte, indicateur d'objectif, aide aux touches
function buildHud() {
  const host = canvasEl.parentElement;
  const mk = (cls, html) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; host.append(d); return d; };
  ui.cine = mk("cine", `<div class="cine__bar"></div><div class="cine__bar cine__bar--b"></div>
    <div class="cine__title"><p class="cine__kicker">QG d'Audrey · 03:14 · niveau d'alerte maximal</p>
    <h2 class="cine__h">Opération<span>ZERO-DAY</span></h2><p class="cine__skip">Clique ou appuie sur une touche pour passer</p></div>`);
  ui.mapWrap = mk("minimap");
  ui.mapWrap.setAttribute("aria-hidden", "true");
  const c = document.createElement("canvas"); c.width = c.height = 320; ui.mapWrap.append(c); ui.map = c.getContext("2d");
  ui.way = mk("waypoint", "<i></i><span></span>"); ui.way.setAttribute("aria-hidden", "true");
  ui.keys = mk("keyshint", coarse
    ? "Touche le sol pour te déplacer · touche un objet ou une personne pour interagir"
    : "<kbd>ZQSD</kbd> / <kbd>↑↓←→</kbd> se déplacer · <kbd>E</kbd> interagir · <kbd>J</kbd> dossier · <kbd>M</kbd> carte · molette : zoom");
  buildMapBase();
}
let keysTimer = 0;
function showKeys(ms) { ui.keys.classList.add("on"); clearTimeout(keysTimer); keysTimer = setTimeout(() => ui.keys.classList.remove("on"), ms); }

/* ---------- cinématique d'ouverture ---------- */
function startCinematic() {
  cine = { t: 0, dur: 8 };
  API.pause(true);
  ui.cine.classList.add("on");
  const skip = () => { if (cine && cine.t < cine.dur * 0.7) cine.t = cine.dur * 0.7; };
  window.addEventListener("keydown", skip, { once: true });
  ui.cine.addEventListener("pointerdown", skip, { once: true });
  Sound.alarm();
}
function endCinematic() {
  cine = null;
  ui.cine.classList.remove("on");
  API.pause(false);
  try { if (!localStorage.getItem(T0_KEY)) localStorage.setItem(T0_KEY, String(Date.now())); } catch { /* ignore */ }
  showCard("alert", "Alerte intrusion", "Le QG d'Audrey vient d'être piraté par un certain « SHADOW ». Toutes les salles sont verrouillées. Trouve l'agent de sécurité dans le hall pour lancer l'enquête.", 9000);
  showKeys(14000);
  shake(0.4);
}
const smooth = k => k * k * (3 - 2 * k);
function cineCamera(dt) {
  cine.t += dt;
  const k = Math.min(1, cine.t / cine.dur), c = new THREE.Vector3(18.5, 0, 12);
  const orbit = q => { const a = -1.15 + q * 1.5, r = 30 - q * 11; return new THREE.Vector3(c.x + Math.sin(a) * r, 19 - q * 7, c.z + Math.cos(a) * r); };
  const p = player.root.position, want = new THREE.Vector3(p.x, 0, p.z).add(new THREE.Vector3(0, 6.3, 7.9).multiplyScalar(zoom));
  if (k < 0.7) { camera.position.copy(orbit(k / 0.7)); camLook.set(c.x, 0.5, c.z); }
  else {
    const e = smooth((k - 0.7) / 0.3);
    camera.position.lerpVectors(orbit(1), want, e);
    camLook.lerpVectors(new THREE.Vector3(c.x, 0.5, c.z), new THREE.Vector3(p.x, 0.9, p.z), e);
  }
  camera.lookAt(camLook);
  if (k >= 1) endCinematic();
}

/* ---------- mini-carte radar ---------- */
const MPX = 12;
let mapBase = null;
function buildMapBase() {
  mapBase = document.createElement("canvas");
  mapBase.width = W * MPX; mapBase.height = H * MPX;
  const x = mapBase.getContext("2d");
  const COL = { ",": "#1a2a36", ";": "#1c2c38", ":": "#18303a", ".": "#1f3542", l: "#1b2d3a", x: "#20243a", d: "#2a4250", g: "#0f2a1c", p: "#3a3a32" };
  for (let y = 0; y < H; y++) for (let cx = 0; cx < W; cx++) {
    const c = grid[y][cx];
    x.fillStyle = c === "#" ? ((y === 0 || cx === 0 || cx === 36) ? "#5d6a74" : "#3b7f93") : (COL[c] || "#10202b");
    x.fillRect(cx * MPX, y * MPX, MPX, MPX);
  }
  // meubles et objets en relief léger
  OBJECTS.forEach(o => { if (o.solid && o.type !== "tree") { x.fillStyle = o.act ? "#35566a" : "#2a3d4a"; x.fillRect(o.x * MPX + 1, o.y * MPX + 1, o.w * MPX - 2, MPX - 2); } });
  x.fillStyle = "rgba(200,235,245,.55)"; x.font = "600 10px 'JetBrains Mono', monospace"; x.textAlign = "center";
  ROOMS.forEach(r => { if (r.name !== "Le jardin") x.fillText(r.name.replace(/^(Le |La |L')/, "").toUpperCase(), (r.x0 + r.x1 + 1) / 2 * MPX, (r.y0 + r.y1 + 1) / 2 * MPX + 3); });
}
function targetPos() {
  if (!storyOn()) return null;
  const s = STEPS[step];
  if (s.npc) { const n = npcs.find(m => m.cast === s.npc); return n ? n.root.position.clone().setY(1.8) : null; }
  const o = s.act && firstOfAct[s.act];
  return o ? new THREE.Vector3(o.x + o.w / 2, 1.6, o.y + 0.5) : null;
}
function drawMinimap(t) {
  const x = ui.map, S = 320, R = S / 2, K = 1.45;
  const px = player.root.position.x, pz = player.root.position.z;
  x.clearRect(0, 0, S, S);
  x.save();
  x.beginPath(); x.arc(R, R, R - 2, 0, Math.PI * 2); x.clip();
  x.fillStyle = "#050b12"; x.fillRect(0, 0, S, S);
  x.translate(R, R); x.scale(K, K); x.translate(-px * MPX, -pz * MPX);
  x.drawImage(mapBase, 0, 0);
  Object.values(doors).forEach(d => { x.fillStyle = d.locked ? "#ff3b4e" : "#2bff9a"; x.fillRect(d.o.x * MPX + 2, d.o.y * MPX + 3, MPX - 4, MPX - 6); });
  npcs.forEach(n => { x.fillStyle = "#d9f6ff"; x.beginPath(); x.arc(n.root.position.x * MPX, n.root.position.z * MPX, 4, 0, 7); x.fill(); });
  const tp = targetPos();
  if (tp) {
    const r = 7 + Math.sin(t * 5) * 2;
    x.strokeStyle = "#fb923c"; x.lineWidth = 3; x.beginPath(); x.arc(tp.x * MPX, tp.z * MPX, r + 5, 0, 7); x.stroke();
    x.fillStyle = "#fb923c"; x.beginPath(); x.arc(tp.x * MPX, tp.z * MPX, 5, 0, 7); x.fill();
  }
  x.restore();
  // la cible hors de la carte : petit triangle sur le bord
  if (tp) {
    const dx = (tp.x - px) * MPX * K, dz = (tp.z - pz) * MPX * K, dist = Math.hypot(dx, dz);
    if (dist > R - 18) {
      const a = Math.atan2(dz, dx);
      x.save(); x.translate(R + Math.cos(a) * (R - 16), R + Math.sin(a) * (R - 16)); x.rotate(a);
      x.fillStyle = "#fb923c"; x.beginPath(); x.moveTo(10, 0); x.lineTo(-6, -8); x.lineTo(-6, 8); x.closePath(); x.fill(); x.restore();
    }
  }
  // le joueur : flèche au centre
  x.save(); x.translate(R, R); x.rotate(-player.heading);
  x.fillStyle = "#22d3ee"; x.shadowColor = "#22d3ee"; x.shadowBlur = 12;
  x.beginPath(); x.moveTo(0, 14); x.lineTo(-9, -8); x.lineTo(0, -3); x.lineTo(9, -8); x.closePath(); x.fill();
  x.restore();
}

/* ---------- indicateur d'objectif au bord de l'écran ---------- */
function updateWaypoint() {
  const w = ui.way, p = targetPos();
  if (!p || cine || paused) { w.classList.remove("on"); return; }
  const dist = Math.hypot(p.x - player.root.position.x, p.z - player.root.position.z);
  tmpV.copy(p).project(camera);
  const Wd = canvasEl.clientWidth, Hd = canvasEl.clientHeight, m = 56;
  const sx = (tmpV.x * 0.5 + 0.5) * Wd, sy = (-tmpV.y * 0.5 + 0.5) * Hd, behind = tmpV.z > 1;
  if ((!behind && sx > m && sx < Wd - m && sy > m && sy < Hd - m) || dist < 2.5) { w.classList.remove("on"); return; }
  let dx = sx - Wd / 2, dy = sy - Hd / 2;
  if (behind) { dx = -dx; dy = -dy; }
  const a = Math.atan2(dy, dx);
  const k = Math.min((Wd / 2 - m) / Math.max(1e-3, Math.abs(Math.cos(a))), (Hd / 2 - m) / Math.max(1e-3, Math.abs(Math.sin(a))));
  w.style.transform = `translate(${Wd / 2 + Math.cos(a) * k}px, ${Hd / 2 + Math.sin(a) * k}px)`;
  w.firstChild.style.transform = `rotate(${a}rad)`;
  w.lastChild.textContent = `${Math.round(dist)} m`;
  w.classList.add("on");
}

/* ---------- musique d'ambiance générée (tendue pendant l'attaque, apaisée ensuite) ---------- */
Sound.cur = null; Sound.mus = null;
Sound.music = function (kind) {
  if (this.cur === kind) return;
  if (this.mus && this.ac) {
    const m = this.mus;
    m.g.gain.setTargetAtTime(0, this.ac.currentTime, 0.5);
    setTimeout(() => m.nodes.forEach(n => { try { n.stop(); } catch { /* déjà arrêté */ } }), 2500);
  }
  this.mus = null; this.cur = kind;
  if (!kind) return;
  const ac = this.ctx();
  if (!ac) { this.cur = null; return; }
  const alarm = kind === "alarm";
  const g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination);
  const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = alarm ? 480 : 850; f.Q.value = alarm ? 7 : 3; f.connect(g);
  const nodes = [], notes = alarm ? [55, 58.27, 82.41, 110] : [110, 138.59, 164.81, 220, 277.18];
  notes.forEach((fr, i) => {
    const o = ac.createOscillator(); o.type = alarm ? "sawtooth" : "triangle"; o.frequency.value = fr; o.detune.value = i % 2 ? 6 : -6;
    const og = ac.createGain(); og.gain.value = 0.9 / notes.length; o.connect(og).connect(f); o.start(); nodes.push(o);
  });
  const lfo = ac.createOscillator(); lfo.frequency.value = alarm ? 0.16 : 0.06;
  const lg = ac.createGain(); lg.gain.value = alarm ? 260 : 380; lfo.connect(lg).connect(f.frequency); lfo.start(); nodes.push(lfo);
  if (alarm) { const pu = ac.createOscillator(); pu.frequency.value = 1.5; const pg = ac.createGain(); pg.gain.value = 0.007; pu.connect(pg).connect(g.gain); pu.start(); nodes.push(pu); }
  g.gain.setTargetAtTime(alarm ? 0.02 : 0.014, ac.currentTime, 1.6);
  this.mus = { g, nodes };
};

/* ---------- bilan de fin ---------- */
function stats() {
  let t0 = 0;
  try { t0 = parseInt(localStorage.getItem(T0_KEY) || "0", 10); } catch { /* ignore */ }
  const seconds = t0 ? Math.max(1, Math.round((Date.now() - t0) / 1000)) : 0;
  const grade = !seconds ? "A" : seconds < 360 ? "S" : seconds < 600 ? "A" : seconds < 900 ? "B" : "C";
  return { seconds, grade, clues: STEPS.filter(s => s.clue).length, flags: found.size };
}

/* =========================================================
   CAMÉRA, LUMIÈRES, JOUR / NUIT
   ========================================================= */
let zoom = 1;
const camLook = new THREE.Vector3();
function updateCamera(dt, snap) {
  const p = player.root.position;
  const off = new THREE.Vector3(0, 6.3, 7.9).multiplyScalar(zoom);
  const want = new THREE.Vector3(p.x, 0, p.z).add(off);
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  camera.position.lerp(want, k);
  camLook.lerp(new THREE.Vector3(p.x, 0.9, p.z), k);
  camera.lookAt(camLook);
}
function applyTime(night) {
  isNight = night;
  // jour = fin d'après-midi dorée ; nuit = bleu profond + néons
  scene.background = new THREE.Color(night ? "#070b18" : "#e9cfa6");
  scene.fog = new THREE.FogExp2(night ? "#070b18" : "#e6cba3", night ? 0.022 : 0.016);
  hemi.intensity = night ? 0.12 : 0.55;
  hemi.color.set(night ? "#4a5fa8" : "#cfe2ff");
  hemi.groundColor.set(night ? "#120f1a" : "#7a6248");
  sun.intensity = night ? 0 : 3.1;
  moon.intensity = night ? 0.55 : 0;
  if (envDay) scene.environment = night ? envNight : envDay;
  scene.environmentIntensity = night ? 0.08 : 0.55;
  renderer.toneMappingExposure = night ? 1.0 : 0.95;
  if (bloom) { bloom.strength = night ? 0.5 : 0.2; bloom.threshold = night ? 0.75 : 0.92; bloom.radius = night ? 0.5 : 0.4; }
  if (grade) grade.uniforms.uNight.value = night ? 1 : 0;
  nightLights.forEach(l => { l.intensity = night ? l.userData.on : 0; });
  fireflies.visible = night;
}
let fireflies;
function buildFireflies() {
  const n = 28, pos = new Float32Array(n * 3);
  fireflies = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: "#d6ff8c", size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  fireflies.userData.seeds = Array.from({ length: n }, () => [rand(1, 35), rand(0.4, 1.8), rand(21.8, 25.8), rand(0, 6.28)]);
  fireflies.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(fireflies);
}
// gerbes de confettis / feux d'artifice (plusieurs en même temps)
const bursts = [];
function burst(at, o = {}) {
  const n = o.n || 70, h = o.y ?? 1.6, sp = o.speed || 1, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  const pal = o.colors || ["#3ddc84", "#f2c14e", "#e88aa0", "#9fd9ff", "#ffffff"];
  const vel = [];
  for (let i = 0; i < n; i++) {
    pos.set([at.x, h, at.z], i * 3);
    c.set(pal[i % pal.length]); col.set([c.r, c.g, c.b], i * 3);
    if (o.sphere) {   // explosion sphérique (feu d'artifice)
      const u = rand(-1, 1), a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u), v = rand(2.6, 3.4) * sp;
      vel.push([r * Math.cos(a) * v, u * v + 1, r * Math.sin(a) * v]);
    } else {
      const a = Math.random() * Math.PI * 2, v = rand(1.2, 3) * sp;
      vel.push([Math.cos(a) * v, rand(3, 5.5) * sp, Math.sin(a) * v]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: o.size || 0.08, vertexColors: true, transparent: true, depthWrite: false, blending: o.sphere ? THREE.AdditiveBlending : THREE.NormalBlending });
  const p = new THREE.Points(g, m);
  p.userData = { vel, life: o.life || 2, max: o.life || 2, grav: o.sphere ? 2.2 : 9, fade: !!o.sphere };
  scene.add(p); bursts.push(p);
}
// grand final : salves de feux d'artifice autour du joueur
function fireworks(center, waves = 7) {
  const pals = [["#22d3ee", "#9fe8ff", "#ffffff"], ["#fb923c", "#f2c14e", "#fff1c2"], ["#3ddc84", "#b6ffcf", "#ffffff"], ["#e88aa0", "#ffd1dc", "#c4b5fd"]];
  for (let i = 0; i < waves; i++) setTimeout(() => {
    const a = rand(0, Math.PI * 2), r = rand(1.2, 3.2);
    burst({ x: center.x + Math.cos(a) * r, z: center.z + Math.sin(a) * r - 1 }, { sphere: true, n: 110, y: rand(3.4, 4.6), colors: pals[i % pals.length], size: 0.11, life: 1.9 });
    Sound.pop();
  }, i * 420);
}
/* =========================================================
   BOUCLE
   ========================================================= */
let screenTimer = 0;
function frame() {
  if (!running) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  const night = document.documentElement.dataset.theme !== "light";
  if (night !== isNight) applyTime(night);

  // joueur
  if (!paused && !player.moving) {
    let d = held.length ? held[held.length - 1] : null;
    if (d) { player.path = []; player.onArrive = null; }
    else if (player.path.length) { const [nx, ny] = player.path[0]; d = dirBetween(player.x, player.y, nx, ny); }
    if (d) {
      if (startStep(player, d)) { if (!held.length) player.path.shift(); }
      else { player.path = []; const [dx, dy] = DIRS[d]; if (isLocked(player.x + dx, player.y + dy)) lockedHint(); }
    }
    else if (player.onArrive) { const f = player.onArrive; player.onArrive = null; f(); }
  }
  if (player.moving) {
    player.t += dt * 1000 / STEP_MS;
    if (player.t >= 1) {
      player.moving = false; player.t = 1; Sound.step();
      const room = roomAt(player.x, player.y);
      if (room && room !== lastRoom) { lastRoom = room; toast(room.name.toUpperCase(), 1500); }
    }
  }
  const walking = player.moving || (player.path.length && !paused) || held.length;
  player.setState(player.hop > 0 ? "wave" : walking ? "walk" : "idle");
  if (player.hop > 0) player.hop -= dt;
  player.place();
  player.update(dt, t);
  npcs.forEach(n => updateNpc(n, dt, t));
  updatePrompt();

  // décor animé
  if ((screenTimer -= dt) <= 0) { screenTimer = 0.25; drawScreens(t); }
  animated.flags.forEach(cl => {
    const pa = cl.geometry.attributes.position, b = cl.userData.base;
    for (let i = 0; i < pa.count; i++) { const x = b[i * 3]; pa.array[i * 3 + 2] = Math.sin(t * 4 - x * 4) * 0.08 * x; }
    pa.needsUpdate = true; cl.geometry.computeVertexNormals();
  });
  animated.leds.forEach((l, i) => { l.material.emissiveIntensity = hash(i, Math.floor(t * 4 + i)) > 0.35 ? 2 : 0.1; l.material.emissive.set(alarmOn() ? (i % 3 ? "#ff2a3a" : "#ff8a3a") : (i % 3 ? "#22d3ee" : "#3ddc84")); });
  animated.markers.forEach(m => { m.sprite.position.y = m.y + Math.sin(t * 3) * 0.12; });
  // les arbres deviennent transparents s'ils cachent le personnage
  animated.trees.forEach(({ o, crowns }) => {
    const hide = o.y + 0.5 > player.root.position.z && Math.abs(o.x + 0.5 - player.root.position.x) < 2.2 && o.y - player.root.position.z < 4;
    crowns.forEach(c => { c.material.opacity += ((hide ? 0.3 : 1) - c.material.opacity) * 0.15; c.material.depthWrite = c.material.opacity > 0.9; });
  });
  if (fireflies.visible) {
    const pa = fireflies.geometry.attributes.position;
    fireflies.userData.seeds.forEach(([x, y, z, ph], i) => pa.setXYZ(i, x + Math.sin(t * 0.6 + ph) * 0.8, y + Math.sin(t * 1.3 + ph * 2) * 0.3, z + Math.cos(t * 0.5 + ph) * 0.6));
    pa.needsUpdate = true;
    fireflies.material.opacity = 0.6 + Math.sin(t * 3) * 0.3;
  }
  for (let b = bursts.length - 1; b >= 0; b--) {
    const p = bursts[b], u = p.userData, pa = p.geometry.attributes.position, v = u.vel;
    v.forEach((vv, i) => { vv[0] *= 1 - dt * 0.8; vv[2] *= 1 - dt * 0.8; vv[1] -= u.grav * dt; pa.setXYZ(i, pa.getX(i) + vv[0] * dt, Math.max(0.02, pa.getY(i) + vv[1] * dt), pa.getZ(i) + vv[2] * dt); });
    pa.needsUpdate = true;
    u.life -= dt;
    if (u.fade) p.material.opacity = clamp(u.life / (u.max * 0.6), 0, 1);
    if (u.life <= 0) { scene.remove(p); p.geometry.dispose(); p.material.dispose(); bursts.splice(b, 1); }
  }

  updateAmbience(dt, t);
  updateCamera(dt);
  // bulles au-dessus des têtes
  for (const n of npcs) {
    if (!n.el || n.el.hidden) continue;
    const [sx, sy, vis] = screenPos(n.root.position.x, n.behavior === "sit" ? 1.6 : 2.05, n.root.position.z);
    n.el.style.left = `${sx}px`; n.el.style.top = `${sy}px`;
    n.el.style.visibility = vis ? "visible" : "hidden";
  }
  if (composer) { if (grade) grade.uniforms.uTime.value = t % 100; composer.render(dt); }
  else renderer.render(scene, camera);
}

/* =========================================================
   COMMANDES
   ========================================================= */
const KEYMAP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", z: "up", w: "up", s: "down", q: "left", a: "left", d: "right" };
function onKeyDown(e) {
  if (paused || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  Sound.ctx();
  const d = KEYMAP[k];
  if (d) { e.preventDefault(); if (!held.includes(d)) held.push(d); return; }
  if (k === "e" || k === "Enter" || k === " ") { e.preventDefault(); interact(); }
}
function onKeyUp(e) { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; const d = KEYMAP[k]; if (d) held = held.filter(x => x !== d); }
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function pick(e) {
  const r = canvasEl.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = [...interactive, ...npcs.map(n => n.root)];
  const hit = ray.intersectObjects(targets, true)[0];
  if (hit) { const u = hit.object.userData; if (u.actor) return { actor: u.actor }; if (u.target) return { obj: u.target }; }
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(groundPlane, p)) return { tile: [Math.floor(p.x), Math.floor(p.z)] };
  return null;
}
function onPointer(e) {
  if (paused) return;
  Sound.ctx();
  const h = pick(e);
  if (!h) return;
  if (h.actor && h.actor !== player) return goInteract(h.actor);
  if (h.obj) return goInteract(h.obj);
  if (h.tile && !blocked(h.tile[0], h.tile[1], player)) {
    const path = bfs(player.x, player.y, [h.tile], player);
    if (path) { player.path = path; player.onArrive = null; }
  }
}
let hoverT = 0;
function onHover(e) {
  if (paused || performance.now() - hoverT < 90) return;
  hoverT = performance.now();
  const h = pick(e);
  canvasEl.style.cursor = h && (h.obj || (h.actor && h.actor !== player)) ? "pointer" : "default";
}

/* =========================================================
   CONSTRUCTION & API
   ========================================================= */
function resize() {
  const w = canvasEl.clientWidth, h = canvasEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  camera.aspect = w / h;
  camera.fov = w < 640 ? 52 : 40;
  camera.updateProjectionMatrix();
}

async function loadCast(progress) {
  const files = Object.entries(ANIM_FILES);
  let done = 0;
  const total = files.length + 1 + npcs.length;
  const tick = () => progress && progress(Math.round(++done / total * 100));
  await Promise.all(files.map(async ([k, url]) => {
    try {
      const a = await fbx.loadAsync(url);
      const clip = a.animations[0];
      if (clip) {
        // "sur place" : on retire le déplacement horizontal des hanches
        clip.tracks.forEach(tr => {
          tr.name = tr.name.replace(/^mixamorig\d+/, "mixamorig");
          if (/Hips\.position$/.test(tr.name)) { const v = tr.values; for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; } }
        });
        CLIPS[k] = clip;
      }
    } catch { CLIPS[k] = null; }
    tick();
  }));
  // animations manquantes : on prend celles des modèles libres
  const by = (g, n) => g.animations.find(a => a.name === n);
  try {
    const xb = await loadFree("xbot");   // posture neutre (debout détendu, marche naturelle, hochements de tête)
    for (const [state, name] of [["idle", "idle"], ["walk", "walk"], ["talk", "agree"], ["wave", "headShake"]]) {
      const clip = by(xb, name);
      if (clip) FREE_ANIMS[state] = { clip, src: xb.scene };
    }
  } catch {}
  let real = 0;
  for (const a of [player, ...npcs]) { if (await a.loadModel()) real++; tick(); }
  return real;
}

const API = {
  init(opts) {
    hooks = opts;
    canvasEl = opts.canvas;
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, HQ ? 1.5 : 1.25));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
    clock = new THREE.Clock();
    const pmrem = new THREE.PMREMGenerator(renderer);
    // reflets : ciel physique de fin d'après-midi (jour) / pièce sombre (nuit)
    envNight = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    try {
      const skyScene = new THREE.Scene(), sky = new Sky();
      sky.scale.setScalar(900);
      const u = sky.material.uniforms;
      u.turbidity.value = 6; u.rayleigh.value = 2.2; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.86;
      u.sunPosition.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 24), THREE.MathUtils.degToRad(35));
      skyScene.add(sky);
      envDay = pmrem.fromScene(skyScene, 0.02, 0.1, 1000).texture;
    } catch (e) { envDay = envNight; }
    scene.environment = envDay;

    hemi = new THREE.HemisphereLight("#cfe2ff", "#7a6248", 0.55);
    // soleil bas et chaud : ombres longues et douces
    sun = new THREE.DirectionalLight("#ffd6a8", 3.1);
    sun.position.set(W / 2 + 14, 17, H / 2 + 13);
    sun.target.position.set(W / 2, 0, H / 2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(HQ ? 4096 : 2048, HQ ? 4096 : 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -18, near: 1, far: 70 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
    moon = new THREE.DirectionalLight("#8ea4ff", 0);
    moon.position.set(W / 2 - 10, 20, H / 2 + 8); moon.target.position.set(W / 2, 0, H / 2);
    scene.add(hemi, sun, sun.target, moon, moon.target);

    makeScreens();
    buildFloors();
    buildWalls();
    buildRoomSigns();
    OBJECTS.forEach(buildObject);
    buildBooks();
    buildFireflies();
    // repères "!" au-dessus des lieux à visiter
    Object.entries(firstOfAct).forEach(([act, o]) => {
      // repère de mission : losange lumineux avec un "!" (style jeu moderne)
      const tex = canvasTex(256, (x, s) => {
        x.clearRect(0, 0, s, s);
        const c = s / 2;
        const g = x.createRadialGradient(c, c, 10, c, c, c); g.addColorStop(0, "rgba(255,190,90,.55)"); g.addColorStop(1, "rgba(255,190,90,0)");
        x.fillStyle = g; x.fillRect(0, 0, s, s);
        x.save(); x.translate(c, c); x.rotate(Math.PI / 4);
        x.fillStyle = "rgba(10,12,20,.85)"; x.fillRect(-58, -58, 116, 116);
        x.strokeStyle = "#ffb547"; x.lineWidth = 8; x.strokeRect(-58, -58, 116, 116);
        x.restore();
        x.fillStyle = "#ffcf6e"; x.font = "800 96px 'Space Grotesk', system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText("!", c, c + 4);
      });
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      const y = o.type === "flag" ? 3.4 : o.type === "shelf" ? 2.5 : o.type === "screen" ? 2.4 : o.type === "rack" ? 2.4 : 1.9;
      sp.scale.set(0.55, 0.55, 1); sp.position.set(o.x + o.w / 2, y, o.y + 0.5); sp.renderOrder = 10;
      scene.add(sp);
      animated.markers.push({ act, sprite: sp, y });
    });
    buildAlarm();

    // personnages
    player = new Actor("player", { cast: "player", x: 18, y: 24, dir: "up", path: [], onArrive: null, hop: 0 });
    const npc = (o) => new Actor(o.cast, Object.assign({ next: 1500, talkIn: 4000 + Math.random() * 8000, li: 0, speed: 1.6, wait: [1500, 3000] }, o));
    npcs = [
      npc({ cast: "guard", label: "Parler à l'agent de sécurité", x: 3, y: 10, dir: "right", behavior: "patrol", speed: 1.5, wait: [0, 0], pi: 1,
        patrol: [[3, 10], [33, 10], [33, 11], [3, 11]],
        lines: ["Badge vérifié ✓ Bonne visite !", "Ici, le pare-feu, c'est moi.", "Aucune intrusion détectée… pour l'instant.", "Pense à verrouiller ta session !", "Le mot de passe « admin » ? Refusé."] }),
      npc({ cast: "dev", label: "Parler au collègue", x: 9, y: 16, dir: "up", behavior: "sit", sitOffset: 0.05,
        lines: ["Je relance le scan nmap…", "Qui a laissé le port 22 ouvert ?", "Ça compile ! …ah non.", "Tu as lu les writeups d'Audrey ? Malin.", "Café d'abord, exploit ensuite."] }),
      npc({ cast: "orga", label: "Parler à l'orga du CTF", x: 16, y: 17, dir: "down", behavior: "wander", area: [14, 16, 22, 18], speed: 1.7, wait: [2500, 4000],
        lines: ["Prêt·e pour le prochain CTF ?", "Rappel : le format, c'est FLAG{...}", "Pas de partage de flags, hein !", "Le scoreboard bouge vite ce soir."] }),
      npc({ cast: "gardener", label: "Parler au jardinier", x: 25, y: 24, dir: "left", behavior: "wander", area: [21, 22, 35, 25], speed: 1.9, wait: [2500, 4000],
        lines: ["Ces plantes sont mieux protégées que certains serveurs.", "J'arrose, tu patches.", "Un mot de passe, c'est comme une brosse à dents : on ne le prête pas.", "Belle journée pour un CTF, non ?"] }),
      npc({ cast: "recruiter", label: "Parler à la visiteuse", x: 16, y: 9, dir: "left", behavior: "wander", area: [13, 9, 20, 9], speed: 1.8, wait: [3000, 5000],
        lines: ["Je viens découvrir le portfolio d'Audrey.", "Le Labo, c'est par où ?", "Des writeups détaillés… intéressant !", "Je prends des notes pour l'entretien."] }),
    ];
    lastRoom = roomAt(player.x, player.y);
    applyStory();   // portes, répliques et mission selon l'avancement sauvegardé

    resize();
    window.addEventListener("resize", resize);
    new ResizeObserver(resize).observe(canvasEl);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", () => { held = []; });
    canvasEl.addEventListener("pointerdown", onPointer);
    canvasEl.addEventListener("pointermove", onHover);
    canvasEl.addEventListener("wheel", e => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.3, 1.6); }, { passive: false });

    // chaîne de rendu : scène → occlusion ambiante → halo → étalonnage → sortie
    try {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      if (HQ) {
        gtao = new GTAOPass(scene, camera, 1, 1);
        gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.6, thickness: 1, scale: 1.1, samples: 16, distanceFallOff: 1 });
        gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
        gtao.blendIntensity = 0.85;
        composer.addPass(gtao);
      }
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.4, 0.92);
      composer.addPass(bloom);
      grade = new ShaderPass(GradeShader);
      composer.addPass(grade);
      composer.addPass(new OutputPass());
    } catch (e) { composer = null; }
    resize();

    applyTime(document.documentElement.dataset.theme !== "light");
    player.place();
    updateCamera(0, true);
    running = true;
    frame();
    // chargement des vrais personnages en arrière-plan
    loadCast(opts.onProgress).then(n => opts.onLoaded && opts.onLoaded(n));
  },
  pause(p) { paused = !!p; held = []; if (p) { player.path = []; player.onArrive = null; } updatePrompt(); },
  stop() { running = false; },
  resume() { if (!running) { running = true; clock.getDelta(); resize(); frame(); } },
  setFound(s) { found = new Set(s); },
  toast,
  teleport(act) {
    const o = firstOfAct[act];
    if (!o) return;
    // accès direct depuis la carte : on ouvre la porte de la salle pour ne pas rester enfermé
    if (DOOR_OF[act] && doors[DOOR_OF[act]]) doors[DOOR_OF[act]].locked = false;
    for (const [dx, dy, dir] of [[0, 1, "up"], [0, -1, "down"], [-1, 0, "right"], [1, 0, "left"]]) {
      for (let i = 0; i < o.w; i++) {
        const x = o.x + i + dx, y = o.y + dy;
        if (!blocked(x, y, player)) {
          Object.assign(player, { x, y, moving: false, path: [], dir }); player.heading = DIR_ANGLE[dir];
          player.place(); updateCamera(0, true); lastRoom = roomAt(x, y); return;
        }
      }
    }
  },
  party() {
    toast("<b>↑↑↓↓←→←→BA</b> — mode fête activé !", 2600);
    this.celebrate();
    const lines = { guard: "Code Konami… accès accordé !", dev: "Hein ? C'était quoi ça ?", orga: "Flag bonus ! Bien joué.", gardener: "Ah, la jeunesse !", recruiter: "Je note : connaît le code Konami." };
    npcs.forEach((n, i) => setTimeout(() => say(n, lines[n.cast]), i * 250));
  },
  celebrate() { player.hop = 1.6; Sound.jingle(); burst(player.root.position); },
  setSound(on) { Sound.on = !!on; },
  // ---- intrigue ----
  storyAct,
  intro() {
    updateMission();
    if (step === 0) {
      Sound.alarm();
      showCard("alert", "Alerte intrusion", "Le QG d'Audrey vient d'être piraté. Toutes les salles sont verrouillées. Trouve l'agent de sécurité dans le hall pour lancer l'enquête.", 9000);
    } else if (storyOn()) toast(`Reprise de l'enquête — <b>${STEPS[step].goal}</b>`, 3600);
    else toast("Bon retour au QG ! L'enquête est terminée, explore librement.", 3200);
  },
  resetStory() {
    step = 0; lastClue = ""; queue = []; blackoutT = 0; saveStory();
    try { localStorage.setItem(T0_KEY, String(Date.now())); } catch { /* ignore */ }   // le chrono repart
    applyStory();
    player.x = 18; player.y = 24; player.dir = "up"; player.moving = false; player.path = [];
    player.place(); updateCamera(0, true);
    this.intro();
  },
};

try {
  const test = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl");
  if (!test) throw new Error("WebGL indisponible");
  window.Game = API;
  window.dispatchEvent(new Event("game-ready"));
} catch (err) {
  console.warn(err);
  window.dispatchEvent(new Event("game-failed"));
}