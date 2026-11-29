import { Solar } from 'lunar-javascript';
import {
  BRANCH_WUXING,
  DAY_STEM_LIU_SHEN_START,
  DI_ZHI,
  getLiuQin,
  HEXAGRAMS,
  HexagramMeta,
  LIU_QIN_SHORT,
  LIU_SHEN_ORDER,
  LiuQin,
  LiuQinShort,
  LiuShenFull,
  LiuShenShort,
  TRIGRAMS,
  WuXing,
  WUXING_BRANCHES,
  WUXING_GENERATES,
  WUXING_OVERCOMES,
  YaoValue,
} from './constants';

export interface DivinationInput {
  matter: string;
  date: Date;
  yaos: [YaoValue, YaoValue, YaoValue, YaoValue, YaoValue, YaoValue]; // 初爻 -> 六爻
  midnightChangeDay: boolean; // true = 24点换日柱, false = 23点(晚子时)换日柱
  customGanZhi?: {
    year: string;
    month: string;
    day: string;
    hour: string;
  };
}

export interface HiddenSpirit {
  liuQin: LiuQin;
  liuQinShort: LiuQinShort;
  branch: string;
  wuxing: WuXing;
}

export interface YaoRowResult {
  index: number; // 0 = 初爻, 5 = 六爻
  yaoValue: YaoValue;
  isYang: boolean;
  isMoving: boolean;
  moveSymbol: '' | 'O' | 'X';
  liuShenShort: LiuShenShort;
  liuShenFull: LiuShenFull;
  mainLiuQin: LiuQin;
  mainLiuQinShort: LiuQinShort;
  mainBranch: string;
  mainWuXing: WuXing;
  shiYing: '' | '世' | '应';
  fuShen: HiddenSpirit | null;
  changedIsYang: boolean;
  changedLiuQin: LiuQin;
  changedLiuQinShort: LiuQinShort;
  changedBranch: string;
  changedWuXing: WuXing;
}

export interface ShenShaInfo {
  yiMa: string; // 驿马
  taoHua: string; // 桃花
  luShen: string; // 禄神
  guiRen: string; // 贵人
  wenChang: string; // 文昌
  jieSha: string; // 劫煞
  huaGai: string; // 华盖
  jiangXing: string; // 将星
  tianXi: string; // 天喜
  tianYi: string; // 天医
  yangRen: string; // 阳刃
  zaiSha: string; // 灾煞
  mouXing: string; // 谋星
}

export interface DivinationResult {
  matter: string;
  solarText: string;
  lunarText: string;
  yearGanZhi: string;
  monthGanZhi: string;
  dayGanZhi: string;
  hourGanZhi: string;
  xunKong: string;
  isZiHour: boolean;
  mainHex: HexagramMeta;
  changedHex: HexagramMeta;
  hasMoving: boolean;
  guaShen: string; // 卦身
  xiangGui: string; // 香闺
  chuangZhang: string; // 床帐
  shenSha: ShenShaInfo;
  rows: YaoRowResult[]; // index 0 = 初爻 ... 5 = 六爻
  hints: string[]; // 简易断语提示（持世、发动、世应关系）
}

function getNaJiaBranches(code: string): string[] {
  const lower = TRIGRAMS[code.slice(0, 3)];
  const upper = TRIGRAMS[code.slice(3, 6)];
  return [...lower.innerBranches, ...upper.outerBranches];
}

function getXunKongByDayGanZhi(dayGanZhi: string): string {
  const stems = '甲乙丙丁戊己庚辛壬癸';
  const branches = '子丑寅卯辰巳午未申酉戌亥';
  const s = stems.indexOf(dayGanZhi[0]);
  const b = branches.indexOf(dayGanZhi[1]);
  if (s < 0 || b < 0) return '';
  // 旬首地支索引 = (b - s + 12) % 12，旬空为旬首前两位
  const startBranch = (b - s + 12) % 12;
  const k1 = branches[(startBranch + 10) % 12];
  const k2 = branches[(startBranch + 11) % 12];
  return `${k1}${k2}`;
}

function computeGuaShen(shiIndex: number, shiIsYang: boolean): string {
  // 阳世则从子月起，阴世还从午月生，从初数至世方真
  const startIdx = shiIsYang ? 0 : 6; // 子=0, 午=6
  return DI_ZHI[(startIdx + shiIndex) % 12];
}

function computeShenSha(monthBranch: string, dayStem: string, dayBranch: string): ShenShaInfo {
  const yiMaMap: Record<string, string> = {
    申: '寅', 子: '寅', 辰: '寅',
    寅: '申', 午: '申', 戌: '申',
    巳: '亥', 酉: '亥', 丑: '亥',
    亥: '巳', 卯: '巳', 未: '巳',
  };
  const taoHuaMap: Record<string, string> = {
    申: '酉', 子: '酉', 辰: '酉',
    寅: '卯', 午: '卯', 戌: '卯',
    巳: '午', 酉: '午', 丑: '午',
    亥: '子', 卯: '子', 未: '子',
  };
  const luShenMap: Record<string, string> = {
    甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
    己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
  };
  const guiRenMap: Record<string, string> = {
    甲: '丑,未', 戊: '丑,未', 庚: '丑,未',
    乙: '子,申', 己: '子,申',
    丙: '亥,酉', 丁: '亥,酉',
    壬: '卯,巳', 癸: '卯,巳',
    辛: '寅,午',
  };
  const wenChangMap: Record<string, string> = {
    甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申',
    己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯',
  };
  const jieShaMap: Record<string, string> = {
    申: '巳', 子: '巳', 辰: '巳',
    寅: '亥', 午: '亥', 戌: '亥',
    巳: '寅', 酉: '寅', 丑: '寅',
    亥: '申', 卯: '申', 未: '申',
  };
  const huaGaiMap: Record<string, string> = {
    申: '辰', 子: '辰', 辰: '辰',
    寅: '戌', 午: '戌', 戌: '戌',
    巳: '丑', 酉: '丑', 丑: '丑',
    亥: '未', 卯: '未', 未: '未',
  };
  const jiangXingMap: Record<string, string> = {
    申: '子', 子: '子', 辰: '子',
    寅: '午', 午: '午', 戌: '午',
    巳: '酉', 酉: '酉', 丑: '酉',
    亥: '卯', 卯: '卯', 未: '卯',
  };
  // 天喜按月令四季：春(寅卯辰)戌，夏(巳午未)丑，秋(申酉戌)辰，冬(亥子丑)未
  const tianXiMap: Record<string, string> = {
    寅: '戌', 卯: '戌', 辰: '戌',
    巳: '丑', 午: '丑', 未: '丑',
    申: '辰', 酉: '辰', 戌: '辰',
    亥: '未', 子: '未', 丑: '未',
  };
  // 天医：月支前一位
  const mIdx = DI_ZHI.indexOf(monthBranch as (typeof DI_ZHI)[number]);
  const tianYi = mIdx >= 0 ? DI_ZHI[(mIdx + 11) % 12] : '';

  const yangRenMap: Record<string, string> = {
    甲: '卯', 乙: '寅', 丙: '午', 丁: '巳', 戊: '午',
    己: '巳', 庚: '酉', 辛: '申', 壬: '子', 癸: '亥',
  };
  const zaiShaMap: Record<string, string> = {
    申: '午', 子: '午', 辰: '午',
    寅: '子', 午: '子', 戌: '子',
    巳: '卯', 酉: '卯', 丑: '卯',
    亥: '酉', 卯: '酉', 未: '酉',
  };
  const mouXingMap: Record<string, string> = {
    申: '戌', 子: '戌', 辰: '戌',
    寅: '辰', 午: '辰', 戌: '辰',
    巳: '未', 酉: '未', 丑: '未',
    亥: '丑', 卯: '丑', 未: '丑',
  };

  return {
    yiMa: yiMaMap[dayBranch] ?? '',
    taoHua: taoHuaMap[dayBranch] ?? '',
    luShen: luShenMap[dayStem] ?? '',
    guiRen: guiRenMap[dayStem] ?? '',
    wenChang: wenChangMap[dayStem] ?? '',
    jieSha: jieShaMap[dayBranch] ?? '',
    huaGai: huaGaiMap[dayBranch] ?? '',
    jiangXing: jiangXingMap[dayBranch] ?? '',
    tianXi: tianXiMap[monthBranch] ?? '',
    tianYi,
    yangRen: yangRenMap[dayStem] ?? '',
    zaiSha: zaiShaMap[dayBranch] ?? '',
    mouXing: mouXingMap[dayBranch] ?? '',
  };
}

function buildHints(rows: YaoRowResult[], mainHex: HexagramMeta): string[] {
  const hints: string[] = [];
  const shiRow = rows[mainHex.shiIndex];
  const yingRow = rows[mainHex.yingIndex];

  const shiDesc: Record<LiuQin, string> = {
    父母: '父母持世：主辛劳奔波，利于文书、学业与求安稳；不利求大财，取财多以辛苦实干论。',
    兄弟: '兄弟持世：主竞争分夺、开销偏大，求财易有阻碍；利于合伙互助、交友拓展。',
    子孙: '子孙持世：主心安无忧、消灾解厄，利于求财、医药与出行；问官职晋升则较不利。',
    妻财: '妻财持世：主财运亨通、务实图利，利于经商求财与男测姻缘；问学业文书需防分心。',
    官鬼: '官鬼持世：主忧患牵挂或责任加身，利于求官求职与女测姻缘；问病痛出行宜多谨慎。',
  };
  hints.push(shiDesc[shiRow.mainLiuQin]);

  const movingLiuQins = Array.from(
    new Set(rows.filter((r) => r.isMoving).map((r) => r.mainLiuQin)),
  );
  const movingDesc: Record<LiuQin, string> = {
    父母: '父母发动：主文书契约、长辈家宅或奔波劳碌之事将有变动，亦须防克制子孙。',
    兄弟: '兄弟发动：主劫财竞争、口舌是非或友人相涉，求财合作宜防损耗。',
    子孙: '子孙发动：主消灾解厄、无忧之象，生助妻财，但问官职与考试则不利。',
    妻财: '妻财发动：主财利显现或感情牵动，利于求财，但易克制父母文书。',
    官鬼: '官鬼发动：主事态压力、名位变动或突发阻滞，需审慎应对、防患未然。',
  };
  for (const lq of movingLiuQins) {
    if (lq === '子孙' || movingLiuQins.length <= 2) {
      hints.push(movingDesc[lq]);
    }
  }

  // 世应生克比和关系
  const sWx = shiRow.mainWuXing;
  const yWx = yingRow.mainWuXing;
  if (sWx === yWx) {
    hints.push('世应比和：主双方步调一致、旗鼓相当，合作与交往较易达成共识。');
  } else if (WUXING_GENERATES[yWx] === sWx) {
    hints.push('应生世爻：主对方诚意相助、外界条件有利，谋事易得贵人或对手方成全。');
  } else if (WUXING_GENERATES[sWx] === yWx) {
    hints.push('世生应爻：主我方付出较多、主动迁就对方，合作感情宜把握分寸。');
  } else if (WUXING_OVERCOMES[sWx] === yWx || WUXING_OVERCOMES[yWx] === sWx) {
    hints.push('世应相克：主排斥、制约或意见分歧，不利于感情融洽与深度合作，宜多沟通化解。');
  }

  return hints;
}

export function isZiHour(date: Date): boolean {
  const h = date.getHours();
  return h === 23 || h === 0;
}

export function calculateLiuyao(input: DivinationInput): DivinationResult {
  const { date, yaos, midnightChangeDay, matter, customGanZhi } = input;
  const solar = Solar.fromYmdHms(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  );
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();
  // lunar-javascript: sect=1 表示23点换日柱(默认)，sect=2 表示24点换日柱
  eightChar.setSect(midnightChangeDay ? 2 : 1);

  const yearGanZhi = customGanZhi?.year || eightChar.getYear();
  const monthGanZhi = customGanZhi?.month || eightChar.getMonth();
  const dayGanZhi = customGanZhi?.day || eightChar.getDay();
  const hourGanZhi = customGanZhi?.hour || eightChar.getTime();

  const xunKong = getXunKongByDayGanZhi(dayGanZhi);
  const pad = (n: number) => String(n).padStart(2, '0');
  const solarText = `阳历${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日${pad(date.getHours())}时${pad(date.getMinutes())}分`;
  const lunarText = `农历${lunar.getYear()}年${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}，${hourGanZhi}时`;

  // 本卦 & 变卦 6-bit 码
  const mainBits = yaos.map((v) => (v === 7 || v === 9 ? '1' : '0')).join('');
  const changedBits = yaos
    .map((v) => {
      if (v === 7) return '1';
      if (v === 8) return '0';
      if (v === 9) return '0'; // 老阳变阴
      return '1'; // 老阴变阳
    })
    .join('');

  const mainHex = HEXAGRAMS[mainBits];
  const changedHex = HEXAGRAMS[changedBits];

  const mainBranches = getNaJiaBranches(mainBits);
  const changedBranches = getNaJiaBranches(changedBits);

  // 六神起始索引
  const dayStem = dayGanZhi[0];
  const dayBranch = dayGanZhi[1];
  const monthBranch = monthGanZhi[1];
  const liuShenStart = DAY_STEM_LIU_SHEN_START[dayStem] ?? 0;

  // 计算本卦每爻六亲，检查缺失六亲以排伏神
  const mainLiuQins: LiuQin[] = mainBranches.map((br) =>
    getLiuQin(mainHex.palaceWuXing, BRANCH_WUXING[br]),
  );
  const presentLiuQins = new Set<LiuQin>(mainLiuQins);
  const palaceHeadCode = mainHex.palaceKey + mainHex.palaceKey;
  const palaceHeadBranches = getNaJiaBranches(palaceHeadCode);

  const fuShenMap: Record<number, HiddenSpirit> = {};
  for (let i = 0; i < 6; i++) {
    const br = palaceHeadBranches[i];
    const wx = BRANCH_WUXING[br];
    const lq = getLiuQin(mainHex.palaceWuXing, wx);
    if (!presentLiuQins.has(lq)) {
      fuShenMap[i] = {
        liuQin: lq,
        liuQinShort: LIU_QIN_SHORT[lq],
        branch: br,
        wuxing: wx,
      };
    }
  }

  const rows: YaoRowResult[] = yaos.map((yaoValue, index) => {
    const isYang = yaoValue === 7 || yaoValue === 9;
    const isMoving = yaoValue === 6 || yaoValue === 9;
    const moveSymbol = yaoValue === 9 ? 'O' : yaoValue === 6 ? 'X' : '';
    const liuShen = LIU_SHEN_ORDER[(liuShenStart + index) % 6];

    const mainBranch = mainBranches[index];
    const mainWuXing = BRANCH_WUXING[mainBranch];
    const mainLiuQin = mainLiuQins[index];

    const changedBranch = changedBranches[index];
    const changedWuXing = BRANCH_WUXING[changedBranch];
    // 正宗京房纳甲：变卦六亲仍以本卦卦宫五行定之
    const changedLiuQin = getLiuQin(mainHex.palaceWuXing, changedWuXing);

    return {
      index,
      yaoValue,
      isYang,
      isMoving,
      moveSymbol,
      liuShenShort: liuShen.short,
      liuShenFull: liuShen.full,
      mainLiuQin,
      mainLiuQinShort: LIU_QIN_SHORT[mainLiuQin],
      mainBranch,
      mainWuXing,
      shiYing: index === mainHex.shiIndex ? '世' : index === mainHex.yingIndex ? '应' : '',
      fuShen: fuShenMap[index] ?? null,
      changedIsYang: changedBits[index] === '1',
      changedLiuQin,
      changedLiuQinShort: LIU_QIN_SHORT[changedLiuQin],
      changedBranch,
      changedWuXing,
    };
  });

  const guaShen = computeGuaShen(mainHex.shiIndex, rows[mainHex.shiIndex].isYang);
  const guaShenWx = BRANCH_WUXING[guaShen];
  const xiangGui = WUXING_BRANCHES[WUXING_OVERCOMES[guaShenWx]];
  const chuangZhang = WUXING_BRANCHES[WUXING_GENERATES[guaShenWx]];
  const shenSha = computeShenSha(monthBranch, dayStem, dayBranch);
  const hints = buildHints(rows, mainHex);

  return {
    matter: matter.trim() || '未填写占问事宜',
    solarText,
    lunarText,
    yearGanZhi,
    monthGanZhi,
    dayGanZhi,
    hourGanZhi,
    xunKong,
    isZiHour: isZiHour(date),
    mainHex,
    changedHex,
    hasMoving: rows.some((r) => r.isMoving),
    guaShen,
    xiangGui,
    chuangZhang,
    shenSha,
    rows,
    hints,
  };
}
