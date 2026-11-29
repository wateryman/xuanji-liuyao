import React, { useId, useMemo } from 'react';

/** 可复现伪随机（同一爻每次渲染笔触一致） */
export function seededRandom(seed: number) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 生成一笔毛笔横画的轮廓：逆锋起笔、中段微颤、回锋收笔 */
export function brushStrokePath(x0: number, x1: number, cy: number, thick: number, seed: number): string {
  const r = seededRandom(seed);
  const N = 16;
  const top: Array<[number, number]> = [];
  const bot: Array<[number, number]> = [];
  const bow = (r() - 0.4) * thick * 0.14;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = x0 + (x1 - x0) * u;
    let p = 0.9 + 0.08 * Math.sin(u * Math.PI * 1.4 + r() * 0.6);
    if (u < 0.1) p += 0.16 * (1 - u / 0.1);
    if (u > 0.8) p *= 1 - ((u - 0.8) / 0.2) * 0.28;
    const sag = Math.sin(u * Math.PI) * bow;
    top.push([x, cy - (thick / 2) * p + sag + (r() - 0.5) * thick * 0.06]);
    bot.push([x, cy + (thick / 2) * p * 0.94 + sag + (r() - 0.5) * thick * 0.06]);
  }
  const f = (n: number) => n.toFixed(2);
  let d = `M ${f(top[0][0])} ${f(top[0][1])}`;
  for (let i = 1; i <= N; i++) d += ` L ${f(top[i][0])} ${f(top[i][1])}`;
  const [tx, ty] = top[N];
  const [bx, by] = bot[N];
  d += ` C ${f(tx + thick * 0.32)} ${f(ty - thick * 0.05)}, ${f(bx + thick * 0.42)} ${f(by - thick * 0.15)}, ${f(bx)} ${f(by)}`;
  for (let i = N - 1; i >= 0; i--) d += ` L ${f(bot[i][0])} ${f(bot[i][1])}`;
  const [lx, ly] = bot[0];
  const [hx, hy] = top[0];
  d += ` C ${f(lx - thick * 0.46)} ${f(ly + thick * 0.08)}, ${f(hx - thick * 0.38)} ${f(hy - thick * 0.3)}, ${f(hx)} ${f(hy)} Z`;
  return d;
}

interface YaoGlyphProps {
  isYang: boolean;
  width?: number;
  height?: number;
  seed?: number;
  color?: string;
  /** 书写动画（毛笔从左至右写出） */
  draw?: boolean;
  delay?: number;
  className?: string;
  rough?: boolean;
}

export const YaoGlyph: React.FC<YaoGlyphProps> = ({
  isYang,
  width = 120,
  height = 18,
  seed = 1,
  color = 'currentColor',
  draw = false,
  delay = 0,
  className,
  rough = false,
}) => {
  const fid = `r${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const paths = useMemo(() => {
    const t = height * 0.8;
    const pad = t * 0.5;
    const cy = height / 2;
    if (isYang) return [brushStrokePath(pad, width - pad, cy, t, seed)];
    const gap = width * 0.13;
    return [
      brushStrokePath(pad, width / 2 - gap / 2, cy, t, seed),
      brushStrokePath(width / 2 + gap / 2, width - pad, cy, t, seed + 7),
    ];
  }, [isYang, width, height, seed]);

  return (
    <svg
      className={`yao-glyph ${draw ? 'drawing' : ''} ${className ?? ''}`}
      style={draw ? { animationDelay: `${delay}s` } : undefined}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
    >
      {rough && (
        <defs>
          <filter id={fid} x="-5%" y="-30%" width="110%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={height * 0.12} />
          </filter>
        </defs>
      )}
      <g fill={color} filter={rough ? `url(#${fid})` : undefined}>
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
};

/** 动爻记号：老阳 ○ / 老阴 × （朱笔） */
export const MoveMark: React.FC<{ kind: 'O' | 'X'; size?: number; draw?: boolean; delay?: number }> = ({
  kind,
  size = 18,
  draw = false,
  delay = 0,
}) => (
  <svg
    className={`move-mark ${draw ? 'drawing' : ''}`}
    style={draw ? { animationDelay: `${delay}s` } : undefined}
    width={size}
    height={size}
    viewBox="0 0 20 20"
    aria-label={kind === 'O' ? '老阳动' : '老阴动'}
  >
    {kind === 'O' ? (
      <path
        d="M10 2.6 C 15.2 2.4, 17.6 6.4, 17.2 10.4 C 16.8 14.8, 13 17.6, 9.6 17.4 C 5.2 17.1, 2.6 13.8, 2.8 9.8 C 3 6.2, 5.6 3.6, 9 3.1"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        pathLength={1}
      />
    ) : (
      <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <path d="M4 4.2 C 8 8, 12 12.4, 16.2 16" pathLength={1} />
        <path d="M16 3.8 C 12 8.2, 8 12, 3.8 16.2" pathLength={1} />
      </g>
    )}
  </svg>
);

interface SealProps {
  text: string;
  size?: number;
  /** 白文：朱底白字；朱文：白底朱字 */
  variant?: 'baiwen' | 'zhuwen';
  className?: string;
  title?: string;
}

/** 篆刻印章（右起竖排：四字印先右列后左列） */
export const Seal: React.FC<SealProps> = ({ text, size = 56, variant = 'baiwen', className, title }) => {
  const fid = `s${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const chars = Array.from(text);
  const n = chars.length;
  const cols = n >= 4 ? 2 : 1;
  const rows = Math.ceil(n / cols);
  // 单列三字印做成竖长方印
  const H = cols === 1 && n > 2 ? 100 * (1 + (n - 2) * 0.32) : 100;
  const cellW = 80 / cols;
  const cellH = (H - 20) / rows;
  const fs = Math.min(cellW, cellH) * 0.86;
  const fill = variant === 'baiwen' ? '#f6ead2' : '#b3261e';

  return (
    <svg
      className={`seal ${className ?? ''}`}
      width={size}
      height={(size * H) / 100}
      viewBox={`0 0 100 ${H}`}
      role="img"
      aria-label={title ?? text}
    >
      <defs>
        <filter id={fid}>
          <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="3" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
        </filter>
      </defs>
      <g filter={`url(#${fid})`}>
        {variant === 'baiwen' ? (
          <rect x="3" y="3" width="94" height={H - 6} rx="5" fill="#b3261e" />
        ) : (
          <rect x="6" y="6" width="88" height={H - 12} rx="4" fill="none" stroke="#b3261e" strokeWidth="6" />
        )}
        {chars.map((ch, i) => {
          const col = cols - 1 - Math.floor(i / rows);
          const row = i % rows;
          return (
            <text
              key={i}
              x={10 + cellW * col + cellW / 2}
              y={10 + cellH * row + cellH / 2}
              fontSize={fs}
              textAnchor="middle"
              dominantBaseline="central"
              fill={fill}
              style={{ fontFamily: 'var(--font-brush)' }}
            >
              {ch}
            </text>
          );
        })}
      </g>
    </svg>
  );
};

/** 先天八卦环（装饰） */
export const BaguaRing: React.FC<{ size?: number; className?: string }> = ({ size = 320, className }) => {
  // 南上北下、东左西右：乾南 兑东南 离东 震东北 坤北 艮西北 坎西 巽西南
  const order: Array<{ name: string; bits: string }> = [
    { name: '乾', bits: '111' },
    { name: '巽', bits: '011' },
    { name: '坎', bits: '010' },
    { name: '艮', bits: '001' },
    { name: '坤', bits: '000' },
    { name: '震', bits: '100' },
    { name: '离', bits: '101' },
    { name: '兑', bits: '110' },
  ];
  const c = 100;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <circle cx={c} cy={c} r="96" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.55" />
      <circle cx={c} cy={c} r="90" fill="none" stroke="currentColor" strokeWidth="0.3" opacity="0.4" />
      <circle cx={c} cy={c} r="52" fill="none" stroke="currentColor" strokeWidth="0.4" opacity="0.45" />
      {Array.from({ length: 64 }).map((_, i) => {
        const a = (i / 64) * Math.PI * 2;
        const r1 = 90;
        const r2 = i % 8 === 0 ? 84 : 87.5;
        return (
          <line
            key={i}
            x1={c + Math.cos(a) * r1}
            y1={c + Math.sin(a) * r1}
            x2={c + Math.cos(a) * r2}
            y2={c + Math.sin(a) * r2}
            stroke="currentColor"
            strokeWidth="0.4"
            opacity="0.5"
          />
        );
      })}
      {order.map((tg, i) => {
        const deg = i * 45; // 0 = 上（南），顺时针
        return (
          <g key={tg.name} transform={`rotate(${deg} ${c} ${c})`}>
            {tg.bits.split('').map((b, k) => {
              // k=0 初爻，最靠近圆心
              const y = c - 58 - k * 6.2;
              return b === '1' ? (
                <rect key={k} x={c - 11} y={y} width="22" height="3.2" fill="currentColor" />
              ) : (
                <g key={k}>
                  <rect x={c - 11} y={y} width="9.2" height="3.2" fill="currentColor" />
                  <rect x={c + 1.8} y={y} width="9.2" height="3.2" fill="currentColor" />
                </g>
              );
            })}
            <text
              x={c}
              y={c - 81}
              fontSize="7"
              textAnchor="middle"
              fill="currentColor"
              opacity="0.8"
              style={{ fontFamily: 'var(--font-serif)' }}
            >
              {tg.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
