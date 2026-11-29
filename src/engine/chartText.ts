import { YAO_CLASSIC_LABELS } from './constants';
import { DeepInterpretation } from './interpreter';
import { DivinationResult } from './liuyao';

const SHENSHA: Array<[keyof DivinationResult['shenSha'], string]> = [
  ['yiMa', '驿马'],
  ['taoHua', '桃花'],
  ['luShen', '禄神'],
  ['guiRen', '贵人'],
  ['wenChang', '文昌'],
  ['jieSha', '劫煞'],
  ['huaGai', '华盖'],
  ['jiangXing', '将星'],
  ['tianXi', '天喜'],
  ['tianYi', '天医'],
  ['yangRen', '阳刃'],
  ['zaiSha', '灾煞'],
  ['mouXing', '谋星'],
];

/** 完整排盘文本（复制给他人、或交给大模型解卦） */
export function chartToText(result: DivinationResult): string {
  const { mainHex, changedHex } = result;
  const rows = [...result.rows].reverse().map((r) => {
    const line = r.isYang ? '▅▅▅▅▅' : '▅▅ ▅▅';
    const mv = r.moveSymbol === 'O' ? '○老阳动' : r.moveSymbol === 'X' ? '×老阴动' : '';
    let s = `${YAO_CLASSIC_LABELS[r.index]}  ${r.liuShenFull}  ${r.mainLiuQin}${r.mainBranch}${r.mainWuXing}  ${line}  ${r.shiYing ? `【${r.shiYing}】` : ''}${mv}`;
    if (r.isMoving) s += `  → 化${r.changedLiuQin}${r.changedBranch}${r.changedWuXing}`;
    if (r.fuShen) s += `\n        伏神：${r.fuShen.liuQin}${r.fuShen.branch}${r.fuShen.wuxing}`;
    return s;
  });
  return [
    `起卦时间：${result.solarText}（${result.lunarText}）${result.isZiHour ? ' 子时起卦' : ''}`,
    `四柱：${result.yearGanZhi}年 ${result.monthGanZhi}月 ${result.dayGanZhi}日 ${result.hourGanZhi}时`,
    `月建：${result.monthGanZhi[1]}　日辰：${result.dayGanZhi}　旬空：${result.xunKong}`,
    `本卦：${mainHex.name}（${mainHex.palace}宫·${mainHex.palaceWuXing}·${mainHex.rank}卦）`,
    result.hasMoving ? `变卦：${changedHex.name}（${changedHex.palace}宫）` : '六爻安静，无变卦',
    `卦身：${result.guaShen}`,
    '',
    '自上而下：',
    ...rows,
    '',
    `神煞：${SHENSHA.map(([k, n]) => `${n}${result.shenSha[k]}`).join(' ')}`,
  ].join('\n');
}

/** 规则推算的参考要点 */
export function referenceText(interp: DeepInterpretation): string {
  return [
    `系统取用神：${interp.yongShenLabel}`,
    `用神旺衰：${interp.yongShenStatus}`,
    `世应：${interp.shiYingAnalysis}`,
    `动变：${interp.movingSummary}`,
    `应期参考：${interp.timingHint}`,
    interp.specialPattern.length ? `卦格：${interp.specialPattern.join('；')}` : '',
    `规则评分：${interp.verdictScore}/100（${interp.verdictTitle}）`,
  ]
    .filter(Boolean)
    .join('\n');
}
