import React from 'react';

/** 宽屏两侧悬挂的楹联挂轴，随仪轨阶段更换联语（皆出《周易》及先秦经典） */
const COUPLETS: Record<string, [string, string, string]> = {
  // [上联（右）, 下联（左）, 出处]
  gate: ['仰观天文俯察地理', '近取诸身远取诸物', '系辞下'],
  wash: ['洗心退藏于密', '吉凶与民同患', '系辞上'],
  incense: ['黍稷非馨明德惟馨', '至诚之道可以前知', '尚书 · 中庸'],
  pray: ['卜以决疑', '不疑何卜', '左传'],
  cast: ['参天两地而倚数', '观变阴阳而立卦', '说卦传'],
  reveal: ['刚柔相推而生变化', '吉凶者言乎其失得', '系辞上'],
  result: ['刚柔相推而生变化', '吉凶者言乎其失得', '系辞上'],
  manual: ['仰观天文俯察地理', '近取诸身远取诸物', '系辞下'],
};

const Scroll: React.FC<{ text: string; side: 'left' | 'right'; note: string }> = ({ text, side, note }) => (
  <div className={`couplet couplet-${side}`}>
    <span className="couplet-rod" />
    <div className="couplet-silk">
      <div className="couplet-paper">
        {[...text].map((ch, i) => (
          <span key={i} style={{ animationDelay: `${0.35 + i * 0.09}s` }}>
            {ch}
          </span>
        ))}
        <span className="couplet-foot">
          {side === 'left' ? <small className="couplet-note">{note}</small> : <i className="couplet-seal">易</i>}
        </span>
      </div>
    </div>
    <span className="couplet-rod bottom" />
    <span className="couplet-tassel" />
  </div>
);

export const Couplets: React.FC<{ stage: string }> = ({ stage }) => {
  const pair = COUPLETS[stage] ?? COUPLETS.gate;
  return (
    <div className={`couplets stage-${stage}`} aria-hidden="true" key={pair[0]}>
      <Scroll text={pair[0]} side="right" note={pair[2]} />
      <Scroll text={pair[1]} side="left" note={pair[2]} />
    </div>
  );
};
