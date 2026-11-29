import React, { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { hexagramChar } from '../engine/constants';
import { HEXAGRAMS } from '../engine/constants';
import { SavedRecord } from '../engine/storage';

interface HistoryDrawerProps {
  records: SavedRecord[];
  onSelect: (rec: SavedRecord) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

function shortNameOf(fullName: string): string {
  return Object.values(HEXAGRAMS).find((h) => h.name === fullName)?.shortName ?? '';
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({ records, onSelect, onDelete, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="drawer-veil" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="卦录" onClick={(e) => e.stopPropagation()}>
        <header className="drawer-head">
          <h3>卦 录</h3>
          <span>{records.length} 则 · 仅存于本机</span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </header>
        {records.length === 0 ? (
          <p className="drawer-empty">尚无卦录。起卦后会自动收录于此。</p>
        ) : (
          <ul className="drawer-list">
            {records.map((rec) => {
              const d = new Date(rec.timestamp);
              const p = (n: number) => String(n).padStart(2, '0');
              return (
                <li key={rec.id}>
                  <button type="button" className="rec" onClick={() => onSelect(rec)}>
                    <span className="rec-char">{hexagramChar(shortNameOf(rec.mainHexName))}</span>
                    <span className="rec-main">
                      <strong>
                        {rec.mainHexName}
                        {rec.hasMoving ? ` 之 ${rec.changedHexName}` : ''}
                      </strong>
                      <span className="rec-matter">{rec.matter}</span>
                      <time>
                        {d.getFullYear()}.{p(d.getMonth() + 1)}.{p(d.getDate())} {p(d.getHours())}:{p(d.getMinutes())}
                      </time>
                    </span>
                  </button>
                  <button type="button" className="icon-btn danger" onClick={() => onDelete(rec.id)} aria-label="删除此卦">
                    <Trash2 size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
};
