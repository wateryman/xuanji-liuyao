export type WuXing = '金' | '木' | '水' | '火' | '土';
export type LiuQin = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';
export type LiuQinShort = '父' | '兄' | '孙' | '财' | '官';
export type LiuShenShort = '龙' | '雀' | '勾' | '蛇' | '虎' | '玄';
export type LiuShenFull = '青龙' | '朱雀' | '勾陈' | '螣蛇' | '白虎' | '玄武';

/**
 * 爻的类型:
 * 7 = 少阳 (-) 静阳
 * 8 = 少阴 (- -) 静阴
 * 9 = 老阳 (O) 动阳变阴
 * 6 = 老阴 (X) 动阴变阳
 */
export type YaoValue = 6 | 7 | 8 | 9;

export interface YaoOption {
  value: YaoValue;
  name: string;
  symbol: string;
  desc: string;
  isYang: boolean;
  isMoving: boolean;
}

export const YAO_OPTIONS: YaoOption[] = [
  { value: 7, name: '少阳', symbol: '—', desc: '单（一背两字）', isYang: true, isMoving: false },
  { value: 8, name: '少阴', symbol: '--', desc: '拆（两背一字）', isYang: false, isMoving: false },
  { value: 9, name: '老阳', symbol: 'O', desc: '重（三背，动变阴）', isYang: true, isMoving: true },
  { value: 6, name: '老阴', symbol: 'X', desc: '交（三字，动变阳）', isYang: false, isMoving: true },
];

export const YAO_LABELS = ['初爻', '二爻', '三爻', '四爻', '五爻', '六爻'] as const;

export const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
export const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

export const BRANCH_WUXING: Record<string, WuXing> = {
  子: '水',
  亥: '水',
  寅: '木',
  卯: '木',
  巳: '火',
  午: '火',
  申: '金',
  酉: '金',
  辰: '土',
  戌: '土',
  丑: '土',
  未: '土',
};

export const WUXING_BRANCHES: Record<WuXing, string> = {
  木: '寅卯',
  火: '巳午',
  土: '辰戌丑未',
  金: '申酉',
  水: '亥子',
};

export interface TrigramInfo {
  key: string; // 3-bit bottom-to-top, '1' = yang, '0' = yin
  name: string;
  nature: string;
  wuxing: WuXing;
  innerBranches: [string, string, string]; // 初、二、三爻纳地支
  outerBranches: [string, string, string]; // 四、五、六爻纳地支
}

/**
 * 八经卦定义（键为自下而上三爻：初、二、三，1为阳，0为阴）
 * 京房纳甲地支规则：
 * 乾：内子寅辰，外午申戌
 * 坤：内未巳卯，外丑亥酉
 * 震：内子寅辰，外午申戌
 * 巽：内丑亥酉，外未巳卯
 * 坎：内寅辰午，外申戌子
 * 离：内卯丑亥，外酉未巳
 * 艮：内辰午申，外戌子寅
 * 兑：内巳卯丑，外亥酉未
 */
export const TRIGRAMS: Record<string, TrigramInfo> = {
  '111': { key: '111', name: '乾', nature: '天', wuxing: '金', innerBranches: ['子', '寅', '辰'], outerBranches: ['午', '申', '戌'] },
  '000': { key: '000', name: '坤', nature: '地', wuxing: '土', innerBranches: ['未', '巳', '卯'], outerBranches: ['丑', '亥', '酉'] },
  '100': { key: '100', name: '震', nature: '雷', wuxing: '木', innerBranches: ['子', '寅', '辰'], outerBranches: ['午', '申', '戌'] },
  '011': { key: '011', name: '巽', nature: '风', wuxing: '木', innerBranches: ['丑', '亥', '酉'], outerBranches: ['未', '巳', '卯'] },
  '010': { key: '010', name: '坎', nature: '水', wuxing: '水', innerBranches: ['寅', '辰', '午'], outerBranches: ['申', '戌', '子'] },
  '101': { key: '101', name: '离', nature: '火', wuxing: '火', innerBranches: ['卯', '丑', '亥'], outerBranches: ['酉', '未', '巳'] },
  '001': { key: '001', name: '艮', nature: '山', wuxing: '土', innerBranches: ['辰', '午', '申'], outerBranches: ['戌', '子', '寅'] },
  '110': { key: '110', name: '兑', nature: '泽', wuxing: '金', innerBranches: ['巳', '卯', '丑'], outerBranches: ['亥', '酉', '未'] },
};

export interface HexagramMeta {
  code: string; // 6-bit bottom-to-top
  name: string; // 全名，如 风天小畜
  shortName: string; // 简称，如 小畜
  palace: string; // 所属八宫，如 巽
  palaceKey: string; // 八宫本卦三爻码
  palaceWuXing: WuXing;
  shiIndex: number; // 0-5 (初爻-六爻)
  yingIndex: number; // 0-5
  rank: '本宫' | '一世' | '二世' | '三世' | '四世' | '五世' | '游魂' | '归魂';
}

const PALACE_ORDERS: Array<{
  palaceKey: string;
  names: Array<[string, string]>; // [全名, 简称]
}> = [
  {
    palaceKey: '111', // 乾宫金
    names: [
      ['乾为天', '乾'],
      ['天风姤', '姤'],
      ['天山遁', '遁'],
      ['天地否', '否'],
      ['风地观', '观'],
      ['山地剥', '剥'],
      ['火地晋', '晋'],
      ['火天大有', '大有'],
    ],
  },
  {
    palaceKey: '110', // 兑宫金
    names: [
      ['兑为泽', '兑'],
      ['泽水困', '困'],
      ['泽地萃', '萃'],
      ['泽山咸', '咸'],
      ['水山蹇', '蹇'],
      ['地山谦', '谦'],
      ['雷山小过', '小过'],
      ['雷泽归妹', '归妹'],
    ],
  },
  {
    palaceKey: '101', // 离宫火
    names: [
      ['离为火', '离'],
      ['火山旅', '旅'],
      ['火风鼎', '鼎'],
      ['火水未济', '未济'],
      ['山水蒙', '蒙'],
      ['风水涣', '涣'],
      ['天水讼', '讼'],
      ['天火同人', '同人'],
    ],
  },
  {
    palaceKey: '100', // 震宫木
    names: [
      ['震为雷', '震'],
      ['雷地豫', '豫'],
      ['雷水解', '解'],
      ['雷风恒', '恒'],
      ['地风升', '升'],
      ['水风井', '井'],
      ['泽风大过', '大过'],
      ['泽雷随', '随'],
    ],
  },
  {
    palaceKey: '011', // 巽宫木
    names: [
      ['巽为风', '巽'],
      ['风天小畜', '小畜'],
      ['风火家人', '家人'],
      ['风雷益', '益'],
      ['天雷无妄', '无妄'],
      ['火雷噬嗑', '噬嗑'],
      ['山雷颐', '颐'],
      ['山风蛊', '蛊'],
    ],
  },
  {
    palaceKey: '010', // 坎宫水
    names: [
      ['坎为水', '坎'],
      ['水泽节', '节'],
      ['水雷屯', '屯'],
      ['水火既济', '既济'],
      ['泽火革', '革'],
      ['雷火丰', '丰'],
      ['地火明夷', '明夷'],
      ['地水师', '师'],
    ],
  },
  {
    palaceKey: '001', // 艮宫土
    names: [
      ['艮为山', '艮'],
      ['山火贲', '贲'],
      ['山天大畜', '大畜'],
      ['山泽损', '损'],
      ['火泽睽', '睽'],
      ['天泽履', '履'],
      ['风泽中孚', '中孚'],
      ['风山渐', '渐'],
    ],
  },
  {
    palaceKey: '000', // 坤宫土
    names: [
      ['坤为地', '坤'],
      ['地雷复', '复'],
      ['地泽临', '临'],
      ['地天泰', '泰'],
      ['雷天大壮', '大壮'],
      ['泽天夬', '夬'],
      ['水天需', '需'],
      ['水地比', '比'],
    ],
  },
];

// 八宫世变位（从本宫卦依次翻转指定位得到一世至归魂）
// 0: 本宫(世6应3), 1: 一世(翻0,世1应4), 2: 二世(翻1,世2应5), 3: 三世(翻2,世3应6),
// 4: 四世(翻3,世4应1), 5: 五世(翻4,世5应2), 6: 游魂(翻3,世4应1), 7: 归魂(翻0,1,2,世3应6)
const PALACE_SHI_YING: Array<{
  shi: number;
  ying: number;
  rank: HexagramMeta['rank'];
}> = [
  { shi: 5, ying: 2, rank: '本宫' },
  { shi: 0, ying: 3, rank: '一世' },
  { shi: 1, ying: 4, rank: '二世' },
  { shi: 2, ying: 5, rank: '三世' },
  { shi: 3, ying: 0, rank: '四世' },
  { shi: 4, ying: 1, rank: '五世' },
  { shi: 3, ying: 0, rank: '游魂' },
  { shi: 2, ying: 5, rank: '归魂' },
];

function flipBits(bits: string[], indices: number[]): string[] {
  const next = [...bits];
  for (const idx of indices) {
    next[idx] = next[idx] === '1' ? '0' : '1';
  }
  return next;
}

function buildHexagramMap(): Record<string, HexagramMeta> {
  const map: Record<string, HexagramMeta> = {};
  const stepFlips: number[][] = [[], [0], [1], [2], [3], [4], [3], [0, 1, 2]];

  for (const group of PALACE_ORDERS) {
    const trigram = TRIGRAMS[group.palaceKey];
    let bits = (group.palaceKey + group.palaceKey).split('');

    for (let i = 0; i < 8; i++) {
      if (i > 0) {
        bits = flipBits(bits, stepFlips[i]);
      }
      const code = bits.join('');
      const [name, shortName] = group.names[i];
      const { shi, ying, rank } = PALACE_SHI_YING[i];
      map[code] = {
        code,
        name,
        shortName,
        palace: trigram.name,
        palaceKey: group.palaceKey,
        palaceWuXing: trigram.wuxing,
        shiIndex: shi,
        yingIndex: ying,
        rank,
      };
    }
  }
  return map;
}

export const HEXAGRAMS: Record<string, HexagramMeta> = buildHexagramMap();

export const LIU_SHEN_ORDER: Array<{ short: LiuShenShort; full: LiuShenFull }> = [
  { short: '龙', full: '青龙' },
  { short: '雀', full: '朱雀' },
  { short: '勾', full: '勾陈' },
  { short: '蛇', full: '螣蛇' },
  { short: '虎', full: '白虎' },
  { short: '玄', full: '玄武' },
];

// 甲乙起青龙(0), 丙丁起朱雀(1), 戊起勾陈(2), 己起螣蛇(3), 庚辛起白虎(4), 壬癸起玄武(5)
export const DAY_STEM_LIU_SHEN_START: Record<string, number> = {
  甲: 0,
  乙: 0,
  丙: 1,
  丁: 1,
  戊: 2,
  己: 3,
  庚: 4,
  辛: 4,
  壬: 5,
  癸: 5,
};

export const LIU_QIN_SHORT: Record<LiuQin, LiuQinShort> = {
  父母: '父',
  兄弟: '兄',
  子孙: '孙',
  妻财: '财',
  官鬼: '官',
};

export const WUXING_GENERATES: Record<WuXing, WuXing> = {
  木: '火',
  火: '土',
  土: '金',
  金: '水',
  水: '木',
};

export const WUXING_OVERCOMES: Record<WuXing, WuXing> = {
  木: '土',
  土: '水',
  水: '火',
  火: '金',
  金: '木',
};

export function getLiuQin(palaceWuXing: WuXing, yaoWuXing: WuXing): LiuQin {
  if (palaceWuXing === yaoWuXing) return '兄弟';
  if (WUXING_GENERATES[yaoWuXing] === palaceWuXing) return '父母';
  if (WUXING_GENERATES[palaceWuXing] === yaoWuXing) return '子孙';
  if (WUXING_OVERCOMES[palaceWuXing] === yaoWuXing) return '妻财';
  return '官鬼';
}

/** 《周易》通行本（文王）卦序，用于显示「第几卦」与 Unicode 卦符 */
export const KING_WEN_ORDER = [
  '乾', '坤', '屯', '蒙', '需', '讼', '师', '比', '小畜', '履', '泰', '否', '同人', '大有', '谦', '豫',
  '随', '蛊', '临', '观', '噬嗑', '贲', '剥', '复', '无妄', '大畜', '颐', '大过', '坎', '离', '咸', '恒',
  '遁', '大壮', '晋', '明夷', '家人', '睽', '蹇', '解', '损', '益', '夬', '姤', '萃', '升', '困', '井',
  '革', '鼎', '震', '艮', '渐', '归妹', '丰', '旅', '巽', '兑', '涣', '节', '中孚', '小过', '既济', '未济',
] as const;

export function kingWenIndex(shortName: string): number {
  return KING_WEN_ORDER.indexOf(shortName as (typeof KING_WEN_ORDER)[number]) + 1;
}

export function hexagramChar(shortName: string): string {
  const n = kingWenIndex(shortName);
  return n > 0 ? String.fromCodePoint(0x4dc0 + n - 1) : '';
}

export const TRIGRAM_CHARS: Record<string, string> = {
  '111': '☰',
  '110': '☱',
  '101': '☲',
  '100': '☳',
  '011': '☴',
  '010': '☵',
  '001': '☶',
  '000': '☷',
};

export const YAO_CLASSIC_LABELS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'] as const;
