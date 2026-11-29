import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../../engine/audio';
import { Altar, Stick } from '../fx/altar';

interface IncenseSceneProps {
  onLit: (litAt: number[]) => void;
  onDone: () => void;
  onSkip: () => void;
}

const STICK_NAMES = ['一炷敬天', '二炷敬地', '三炷敬心'];
const IGNITE_SECONDS = 1.3;

type Cue = 'take' | 'hold' | 'keep' | 'fan' | 'plant' | 'done';

export const IncenseScene: React.FC<IncenseSceneProps> = ({ onLit, onDone, onSkip }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const altarRef = useRef<Altar | null>(null);
  const holdingRef = useRef(false);
  const [cue, setCue] = useState<Cue>('take');
  const [planted, setPlanted] = useState(0);
  const [igniteP, setIgniteP] = useState(0);
  const [settled, setSettled] = useState(false);
  const onLitRef = useRef(onLit);
  onLitRef.current = onLit;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const altar = new Altar(canvas, { x: 0, y: 150, w: 400, h: 400 });
    altarRef.current = altar;
    let raf = 0;
    let last = performance.now();
    let lastCue: Cue = 'take';
    let lastIgn = 0;
    let doneAt = 0;
    let crackleAcc = 0;

    const nextStick = (): Stick | undefined => altar.sticks.find((s) => s.phase !== 'planted');

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = nextStick();
      let cueNow: Cue = 'done';

      if (s) {
        s.t += dt;
        switch (s.phase) {
          case 'holder':
            cueNow = 'take';
            if (holdingRef.current) {
              s.phase = 'toFlame';
              s.t = 0;
              audio.whoosh(0.05);
            }
            break;
          case 'toFlame':
            cueNow = 'hold';
            if (s.t >= 0.7) {
              s.phase = 'atFlame';
              s.t = 0;
            }
            break;
          case 'atFlame':
            if (holdingRef.current) {
              cueNow = 'hold';
              s.ignite = Math.min(1, s.ignite + dt / IGNITE_SECONDS);
              crackleAcc += dt * (2 + s.ignite * 10);
              if (crackleAcc > 1) {
                crackleAcc = 0;
                audio.crackle(0, 0.05 + s.ignite * 0.06);
              }
            } else {
              cueNow = 'keep';
              s.ignite = Math.max(0, s.ignite - dt * 0.25);
            }
            if (s.ignite >= 1) {
              s.phase = 'flaming';
              s.t = 0;
              s.flame = 0.2;
              audio.ignite();
            }
            break;
          case 'flaming':
            cueNow = 'fan';
            s.flame = Math.min(1, s.flame + dt * 3);
            if (s.t >= 0.9) {
              s.phase = 'fanning';
              s.t = 0;
              audio.whoosh(0.12);
            }
            break;
          case 'fanning':
            cueNow = 'fan';
            s.flame = Math.max(0, s.flame - dt * 1.6);
            if (s.t > 0.55 && !s.litAt) s.litAt = Date.now();
            if (s.t >= 1.1) {
              s.flame = 0;
              s.phase = 'toBurner';
              s.t = 0;
            }
            break;
          case 'toBurner':
            cueNow = 'plant';
            if (s.t >= 0.95) {
              s.phase = 'planted';
              s.t = 0;
              const count = altar.sticks.filter((x) => x.phase === 'planted').length;
              setPlanted(count);
              audio.woodfish(0.35);
              audio.pluck([0, 2, 4][count - 1] + 5, { vol: 0.22, when: 0.15 });
              audio.vibrate(12);
              holdingRef.current = false;
              if (count === 3) {
                doneAt = now;
                onLitRef.current(altar.sticks.map((x) => x.litAt));
              }
            }
            break;
          default:
            break;
        }
        const ign = s.phase === 'atFlame' ? s.ignite : s.phase === 'holder' || s.phase === 'toFlame' ? 0 : 1;
        if (Math.abs(ign - lastIgn) > 0.02 || (ign === 1 && lastIgn !== 1)) {
          lastIgn = ign;
          setIgniteP(ign);
        }
      } else if (doneAt && now - doneAt > 2600) {
        setSettled(true);
        doneAt = 0;
      }

      if (cueNow !== lastCue) {
        lastCue = cueNow;
        setCue(cueNow);
      }
      altar.frame(Date.now(), dt);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => altar.resize();
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const press = (e: React.PointerEvent) => {
    e.preventDefault();
    holdingRef.current = true;
  };
  const release = () => {
    holdingRef.current = false;
  };
  const move = (e: React.PointerEvent) => {
    altarRef.current?.setPointer(e.clientX, e.clientY);
  };

  const cueText: Record<Cue, string> = {
    take: `按住下方「持香」，取第${['一', '二', '三'][planted] ?? '三'}炷香就烛火`,
    hold: '持香就火，按住勿松……',
    keep: '香头未燃，继续按住',
    fan: '以手轻扇灭去明火——切忌用口吹',
    plant: '恭敬插香入炉',
    done: '三香既燃，青烟上达',
  };

  return (
    <section className="scene incense-scene">
      <header className="scene-head">
        <p className="scene-kicker">贰 · 焚香</p>
        <h2 className="scene-title">心香三炷</h2>
        <p className="scene-lead">
          {settled ? '香烟袅袅，可以手拂烟，静观其势。' : '一敬天，二敬地，三敬本心。'}
        </p>
      </header>

      <div className="altar-stage" onPointerMove={move}>
        <canvas ref={canvasRef} className="altar-canvas" aria-label="香案：红烛、铜鼎、香筒" />
        <div className="altar-tally" aria-live="polite">
          {STICK_NAMES.map((n, i) => (
            <span key={n} className={i < planted ? 'on' : ''}>
              {n}
            </span>
          ))}
        </div>
      </div>

      <footer className="scene-foot">
        {settled ? (
          <button type="button" className="btn-ritual" onClick={onDone}>
            香已上 · 默祷陈事
          </button>
        ) : (
          <>
            <p className="scene-hint" aria-live="polite">
              {cueText[cue]}
            </p>
            {cue !== 'done' && (
              <button
                type="button"
                className={`btn-hold ${cue === 'hold' ? 'holding' : ''}`}
                onPointerDown={press}
                onPointerUp={release}
                onPointerLeave={release}
                onPointerCancel={release}
                onContextMenu={(e) => e.preventDefault()}
                disabled={cue === 'fan' || cue === 'plant'}
                style={{ ['--p' as string]: igniteP }}
              >
                <span>持 香</span>
              </button>
            )}
          </>
        )}
        <button type="button" className="link-quiet" onClick={onSkip}>
          略过此礼
        </button>
      </footer>
    </section>
  );
};
