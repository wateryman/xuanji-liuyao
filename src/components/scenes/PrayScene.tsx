import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../../engine/audio';
import { DIVINATION_TOPICS, TopicKey } from '../../engine/interpreter';
import { buildPrayer, QUESTION_EXAMPLES, SIX_TABOOS } from '../../engine/rituals';
import { SavedRecord } from '../../engine/storage';
import { AltarMini } from '../fx/AltarMini';

interface PraySceneProps {
  matter: string;
  onMatterChange: (v: string) => void;
  topic: TopicKey;
  onTopicChange: (t: TopicKey) => void;
  litAt: number[];
  findRecentSame: (matter: string) => SavedRecord | null;
  onViewRecord: (rec: SavedRecord) => void;
  onDone: () => void;
}

type Phase = 'ask' | 'taboo' | 'breath';

const TOPIC_SHORT: Record<TopicKey, string> = {
  general: '综合',
  wealth: '求财',
  career: '事业',
  love_male: '姻缘·男',
  love_female: '姻缘·女',
  study: '学业',
  health: '疾病',
  travel: '出行',
};

const INHALE = 4;
const EXHALE = 5;
const CYCLES = 3;

export const PrayScene: React.FC<PraySceneProps> = ({
  matter,
  onMatterChange,
  topic,
  onTopicChange,
  litAt,
  findRecentSame,
  onViewRecord,
  onDone,
}) => {
  const [phase, setPhase] = useState<Phase>('ask');
  const [exampleIdx, setExampleIdx] = useState(0);
  const [warnRec, setWarnRec] = useState<SavedRecord | null>(null);
  const [openTaboo, setOpenTaboo] = useState<number | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setExampleIdx((i) => (i + 1) % QUESTION_EXAMPLES.length), 3800);
    return () => window.clearInterval(t);
  }, []);

  const submitAsk = (silent: boolean) => {
    if (silent) onMatterChange('');
    const rec = silent ? null : findRecentSame(matter);
    if (rec) {
      setWarnRec(rec);
      return;
    }
    audio.woodfish(0.3);
    setPhase('taboo');
  };

  return (
    <section className={`scene pray-scene phase-${phase}`}>
      <AltarMini litAt={litAt} className="pray-altar" />

      {phase === 'ask' && (
        <div className="pray-panel fade-up">
          <header className="scene-head compact">
            <p className="scene-kicker">叁 · 陈事</p>
            <h2 className="scene-title">所问何事</h2>
            <p className="scene-lead">一事一占。所问愈具体，卦象愈分明。</p>
          </header>

          <div className="topic-slips" role="radiogroup" aria-label="占问门类">
            {DIVINATION_TOPICS.map((t) => (
              <button
                type="button"
                key={t.key}
                role="radio"
                aria-checked={topic === t.key}
                className={`slip ${topic === t.key ? 'on' : ''}`}
                onClick={() => {
                  onTopicChange(t.key);
                  audio.pluck(DIVINATION_TOPICS.indexOf(t) + 3, { vol: 0.16 });
                }}
                title={t.desc}
              >
                {TOPIC_SHORT[t.key]}
              </button>
            ))}
          </div>

          <label className="red-paper">
            <span className="sr-only">占问事宜</span>
            <textarea
              value={matter}
              maxLength={60}
              rows={2}
              placeholder={QUESTION_EXAMPLES[exampleIdx]}
              onChange={(e) => onMatterChange(e.target.value)}
            />
          </label>

          <div className="pray-actions">
            <button type="button" className="btn-ritual" onClick={() => submitAsk(false)} disabled={!matter.trim()}>
              书毕 · 叩问
            </button>
            <button type="button" className="link-quiet" onClick={() => submitAsk(true)}>
              默念于心，不书于笺
            </button>
          </div>
        </div>
      )}

      {phase === 'taboo' && (
        <div className="pray-panel fade-up">
          <header className="scene-head compact">
            <p className="scene-kicker">古训</p>
            <h2 className="scene-title">六不占</h2>
          </header>
          <div className="taboo-scroll" role="list">
            {SIX_TABOOS.map((t, i) => (
              <button
                type="button"
                role="listitem"
                key={t.title}
                className={`taboo-col ${openTaboo === i ? 'open' : ''}`}
                onClick={() => setOpenTaboo(openTaboo === i ? null : i)}
              >
                <span className="taboo-title">{t.title}</span>
                <span className="taboo-sub">{t.subtitle}</span>
              </button>
            ))}
          </div>
          <p className="taboo-detail">{openTaboo !== null ? SIX_TABOOS[openTaboo].detail : '轻点一列，可观其详。'}</p>
          <div className="pray-actions">
            <button
              type="button"
              className="btn-ritual"
              onClick={() => {
                audio.woodfish(0.3);
                setPhase('breath');
              }}
            >
              谨记六戒
            </button>
          </div>
        </div>
      )}

      {phase === 'breath' && <BreathPrayer matter={matter} onDone={onDone} />}

      {warnRec && (
        <div className="modal-veil" role="dialog" aria-modal="true" onClick={() => setWarnRec(null)}>
          <div className="modal-paper" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">再三渎，渎则不告</h3>
            <p>
              《蒙》卦有云：「初筮告，再三渎，渎则不告。」此事
              {new Date(warnRec.createdAt).toLocaleString('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              已占得「{warnRec.mainHexName}
              {warnRec.hasMoving ? ` 之 ${warnRec.changedHexName}` : ''}」，宜以初卦为准。
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-ritual small" onClick={() => onViewRecord(warnRec)}>
                重观初卦
              </button>
              <button
                type="button"
                className="link-quiet"
                onClick={() => {
                  setWarnRec(null);
                  setPhase('taboo');
                }}
              >
                事有新变，仍要再占
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

const BreathPrayer: React.FC<{ matter: string; onDone: () => void }> = ({ matter, onDone }) => {
  const lines = buildPrayer(matter);
  const [cycle, setCycle] = useState(0);
  const [inhale, setInhale] = useState(true);
  const [shown, setShown] = useState(0);
  const [finished, setFinished] = useState(false);
  const startRef = useRef(performance.now());

  useEffect(() => {
    const total = (INHALE + EXHALE) * CYCLES;
    let lastKey = '';
    const tick = () => {
      const t = (performance.now() - startRef.current) / 1000;
      if (t >= total) {
        setFinished(true);
        setShown(lines.length);
        return;
      }
      const c = Math.floor(t / (INHALE + EXHALE));
      const inPhase = t - c * (INHALE + EXHALE) < INHALE;
      const key = `${c}-${inPhase}`;
      if (key !== lastKey) {
        lastKey = key;
        setCycle(c);
        setInhale(inPhase);
        if (inPhase) audio.woodfish(0.22);
        audio.breath(inPhase ? 'in' : 'out', inPhase ? INHALE : EXHALE);
      }
      setShown(Math.min(lines.length, Math.floor((t / total) * (lines.length + 0.6)) + 1));
      timer = window.setTimeout(tick, 120);
    };
    let timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (finished) audio.bell({ freq: 293.66, vol: 0.16, decay: 5 });
  }, [finished]);

  return (
    <div className="pray-panel breath-panel fade-up">
      <div className={`breath-orb ${finished ? 'rest' : inhale ? 'in' : 'out'}`} aria-live="polite">
        <span className="breath-word">{finished ? '静' : inhale ? '吸' : '呼'}</span>
        <span className="breath-count">{finished ? '心意已诚' : `第${['一', '二', '三'][cycle]}息`}</span>
      </div>

      <div className="prayer-columns" aria-label="请卦祝词">
        {lines.map((l, i) => (
          <p key={i} className={i < shown ? 'on' : ''}>
            {l}
          </p>
        ))}
      </div>

      <div className="pray-actions">
        {finished ? (
          <button type="button" className="btn-ritual" onClick={onDone}>
            奉龟请卦
          </button>
        ) : (
          <button type="button" className="link-quiet" onClick={onDone}>
            心已静，径直请卦
          </button>
        )}
      </div>
    </div>
  );
};
