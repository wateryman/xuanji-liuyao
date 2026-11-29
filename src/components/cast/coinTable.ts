import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { audio } from '../../engine/audio';
import { CoinSide, CoinTriple } from '../../engine/coins';

/**
 * 三维卜案：红木案面 + 八卦锦垫 + 灵龟 + 三枚方孔乾隆通寶
 * 铜钱运动：抛物线飞行 → 衰减弹跳 → 欧拉盘式旋转趋停，最终精确落在随机源给定的字/背面。
 */

const R = 0.5; // 钱径
const H = 0.07; // 钱厚
const G = 22; // 重力
const MAT_Y = 0.045;
const REST_Y = MAT_Y + H / 2;
const MAT_CENTER = new THREE.Vector3(0, 0, 0.45);
const SHELL_HOME = new THREE.Vector3(0, 1.75, -1.95);
const MOUTH = new THREE.Vector3(0, 1.45, -1.15);

const BASE_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

// ───────────────────────── 纹理 ─────────────────────────

function drawManchu(g: CanvasRenderingContext2D, x: number, y: number, flip: number, lw: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x, y - 175);
  g.lineTo(x, y + 140);
  [-110, -45, 20].forEach((k, i) => {
    g.moveTo(x, y + k);
    g.quadraticCurveTo(x - 48 * flip, y + k + 8, x - (34 + i * 6) * flip, y + k + 40);
  });
  g.moveTo(x, y + 70);
  g.bezierCurveTo(x + 55 * flip, y + 60, x + 55 * flip, y + 128, x, y + 118);
  g.moveTo(x, y + 140);
  g.quadraticCurveTo(x - 30 * flip, y + 182, x - 60 * flip, y + 168);
  g.stroke();
  g.restore();
}

function drawCoinFace(g: CanvasRenderingContext2D, ox: number, side: CoinSide, bump: boolean) {
  const cx = ox + 512;
  const cy = 512;
  const Rp = 508;
  const rimIn = Rp * 0.84;
  const hole = 102;
  const guo = 136;

  g.save();
  g.beginPath();
  g.arc(cx, cy, Rp, 0, Math.PI * 2);
  g.clip();

  // 地章
  if (bump) {
    g.fillStyle = '#505050';
    g.fillRect(ox, 0, 1024, 1024);
  } else {
    const fg = g.createRadialGradient(cx - 140, cy - 160, 40, cx, cy, Rp);
    fg.addColorStop(0, '#8d6b37');
    fg.addColorStop(0.6, '#6e4f26');
    fg.addColorStop(1, '#4c3416');
    g.fillStyle = fg;
    g.fillRect(ox, 0, 1024, 1024);
    // 细砂地纹
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(30,20,8,0.18)' : 'rgba(190,150,90,0.12)';
      g.fillRect(ox + Math.random() * 1024, Math.random() * 1024, 2, 2);
    }
  }

  const raised = bump ? '#e8e8e8' : '#ad8546';
  const raisedEdge = bump ? '#bdbdbd' : '#c59c5a';

  // 外郭
  g.beginPath();
  g.arc(cx, cy, Rp, 0, Math.PI * 2);
  g.arc(cx, cy, rimIn, 0, Math.PI * 2, true);
  g.fillStyle = raised;
  g.fill('evenodd');
  if (!bump) {
    g.strokeStyle = raisedEdge;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, Rp - 10, Math.PI * 0.9, Math.PI * 1.7);
    g.stroke();
    g.strokeStyle = 'rgba(25,15,5,0.55)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, rimIn - 2, 0, Math.PI * 2);
    g.stroke();
  }

  // 内郭（方孔边框）
  g.fillStyle = raised;
  g.fillRect(cx - guo, cy - guo, guo * 2, guo * 2);
  if (!bump) {
    g.strokeStyle = 'rgba(25,15,5,0.5)';
    g.lineWidth = 5;
    g.strokeRect(cx - guo - 2, cy - guo - 2, guo * 2 + 4, guo * 2 + 4);
  }
  g.fillStyle = bump ? '#000' : '#1a1007';
  g.fillRect(cx - hole, cy - hole, hole * 2, hole * 2);

  // 钱文
  if (side === 'front') {
    g.font = '700 205px "Noto Serif SC", "Songti SC", "STSong", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const glyphs: Array<[string, number, number]> = [
      ['乾', cx, cy - 292],
      ['隆', cx, cy + 300],
      ['通', cx + 294, cy + 4],
      ['寶', cx - 294, cy + 4],
    ];
    glyphs.forEach(([ch, x, y]) => {
      if (!bump) {
        g.fillStyle = 'rgba(20,12,4,0.6)';
        g.fillText(ch, x + 5, y + 6);
      }
      g.fillStyle = raised;
      g.fillText(ch, x, y);
    });
  } else {
    drawManchu(g, cx - 290, cy, 1, 30, bump ? '#dcdcdc' : 'rgba(20,12,4,0.6)');
    drawManchu(g, cx - 294, cy - 4, 1, 26, raised);
    drawManchu(g, cx + 290, cy, -1, 30, bump ? '#dcdcdc' : 'rgba(20,12,4,0.6)');
    drawManchu(g, cx + 286, cy - 4, -1, 26, raised);
  }

  if (!bump) {
    // 铜绿锈（多聚于地章凹处）
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = guo + 20 + Math.random() * (rimIn - guo - 20);
      const r = 6 + Math.random() * 26;
      g.fillStyle = `rgba(${62 + Math.random() * 30}, ${118 + Math.random() * 36}, ${96 + Math.random() * 30}, ${0.08 + Math.random() * 0.26})`;
      g.beginPath();
      g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, r, 0, Math.PI * 2);
      g.fill();
    }
    // 黑褐包浆与划痕
    for (let i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(25,15,6,0.16)';
      g.beginPath();
      g.arc(ox + Math.random() * 1024, Math.random() * 1024, 4 + Math.random() * 14, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(220,190,130,0.12)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const x = ox + Math.random() * 1024;
      const y = Math.random() * 1024;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (Math.random() - 0.5) * 160, y + (Math.random() - 0.5) * 160);
      g.stroke();
    }
  }
  g.restore();
}

function makeCoinTextures() {
  const mk = (bump: boolean) => {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const g = c.getContext('2d')!;
    g.fillStyle = bump ? '#505050' : '#5c4320';
    g.fillRect(0, 0, 2048, 1024);
    drawCoinFace(g, 0, 'front', bump);
    drawCoinFace(g, 1024, 'back', bump);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    if (!bump) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(false), bump: mk(true) };
}

/** 方孔圆钱几何体：正面(+z)取图集左半，背面(-z)取右半并镜像 */
function makeCoinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R, 0, Math.PI * 2, false);
  const s = R * 0.2;
  const hole = new THREE.Path();
  hole.moveTo(-s, -s);
  hole.lineTo(-s, s);
  hole.lineTo(s, s);
  hole.lineTo(s, -s);
  hole.lineTo(-s, -s);
  shape.holes.push(hole);
  const bevel = 0.012;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: H - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 64,
  });
  geo.translate(0, 0, -(H - bevel * 2) / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const nz = nor.getZ(i);
    if (Math.abs(nz) < 0.9) continue;
    const x = pos.getX(i);
    const y = pos.getY(i);
    const lu = (x / R) * 0.5 + 0.5;
    const lv = (y / R) * 0.5 + 0.5;
    if (nz > 0) uv.setXY(i, lu * 0.5, lv);
    else uv.setXY(i, 0.5 + (1 - lu) * 0.5, lv);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeWoodTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const warp = Math.sin(x * 0.0042 + Math.sin(y * 0.011) * 1.6) * 7 + Math.sin(x * 0.013 + y * 0.003) * 2.2;
      const ring = Math.sin(y * 0.085 + warp);
      const fine = Math.sin(y * 0.9 + x * 0.004 + warp * 3) * 0.5;
      const v = 0.5 + ring * 0.32 + fine * 0.1 + (Math.random() - 0.5) * 0.08;
      const i = (y * S + x) * 4;
      d[i] = 62 + v * 58;
      d[i + 1] = 28 + v * 26;
      d[i + 2] = 14 + v * 13;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeMatTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5e110d';
  g.fillRect(0, 0, S, S);
  // 织锦菱纹
  g.strokeStyle = 'rgba(140, 40, 30, 0.45)';
  g.lineWidth = 2;
  for (let k = -S; k < S * 2; k += 28) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + S, S);
    g.moveTo(k, S);
    g.lineTo(k + S, 0);
    g.stroke();
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(20,0,0,0.12)' : 'rgba(170,60,40,0.08)';
    g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }
  // 金线双边
  g.strokeStyle = '#b8914a';
  g.lineWidth = 10;
  g.strokeRect(46, 46, S - 92, S - 92);
  g.lineWidth = 3;
  g.strokeRect(70, 70, S - 140, S - 140);
  // 中央八卦（先天）
  const cx = S / 2;
  const cy = S / 2;
  g.globalAlpha = 0.5;
  g.strokeStyle = '#c9a259';
  g.lineWidth = 3;
  [150, 330, 360].forEach((r) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  });
  const order = ['111', '011', '010', '001', '000', '100', '101', '110'];
  order.forEach((bits, i) => {
    g.save();
    g.translate(cx, cy);
    g.rotate((i * Math.PI) / 4);
    g.fillStyle = '#c9a259';
    bits.split('').forEach((b, k) => {
      const y = -(190 + k * 34);
      if (b === '1') g.fillRect(-60, y, 120, 18);
      else {
        g.fillRect(-60, y, 52, 18);
        g.fillRect(8, y, 52, 18);
      }
    });
    g.restore();
  });
  // 太极
  g.globalAlpha = 0.42;
  g.fillStyle = '#c9a259';
  g.beginPath();
  g.arc(cx, cy, 110, -Math.PI / 2, Math.PI / 2);
  g.arc(cx, cy + 55, 55, Math.PI / 2, -Math.PI / 2, true);
  g.arc(cx, cy - 55, 55, Math.PI / 2, -Math.PI / 2, false);
  g.fill();
  g.beginPath();
  g.arc(cx, cy, 110, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 龟甲：盾板纹理 + 凹凸 */
function makeShellMaps() {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  cCtx.fillStyle = '#24130a';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const scute = (cx: number, cy: number, rx: number, ry: number, sides: number, rot: number) => {
    const poly = (ctx: CanvasRenderingContext2D, k: number) => {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = rot + (Math.PI * 2 * i) / sides;
        const x = cx + Math.cos(a) * rx * k;
        const y = cy + Math.sin(a) * ry * k;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    const grad = cCtx.createRadialGradient(cx - rx * 0.15, cy - ry * 0.15, rx * 0.05, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, '#b98140');
    grad.addColorStop(0.4, '#7f4a1d');
    grad.addColorStop(0.8, '#43210c');
    grad.addColorStop(1, '#1f0e05');
    poly(cCtx, 0.96);
    cCtx.fillStyle = grad;
    cCtx.fill();
    for (let ring = 0.84; ring >= 0.2; ring -= 0.13) {
      poly(cCtx, ring);
      cCtx.strokeStyle = 'rgba(24, 10, 3, 0.35)';
      cCtx.lineWidth = 2.5;
      cCtx.stroke();
    }
    poly(cCtx, 0.97);
    cCtx.strokeStyle = '#140802';
    cCtx.lineWidth = 7;
    cCtx.stroke();
    const bg = bCtx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, Math.max(rx, ry));
    bg.addColorStop(0, '#f0f0f0');
    bg.addColorStop(0.72, '#999');
    bg.addColorStop(1, '#111');
    poly(bCtx, 0.95);
    bCtx.fillStyle = bg;
    bCtx.fill();
    bCtx.strokeStyle = '#050505';
    bCtx.lineWidth = 10;
    bCtx.stroke();
  };
  [220, 365, 512, 659, 804].forEach((y, i) => scute(512, y, i === 0 || i === 4 ? 102 : 122, 84, 6, Math.PI / 6));
  [295, 440, 585, 730].forEach((y, i) => {
    const off = i === 0 || i === 3 ? 196 : 226;
    scute(512 - off, y, 118, 92, 5, -0.15);
    scute(512 + off, y, 118, 92, 5, Math.PI + 0.15);
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    scute(512 + Math.cos(a) * 392, 512 + Math.sin(a) * 432, 58, 48, 4, a);
  }
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  return { map, bump };
}

function makeCarapaceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.52, 64, 36, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    z *= 1.32;
    x *= 0.96 * (1 - z * 0.055);
    y *= 0.66;
    y += Math.exp(-Math.pow(x / 0.36, 2)) * Math.max(0, y) * 0.16;
    if (y < 0.22) {
      const skirt = (0.22 - y) * 0.42;
      const scallop = 1 + Math.sin(Math.atan2(z, x) * 22) * 0.015;
      x *= (1 + skirt * 0.28) * scallop;
      z *= (1 + skirt * 0.24) * scallop;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
    const v = 1 - (pos.getZ(i) - bb.min.z) / (bb.max.z - bb.min.z);
    uv.setXY(i, 0.04 + u * 0.92, 0.04 + v * 0.92);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeFlameTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  gr.addColorStop(0, 'rgba(255,250,230,1)');
  gr.addColorStop(0.3, 'rgba(255,200,110,0.95)');
  gr.addColorStop(0.7, 'rgba(255,110,30,0.5)');
  gr.addColorStop(1, 'rgba(255,80,20,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(32, 124);
  g.bezierCurveTo(60, 110, 50, 50, 32, 4);
  g.bezierCurveTo(14, 50, 4, 110, 32, 124);
  g.fill();
  return new THREE.CanvasTexture(c);
}

// ───────────────────────── 运动规划 ─────────────────────────

interface Plan {
  launch: number;
  S: THREE.Vector3;
  P: THREE.Vector3;
  T: number;
  vy0: number;
  bounces: Array<{ t0: number; dur: number; v: number }>;
  slide: THREE.Vector2;
  wobbleStart: number;
  wobbleDur: number;
  psi: number;
  yawQ: THREE.Quaternion;
  theta0: number;
  thetaEnd: number;
  thetaFinal: number;
  alpha0: number;
  phi: number;
  lastHalf: number;
  impacts: number;
  done: boolean;
  seed: number;
}

const easeOutPow = (u: number, p: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), p);

function planCoin(start: THREE.Vector3, land: THREE.Vector3, face: CoinSide, launch: number, seed: number): Plan {
  const T = 0.6 + Math.random() * 0.14;
  const vy0 = (REST_Y - start.y + 0.5 * G * T * T) / T;
  const vImp = Math.abs(vy0 - G * T);
  const v1 = vImp * 0.3;
  const v2 = v1 * 0.36;
  const b1 = (2 * v1) / G;
  const b2 = (2 * v2) / G;
  const dirXZ = new THREE.Vector2(land.x - start.x, land.z - start.z).normalize();
  const slideLen = 0.06 + Math.random() * 0.1;
  const psi = Math.random() * Math.PI * 2;
  const theta0 = Math.random() * Math.PI * 2;
  const alpha0 = 0.32 + Math.random() * 0.16;
  const sign = Math.random() < 0.5 ? -1 : 1;
  const raw = theta0 + sign * Math.PI * 2 * (2.6 + Math.random() * 1.6);
  let k = Math.round((raw - alpha0) / Math.PI);
  const wantEven = face === 'front';
  if ((Math.abs(k) % 2 === 0) !== wantEven) k += sign;
  const thetaFinal = k * Math.PI;
  return {
    launch,
    S: start.clone(),
    P: land.clone(),
    T,
    vy0,
    bounces: [
      { t0: T, dur: b1, v: v1 },
      { t0: T + b1, dur: b2, v: v2 },
    ],
    slide: dirXZ.multiplyScalar(slideLen),
    wobbleStart: T + b1 + b2,
    wobbleDur: 0.9 + Math.random() * 0.8,
    psi,
    yawQ: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2),
    theta0,
    thetaEnd: thetaFinal + alpha0,
    thetaFinal,
    alpha0,
    phi: 0,
    lastHalf: 0,
    impacts: 0,
    done: false,
    seed,
  };
}

function pickLandings(): THREE.Vector3[] {
  for (let attempt = 0; attempt < 400; attempt++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 1.35;
      pts.push(new THREE.Vector3(MAT_CENTER.x + Math.cos(a) * r * 1.15, REST_Y, MAT_CENTER.z + Math.sin(a) * r * 0.85));
    }
    let ok = true;
    for (let i = 0; i < 3 && ok; i++)
      for (let j = i + 1; j < 3 && ok; j++) if (pts[i].distanceTo(pts[j]) < 1.34) ok = false;
    if (ok) return pts.sort((a, b) => a.x - b.x);
  }
  return [new THREE.Vector3(-1.2, REST_Y, 0.5), new THREE.Vector3(0.1, REST_Y, 0.9), new THREE.Vector3(1.25, REST_Y, 0.25)];
}

// ───────────────────────── 场景 ─────────────────────────

type CoinState = 'hidden' | 'flying' | 'resting' | 'gathering';

interface CoinRec {
  mesh: THREE.Mesh;
  state: CoinState;
  plan: Plan | null;
  gatherFrom: THREE.Vector3;
  gatherT: number;
}

export class CoinTable {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private shell = new THREE.Group();
  private coins: CoinRec[] = [];
  private candleLight: THREE.PointLight;
  private flame: THREE.Sprite;
  private raf = 0;
  private clock = 0;
  private last = performance.now();
  private shaking = false;
  private shakeAmt = 0;
  private pourT = -1;
  private throwResolve: (() => void) | null = null;
  private disposables: Array<{ dispose: () => void }> = [];
  private resizeObs: ResizeObserver;
  readonly ok: boolean = true;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0x000000, 0);
    container.appendChild(r.domElement);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);

    const pmrem = new THREE.PMREMGenerator(r);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.55;
    this.disposables.push(envTex, pmrem);
    this.scene.fog = new THREE.Fog(0x0a0705, 10, 19);

    // 灯光：头顶一束暖光 + 左侧烛火
    this.scene.add(new THREE.HemisphereLight(0xffe2bd, 0x2a160c, 0.55));
    const spot = new THREE.SpotLight(0xffdcae, 200, 0, 0.6, 0.75, 2);
    spot.position.set(0.6, 8.5, 1.6);
    spot.target.position.set(0, 0, -0.3);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0004;
    spot.shadow.radius = 4;
    this.scene.add(spot, spot.target);

    this.candleLight = new THREE.PointLight(0xff9248, 22, 0, 2);
    this.candleLight.position.set(-3.1, 1.5, -1.2);
    this.scene.add(this.candleLight);

    // 案面
    const woodTex = makeWoodTexture();
    const tableGeo = new THREE.PlaneGeometry(22, 16);
    const tableMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.48, metalness: 0.05 });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.scene.add(table);
    this.disposables.push(woodTex, tableGeo, tableMat);

    // 锦垫
    const matTex = makeMatTexture();
    const matGeo = new THREE.BoxGeometry(4.6, MAT_Y, 4.6);
    const matSide = new THREE.MeshStandardMaterial({ color: 0x3d0a07, roughness: 0.95 });
    const matTop = new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.92, metalness: 0.02 });
    const mat = new THREE.Mesh(matGeo, [matSide, matSide, matTop, matSide, matSide, matSide]);
    mat.position.set(MAT_CENTER.x, MAT_Y / 2, MAT_CENTER.z);
    mat.receiveShadow = true;
    this.scene.add(mat);
    this.disposables.push(matTex, matGeo, matSide, matTop);

    // 红烛
    const candleGeo = new THREE.CylinderGeometry(0.17, 0.18, 1.1, 24);
    const candleMat = new THREE.MeshStandardMaterial({ color: 0x8a1b12, roughness: 0.55, emissive: 0x3a0804 });
    const candle = new THREE.Mesh(candleGeo, candleMat);
    candle.position.set(-3.1, 0.55, -1.2);
    candle.castShadow = true;
    this.scene.add(candle);
    const flameTex = makeFlameTexture();
    const flameMat = new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    this.flame = new THREE.Sprite(flameMat);
    this.flame.scale.set(0.22, 0.44, 1);
    this.flame.position.set(-3.1, 1.32, -1.2);
    this.scene.add(this.flame);
    this.disposables.push(candleGeo, candleMat, flameTex, flameMat);

    // 灵龟
    const { map: shellMap, bump: shellBump } = makeShellMaps();
    const carapaceGeo = makeCarapaceGeometry();
    const carapaceMat = new THREE.MeshStandardMaterial({ map: shellMap, bumpMap: shellBump, bumpScale: 2.5, roughness: 0.36, metalness: 0.05, emissive: 0x1a0a03 });
    const carapace = new THREE.Mesh(carapaceGeo, carapaceMat);
    carapace.castShadow = true;
    const plastronGeo = new THREE.CylinderGeometry(1.22, 1.15, 0.12, 40);
    const plastronMat = new THREE.MeshStandardMaterial({ color: 0xb59a6e, roughness: 0.7 });
    const plastron = new THREE.Mesh(plastronGeo, plastronMat);
    plastron.scale.set(0.88, 1, 1.05);
    plastron.position.set(0, -0.16, -0.25);
    this.shell.add(carapace, plastron);
    this.shell.scale.setScalar(0.72);
    this.shell.position.copy(SHELL_HOME);
    this.scene.add(this.shell);
    this.disposables.push(shellMap, shellBump, carapaceGeo, carapaceMat, plastronGeo, plastronMat);

    // 铜钱
    const { map: coinMap, bump: coinBump } = makeCoinTextures();
    const coinGeo = makeCoinGeometry();
    const faceMat = new THREE.MeshStandardMaterial({
      map: coinMap,
      bumpMap: coinBump,
      bumpScale: 3,
      metalness: 0.78,
      roughness: 0.42,
    });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x7c5a2c, metalness: 0.82, roughness: 0.38 });
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(coinGeo, [faceMat, edgeMat]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.scene.add(mesh);
      this.coins.push({ mesh, state: 'hidden', plan: null, gatherFrom: new THREE.Vector3(), gatherT: 0 });
    }
    this.disposables.push(coinMap, coinBump, coinGeo, faceMat, edgeMat);

    this.resize();
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.raf = requestAnimationFrame(this.loop);
  }

  private resize() {
    const w = this.container.clientWidth || 360;
    const h = this.container.clientHeight || 360;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    const aspect = w / h;
    this.camera.aspect = aspect;
    // 保证锦垫与龟甲完整入画
    const portrait = aspect < 0.85;
    const halfW = portrait ? 2.5 : 2.75;
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const needDist = halfW / (Math.tan(halfFov) * aspect);
    const dist = Math.max(portrait ? 8 : 9.6, needDist);
    const dir = portrait ? new THREE.Vector3(0, 0.9, 0.44).normalize() : new THREE.Vector3(0, 0.78, 0.63).normalize();
    this.camera.position.copy(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, 0, portrait ? 0.1 : 0.35));
    this.camera.lookAt(0, 0.1, portrait ? -0.35 : -0.05);
    this.camera.updateProjectionMatrix();
  }

  setShaking(on: boolean) {
    if (on && !this.shaking) {
      // 收钱回龟甲
      this.coins.forEach((c, i) => {
        if (c.state === 'resting' || c.state === 'flying') {
          c.state = 'gathering';
          c.gatherFrom.copy(c.mesh.position);
          c.gatherT = -i * 0.06;
        }
      });
      audio.startRattle();
    }
    if (!on) audio.stopRattle();
    this.shaking = on;
  }

  throwCoins(faces: CoinTriple): Promise<void> {
    this.setShaking(false);
    this.pourT = 0;
    const lands = pickLandings();
    // 打乱哪枚钱落在哪个位置
    const order = [0, 1, 2].sort(() => Math.random() - 0.5);
    this.coins.forEach((c, i) => {
      const start = MOUTH.clone().add(new THREE.Vector3((i - 1) * 0.18, 0, 0));
      c.plan = planCoin(start, lands[order[i]], faces[i], this.clock + 0.14 + i * 0.09, i);
      c.state = 'flying';
      c.mesh.visible = false;
    });
    audio.whoosh(0.08);
    return new Promise((resolve) => {
      this.throwResolve = resolve;
    });
  }

  /** 各钱当前屏幕坐标（相对容器 CSS px） */
  coinScreenPositions(): Array<{ x: number; y: number }> {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return this.coins.map((c) => {
      const v = c.mesh.position.clone().project(this.camera);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    });
  }

  private evalCoin(c: CoinRec, dt: number) {
    const p = c.plan!;
    const t = this.clock - p.launch;
    const m = c.mesh;
    if (t < 0) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.scale.setScalar(Math.min(1, 0.35 + t * 9));

    const axis0 = new THREE.Vector3(Math.cos(p.psi), 0, Math.sin(p.psi));
    let theta = p.thetaFinal;
    let alpha = 0;
    let phiAxis = axis0;
    let y: number;
    let x: number;
    let z: number;
    const panOf = (xx: number) => Math.max(-0.8, Math.min(0.8, xx / 2.4));

    if (t < p.wobbleStart) {
      const u = t / p.wobbleStart;
      theta = p.theta0 + (p.thetaEnd - p.theta0) * easeOutPow(u, 2.4);
      if (t < p.T) {
        x = p.S.x + ((p.P.x - p.S.x) * t) / p.T;
        z = p.S.z + ((p.P.z - p.S.z) * t) / p.T;
        y = p.S.y + p.vy0 * t - 0.5 * G * t * t;
      } else {
        const bu = (t - p.T) / (p.wobbleStart - p.T);
        const e = easeOutPow(bu, 2);
        x = p.P.x + p.slide.x * e;
        z = p.P.z + p.slide.y * e;
        const b = t < p.bounces[1].t0 ? p.bounces[0] : p.bounces[1];
        const tau = t - b.t0;
        y = REST_Y + b.v * tau - 0.5 * G * tau * tau;
      }
      const ext = MAT_Y + R * Math.abs(Math.sin(theta)) + (H / 2) * Math.abs(Math.cos(theta));
      y = Math.max(y, ext);
      // 撞击声
      const impactTimes = [p.T, p.bounces[1].t0, p.wobbleStart];
      while (p.impacts < 3 && t >= impactTimes[p.impacts]) {
        const intensity = [1, 0.5, 0.25][p.impacts];
        audio.coinHit(intensity, p.seed, panOf(x));
        if (p.impacts === 0) audio.vibrate(10);
        p.impacts++;
      }
    } else {
      x = p.P.x + p.slide.x;
      z = p.P.z + p.slide.y;
      const s = Math.min(1, (t - p.wobbleStart) / p.wobbleDur);
      alpha = p.alpha0 * Math.pow(1 - s, 1.6);
      const omega = 6 / Math.sqrt(alpha / p.alpha0 + 0.05);
      p.phi += omega * dt;
      phiAxis = new THREE.Vector3(Math.cos(p.psi + p.phi), 0, Math.sin(p.psi + p.phi));
      const half = Math.floor(p.phi / Math.PI);
      if (half !== p.lastHalf && !p.done) {
        p.lastHalf = half;
        audio.coinWobble(alpha / p.alpha0, p.seed, panOf(x));
      }
      y = MAT_Y + R * Math.sin(alpha) + (H / 2) * Math.cos(alpha);
      if (s >= 1 && !p.done) {
        p.done = true;
        audio.coinHit(0.12, p.seed + 0.5, panOf(x));
        c.state = 'resting';
      }
    }

    const q = new THREE.Quaternion()
      .setFromAxisAngle(phiAxis, alpha)
      .multiply(new THREE.Quaternion().setFromAxisAngle(axis0, theta))
      .multiply(p.yawQ)
      .multiply(BASE_Q);
    m.quaternion.copy(q);
    m.position.set(x, y, z);
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) {
      this.last = now;
      return;
    }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.clock += dt;
    const t = this.clock;

    // 烛火摇曳
    const fl = 0.85 + Math.sin(t * 9.1) * 0.06 + Math.sin(t * 23.7) * 0.05 + (Math.random() - 0.5) * 0.06;
    this.candleLight.intensity = 22 * fl;
    this.flame.scale.set(0.2 + fl * 0.04, 0.38 + fl * 0.1, 1);

    // 龟甲
    this.shakeAmt += ((this.shaking ? 1 : 0) - this.shakeAmt) * Math.min(1, dt * 10);
    const sa = this.shakeAmt;
    let tilt = 0.12;
    if (this.pourT >= 0) {
      this.pourT += dt;
      const pt = this.pourT;
      tilt = pt < 0.18 ? 0.12 + (pt / 0.18) * 0.62 : pt < 0.5 ? 0.74 : 0.74 - Math.min(1, (pt - 0.5) / 0.6) * 0.62;
      if (pt > 1.2) this.pourT = -1;
    }
    this.shell.position.set(
      SHELL_HOME.x + Math.sin(t * 47) * 0.16 * sa + (Math.random() - 0.5) * 0.05 * sa,
      SHELL_HOME.y + Math.sin(t * 1.6) * 0.05 + Math.abs(Math.sin(t * 31)) * 0.22 * sa,
      SHELL_HOME.z + (this.pourT >= 0 ? 0.25 * Math.sin(Math.min(1, this.pourT / 0.5) * Math.PI) : 0),
    );
    this.shell.rotation.set(
      tilt + Math.cos(t * 37) * 0.2 * sa,
      Math.sin(t * 0.7) * 0.1 + Math.sin(t * 41) * 0.3 * sa,
      Math.sin(t * 43) * 0.22 * sa,
    );

    // 铜钱
    let allDone = true;
    this.coins.forEach((c) => {
      if (c.state === 'flying') {
        this.evalCoin(c, dt);
        if (c.state === 'flying') allDone = false;
      } else if (c.state === 'resting' && c.plan && !c.plan.done) {
        allDone = false;
      } else if (c.state === 'gathering') {
        c.gatherT += dt;
        const u = Math.max(0, Math.min(1, c.gatherT / 0.42));
        const e = u * u * (3 - 2 * u);
        c.mesh.position.lerpVectors(c.gatherFrom, MOUTH, e);
        c.mesh.position.y += Math.sin(e * Math.PI) * 0.8;
        c.mesh.scale.setScalar(1 - e * 0.7);
        if (u >= 1) {
          c.state = 'hidden';
          c.mesh.visible = false;
        }
      }
    });
    if (this.throwResolve && allDone && this.coins.every((c) => c.state === 'resting')) {
      const res = this.throwResolve;
      this.throwResolve = null;
      window.setTimeout(res, 180);
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    audio.stopRattle();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
