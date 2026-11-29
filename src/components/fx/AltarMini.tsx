import React, { useEffect, useRef } from 'react';
import { Altar } from './altar';

/** 小型香案：延续前一步点燃的三炷香（按真实时间燃烧变短） */
export const AltarMini: React.FC<{ litAt: number[]; className?: string }> = ({ litAt, className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const altar = new Altar(
      canvas,
      { x: 20, y: 40, w: 340, h: 510 },
      [0, 1, 2].map((slot) => ({
        phase: litAt[slot] ? 'planted' : 'holder',
        t: 0,
        ignite: 1,
        flame: 0,
        litAt: litAt[slot] ?? 0,
        slot,
      })),
    );
    altar.showHolder = false;
    let raf = 0;
    let last = performance.now();
    // 预热，让烟先升起来
    for (let i = 0; i < 90; i++) altar.frame(Date.now(), 1 / 30);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      altar.frame(Date.now(), dt);
    };
    if (!reduce) raf = requestAnimationFrame(loop);
    const onMove = (e: PointerEvent) => altar.setPointer(e.clientX, e.clientY);
    const onResize = () => altar.resize();
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
    };
  }, [litAt]);

  return <canvas ref={canvasRef} className={`altar-mini ${className ?? ''}`} aria-hidden="true" />;
};
