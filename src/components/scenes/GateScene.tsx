import React, { useState } from 'react';
import { MomentInfo, toChineseYear } from '../../engine/calendar';
import { BaguaRing, Seal } from '../ui/Ink';

interface GateSceneProps {
  moment: MomentInfo;
  now: Date;
  onBegin: (mode: 'full' | 'brief') => void;
  onManual: () => void;
}

export const GateScene: React.FC<GateSceneProps> = ({ moment, now, onBegin, onManual }) => {
  const [ziAck, setZiAck] = useState(false);
  const blocked = moment.isZi && !ziAck;

  return (
    <section className="scene gate-scene">
      <div className="gate-colophon right" aria-label="今日">
        <span>{toChineseYear(now.getFullYear())}年</span>
        <span>
          {moment.yearGanZhi}年 {moment.lunarMonthDay}
        </span>
      </div>
      <div className="gate-colophon left" aria-label="时辰">
        <span>
          {moment.shichen}时 · {moment.shichenAlias}
        </span>
        <span>
          {moment.jieQi} · {moment.yueXiang}月
        </span>
      </div>

      <div className="gate-center">
        <BaguaRing className="gate-ring" size={340} />
        <h1 className="gate-title">
          <span>玄</span>
          <span>机</span>
        </h1>
        <Seal text="六爻" size={40} className="gate-seal" />
      </div>

      <p className="gate-verse">
        易无思也，无为也，
        <br />
        寂然不动，感而遂通天下之故。
        <cite>——《周易·系辞上》</cite>
      </p>

      {moment.isZi && !ziAck && (
        <div className="gate-zi" role="alert">
          <strong>此刻正值子时</strong>
          <p>子时阴阳交替，日柱难定。古法「子时不占」，若非急事，宜待天明再问。</p>
          <button type="button" className="link-quiet" onClick={() => setZiAck(true)}>
            事出紧急，仍要起卦
          </button>
        </div>
      )}

      <div className="gate-actions">
        <button type="button" className="btn-ritual large" disabled={blocked} onClick={() => onBegin('full')}>
          净手焚香 · 诚心起卦
        </button>
        <div className="gate-secondary">
          <button type="button" className="link-quiet" disabled={blocked} onClick={() => onBegin('brief')}>
            简礼径占
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="link-quiet" onClick={onManual}>
            手工排盘
          </button>
        </div>
        <p className="gate-tip">宜于静处，戴上耳机，开声为佳</p>
      </div>
    </section>
  );
};
