import React, { useEffect, useRef } from 'react';
import { dipperStars, renderMoon, renderMountains, SkyStar } from './nightSky';

interface InkBackdropProps {
  /** 0 朔 → 0.5 望 → 1 晦（取自真实农历日） */
  moonPhase: number;
  /** 是否持续动画（重型 3D 场景时暂停以省电） */
  animate: boolean;
  /** 月亮是否可见 */
  showMoon: boolean;
}

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
  ph: number;
}
interface Mist {
  x: number;
  y: number;
  r: number;
  vx: number;
  a: number;
}
interface Mote {
  x: number;
  y: number;
  vy: number;
  vx: number;
  r: number;
  ph: number;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  a: number;
}
interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

export const InkBackdrop: React.FC<InkBackdropProps> = ({ moonPhase, animate, showMoon }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animateRef = useRef(animate);
  const kickRef = useRef<() => void>(() => {});
  animateRef.current = animate;

  useEffect(() => {
    if (animate) kickRef.current();
  }, [animate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let stars: Star[] = [];
    let mists: Mist[] = [];
    let motes: Mote[] = [];
    let clouds: Cloud[] = [];
    let dipper: SkyStar[] = [];
    let moonImg: HTMLCanvasElement | null = null;
    let mountains: HTMLCanvasElement | null = null;
    let moonX = 0;
    let moonY = 0;
    let moonR = 0;
    let meteor: Meteor | null = null;
    let nextMeteor = performance.now() / 1000 + 8 + Math.random() * 20;

    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const area = W * H;
      stars = Array.from({ length: Math.round(Math.min(220, area / 7000)) }, () => ({
        x: Math.random() * W,
        y: Math.pow(Math.random(), 1.6) * H * 0.75,
        r: Math.random() * 0.9 + 0.25,
        tw: 0.4 + Math.random() * 1.6,
        ph: Math.random() * Math.PI * 2,
      }));
      mists = Array.from({ length: 7 }, (_, i) => ({
        x: Math.random() * W,
        y: H * (0.35 + (i / 7) * 0.7),
        r: Math.max(W, H) * (0.25 + Math.random() * 0.25),
        vx: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 8),
        a: 0.025 + Math.random() * 0.03,
      }));
      moonR = Math.round(Math.max(18, Math.min(52, Math.min(W, H) * 0.05)));
      moonX = W * (W < 640 ? 0.8 : 0.82);
      moonY = H * 0.13 + (W < 640 ? 0 : 8);
      moonImg = showMoon ? renderMoon(moonR, dpr, moonPhase) : null;
      mountains = renderMountains(W, H, dpr);
      const unit = Math.min(W, H);
      // 窄屏上方被文字占满，不画北斗以免杂乱
      dipper = W < 640 ? [] : dipperStars(W * 0.17, H * 0.24, unit * 0.0085, -0.35);
      clouds = Array.from({ length: 4 }, (_, i) => ({
        x: Math.random() * W,
        y: moonY + (i - 1.5) * moonR * 1.6 + (Math.random() - 0.5) * moonR,
        w: moonR * (3 + Math.random() * 3),
        h: moonR * (0.55 + Math.random() * 0.45),
        vx: (3 + Math.random() * 4) * (i % 2 ? 1 : 0.7),
        a: 0.35 + Math.random() * 0.3,
      }));
      motes = Array.from({ length: Math.round(Math.min(60, area / 22000)) }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vy: -(3 + Math.random() * 9),
        vx: (Math.random() - 0.5) * 4,
        r: Math.random() * 1.3 + 0.4,
        ph: Math.random() * Math.PI * 2,
      }));
    };

    let last = performance.now();
    let raf = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#07080b');
      bg.addColorStop(0.45, '#0e0c0b');
      bg.addColorStop(1, '#1a120c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 星
      for (const s of stars) {
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph));
        ctx.fillStyle = `rgba(230, 220, 195, ${a * 0.7})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 北斗七星
      if (dipper.length) {
        ctx.strokeStyle = 'rgba(214, 190, 140, 0.07)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        // 斗魁：天枢-天璇-天玑-天权；斗柄：天权-玉衡-开阳-摇光
        [0, 1, 2, 3, 0].forEach((k, i) => (i ? ctx.lineTo(dipper[k].x, dipper[k].y) : ctx.moveTo(dipper[k].x, dipper[k].y)));
        [3, 4, 5, 6].forEach((k, i) => (i ? ctx.lineTo(dipper[k].x, dipper[k].y) : ctx.moveTo(dipper[k].x, dipper[k].y)));
        ctx.stroke();
        dipper.forEach((p, i) => {
          const b = (3.6 - p.mag) / 2;
          const tw = 0.82 + 0.18 * Math.sin(t * (1.1 + i * 0.13) + i * 2.1);
          const rr = 0.9 + b * 1.1;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr * 5);
          g.addColorStop(0, `rgba(240, 232, 214, ${0.32 * b * tw})`);
          g.addColorStop(1, 'rgba(240, 232, 214, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(p.x - rr * 5, p.y - rr * 5, rr * 10, rr * 10);
          ctx.fillStyle = `rgba(250, 244, 230, ${(0.55 + 0.4 * b) * tw})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // 流星
      if (!meteor && t > nextMeteor) {
        const ang = 0.35 + Math.random() * 0.5;
        const sp = 380 + Math.random() * 260;
        const dir = Math.random() < 0.5 ? 1 : -1;
        meteor = {
          x: W * (dir > 0 ? 0.1 + Math.random() * 0.45 : 0.45 + Math.random() * 0.45),
          y: H * (0.04 + Math.random() * 0.22),
          vx: Math.cos(ang) * sp * dir,
          vy: Math.sin(ang) * sp,
          life: 0,
          max: 0.6 + Math.random() * 0.5,
        };
        nextMeteor = t + 18 + Math.random() * 40;
      }
      if (meteor) {
        meteor.life += dt;
        meteor.x += meteor.vx * dt;
        meteor.y += meteor.vy * dt;
        const k = meteor.life / meteor.max;
        if (k >= 1) meteor = null;
        else {
          const a = Math.sin(k * Math.PI);
          const tail = 0.16;
          const tx = meteor.x - meteor.vx * tail;
          const ty = meteor.y - meteor.vy * tail;
          const g = ctx.createLinearGradient(tx, ty, meteor.x, meteor.y);
          g.addColorStop(0, 'rgba(255, 240, 210, 0)');
          g.addColorStop(1, `rgba(255, 244, 222, ${0.75 * a})`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(meteor.x, meteor.y);
          ctx.stroke();
        }
      }

      if (moonImg) {
        ctx.drawImage(moonImg, moonX - moonImg.width / dpr / 2, moonY - moonImg.height / dpr / 2, moonImg.width / dpr, moonImg.height / dpr);
        // 薄云掠月
        for (const c of clouds) {
          c.x += c.vx * dt;
          if (c.x - c.w > W) c.x = -c.w;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(c.w / c.h, 1);
          const near = Math.max(0, 1 - Math.hypot((c.x - moonX) / (c.w * 1.2), (c.y - moonY) / (moonR * 3)));
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c.h);
          g.addColorStop(0, `rgba(${28 + near * 60}, ${26 + near * 54}, ${26 + near * 46}, ${c.a})`);
          g.addColorStop(0.6, `rgba(${24 + near * 40}, ${22 + near * 36}, ${22 + near * 30}, ${c.a * 0.45})`);
          g.addColorStop(1, 'rgba(20, 18, 18, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, c.h, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 远山
      if (mountains) {
        const mh = mountains.height / dpr;
        ctx.drawImage(mountains, 0, H - mh, W, mh);
      }

      // 烛光暖意（底部）
      const warm = ctx.createRadialGradient(W * 0.5, H * 1.05, 0, W * 0.5, H * 1.05, Math.max(W, H) * 0.75);
      warm.addColorStop(0, 'rgba(160, 82, 30, 0.22)');
      warm.addColorStop(0.5, 'rgba(110, 50, 20, 0.08)');
      warm.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, W, H);

      // 夜雾
      for (const m of mists) {
        m.x += m.vx * dt;
        if (m.x - m.r > W) m.x = -m.r;
        if (m.x + m.r < 0) m.x = W + m.r;
        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
        g.addColorStop(0, `rgba(170, 160, 145, ${m.a})`);
        g.addColorStop(1, 'rgba(170, 160, 145, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      }

      // 浮尘
      for (const p of motes) {
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(t * 0.6 + p.ph) * 4) * dt;
        if (p.y < -10) {
          p.y = H + 10;
          p.x = Math.random() * W;
        }
        const a = 0.25 + 0.35 * Math.sin(t * 1.3 + p.ph) ** 2;
        ctx.fillStyle = `rgba(214, 176, 100, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 暗角
      const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.8);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    };

    const loop = (now: number) => {
      raf = 0;
      if (document.hidden || !animateRef.current || reduceMotion) return;
      // 约 30fps 即可，省电
      if (now - lastDraw > 32) {
        lastDraw = now;
        draw(now);
      }
      raf = requestAnimationFrame(loop);
    };

    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    kickRef.current = kick;

    build();
    draw(performance.now());
    kick();

    const onResize = () => {
      build();
      draw(performance.now());
    };
    const onVis = () => {
      if (!document.hidden) kick();
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [moonPhase, showMoon]);

  return <canvas ref={canvasRef} className="ink-backdrop" aria-hidden="true" />;
};
