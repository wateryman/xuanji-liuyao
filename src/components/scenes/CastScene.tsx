import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../../engine/audio';
import { CoinTriple, coinsToYaoValue, describeCoins, tossThreeCoins } from '../../engine/coins';
import { TRIGRAM_CHARS, TRIGRAMS, YAO_CLASSIC_LABELS, YAO_OPTIONS, YaoValue } from '../../engine/constants';
import type { CoinTable } from '../cast/coinTable';
import { MoveMark, YaoGlyph } from '../ui/Ink';

interface CastSceneProps {
  yaos: Array<YaoValue | null>;
  onYaosChange: (y: Array<YaoValue | null>) => void;
  onFirstCast: () => void;
  onComplete: () => void;
}

type Phase = 'loading' | 'ready' | 'shaking' | 'throwing' | 'landed' | 'complete' | 'nogl';

const MIN_SHAKE_MS = 750;

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export const CastScene: React.FC<CastSceneProps> = ({ yaos, onYaosChange, onFirstCast, onComplete }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<CoinTable | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const phaseRef = useRef<Phase>('loading');
  const [coinLog, setCoinLog] = useState<Array<CoinTriple | null>>(() => yaos.map(() => null));
  const [labels, setLabels] = useState<Array<{ x: number; y: number; side: string }>>([]);
  const [justDrawn, setJustDrawn] = useState<number | null>(null);
  const [motionOn, setMotionOn] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const shakeStartRef = useRef(0);
  const yaosRef = useRef(yaos);
  yaosRef.current = yaos;

  const setP = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const filled = yaos.filter((v) => v !== null).length;
  const nextIndex = yaos.findIndex((v) => v === null);

  // 初始化 3D 卜案（等待字体，保证钱文清晰）
  useEffect(() => {
    let disposed = false;
    if (!hasWebGL()) {
      setP('nogl');
      return;
    }
    const fontReady = Promise.race([
      document.fonts?.load('700 200px "Noto Serif SC"', '乾隆通寶') ?? Promise.resolve(),
      new Promise((r) => window.setTimeout(r, 2500)),
    ]);
    Promise.all([fontReady, import('../cast/coinTable')]).then(([, mod]) => {
      if (disposed || !mountRef.current) return;
      try {
        tableRef.current = new mod.CoinTable(mountRef.current);
        setP(yaosRef.current.every((v) => v !== null) ? 'complete' : 'ready');
      } catch {
        setP('nogl');
      }
    }, () => setP('nogl'));
    return () => {
      disposed = true;
      tableRef.current?.dispose();
      tableRef.current = null;
    };
  }, []);

  const doThrow = useCallback(() => {
    const idx = yaosRef.current.findIndex((v) => v === null);
    if (idx < 0) return;
    if (idx === 0) onFirstCast();
    const faces = tossThreeCoins();
    setP('throwing');
    setLabels([]);
    const finish = () => {
      const val = coinsToYaoValue(faces);
      const next = [...yaosRef.current];
      next[idx] = val;
      onYaosChange(next);
      setCoinLog((log) => {
        const l = [...log];
        l[idx] = faces;
        return l;
      });
      setJustDrawn(idx);
      audio.brush(0.5);
      const opt = YAO_OPTIONS.find((o) => o.value === val)!;
      audio.pluck(idx + (opt.isMoving ? 5 : 2), { vol: 0.2, when: 0.3 });
      const t = tableRef.current;
      if (t) {
        const pos = t.coinScreenPositions();
        setLabels(pos.map((p, i) => ({ ...p, side: faces[i] === 'front' ? '字' : '背' })));
      }
      if (idx === 5) {
        setP('complete');
        window.setTimeout(onComplete, 2200);
      } else {
        setP('landed');
      }
    };
    if (tableRef.current) tableRef.current.throwCoins(faces).then(finish);
    else window.setTimeout(finish, 600);
  }, [onComplete, onFirstCast, onYaosChange]);

  const startShake = useCallback(() => {
    const p = phaseRef.current;
    if (p !== 'ready' && p !== 'landed' && p !== 'nogl') return;
    if (p === 'nogl') {
      doThrow();
      return;
    }
    shakeStartRef.current = performance.now();
    setLabels([]);
    setP('shaking');
    tableRef.current?.setShaking(true);
  }, [doThrow]);

  const endShake = useCallback(() => {
    if (phaseRef.current !== 'shaking') return;
    const held = performance.now() - shakeStartRef.current;
    const wait = Math.max(0, MIN_SHAKE_MS - held);
    window.setTimeout(() => {
      if (phaseRef.current === 'shaking') doThrow();
    }, wait);
  }, [doThrow]);

  // 摇手机起卦
  useEffect(() => {
    if (!motionOn) return;
    let lastStrong = 0;
    let prev: { x: number; y: number; z: number } | null = null;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x === null || a.y === null || a.z === null) return;
      const cur = { x: a.x, y: a.y, z: a.z };
      if (prev) {
        const jerk = Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y) + Math.abs(cur.z - prev.z);
        if (jerk > 14) {
          lastStrong = performance.now();
          if (phaseRef.current === 'ready' || phaseRef.current === 'landed') startShake();
        }
      }
      prev = cur;
    };
    const timer = window.setInterval(() => {
      if (phaseRef.current === 'shaking' && lastStrong && performance.now() - lastStrong > 450) {
        lastStrong = 0;
        endShake();
      }
    }, 100);
    window.addEventListener('devicemotion', onMotion);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      window.clearInterval(timer);
    };
  }, [motionOn, startShake, endShake]);

  const canMotion =
    typeof window !== 'undefined' && 'DeviceMotionEvent' in window && window.matchMedia?.('(pointer: coarse)').matches;

  const enableMotion = async () => {
    const DM = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    try {
      if (typeof DM.requestPermission === 'function') {
        const res = await DM.requestPermission();
        if (res !== 'granted') return;
      }
      setMotionOn(true);
      audio.vibrate(20);
    } catch {
      /* 用户拒绝 */
    }
  };

  // 键盘：空格按住摇卦
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        startShake();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') endShake();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [startShake, endShake]);

  const reset = () => {
    onYaosChange([null, null, null, null, null, null]);
    setCoinLog([null, null, null, null, null, null]);
    setLabels([]);
    setJustDrawn(null);
    setConfirmReset(false);
    setP('ready');
  };

  const bitsOf = (from: number) =>
    yaos
      .slice(from, from + 3)
      .map((v) => (v === 7 || v === 9 ? '1' : '0'))
      .join('');
  const lowerDone = yaos.slice(0, 3).every((v) => v !== null);
  const upperDone = yaos.slice(3).every((v) => v !== null);

  const hint = (() => {
    switch (phase) {
      case 'loading':
        return '布案中……';
      case 'ready':
      case 'landed':
        return motionOn
          ? `摇动手机 · 第${['一', '二', '三', '四', '五', '六'][filled]}次（${YAO_CLASSIC_LABELS[nextIndex]}）`
          : `按住摇动龟甲，松手掷钱 · ${YAO_CLASSIC_LABELS[nextIndex]}`;
      case 'shaking':
        return '默念所问之事……';
      case 'throwing':
        return '';
      case 'complete':
        return '六爻已备，卦成。';
      case 'nogl':
        return `轻点掷钱 · ${YAO_CLASSIC_LABELS[nextIndex] ?? ''}`;
    }
  })();

  return (
    <section className="scene cast-scene">
      <header className="scene-head compact">
        <p className="scene-kicker">肆 · 摇卦</p>
        <h2 className="scene-title">三钱六掷</h2>
      </header>

      <div className="cast-layout">
        <div
          className={`cast-stage phase-${phase}`}
          onPointerDown={(e) => {
            e.preventDefault();
            startShake();
          }}
          onPointerUp={endShake}
          onPointerCancel={endShake}
          onPointerLeave={endShake}
          onContextMenu={(e) => e.preventDefault()}
          role="button"
          tabIndex={0}
          aria-label="按住摇卦，松开掷钱；也可按住空格键"
        >
          <div className="cast-canvas" ref={mountRef} />
          {phase === 'nogl' && <div className="cast-nogl">此设备不支持三维渲染，已切换为简易掷钱</div>}
          {labels.map((l, i) => (
            <span key={i} className={`coin-label ${l.side === '背' ? 'back' : 'front'}`} style={{ left: l.x, top: l.y }}>
              {l.side}
            </span>
          ))}
          <div className="cast-hint" aria-live="polite">
            {hint}
          </div>
          {(phase === 'ready' || phase === 'landed') && !motionOn && <div className="cast-pulse" aria-hidden="true" />}
        </div>

        <aside className="gua-paper" aria-label="卦纸">
          <div className="gua-paper-head">
            <span>卦纸</span>
            <span className="gua-count">{filled} / 6</span>
          </div>
          {[5, 4, 3, 2, 1, 0].map((idx) => {
            const v = yaos[idx];
            const opt = YAO_OPTIONS.find((o) => o.value === v);
            const coins = coinLog[idx];
            return (
              <React.Fragment key={idx}>
                {idx === 2 && (
                  <div className={`trigram-sep ${upperDone ? 'on' : ''}`}>
                    {upperDone ? (
                      <>
                        外卦 <b>{TRIGRAM_CHARS[bitsOf(3)]}</b> {TRIGRAMS[bitsOf(3)].name}
                        {TRIGRAMS[bitsOf(3)].nature}
                      </>
                    ) : (
                      '外卦'
                    )}
                  </div>
                )}
                <div className={`paper-row ${idx === nextIndex ? 'current' : ''} ${opt ? 'filled' : ''}`}>
                  <span className="paper-label">{YAO_CLASSIC_LABELS[idx]}</span>
                  <span className="paper-line">
                    {opt ? (
                      <YaoGlyph isYang={opt.isYang} width={96} height={14} seed={idx * 31 + 7} draw={justDrawn === idx} rough />
                    ) : (
                      <span className="paper-blank" />
                    )}
                  </span>
                  <span className="paper-mark">
                    {opt?.isMoving && <MoveMark kind={opt.value === 9 ? 'O' : 'X'} size={15} draw={justDrawn === idx} delay={0.5} />}
                  </span>
                  <span className="paper-note">{opt && coins ? `${describeCoins(coins)}·${opt.name}` : ''}</span>
                </div>
              </React.Fragment>
            );
          })}
          <div className={`trigram-sep bottom ${lowerDone ? 'on' : ''}`}>
            {lowerDone ? (
              <>
                内卦 <b>{TRIGRAM_CHARS[bitsOf(0)]}</b> {TRIGRAMS[bitsOf(0)].name}
                {TRIGRAMS[bitsOf(0)].nature}
              </>
            ) : (
              '内卦'
            )}
          </div>

        </aside>
      </div>
      <div className="cast-foot">
        {canMotion && !motionOn && phase !== 'complete' && (
          <button type="button" className="link-quiet" onClick={enableMotion}>
            改为摇手机起卦
          </button>
        )}
        {filled > 0 && phase !== 'complete' && phase !== 'throwing' && (
          confirmReset ? (
            <span className="confirm-inline">
              一事一占，重摇有违古礼。
              <button type="button" className="link-quiet danger" onClick={reset}>
                仍要重来
              </button>
              <button type="button" className="link-quiet" onClick={() => setConfirmReset(false)}>
                作罢
              </button>
            </span>
          ) : (
            <button type="button" className="link-quiet" onClick={() => setConfirmReset(true)}>
              重新起卦
            </button>
          )
        )}
      </div>
    </section>
  );
};
