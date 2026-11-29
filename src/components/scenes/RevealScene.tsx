import React, { useEffect, useState } from 'react';
import { audio } from '../../engine/audio';
import { hexagramChar, kingWenIndex } from '../../engine/constants';
import { DivinationResult } from '../../engine/liuyao';
import { ZHOUYI_TEXTS } from '../../engine/zhouyi';
import { MoveMark, Seal, YaoGlyph } from '../ui/Ink';

const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function cnNumber(n: number): string {
  if (n <= 10) return n === 10 ? '十' : CN[n];
  if (n < 20) return `十${CN[n - 10]}`;
  const t = Math.floor(n / 10);
  const u = n % 10;
  return `${CN[t]}十${u ? CN[u] : ''}`;
}

export const RevealScene: React.FC<{ result: DivinationResult; onOpen: () => void }> = ({ result, onOpen }) => {
  const [step, setStep] = useState(0); // 0 画爻 1 卦名 2 变卦 3 钤印
  const { mainHex, changedHex, hasMoving, rows } = result;
  const guaCi = ZHOUYI_TEXTS[mainHex.shortName]?.guaCi ?? '';

  useEffect(() => {
    const timers: number[] = [];
    rows.forEach((_, i) => {
      timers.push(window.setTimeout(() => audio.brush(0.4, 0.06), 300 + i * 380));
    });
    timers.push(
      window.setTimeout(() => {
        setStep(1);
        audio.revealGong();
      }, 300 + 6 * 380 + 200),
    );
    const t2 = 300 + 6 * 380 + 1800;
    if (hasMoving) {
      timers.push(
        window.setTimeout(() => {
          setStep(2);
          audio.pluck(9, { vol: 0.25 });
          audio.pluck(12, { vol: 0.2, when: 0.2 });
        }, t2),
      );
    }
    timers.push(
      window.setTimeout(() => {
        setStep(3);
        audio.woodfish(0.5);
        audio.vibrate(25);
      }, t2 + (hasMoving ? 1500 : 200)),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [rows, hasMoving]);

  const display = [...rows].reverse();

  return (
    <section className="scene reveal-scene" onClick={() => step >= 3 && onOpen()}>
      <div className={`reveal-hexes ${step >= 2 ? 'with-changed' : ''}`}>
        <div className="reveal-hex">
          {display.map((r, i) => (
            <div key={r.index} className="reveal-line">
              <YaoGlyph
                isYang={r.isYang}
                width={150}
                height={20}
                seed={r.index * 31 + 7}
                draw
                delay={0.3 + (5 - i) * 0.38}
                rough
                color={r.isMoving && step >= 2 ? '#d9544a' : undefined}
              />
              <span className="reveal-mark">
                {r.isMoving && <MoveMark kind={r.moveSymbol as 'O' | 'X'} size={16} draw delay={0.6 + (5 - i) * 0.38} />}
              </span>
            </div>
          ))}
          <div className={`reveal-name ${step >= 1 ? 'on' : ''}`}>
            <span className="reveal-char">{hexagramChar(mainHex.shortName)}</span>
            <strong>{mainHex.name}</strong>
            <small>
              {mainHex.palace}宫 · {mainHex.rank === '本宫' ? '八纯卦' : mainHex.rank} · 《周易》第{cnNumber(kingWenIndex(mainHex.shortName))}卦
            </small>
          </div>
        </div>

        {hasMoving && (
          <>
            <div className={`reveal-zhi ${step >= 2 ? 'on' : ''}`}>之</div>
            <div className={`reveal-hex changed ${step >= 2 ? 'on' : ''}`}>
              {display.map((r) => (
                <div key={r.index} className="reveal-line">
                  <YaoGlyph isYang={r.changedIsYang} width={150} height={20} seed={r.index * 31 + 99} rough />
                  <span className="reveal-mark" />
                </div>
              ))}
              <div className="reveal-name on">
                <span className="reveal-char">{hexagramChar(changedHex.shortName)}</span>
                <strong>{changedHex.name}</strong>
                <small>
                  {changedHex.palace}宫 · 《周易》第{cnNumber(kingWenIndex(changedHex.shortName))}卦
                </small>
              </div>
            </div>
          </>
        )}
      </div>

      <p className={`reveal-guaci ${step >= 1 ? 'on' : ''}`}>{guaCi}</p>

      <div className={`reveal-seal ${step >= 3 ? 'on' : ''}`}>
        <Seal text="卦成" size={64} />
      </div>

      <div className={`reveal-actions ${step >= 3 ? 'on' : ''}`}>
        <button type="button" className="btn-ritual large" onClick={onOpen}>
          展卷观象
        </button>
      </div>
    </section>
  );
};
