/**
 * 香案渲染器（Canvas 2D）：铜鼎香炉、红烛、香筒、线香与袅袅青烟
 * 虚拟坐标系 400 × 600，按视口裁切缩放。
 */

export type StickPhase =
  | 'holder'
  | 'toFlame'
  | 'atFlame'
  | 'flaming'
  | 'fanning'
  | 'toBurner'
  | 'planted';

export interface Stick {
  phase: StickPhase;
  t: number; // 当前阶段已持续秒数
  ignite: number; // 0..1 就火进度
  flame: number; // 明火大小 0..1
  litAt: number; // 点燃时间戳 ms（0 = 未燃）
  slot: number; // 插香位置序号
}

export interface ViewRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Pose {
  x: number; // 香脚
  y: number;
  a: number; // 香身方向（弧度，-PI/2 = 竖直向上）
}

const STICK_LEN = 190;
const STEM_LEN = 46;
const BURN_PX_PER_SEC = 1 / 7; // 约 20 分钟燃去三分之二
export const CANDLE_FLAME = { x: 70, y: 398 };
const BURNER = { x: 200, y: 400, rx: 96, ry: 18 };
const SLOT_DX = [0, -24, 24];
const SLOT_TILT = [0, -0.05, 0.05];
const HOLDER = { x: 336, top: 468, bottom: 540, w: 38 };

export function holderPose(slot: number): Pose {
  return { x: HOLDER.x - 7 + slot * 7, y: 530, a: -Math.PI / 2 + (slot - 1) * 0.06 };
}
export function flamePose(): Pose {
  const a = -2.25;
  return {
    x: CANDLE_FLAME.x + 4 - Math.cos(a) * STICK_LEN,
    y: CANDLE_FLAME.y + 4 - Math.sin(a) * STICK_LEN,
    a,
  };
}
export function plantedPose(slot: number): Pose {
  return { x: BURNER.x + SLOT_DX[slot], y: BURNER.y - 2, a: -Math.PI / 2 + SLOT_TILT[slot] };
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const lerpPose = (p: Pose, q: Pose, u: number): Pose => {
  const e = ease(Math.max(0, Math.min(1, u)));
  // 中途抬高一些，像手持香移动
  const lift = Math.sin(e * Math.PI) * 40;
  return { x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e - lift, a: p.a + (q.a - p.a) * e };
};

export function stickPose(s: Stick): Pose {
  switch (s.phase) {
    case 'holder':
      return holderPose(s.slot);
    case 'toFlame':
      return lerpPose(holderPose(s.slot), flamePose(), s.t / 0.7);
    case 'atFlame':
    case 'flaming': {
      const p = flamePose();
      return { ...p, a: p.a + Math.sin(s.t * 3) * 0.008 };
    }
    case 'fanning': {
      const p = flamePose();
      const wave = Math.sin(s.t * 16) * 0.16 * (1 - s.t / 1.1);
      return { x: p.x + 30 * Math.min(1, s.t * 3), y: p.y - 18 * Math.min(1, s.t * 3), a: p.a + 0.35 * Math.min(1, s.t * 3) + wave };
    }
    case 'toBurner': {
      const p = flamePose();
      const from = { x: p.x + 30, y: p.y - 18, a: p.a + 0.35 };
      return lerpPose(from, plantedPose(s.slot), s.t / 0.95);
    }
    case 'planted':
      return plantedPose(s.slot);
  }
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  seed: number;
}

function makeSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(225, 222, 215, 1)');
  grad.addColorStop(0.4, 'rgba(210, 206, 198, 0.45)');
  grad.addColorStop(1, 'rgba(200, 196, 190, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export class Altar {
  sticks: Stick[];
  showCandle = true;
  showHolder = true;
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private sprite = makeSprite();
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;
  private staticLayer: HTMLCanvasElement | null = null;
  private pointer = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
  private emitAcc = [0, 0, 0];
  private time = 0;

  constructor(private canvas: HTMLCanvasElement, private view: ViewRect, sticks?: Stick[]) {
    this.ctx = canvas.getContext('2d')!;
    this.sticks =
      sticks ??
      [0, 1, 2].map((slot) => ({ phase: 'holder' as StickPhase, t: 0, ignite: 0, flame: 0, litAt: 0, slot }));
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    const s = Math.min(rect.width / this.view.w, rect.height / this.view.h);
    this.scale = s;
    this.ox = (rect.width - this.view.w * s) / 2 - this.view.x * s;
    this.oy = rect.height - this.view.h * s - this.view.y * s; // 底部对齐
    this.staticLayer = null;
  }

  /** 屏幕(CSS px) → 虚拟坐标 */
  toVirtual(cx: number, cy: number) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (cx - rect.left - this.ox) / this.scale, y: (cy - rect.top - this.oy) / this.scale };
  }

  setPointer(clientX: number, clientY: number) {
    const p = this.toVirtual(clientX, clientY);
    const now = performance.now();
    const dt = Math.max(0.008, (now - this.pointer.t) / 1000);
    if (this.pointer.t && now - this.pointer.t < 120) {
      this.pointer.vx = (p.x - this.pointer.x) / dt;
      this.pointer.vy = (p.y - this.pointer.y) / dt;
    }
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    this.pointer.t = now;
  }

  // ───────── 静态层：铜鼎、烛台、香筒 ─────────

  private buildStatic() {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d')!;
    g.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, this.ox * this.dpr, this.oy * this.dpr);
    this.drawBurner(g);
    if (this.showCandle) this.drawCandleBody(g);
    this.staticLayer = c;
  }

  private drawBurner(g: CanvasRenderingContext2D) {
    const { x, y, rx, ry } = BURNER;
    // 案面投影
    const sh = g.createRadialGradient(x, 532, 10, x, 532, 150);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.beginPath();
    g.ellipse(x, 532, 150, 24, 0, 0, Math.PI * 2);
    g.fill();

    const bronze = (x0: number, x1: number) => {
      const gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, '#1d150c');
      gr.addColorStop(0.18, '#5c4527');
      gr.addColorStop(0.34, '#a3854e');
      gr.addColorStop(0.5, '#6b5230');
      gr.addColorStop(0.8, '#33261a');
      gr.addColorStop(1, '#150f09');
      return gr;
    };

    // 三足（蹄足）
    const leg = (lx: number, top: number, bottom: number, w: number) => {
      g.beginPath();
      g.moveTo(lx - w, top);
      g.quadraticCurveTo(lx - w * 0.55, (top + bottom) / 2, lx - w * 0.7, bottom - 6);
      g.quadraticCurveTo(lx - w * 1.1, bottom, lx, bottom);
      g.quadraticCurveTo(lx + w * 1.1, bottom, lx + w * 0.7, bottom - 6);
      g.quadraticCurveTo(lx + w * 0.55, (top + bottom) / 2, lx + w, top);
      g.closePath();
      g.fillStyle = bronze(lx - w * 1.2, lx + w * 1.2);
      g.fill();
    };
    leg(x - 62, 455, 522, 11);
    leg(x + 62, 455, 522, 11);
    leg(x, 466, 532, 12);

    // 立耳
    const ear = (ex: number) => {
      g.save();
      g.lineWidth = 7;
      g.strokeStyle = bronze(ex - 18, ex + 18);
      g.beginPath();
      g.moveTo(ex - 13, y + 4);
      g.lineTo(ex - 14, y - 40);
      g.quadraticCurveTo(ex, y - 46, ex + 14, y - 40);
      g.lineTo(ex + 13, y + 4);
      g.stroke();
      g.restore();
    };
    ear(x - 78);
    ear(x + 78);

    // 鼎身
    const body = new Path2D();
    body.moveTo(x - rx, y);
    body.bezierCurveTo(x - rx, y + 46, x - rx + 26, y + 78, x, y + 80);
    body.bezierCurveTo(x + rx - 26, y + 78, x + rx, y + 46, x + rx, y);
    body.ellipse(x, y, rx, ry, 0, 0, Math.PI, false);
    g.fillStyle = bronze(x - rx, x + rx);
    g.fill(body);

    g.save();
    g.clip(body);
    // 铜绿锈斑
    for (let i = 0; i < 70; i++) {
      const px = x - rx + Math.random() * rx * 2;
      const py = y + Math.random() * 80;
      g.fillStyle = `rgba(${70 + Math.random() * 30}, ${110 + Math.random() * 30}, ${88 + Math.random() * 20}, ${0.06 + Math.random() * 0.12})`;
      g.beginPath();
      g.arc(px, py, 1 + Math.random() * 6, 0, Math.PI * 2);
      g.fill();
    }
    // 云雷纹饰带
    g.strokeStyle = 'rgba(205, 170, 100, 0.42)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - rx, y + 24);
    g.quadraticCurveTo(x, y + 36, x + rx, y + 24);
    g.moveTo(x - rx, y + 44);
    g.quadraticCurveTo(x, y + 56, x + rx, y + 44);
    g.stroke();
    for (let k = -6; k <= 6; k++) {
      const cx = x + k * 14;
      const sag = 30 + 12 * (1 - (k / 7) ** 2) * 0.55 + 4;
      const s = 4.6;
      g.beginPath();
      g.moveTo(cx - s, y + sag + s);
      g.lineTo(cx - s, y + sag - s);
      g.lineTo(cx + s, y + sag - s);
      g.lineTo(cx + s, y + sag + s * 0.4);
      g.lineTo(cx - s * 0.3, y + sag + s * 0.4);
      g.lineTo(cx - s * 0.3, y + sag - s * 0.2);
      g.lineTo(cx + s * 0.3, y + sag - s * 0.2);
      g.stroke();
    }
    // 腹部烛光反光
    const hl = g.createRadialGradient(x - 50, y + 30, 2, x - 50, y + 30, 60);
    hl.addColorStop(0, 'rgba(255, 190, 110, 0.28)');
    hl.addColorStop(1, 'rgba(255, 190, 110, 0)');
    g.fillStyle = hl;
    g.fillRect(x - rx, y, rx * 2, 90);
    g.restore();

    // 炉口与香灰
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = '#1a120a';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#8c7043';
    g.stroke();
    g.beginPath();
    g.ellipse(x, y + 3, rx - 7, ry - 5, 0, 0, Math.PI * 2);
    const ash = g.createRadialGradient(x - 10, y, 4, x, y + 3, rx);
    ash.addColorStop(0, '#9a948a');
    ash.addColorStop(0.7, '#7a746b');
    ash.addColorStop(1, '#4a453f');
    g.fillStyle = ash;
    g.fill();
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      g.fillStyle = Math.random() < 0.5 ? 'rgba(60,55,50,0.35)' : 'rgba(190,185,175,0.35)';
      g.fillRect(x + Math.cos(a) * r * (rx - 10), y + 3 + Math.sin(a) * r * (ry - 6), 1.2, 1.2);
    }
    // 前沿高光
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0.15, Math.PI - 0.15);
    g.strokeStyle = 'rgba(214, 180, 112, 0.65)';
    g.lineWidth = 1.6;
    g.stroke();
  }

  private drawCandleBody(g: CanvasRenderingContext2D) {
    const x = CANDLE_FLAME.x;
    const top = 430;
    // 铜烛台
    g.beginPath();
    g.ellipse(x, 528, 34, 7, 0, 0, Math.PI * 2);
    g.fillStyle = '#4b3a22';
    g.fill();
    g.beginPath();
    g.ellipse(x, 522, 26, 6, 0, 0, Math.PI * 2);
    const dish = g.createLinearGradient(x - 26, 0, x + 26, 0);
    dish.addColorStop(0, '#3a2c18');
    dish.addColorStop(0.4, '#b08f55');
    dish.addColorStop(1, '#2d2112');
    g.fillStyle = dish;
    g.fill();
    // 红烛
    const wax = g.createLinearGradient(x - 13, 0, x + 13, 0);
    wax.addColorStop(0, '#5a0f0a');
    wax.addColorStop(0.35, '#b52a1c');
    wax.addColorStop(0.6, '#8e1d14');
    wax.addColorStop(1, '#3e0906');
    g.fillStyle = wax;
    g.beginPath();
    g.moveTo(x - 12, top);
    g.lineTo(x - 12, 522);
    g.lineTo(x + 12, 522);
    g.lineTo(x + 12, top);
    g.ellipse(x, top, 12, 3.5, 0, 0, Math.PI, true);
    g.fill();
    // 烛泪
    g.fillStyle = '#c0362a';
    [
      [-8, 18],
      [5, 30],
      [9, 12],
    ].forEach(([dx, len]) => {
      g.beginPath();
      g.moveTo(x + dx - 2, top + 1);
      g.lineTo(x + dx - 2, top + len);
      g.arc(x + dx, top + len, 2, Math.PI, 0, true);
      g.lineTo(x + dx + 2, top + 1);
      g.fill();
    });
    // 顶部透光
    const glow = g.createRadialGradient(x, top, 1, x, top + 6, 18);
    glow.addColorStop(0, 'rgba(255, 150, 90, 0.75)');
    glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
    g.fillStyle = glow;
    g.fillRect(x - 14, top - 4, 28, 26);
    // 金字
    g.fillStyle = 'rgba(222, 178, 92, 0.85)';
    g.font = '15px "Ma Shan Zheng", "KaiTi", serif';
    g.textAlign = 'center';
    g.fillText('福', x, 478);
    // 烛芯
    g.strokeStyle = '#1a0d08';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, top - 1);
    g.quadraticCurveTo(x + 1, top - 6, x + 0.5, top - 9);
    g.stroke();
  }

  private drawHolder(g: CanvasRenderingContext2D, front: boolean) {
    const { x, top, bottom, w } = HOLDER;
    if (!front) {
      g.beginPath();
      g.ellipse(x, top, w / 2, 6, 0, 0, Math.PI * 2);
      g.fillStyle = '#140c06';
      g.fill();
      return;
    }
    const body = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    body.addColorStop(0, '#2a1208');
    body.addColorStop(0.35, '#7a3c1c');
    body.addColorStop(0.65, '#4e230f');
    body.addColorStop(1, '#1d0c05');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(x - w / 2, top);
    g.lineTo(x - w / 2, bottom);
    g.ellipse(x, bottom, w / 2, 6, 0, Math.PI, 0, true);
    g.lineTo(x + w / 2, top);
    g.ellipse(x, top, w / 2, 6, 0, 0, Math.PI, false);
    g.fill();
    g.strokeStyle = 'rgba(214, 170, 96, 0.55)';
    g.lineWidth = 1;
    [top + 12, bottom - 12].forEach((yy) => {
      g.beginPath();
      g.ellipse(x, yy, w / 2, 6, 0, 0.05, Math.PI - 0.05);
      g.stroke();
    });
    g.fillStyle = 'rgba(214, 170, 96, 0.7)';
    g.font = '13px "Ma Shan Zheng", "KaiTi", serif';
    g.textAlign = 'center';
    g.fillText('香', x, (top + bottom) / 2 + 5);
  }

  // ───────── 动态元素 ─────────

  private tipOf(p: Pose, len: number) {
    return { x: p.x + Math.cos(p.a) * len, y: p.y + Math.sin(p.a) * len };
  }

  private currentLen(s: Stick, now: number) {
    if (!s.litAt) return STICK_LEN;
    const burned = ((now - s.litAt) / 1000) * BURN_PX_PER_SEC;
    return Math.max(STEM_LEN + 14, STICK_LEN - burned);
  }

  private drawStick(g: CanvasRenderingContext2D, s: Stick, now: number) {
    const p = stickPose(s);
    const len = this.currentLen(s, now);
    // 插入香灰中的部分不绘制
    const hidden = s.phase === 'planted' ? 10 : s.phase === 'holder' ? 62 : 0;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    g.lineCap = 'round';
    // 红色竹签
    g.strokeStyle = '#9b2318';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(hidden, 0);
    g.lineTo(STEM_LEN, 0);
    g.stroke();
    // 香身（檀香色）
    g.strokeStyle = '#6a3f25';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(Math.max(hidden, STEM_LEN), 0);
    g.lineTo(len - (s.litAt ? 4 : 0), 0);
    g.stroke();
    g.strokeStyle = 'rgba(160, 110, 70, 0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(Math.max(hidden, STEM_LEN), -0.9);
    g.lineTo(len - 4, -0.9);
    g.stroke();
    // 香灰
    if (s.litAt) {
      g.strokeStyle = '#8c8780';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(len - 4, 0);
      g.lineTo(len, 0);
      g.stroke();
    }
    g.restore();
    return this.tipOf(p, len);
  }

  private drawFlame(g: CanvasRenderingContext2D, x: number, y: number, h: number, w: number, sway: number) {
    g.save();
    g.translate(x, y);
    g.globalCompositeOperation = 'lighter';
    const halo = g.createRadialGradient(0, -h * 0.4, 0, 0, -h * 0.4, h * 2.4);
    halo.addColorStop(0, 'rgba(255, 170, 80, 0.35)');
    halo.addColorStop(1, 'rgba(255, 120, 40, 0)');
    g.fillStyle = halo;
    g.fillRect(-h * 2.4, -h * 2.8, h * 4.8, h * 4.8);
    g.globalCompositeOperation = 'source-over';
    const fl = g.createRadialGradient(sway * 0.3, -h * 0.28, 0, 0, -h * 0.45, h * 0.75);
    fl.addColorStop(0, 'rgba(255, 252, 235, 1)');
    fl.addColorStop(0.35, 'rgba(255, 216, 130, 0.95)');
    fl.addColorStop(0.75, 'rgba(255, 130, 40, 0.75)');
    fl.addColorStop(1, 'rgba(220, 70, 20, 0)');
    g.fillStyle = fl;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(w, -h * 0.12, w * 0.7 + sway * 0.5, -h * 0.66, sway, -h);
    g.bezierCurveTo(-w * 0.7 + sway * 0.5, -h * 0.66, -w, -h * 0.12, 0, 0);
    g.fill();
    g.fillStyle = 'rgba(90, 130, 255, 0.35)';
    g.beginPath();
    g.ellipse(0, -h * 0.06, w * 0.45, h * 0.1, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  private drawEmber(g: CanvasRenderingContext2D, x: number, y: number, k: number) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const r = 9 + k * 4;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
    gr.addColorStop(0.18, 'rgba(255, 110, 40, 0.8)');
    gr.addColorStop(0.5, 'rgba(200, 50, 10, 0.22)');
    gr.addColorStop(1, 'rgba(200, 50, 10, 0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
  }

  private emitSmoke(x: number, y: number, n: number, seed: number) {
    for (let i = 0; i < n; i++) {
      if (this.particles.length > 900) this.particles.shift();
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.8,
        y: y - 2,
        vx: (Math.random() - 0.5) * 3,
        vy: -(17 + Math.random() * 6),
        age: 0,
        life: 5.5 + Math.random() * 3,
        size: 1.3 + Math.random() * 0.6,
        seed: seed + Math.random() * 0.2,
      });
    }
  }

  private updateSmoke(dt: number) {
    const t = this.time;
    const pt = this.pointer;
    const pAge = (performance.now() - pt.t) / 1000;
    const windOn = pAge < 0.15;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age > p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const rise = Math.min(1, p.age / 1.4);
      // 层流 → 湍流：越往上摆动越大
      const wobble = Math.sin(p.y * 0.032 + t * 0.9 + p.seed * 6) + 0.5 * Math.sin(p.y * 0.071 - t * 1.7 + p.seed * 11);
      p.vx += wobble * 22 * rise * rise * dt;
      p.vx *= 1 - 0.6 * dt;
      p.vy -= 3 * dt;
      p.vy *= 1 - 0.08 * dt;
      if (windOn) {
        const dx = p.x - pt.x;
        const dy = p.y - pt.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 70 * 70) {
          const f = (1 - Math.sqrt(d2) / 70) * 0.9;
          p.vx += pt.vx * f * dt * 3;
          p.vy += pt.vy * f * dt * 3;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += dt * (0.8 + rise * 2.6);
    }
  }

  private drawSmoke(g: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const u = p.age / p.life;
      const a = Math.min(1, p.age / 0.25) * Math.pow(1 - u, 1.2) * (0.24 - u * 0.1) * (2.2 / (1.6 + p.size * 0.08));
      if (a <= 0.003) continue;
      g.globalAlpha = a;
      const s = p.size * 2;
      g.drawImage(this.sprite, p.x - s / 2, p.y - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }

  frame(now: number, dt: number) {
    this.time += dt;
    const g = this.ctx;
    if (!this.staticLayer) this.buildStatic();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 烛光整体照明（闪烁）
    const flick = 0.85 + Math.sin(this.time * 9.3) * 0.05 + Math.sin(this.time * 23.1) * 0.04 + (Math.random() - 0.5) * 0.04;
    g.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, this.ox * this.dpr, this.oy * this.dpr);
    if (this.showCandle) {
      const room = g.createRadialGradient(CANDLE_FLAME.x, CANDLE_FLAME.y, 10, CANDLE_FLAME.x, CANDLE_FLAME.y, 380);
      room.addColorStop(0, `rgba(255, 160, 80, ${0.12 * flick})`);
      room.addColorStop(0.5, `rgba(200, 100, 40, ${0.05 * flick})`);
      room.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = room;
      g.fillRect(-200, -100, 800, 800);
    }

    // 香筒后口
    if (this.showHolder) this.drawHolder(g, false);
    // 香筒中未取之香
    const tips: Array<{ x: number; y: number; s: Stick }> = [];
    for (const s of this.sticks) if (s.phase === 'holder' && this.showHolder) this.drawStick(g, s, now);
    if (this.showHolder) this.drawHolder(g, true);

    // 静态铜鼎、烛台
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.staticLayer!, 0, 0);
    g.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, this.ox * this.dpr, this.oy * this.dpr);

    for (const s of this.sticks) {
      if (s.phase === 'holder') continue;
      const tip = this.drawStick(g, s, now);
      tips.push({ ...tip, s });
    }

    // 烛焰
    if (this.showCandle) {
      const sway = Math.sin(this.time * 2.3) * 1.6 + Math.sin(this.time * 7.1) * 0.8;
      this.drawFlame(g, CANDLE_FLAME.x + 0.5, 423, 30 * flick + 4, 7, sway);
    }

    // 香头：明火 / 炭火
    for (const { x, y, s } of tips) {
      if (s.phase === 'atFlame' && s.ignite > 0) this.drawEmber(g, x, y, s.ignite * 0.6);
      if (s.flame > 0.02) {
        const fx = x;
        const fy = y + 2;
        this.drawFlame(g, fx, fy, 16 * s.flame, 4 * s.flame, Math.sin(this.time * 12) * 1.2);
      }
      if (s.litAt) {
        this.drawEmber(g, x, y, 0.5 + 0.5 * Math.sin(this.time * 2.1 + s.slot));
        const k = s.slot;
        this.emitAcc[k] += dt * 42;
        const n = Math.floor(this.emitAcc[k]);
        this.emitAcc[k] -= n;
        this.emitSmoke(x, y, n, k * 0.37);
      }
    }

    this.updateSmoke(dt);
    this.drawSmoke(g);
  }

  /** 当前某支香头的屏幕坐标（用于 UI 提示定位） */
  tipScreen(s: Stick) {
    const p = stickPose(s);
    const tip = this.tipOf(p, this.currentLen(s, Date.now()));
    return { x: tip.x * this.scale + this.ox, y: tip.y * this.scale + this.oy };
  }
}
