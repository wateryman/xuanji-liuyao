import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../../engine/audio';

interface WashSceneProps {
  onDone: () => void;
  onSkip: () => void;
}

type Phase = 'stir' | 'settle' | 'still';

const N = 220; // 水面模拟网格
const STIR_TARGET = 2100; // 累计拨水量

/** 绘制一尾浮雕鲤鱼（局部坐标朝 +x） */
function drawFish(ctx: CanvasRenderingContext2D, L: number, fill: string, light: string, dark: string) {
  const W = L * 0.34;
  const body = new Path2D();
  body.moveTo(L * 0.5, 0);
  body.bezierCurveTo(L * 0.44, -W * 0.56, L * 0.06, -W * 0.64, -L * 0.22, -W * 0.27);
  body.quadraticCurveTo(-L * 0.32, -W * 0.12, -L * 0.35, -W * 0.06);
  body.quadraticCurveTo(-L * 0.45, -W * 0.5, -L * 0.53, -W * 0.62);
  body.quadraticCurveTo(-L * 0.45, 0, -L * 0.53, W * 0.62);
  body.quadraticCurveTo(-L * 0.45, W * 0.5, -L * 0.35, W * 0.06);
  body.quadraticCurveTo(-L * 0.32, W * 0.12, -L * 0.22, W * 0.27);
  body.bezierCurveTo(L * 0.06, W * 0.64, L * 0.44, W * 0.56, L * 0.5, 0);
  body.closePath();

  const fins = new Path2D();
  fins.moveTo(L * 0.08, -W * 0.5);
  fins.quadraticCurveTo(-L * 0.02, -W * 1.0, -L * 0.18, -W * 0.36);
  fins.moveTo(L * 0.2, W * 0.42);
  fins.quadraticCurveTo(L * 0.1, W * 0.95, L * 0.02, W * 0.48);
  fins.moveTo(-L * 0.08, W * 0.5);
  fins.quadraticCurveTo(-L * 0.14, W * 0.85, -L * 0.22, W * 0.32);

  // 浮雕：先暗后亮再本色
  ctx.save();
  ctx.translate(1.2, 1.2);
  ctx.fillStyle = dark;
  ctx.fill(body);
  ctx.fill(fins);
  ctx.translate(-2.2, -2.2);
  ctx.fillStyle = light;
  ctx.fill(body);
  ctx.fill(fins);
  ctx.restore();
  ctx.fillStyle = fill;
  ctx.fill(body);
  ctx.fill(fins);

  // 鳞片
  ctx.save();
  ctx.clip(body);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.7;
  for (let col = 0; col < 7; col++) {
    const x = L * 0.22 - col * L * 0.075;
    for (let row = -3; row <= 3; row++) {
      const y = row * W * 0.16 + (col % 2) * W * 0.08;
      ctx.beginPath();
      ctx.arc(x, y, W * 0.11, -Math.PI / 2.2, Math.PI / 2.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // 鳃、眼
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(L * 0.36, 0, W * 0.42, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(L * 0.38, -W * 0.14, W * 0.07, 0, Math.PI * 2);
  ctx.fill();
}

/** 龙泉窑青瓷「双鱼洗」盆底 */
function paintBasinBottom(size: number): Uint8ClampedArray {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const c = size / 2;
  const g = ctx.createRadialGradient(c * 0.9, c * 0.85, size * 0.02, c, c, c);
  g.addColorStop(0, '#b4d0bd');
  g.addColorStop(0.55, '#93b8a3');
  g.addColorStop(0.85, '#6f9884');
  g.addColorStop(1, '#3f5e50');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // 釉面细微斑驳
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 7;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);

  // 盆心弦纹
  ctx.strokeStyle = 'rgba(70, 105, 88, 0.45)';
  ctx.lineWidth = 1.2;
  [0.16, 0.62, 0.66].forEach((r) => {
    ctx.beginPath();
    ctx.arc(c, c, c * r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 双鱼首尾相逐
  [0, Math.PI].forEach((a) => {
    ctx.save();
    ctx.translate(c + Math.cos(a) * c * 0.36, c + Math.sin(a) * c * 0.36);
    ctx.rotate(a + Math.PI / 2);
    drawFish(ctx, c * 0.62, '#86ad97', 'rgba(205, 228, 212, 0.75)', 'rgba(52, 84, 70, 0.7)');
    ctx.restore();
  });

  // 内壁阴影（水深感）
  const wall = ctx.createRadialGradient(c, c, c * 0.72, c, c, c);
  wall.addColorStop(0, 'rgba(20, 35, 30, 0)');
  wall.addColorStop(1, 'rgba(20, 35, 30, 0.55)');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, size, size);

  return ctx.getImageData(0, 0, size, size).data;
}

/** 盆沿（折沿青瓷宽口）+ 案上投影 */
function paintRim(size: number, waterR: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const c = size / 2;
  const outer = c * 0.985;

  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, outer, 0, Math.PI * 2);
  ctx.arc(c, c, waterR, 0, Math.PI * 2, true);
  const rg = ctx.createLinearGradient(c - outer, c - outer, c + outer, c + outer);
  rg.addColorStop(0, '#cfe2d4');
  rg.addColorStop(0.45, '#97bba6');
  rg.addColorStop(1, '#4f7363');
  ctx.fillStyle = rg;
  ctx.fill('evenodd');
  ctx.restore();

  // 唇口高光与积釉
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(240, 250, 240, 0.55)';
  ctx.beginPath();
  ctx.arc(c, c, outer - 2, Math.PI * 0.95, Math.PI * 1.65);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 70, 58, 0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, waterR + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60, 95, 80, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(c, c, (outer + waterR) / 2, 0, Math.PI * 2);
  ctx.stroke();

  // 双耳衔环
  [0, Math.PI].forEach((a) => {
    const x = c + Math.cos(a) * (outer - (outer - waterR) / 2);
    const y = c + Math.sin(a) * (outer - (outer - waterR) / 2);
    ctx.beginPath();
    ctx.ellipse(x, y, (outer - waterR) * 0.24, (outer - waterR) * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60, 92, 78, 0.55)';
    ctx.fill();
  });
  return cv;
}

export const WashScene: React.FC<WashSceneProps> = ({ onDone, onSkip }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<Phase>('stir');
  const phaseRef = useRef<Phase>('stir');
  phaseRef.current = phase;

  useEffect(() => {
    audio.startWater();
    return () => audio.stopWater();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d')!;

    const sim = document.createElement('canvas');
    sim.width = N;
    sim.height = N;
    const sctx = sim.getContext('2d')!;
    const out = sctx.createImageData(N, N);
    const od = out.data;

    const waterFrac = 0.78; // 水面半径 / 盆半径
    const bg = paintBasinBottom(N);
    let cur = new Float32Array(N * N);
    let prev = new Float32Array(N * N);
    const mask = new Uint8Array(N * N);
    const refl = new Float32Array(N * N); // 烛光倒影
    const cx = N / 2;
    const R = N / 2 - 1;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - cx, y - cx);
        mask[y * N + x] = d < R ? 1 : 0;
        const rd = Math.hypot(x - N * 0.32, (y - N * 0.27) * 1.25);
        refl[y * N + x] = Math.exp(-(rd * rd) / (N * N * 0.0035)) * 0.9 + Math.exp(-(rd * rd) / (N * N * 0.03)) * 0.12;
      }
    }

    let size = 0;
    let dpr = 1;
    let rim: HTMLCanvasElement | null = null;
    const layout = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = wrap.clientWidth;
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      rim = paintRim(canvas.width, (canvas.width / 2) * waterFrac);
    };
    layout();

    const disturb = (x: number, y: number, r: number, amt: number) => {
      const r2 = r * r;
      for (let j = Math.max(1, Math.floor(y - r)); j < Math.min(N - 1, y + r); j++) {
        for (let i = Math.max(1, Math.floor(x - r)); i < Math.min(N - 1, x + r); i++) {
          const d2 = (i - x) ** 2 + (j - y) ** 2;
          if (d2 < r2 && mask[j * N + i]) {
            cur[j * N + i] += amt * (0.5 + 0.5 * Math.cos((Math.sqrt(d2) / r) * Math.PI));
          }
        }
      }
    };

    // —— 指针交互 ——
    let down = false;
    let lastP: { x: number; y: number } | null = null;
    let stir = 0;
    let moveAccum = 0;
    const toSim = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width - 0.5) / waterFrac + 0.5;
      const sy = ((e.clientY - rect.top) / rect.height - 0.5) / waterFrac + 0.5;
      return { x: sx * N, y: sy * N };
    };
    const inside = (p: { x: number; y: number }) => Math.hypot(p.x - cx, p.y - cx) < R - 3;

    const onDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'stir') return;
      down = true;
      canvas.setPointerCapture(e.pointerId);
      const p = toSim(e);
      if (inside(p)) {
        disturb(p.x, p.y, 7, 220);
        audio.drip(0.14);
        stir += 60;
      }
      lastP = p;
    };
    const onMove = (e: PointerEvent) => {
      if (phaseRef.current !== 'stir') return;
      const p = toSim(e);
      if (!down && e.pointerType !== 'mouse') return;
      if (lastP && inside(p)) {
        const dist = Math.hypot(p.x - lastP.x, p.y - lastP.y);
        const steps = Math.max(1, Math.ceil(dist / 3));
        const amt = down ? 70 : 18;
        for (let s = 1; s <= steps; s++) {
          const ix = lastP.x + ((p.x - lastP.x) * s) / steps;
          const iy = lastP.y + ((p.y - lastP.y) * s) / steps;
          disturb(ix, iy, down ? 5 : 3, amt / steps);
        }
        if (down) {
          stir += dist;
          moveAccum += dist;
        }
      }
      lastP = p;
    };
    const onUp = () => {
      down = false;
      lastP = null;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    let raf = 0;
    let lastT = performance.now();
    let nextDrip = performance.now() + 1200;
    let lastProgress = -1;
    let stillSince = 0;
    let energySmooth = 0;

    const step = (damp: number) => {
      for (let y = 1; y < N - 1; y++) {
        const row = y * N;
        for (let x = 1; x < N - 1; x++) {
          const i = row + x;
          if (!mask[i]) {
            prev[i] = 0;
            continue;
          }
          const v = (cur[i - 1] + cur[i + 1] + cur[i - N] + cur[i + N]) * 0.5 - prev[i];
          prev[i] = v * damp;
        }
      }
      const t = cur;
      cur = prev;
      prev = t;
    };

    const render = () => {
      let energy = 0;
      for (let y = 1; y < N - 1; y++) {
        const row = y * N;
        for (let x = 1; x < N - 1; x++) {
          const i = row + x;
          const o = i * 4;
          if (!mask[i]) {
            od[o + 3] = 0;
            continue;
          }
          const dx = cur[i - 1] - cur[i + 1];
          const dy = cur[i - N] - cur[i + N];
          energy += Math.abs(dx) + Math.abs(dy);
          let sx = (x + dx * 0.06) | 0;
          let sy = (y + dy * 0.06) | 0;
          sx = sx < 0 ? 0 : sx >= N ? N - 1 : sx;
          sy = sy < 0 ? 0 : sy >= N ? N - 1 : sy;
          const j = (sy * N + sx) * 4;
          // 倒影随波纹更大幅度扭曲
          let rx = (x + dx * 0.16) | 0;
          let ry = (y + dy * 0.16) | 0;
          rx = rx < 0 ? 0 : rx >= N ? N - 1 : rx;
          ry = ry < 0 ? 0 : ry >= N ? N - 1 : ry;
          const rf = refl[ry * N + rx];
          const shade = (dx + dy) * 0.005;
          const spec = shade > 0.06 ? Math.min(0.32, (shade - 0.06) * 0.7) : 0;
          const lit = 0.94 + (shade < -0.22 ? -0.22 : shade > 0.22 ? 0.22 : shade);
          od[o] = bg[j] * lit + spec * 255 + rf * 255;
          od[o + 1] = bg[j + 1] * lit + spec * 250 + rf * 220;
          od[o + 2] = bg[j + 2] * lit + spec * 235 + rf * 160;
          od[o + 3] = 255;
        }
      }
      sctx.putImageData(out, 0, 0);
      const W = canvas.width;
      ctx.clearRect(0, 0, W, W);
      // 案上投影
      const sh = ctx.createRadialGradient(W / 2, W / 2 + W * 0.03, W * 0.42, W / 2, W / 2 + W * 0.03, W * 0.52);
      sh.addColorStop(0, 'rgba(0,0,0,0.55)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, W, W);
      const wr = (W / 2) * waterFrac;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sim, W / 2 - wr, W / 2 - wr, wr * 2, wr * 2);
      if (rim) ctx.drawImage(rim, 0, 0);
      return energy / (N * N);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const ph = phaseRef.current;

      // 偶有水滴自竹筒落下
      if (ph === 'stir' && now > nextDrip) {
        nextDrip = now + 2600 + Math.random() * 3800;
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * R * 0.6;
        disturb(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr, 3, 160);
        audio.drip(0.08);
      }

      const damp = ph === 'stir' ? 0.986 : 0.955;
      step(damp);
      step(damp);
      const energy = render();
      energySmooth += (energy - energySmooth) * 0.1;

      // 搅水声
      audio.setWater(ph === 'stir' ? Math.min(1, moveAccum / 10 + energySmooth * 0.04) : Math.min(0.3, energySmooth * 0.03));
      moveAccum = 0;

      if (ph === 'stir') {
        const p = Math.min(1, stir / STIR_TARGET);
        if (Math.abs(p - lastProgress) > 0.01) {
          lastProgress = p;
          setProgress(p);
        }
        if (p >= 1) {
          setPhase('settle');
          audio.bell({ freq: 523.25, vol: 0.12, decay: 4 });
        }
      } else if (ph === 'settle') {
        if (energySmooth < 0.15) {
          if (!stillSince) stillSince = now;
          if (now - stillSince > 900) {
            setPhase('still');
            audio.pluck(7, { vol: 0.28 });
            audio.pluck(9, { vol: 0.22, when: 0.25 });
          }
        }
      }
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => layout();
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const circ = 2 * Math.PI * 49;

  return (
    <section className="scene wash-scene">
      <header className="scene-head">
        <p className="scene-kicker">壹 · 盥手</p>
        <h2 className="scene-title">涤手清心</h2>
        <p className="scene-lead">
          {phase === 'stir' && '以指拨动盆中清水，徐徐搓洗，涤去一身尘劳。'}
          {phase === 'settle' && '手已净。静候水面平复——心亦如是。'}
          {phase === 'still' && '水平如镜，双鱼可见。心如止水，方可问事。'}
        </p>
      </header>

      <div className={`basin-wrap phase-${phase}`} ref={wrapRef}>
        <canvas ref={canvasRef} className="basin-canvas" aria-label="青瓷双鱼洗，拨动水面净手" />
        <svg className="basin-progress" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="49" className="track" />
          <circle
            cx="50"
            cy="50"
            r="49"
            className="fill"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progress)}
          />
        </svg>
        {phase === 'still' && <div className="basin-verse">心如止水</div>}
      </div>

      <footer className="scene-foot">
        {phase === 'still' ? (
          <button type="button" className="btn-ritual" onClick={onDone}>
            净手已毕 · 焚香
          </button>
        ) : (
          <p className="scene-hint">
            {phase === 'stir' ? `按住水面来回拨动 · ${Math.round(progress * 100)}%` : '……'}
          </p>
        )}
        <button type="button" className="link-quiet" onClick={onSkip}>
          略过此礼
        </button>
      </footer>
    </section>
  );
};
