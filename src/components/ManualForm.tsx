import React, { useState } from 'react';
import { YAO_CLASSIC_LABELS, YAO_OPTIONS, YaoValue } from '../engine/constants';
import { isZiHour } from '../engine/liuyao';
import { DIVINATION_TOPICS, TopicKey } from '../engine/interpreter';
import { MoveMark, YaoGlyph } from './ui/Ink';

export type GanZhiInput = { year: string; month: string; day: string; hour: string };

interface ManualFormProps {
  matter: string;
  onMatterChange: (v: string) => void;
  topic: TopicKey;
  onTopicChange: (t: TopicKey) => void;
  date: Date;
  onDateChange: (d: Date) => void;
  yaos: Array<YaoValue | null>;
  onYaosChange: (y: Array<YaoValue | null>) => void;
  midnightChangeDay: boolean;
  onMidnightChangeDay: (v: boolean) => void;
  autoSave: boolean;
  onAutoSaveChange: (v: boolean) => void;
  customGanZhi: GanZhiInput | null;
  onCustomGanZhiChange: (v: GanZhiInput | null) => void;
  onSubmit: () => void;
  onBack: () => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const ManualForm: React.FC<ManualFormProps> = ({
  matter,
  onMatterChange,
  topic,
  onTopicChange,
  date,
  onDateChange,
  yaos,
  onYaosChange,
  midnightChangeDay,
  onMidnightChangeDay,
  autoSave,
  onAutoSaveChange,
  customGanZhi,
  onCustomGanZhiChange,
  onSubmit,
  onBack,
}) => {
  const [editTime, setEditTime] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const allFilled = yaos.every((v) => v !== null);

  const setYao = (idx: number, v: YaoValue) => {
    const next = [...yaos];
    next[idx] = next[idx] === v ? null : v;
    onYaosChange(next);
  };

  return (
    <section className="scene manual-scene">
      <article className="scroll-paper manual-paper">
        <header className="manual-head">
          <h2>手工排盘</h2>
          <p>已有卦象（如线下摇得）者，于此录入六爻即可。</p>
        </header>

        <label className="field">
          <span className="field-label">排盘事宜</span>
          <input type="text" value={matter} maxLength={60} placeholder="输入占问事宜" onChange={(e) => onMatterChange(e.target.value)} />
        </label>

        <div className="field">
          <span className="field-label">占问门类</span>
          <div className="chip-row">
            {DIVINATION_TOPICS.map((t) => (
              <button key={t.key} type="button" className={`chip ${topic === t.key ? 'on' : ''}`} onClick={() => onTopicChange(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">起卦时间</span>
          <div className="time-line">
            <span>
              阳历 {date.getFullYear()}年{date.getMonth() + 1}月{date.getDate()}日 {pad(date.getHours())}时{pad(date.getMinutes())}分
            </span>
            <button type="button" className="link-ink" onClick={() => setEditTime((v) => !v)}>
              [{editTime ? '收起' : '设置'}]
            </button>
            <button type="button" className="link-ink" onClick={() => onDateChange(new Date())}>
              [此刻]
            </button>
            <button
              type="button"
              className="link-ink"
              onClick={() => onCustomGanZhiChange(customGanZhi ? null : { year: '', month: '', day: '', hour: '' })}
            >
              [{customGanZhi ? '取消干支' : '干支输入'}]
            </button>
          </div>
          {isZiHour(date) && <p className="field-warn">所选时刻在子时（23–01 点），日柱以下方「换日柱」设置为准。</p>}
          {editTime && (
            <div className="time-edit">
              <input
                type="date"
                value={`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`}
                onChange={(e) => {
                  const [y, m, d] = e.target.value.split('-').map(Number);
                  if (!y || !m || !d) return;
                  const n = new Date(date);
                  n.setFullYear(y, m - 1, d);
                  onDateChange(n);
                }}
              />
              <input
                type="time"
                value={`${pad(date.getHours())}:${pad(date.getMinutes())}`}
                onChange={(e) => {
                  const [h, mi] = e.target.value.split(':').map(Number);
                  if (Number.isNaN(h) || Number.isNaN(mi)) return;
                  const n = new Date(date);
                  n.setHours(h, mi, 0, 0);
                  onDateChange(n);
                }}
              />
            </div>
          )}
          {customGanZhi && (
            <div className="gz-edit">
              {(['year', 'month', 'day', 'hour'] as const).map((k, i) => (
                <input
                  key={k}
                  type="text"
                  maxLength={2}
                  placeholder={['年柱', '月柱', '日柱', '时柱'][i]}
                  value={customGanZhi[k]}
                  onChange={(e) => onCustomGanZhiChange({ ...customGanZhi, [k]: e.target.value.trim() })}
                />
              ))}
            </div>
          )}
        </div>

        <div className="yao-input" role="group" aria-label="六爻录入（自上而下）">
          <div className="yao-input-head">
            <span>爻名卦</span>
            <button type="button" className="link-ink" onClick={() => onYaosChange([null, null, null, null, null, null])}>
              [重置]
            </button>
          </div>
          {[5, 4, 3, 2, 1, 0].map((idx) => {
            const v = yaos[idx];
            const opt = YAO_OPTIONS.find((o) => o.value === v);
            return (
              <div className={`yao-input-row ${v === null ? 'empty' : ''}`} key={idx}>
                <span className="yao-input-label">{YAO_CLASSIC_LABELS[idx]}</span>
                <span className="yao-input-preview">
                  {opt ? <YaoGlyph isYang={opt.isYang} width={70} height={11} seed={idx * 31 + 7} /> : <i />}
                  {opt?.isMoving && <MoveMark kind={opt.value === 9 ? 'O' : 'X'} size={12} />}
                </span>
                <div className="seg">
                  {YAO_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      className={v === o.value ? 'on' : ''}
                      onClick={() => setYao(idx, o.value)}
                      title={o.desc}
                    >
                      {o.name}
                      <em>{o.symbol}</em>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="manual-opts">
          <label>
            <input type="checkbox" checked={midnightChangeDay} onChange={(e) => onMidnightChangeDay(e.target.checked)} />
            24点换日柱
          </label>
          <button type="button" className="link-ink" onClick={() => setShowHelp((v) => !v)}>
            [说明]
          </button>
          <label>
            <input type="checkbox" checked={autoSave} onChange={(e) => onAutoSaveChange(e.target.checked)} />
            保存排盘记录
          </label>
        </div>
        {showHelp && (
          <p className="manual-help">
            子时横跨 23:00–01:00。不勾选（默认）：23:00 起即换次日日柱；勾选：23:00–23:59 仍用当日日柱（夜子时），零点后再换。
          </p>
        )}

        <div className="manual-submit">
          <button type="button" className="btn-seal" disabled={!allFilled} onClick={onSubmit}>
            排 盘
          </button>
          <button type="button" className="link-ink" onClick={onBack}>
            返回
          </button>
        </div>
      </article>
    </section>
  );
};
