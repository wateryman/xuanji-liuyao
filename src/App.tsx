import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { History, Volume2, VolumeX } from 'lucide-react';
import { audio } from './engine/audio';
import { getMomentInfo } from './engine/calendar';
import { YaoValue } from './engine/constants';
import { TopicKey } from './engine/interpreter';
import { calculateLiuyao, DivinationResult } from './engine/liuyao';
import { deleteRecord, loadRecords, loadSettings, SavedRecord, saveRecord, saveSettings } from './engine/storage';
import { InkBackdrop } from './components/fx/InkBackdrop';
import { Couplets } from './components/fx/Couplets';
import { GateScene } from './components/scenes/GateScene';
import { WashScene } from './components/scenes/WashScene';
import { IncenseScene } from './components/scenes/IncenseScene';
import { PrayScene } from './components/scenes/PrayScene';
import { CastScene } from './components/scenes/CastScene';
import { RevealScene } from './components/scenes/RevealScene';
import { ResultView } from './components/result/ResultView';
import { GanZhiInput, ManualForm } from './components/ManualForm';
import { HistoryDrawer } from './components/HistoryDrawer';
import { Seal } from './components/ui/Ink';

type Stage = 'gate' | 'wash' | 'incense' | 'pray' | 'cast' | 'reveal' | 'result' | 'manual';
type Origin = 'ritual' | 'manual' | 'history';

const RITUAL_STEPS: Array<{ stage: Stage; label: string }> = [
  { stage: 'wash', label: '盥手' },
  { stage: 'incense', label: '焚香' },
  { stage: 'pray', label: '陈事' },
  { stage: 'cast', label: '摇卦' },
  { stage: 'reveal', label: '成卦' },
];

const EMPTY_YAOS: Array<YaoValue | null> = [null, null, null, null, null, null];
const DAY_MS = 24 * 3600 * 1000;

export const App: React.FC = () => {
  const [stage, setStage] = useState<Stage>('gate');
  const [origin, setOrigin] = useState<Origin>('ritual');
  const [now, setNow] = useState(() => new Date());
  const moment = useMemo(() => getMomentInfo(now), [now]);

  const [matter, setMatter] = useState('');
  const [topic, setTopic] = useState<TopicKey>('general');
  const [castDate, setCastDate] = useState<Date>(() => new Date());
  const [yaos, setYaos] = useState<Array<YaoValue | null>>(EMPTY_YAOS);
  const [litAt, setLitAt] = useState<number[]>([]);
  const [settings, setSettings] = useState(loadSettings);
  const [customGanZhi, setCustomGanZhi] = useState<GanZhiInput | null>(null);

  const [result, setResult] = useState<DivinationResult | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [records, setRecords] = useState<SavedRecord[]>(loadRecords);
  const [showHistory, setShowHistory] = useState(false);
  const [soundOn, setSoundOn] = useState(audio.enabled);

  const yaosRef = useRef(yaos);
  yaosRef.current = yaos;
  const castDateRef = useRef(castDate);
  castDateRef.current = castDate;

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => saveSettings(settings), [settings]);

  const go = useCallback((s: Stage) => {
    setStage(s);
    window.scrollTo({ top: 0 });
  }, []);

  const ensureAudio = () => {
    audio.unlock();
    if (audio.enabled) audio.startAmbient();
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    audio.setEnabled(next);
    if (next && stage !== 'gate') audio.startAmbient();
    if (!next) audio.stopAmbient();
  };

  const cleanedGanZhi = () =>
    customGanZhi && (customGanZhi.year || customGanZhi.month || customGanZhi.day || customGanZhi.hour) ? customGanZhi : undefined;

  const compute = (ys: YaoValue[], date: Date, gz?: GanZhiInput) =>
    calculateLiuyao({ matter, date, yaos: ys as [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue], midnightChangeDay: settings.midnightChangeDay, customGanZhi: gz });

  const persist = (res: DivinationResult, ys: YaoValue[], date: Date, gz: GanZhiInput | undefined, id?: string) => {
    const recId = id ?? `${Date.now()}`;
    const next = saveRecord({
      id: recId,
      createdAt: Date.now(),
      matter: res.matter,
      timestamp: date.getTime(),
      yaos: ys as SavedRecord['yaos'],
      midnightChangeDay: settings.midnightChangeDay,
      customGanZhi: gz,
      topic,
      mainHexName: res.mainHex.name,
      changedHexName: res.changedHex.name,
      hasMoving: res.hasMoving,
    });
    setRecords(next);
    setRecordId(recId);
  };

  // ── 仪轨流程 ──
  const beginRitual = (mode: 'full' | 'brief') => {
    ensureAudio();
    // 预取三维卜案模块，到摇卦时已就绪
    void import('./components/cast/coinTable');
    audio.bell({ freq: 196, vol: 0.28, decay: 7 });
    setYaos(EMPTY_YAOS);
    setResult(null);
    setRecordId(null);
    setCustomGanZhi(null);
    setOrigin('ritual');
    if (mode === 'brief') {
      const t = Date.now();
      setLitAt([t, t, t]);
      go('pray');
    } else {
      setLitAt([]);
      go('wash');
    }
  };

  const handleCastComplete = useCallback(() => {
    const ys = yaosRef.current;
    if (ys.some((v) => v === null)) return;
    const date = castDateRef.current;
    const res = calculateLiuyao({
      matter,
      date,
      yaos: ys as [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue],
      midnightChangeDay: settings.midnightChangeDay,
    });
    setResult(res);
    if (settings.autoSave) persist(res, ys as YaoValue[], date, undefined);
    else setRecordId(null);
    go('reveal');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matter, settings, topic, go]);

  // ── 手工排盘 ──
  const submitManual = () => {
    if (yaos.some((v) => v === null)) return;
    ensureAudio();
    const gz = cleanedGanZhi();
    const res = compute(yaos as YaoValue[], castDate, gz);
    audio.bell({ freq: 293.66, vol: 0.2, decay: 4 });
    setResult(res);
    if (settings.autoSave) persist(res, yaos as YaoValue[], castDate, gz);
    else setRecordId(null);
    setOrigin('manual');
    go('result');
  };

  const openRecord = (rec: SavedRecord) => {
    const d = new Date(rec.timestamp);
    setMatter(rec.matter === '未填写占问事宜' ? '' : rec.matter);
    setCastDate(d);
    setYaos([...rec.yaos]);
    setCustomGanZhi(rec.customGanZhi ?? null);
    if (rec.topic) setTopic(rec.topic as TopicKey);
    setResult(
      calculateLiuyao({
        matter: rec.matter,
        date: d,
        yaos: rec.yaos,
        midnightChangeDay: rec.midnightChangeDay,
        customGanZhi: rec.customGanZhi,
      }),
    );
    setRecordId(rec.id);
    setShowHistory(false);
    setOrigin('history');
    go('result');
  };

  const findRecentSame = (m: string): SavedRecord | null => {
    const key = m.trim();
    if (!key) return null;
    return records.find((r) => r.matter.trim() === key && Date.now() - r.createdAt < DAY_MS) ?? null;
  };

  const askAgain = () => {
    setMatter('');
    setYaos(EMPTY_YAOS);
    setResult(null);
    setRecordId(null);
    go('gate');
  };

  const ritualIndex = RITUAL_STEPS.findIndex((s) => s.stage === stage);
  const isSaved = Boolean(recordId && records.some((r) => r.id === recordId));

  return (
    <>
      <InkBackdrop moonPhase={moment.moonPhase} animate={stage !== 'cast'} showMoon={stage !== 'result' && stage !== 'manual'} />
      <Couplets stage={stage} />

      <header className={`topbar ${stage === 'result' || stage === 'manual' ? 'solid' : ''}`}>
        <button type="button" className="brand" onClick={() => go('gate')} aria-label="回到山门">
          <Seal text="玄机" size={30} />
          <span className="brand-name">玄机六爻</span>
        </button>

        {ritualIndex >= 0 && (
          <ol className="ritual-steps" aria-label="仪轨进度">
            {RITUAL_STEPS.map((s, i) => (
              <li key={s.stage} className={i < ritualIndex ? 'done' : i === ritualIndex ? 'on' : ''}>
                <span className="dot" />
                <span className="lbl">{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="topbar-actions">
          <button type="button" className="icon-btn" onClick={toggleSound} aria-label={soundOn ? '关闭声音' : '开启声音'} title={soundOn ? '声音：开' : '声音：关'}>
            {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowHistory(true)} aria-label="卦录" title="卦录">
            <History size={18} />
            {records.length > 0 && <span className="badge">{records.length}</span>}
          </button>
        </div>
      </header>

      <main className="stage" key={stage}>
        {stage === 'gate' && (
          <GateScene
            moment={moment}
            now={now}
            onBegin={beginRitual}
            onManual={() => {
              ensureAudio();
              setCastDate(new Date());
              setYaos(EMPTY_YAOS);
              go('manual');
            }}
          />
        )}
        {stage === 'wash' && <WashScene onDone={() => go('incense')} onSkip={() => go('incense')} />}
        {stage === 'incense' && (
          <IncenseScene
            onLit={setLitAt}
            onDone={() => go('pray')}
            onSkip={() => {
              const t = Date.now();
              setLitAt((prev) => (prev.length === 3 && prev.every(Boolean) ? prev : [t, t, t]));
              go('pray');
            }}
          />
        )}
        {stage === 'pray' && (
          <PrayScene
            matter={matter}
            onMatterChange={setMatter}
            topic={topic}
            onTopicChange={setTopic}
            litAt={litAt}
            findRecentSame={findRecentSame}
            onViewRecord={openRecord}
            onDone={() => {
              setCastDate(new Date());
              go('cast');
            }}
          />
        )}
        {stage === 'cast' && (
          <CastScene yaos={yaos} onYaosChange={setYaos} onFirstCast={() => setCastDate(new Date())} onComplete={handleCastComplete} />
        )}
        {stage === 'reveal' && result && <RevealScene result={result} onOpen={() => go('result')} />}
        {stage === 'result' && result && (
          <ResultView
            result={result}
            topic={topic}
            onTopicChange={setTopic}
            isSaved={isSaved}
            onSave={() => yaos.every((v) => v !== null) && persist(result, yaos as YaoValue[], castDate, cleanedGanZhi(), recordId ?? undefined)}
            onAskAgain={askAgain}
            onBack={() => go(origin === 'manual' ? 'manual' : 'gate')}
            backLabel={origin === 'manual' ? '改盘' : '山门'}
          />
        )}
        {stage === 'manual' && (
          <ManualForm
            matter={matter}
            onMatterChange={setMatter}
            topic={topic}
            onTopicChange={setTopic}
            date={castDate}
            onDateChange={setCastDate}
            yaos={yaos}
            onYaosChange={setYaos}
            midnightChangeDay={settings.midnightChangeDay}
            onMidnightChangeDay={(v) => setSettings((s) => ({ ...s, midnightChangeDay: v }))}
            autoSave={settings.autoSave}
            onAutoSaveChange={(v) => setSettings((s) => ({ ...s, autoSave: v }))}
            customGanZhi={customGanZhi}
            onCustomGanZhiChange={setCustomGanZhi}
            onSubmit={submitManual}
            onBack={() => go('gate')}
          />
        )}
      </main>

      {showHistory && (
        <HistoryDrawer
          records={records}
          onSelect={openRecord}
          onDelete={(id) => {
            setRecords(deleteRecord(id));
            if (recordId === id) setRecordId(null);
          }}
          onClose={() => setShowHistory(false)}
        />
      )}
    </>
  );
};

export default App;
