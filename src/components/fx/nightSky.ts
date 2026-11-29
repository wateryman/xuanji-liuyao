/**
 * 夜空静态元素的离屏预渲染：写实月亮、远山。
 * 只在尺寸 / 月相变化时计算一次，逐帧仅 drawImage。
 */

// ── 噪声 ──
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
function fbm(x: number, y: number, seed: number, oct = 5): number {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += amp * vnoise(x * f, y * f, seed + i * 17);
    f *= 2.03;
    amp *= 0.5;
  }
  return s;
}
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a: number, b: number, v: number) => smooth(clamp01((v - a) / (b - a)));

// ── 月面：真实月海位置（月面经纬度，度） ──
// [经度, 纬度, 经向半径, 纬向半径, 权重] —— 以多个软团（metaball）拼出相连的月海轮廓
const MARIA: Array<[number, number, number, number, number]> = [
  [-60, 10, 14, 22, 1], // 风暴洋
  [-50, 28, 12, 10, 1],
  [-46, -4, 10, 12, 0.9],
  [-62, -12, 8, 8, 0.8],
  [-17, 35, 17, 13, 1.1], // 雨海
  [-29, 43, 8, 6, 0.9],
  [18, 28, 9, 9, 1.1], // 澄海
  [28, 8, 11, 9, 1], // 静海
  [38, 15, 7, 7, 0.9],
  [21, 2, 6, 5, 0.8],
  [59, 17, 7, 6, 1.2], // 危海
  [50, -5, 7, 9, 0.85], // 丰富海
  [54, -15, 5, 5, 0.8],
  [34, -15, 5, 5, 0.9], // 酒海
  [-15, -20, 10, 8, 0.85], // 云海
  [-23, -11, 7, 6, 0.8],
  [-39, -24, 5, 5, 1], // 湿海
  [4, 14, 6, 4, 0.8], // 汽海
  [0, 2, 4, 3, 0.7], // 中央湾
  [-30, 8, 9, 6, 0.75], // 岛海
  [-21, -8, 6, 6, 0.75], // 知海
  [-22, 56, 12, 5, 0.42], // 冷海
  [6, 58, 11, 4, 0.36],
  [32, 55, 7, 4, 0.32],
];
// 亮环形山（射纹）
const RAY_CRATERS: Array<[number, number, number, number]> = [
  [-11, -43, 2.2, 1], // 第谷
  [-20, 10, 1.6, 0.6], // 哥白尼
  [-38, 8, 1.2, 0.45], // 开普勒
  [-47, 24, 1.1, 0.5], // 阿利斯塔克
];

interface Crater {
  lon: number;
  lat: number;
  r: number;
}

/**
 * 渲染写实月亮（含月晕），返回离屏画布；画布中心即月心。
 * @param r 月亮半径（CSS 像素）
 * @param phase 0 朔 → 0.5 望 → 1 晦
 */
export function renderMoon(r: number, dpr: number, phase: number): HTMLCanvasElement {
  const R = r * dpr;
  const S = Math.ceil(R * 2) + 4;
  const disc = document.createElement('canvas');
  disc.width = S;
  disc.height = S;
  const dctx = disc.getContext('2d')!;
  const img = dctx.createImageData(S, S);
  const data = img.data;

  // 太阳方向：θ=0 在月后（朔），θ=π 在正面（望）；上弦亮面在右
  const th = phase * Math.PI * 2;
  const tilt = phase < 0.5 ? -0.38 : 0.38; // 亮缘略朝向地平线下的太阳
  const Lx = Math.sin(th) * Math.cos(tilt);
  const Ly = Math.sin(th) * Math.sin(tilt);
  const Lz = -Math.cos(th);

  // 随机小环形山（固定种子，月面每次一致）
  const craters: Crater[] = [];
  for (let i = 0; i < 70; i++) {
    const lon = (hash2(i, 1, 7) * 2 - 1) * 85;
    const lat = (hash2(i, 2, 7) * 2 - 1) * 80;
    const r0 = 0.7 + Math.pow(hash2(i, 3, 7), 3) * 5;
    craters.push({ lon, lat, r: r0 });
  }
  const rays: Array<[number, number, number, number, number[]]> = RAY_CRATERS.map(([lo, la, rr, s], k) => [
    lo,
    la,
    rr,
    s,
    Array.from({ length: 14 }, (_, j) => hash2(k, j, 99) * Math.PI * 2),
  ]);

  const DEG = 180 / Math.PI;
  const cx = S / 2;
  const litFrac = (1 - Math.cos(th)) / 2;
  const earthVis = sstep(0.45, 0.08, litFrac); // 新月前后才看得见地照

  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const u = (px + 0.5 - cx) / R;
      const v = (py + 0.5 - cx) / R;
      const d2 = u * u + v * v;
      const dist = Math.sqrt(d2);
      const edge = clamp01((1 - dist) * R + 0.5);
      if (edge <= 0) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d2));
      const nx = u;
      const ny = -v; // y 向上
      const lat = Math.asin(Math.max(-1, Math.min(1, ny))) * DEG;
      const cl = Math.cos(lat / DEG);
      const lon = Math.atan2(nx, nz) * DEG;

      // 反照率：高地 + 月海
      const tex = fbm(lon * 0.09 + 3, lat * 0.09 + 7, 11);
      const fine = fbm(lon * 0.35, lat * 0.35, 23, 3);
      let field = 0;
      for (const [mlo, mla, rlo, rla, k] of MARIA) {
        const dx = ((lon - mlo) * cl) / rlo;
        const dy = (lat - mla) / rla;
        const q = dx * dx + dy * dy;
        if (q < 9) field += k * Math.exp(-q * 1.1);
      }
      const coast = (fbm(lon * 0.13 + 40, lat * 0.13 - 9, 31, 4) - 0.5) * 0.45;
      const mare = sstep(0.2, 0.68, field + coast) * (0.82 + 0.18 * fine);
      let albedo = (0.72 + 0.28 * tex) * (0.9 + 0.1 * fine);
      albedo = albedo * (1 - mare * (0.3 + 0.18 * tex)) + mare * 0.04 * fine;

      // 射纹 / 亮坑
      for (const [rlo, rla, rr, s, angs] of rays) {
        const dx = (lon - rlo) * cl;
        const dy = lat - rla;
        const dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < rr) albedo += 0.45 * s * (1 - dd / rr);
        else if (dd < 55 * s) {
          const a = Math.atan2(dy, dx);
          let ray = 0;
          for (const ang of angs) {
            let da = Math.abs(a - ang);
            if (da > Math.PI) da = Math.PI * 2 - da;
            ray = Math.max(ray, Math.exp(-(((da * dd) / 1.4) ** 2)));
          }
          albedo += ray * 0.08 * s * Math.exp(-dd / (20 * s)) * (0.5 + 0.5 * fine);
        }
      }

      // 环形山：碗状凹陷 + 环壁，扰动法线
      let gx = 0;
      let gy = 0;
      for (const c of craters) {
        const dx = (lon - c.lon) * cl;
        const dy = lat - c.lat;
        if (Math.abs(dx) > c.r * 1.4 || Math.abs(dy) > c.r * 1.4) continue;
        const q = Math.sqrt(dx * dx + dy * dy) / c.r;
        if (q > 1.35) continue;
        // 高度剖面导数
        let dh: number;
        if (q < 1) dh = 2 * q; // 碗：h = q²
        else dh = -(q - 1) * 7; // 外坡快速回落
        const inv = 1 / (c.r * Math.max(q, 1e-3));
        gx += dh * dx * inv * 0.12;
        gy += dh * dy * inv * 0.12;
        if (q < 1) albedo *= 0.985;
      }
      // 扰动后的法线（切平面近似）
      let mx = nx - gx * nz * 0.35;
      let my = ny - gy * nz * 0.35;
      let mz = nz;
      const ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
      mx /= ml;
      my /= ml;
      mz /= ml;

      const mu0 = mx * Lx + my * Ly + mz * Lz;
      const mu = Math.max(0.05, nz);
      // Lommel–Seeliger：满月盘面亮度近乎均匀，符合真实月亮
      const ls = mu0 > 0 ? (2 * mu0) / (mu0 + mu) : 0;
      let lum = ls * 0.6 + Math.max(0, mu0) * 0.55;
      // 晨昏线附近柔化
      const base0 = nx * Lx + ny * Ly + nz * Lz;
      lum *= sstep(-0.05, 0.24, base0);
      const lit = albedo * lum;
      const earth = albedo * 0.09 * earthVis; // 地照

      const i = (py * S + px) * 4;
      data[i] = Math.min(255, lit * 252 + earth * 120 + 2);
      data[i + 1] = Math.min(255, lit * 240 + earth * 130 + 2);
      data[i + 2] = Math.min(255, lit * 214 + earth * 150 + 4);
      data[i + 3] = 255 * edge * Math.max(clamp01(lit * 4), 0.85 * earthVis);
    }
  }
  dctx.putImageData(img, 0, 0);

  // 合成：月晕 + 辉光 + 月盘
  const lit = (1 - Math.cos(th)) / 2;
  const P = Math.ceil(R * 14);
  const out = document.createElement('canvas');
  out.width = P;
  out.height = P;
  const o = out.getContext('2d')!;
  const c = P / 2;
  const hx = c + Lx * R * 0.45 * (1 - lit);
  const hy = c - Ly * R * 0.45 * (1 - lit);
  const halo = o.createRadialGradient(hx, hy, R * 0.7, c, c, P / 2);
  halo.addColorStop(0, `rgba(236, 222, 190, ${0.06 + lit * 0.16})`);
  halo.addColorStop(0.12, `rgba(220, 204, 170, ${0.03 + lit * 0.07})`);
  halo.addColorStop(0.4, `rgba(190, 176, 150, ${0.01 + lit * 0.025})`);
  halo.addColorStop(1, 'rgba(190, 176, 150, 0)');
  o.fillStyle = halo;
  o.fillRect(0, 0, P, P);
  // 辉光：模糊的月盘
  o.save();
  o.globalAlpha = 0.55;
  o.filter = `blur(${Math.max(2, R * 0.18)}px)`;
  o.drawImage(disc, c - S / 2, c - S / 2);
  o.restore();
  o.drawImage(disc, c - S / 2, c - S / 2);
  return out;
}

// ── 远山 ──
function ridge(x: number, seed: number, scale: number): number {
  // 1D fbm，经 pow 使山峰更陡峭（水墨山形）
  let s = 0;
  let amp = 0.55;
  let f = 1 / scale;
  for (let i = 0; i < 5; i++) {
    s += amp * vnoise(x * f, seed * 3.1, seed + i);
    f *= 2.1;
    amp *= 0.48;
  }
  return Math.pow(s, 1.6);
}

/** 预渲染三重远山（水墨层叠，山脚没入雾中） */
export function renderMountains(W: number, H: number, dpr: number): HTMLCanvasElement {
  const h = Math.ceil(H * 0.34);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * dpr);
  cv.height = Math.ceil(h * dpr);
  const ctx = cv.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const unit = Math.max(W, 700);
  const layers = [
    { top: 0.0, amp: 0.75, scale: unit * 0.2, color: [50, 46, 44], a: 0.34, seed: 3 },
    { top: 0.3, amp: 0.55, scale: unit * 0.15, color: [30, 25, 22], a: 0.66, seed: 8 },
    { top: 0.6, amp: 0.36, scale: unit * 0.1, color: [12, 9, 7], a: 0.92, seed: 14 },
  ];
  layers.forEach((L, li) => {
    const pts: number[] = [];
    const step = 3;
    const vals: number[] = [];
    for (let x = -step; x <= W + step; x += step) vals.push(ridge(x, L.seed, L.scale));
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    vals.forEach((v, k) => {
      const n = (v - lo) / (hi - lo || 1);
      pts.push(-step + k * step, h * (L.top + (1 - n) * L.amp));
    });
    const path = new Path2D();
    path.moveTo(pts[0], h);
    for (let i = 0; i < pts.length; i += 2) path.lineTo(pts[i], pts[i + 1]);
    path.lineTo(W + step, h);
    path.closePath();

    let minY = h;
    for (let i = 1; i < pts.length; i += 2) minY = Math.min(minY, pts[i]);
    const [r, g, b] = L.color;
    const grad = ctx.createLinearGradient(0, minY, 0, h);
    grad.addColorStop(0, `rgba(${r},${g},${b},${L.a})`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},${L.a * 0.75})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},${li === 2 ? L.a : L.a * 0.25})`);
    ctx.fillStyle = grad;
    ctx.fill(path);

    // 月光勾出山脊
    ctx.save();
    ctx.clip(path);
    ctx.strokeStyle = `rgba(214, 196, 160, ${0.07 - li * 0.018})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      if (i === 0) ctx.moveTo(pts[i], pts[i + 1] + 0.6);
      else ctx.lineTo(pts[i], pts[i + 1] + 0.6);
    }
    ctx.stroke();
    ctx.restore();

    // 山间横雾
    if (li < 2) {
      const my = h * (layers[li + 1].top + layers[li + 1].amp * 0.55);
      const mist = ctx.createLinearGradient(0, my - h * 0.12, 0, my + h * 0.1);
      mist.addColorStop(0, 'rgba(120, 110, 100, 0)');
      mist.addColorStop(0.5, `rgba(120, 110, 100, ${0.07 - li * 0.02})`);
      mist.addColorStop(1, 'rgba(120, 110, 100, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, my - h * 0.12, W, h * 0.22);
    }

    // 近山点缀松影
    if (li === 2) {
      ctx.fillStyle = `rgba(8, 6, 5, 0.95)`;
      for (let i = 0; i < pts.length; i += 2) {
        const x = pts[i];
        const y = pts[i + 1];
        if (hash2(Math.round(x / step), 5, 77) > 0.97) {
          const s = 5 + hash2(Math.round(x), 6, 77) * 9;
          drawPine(ctx, x, y + 1, s);
        }
      }
    }
  });
  return cv;
}

function drawPine(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x - s * 0.06, y);
  ctx.lineTo(x - s * 0.03, y - s * 1.9);
  ctx.lineTo(x + s * 0.03, y - s * 1.9);
  ctx.lineTo(x + s * 0.06, y);
  ctx.fill();
  // 层层松针（扁平团块）
  for (let k = 0; k < 4; k++) {
    const yy = y - s * (0.7 + k * 0.38);
    const w = s * (0.95 - k * 0.18);
    const off = (k % 2 ? 1 : -1) * s * 0.12;
    ctx.beginPath();
    ctx.ellipse(x + off, yy, w, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── 北斗七星（真实赤经赤纬投影） ──
// [赤经°, 赤纬°, 星等]  天枢 天璇 天玑 天权 玉衡 开阳 摇光
const DIPPER: Array<[number, number, number]> = [
  [165.93, 61.75, 1.8],
  [165.46, 56.38, 2.3],
  [178.46, 53.69, 2.4],
  [183.86, 57.03, 3.3],
  [193.51, 55.96, 1.8],
  [200.98, 54.93, 2.2],
  [206.89, 49.31, 1.9],
];

export interface SkyStar {
  x: number;
  y: number;
  mag: number;
}

/** 北斗位置：以 (cx, cy) 为中心，scale 为每度像素，rot 为旋转弧度 */
export function dipperStars(cx: number, cy: number, scale: number, rot: number): SkyStar[] {
  const cosd = Math.cos((55 * Math.PI) / 180);
  const raw = DIPPER.map(([ra, dec, mag]) => ({ x: -(ra - 186) * cosd, y: -(dec - 55.6), mag }));
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return raw.map((p) => ({ x: cx + (p.x * c - p.y * s) * scale, y: cy + (p.x * s + p.y * c) * scale, mag: p.mag }));
}
