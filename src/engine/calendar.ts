import { Solar } from 'lunar-javascript';

const SHICHEN_ALIAS: Record<string, string> = {
  子: '夜半',
  丑: '鸡鸣',
  寅: '平旦',
  卯: '日出',
  辰: '食时',
  巳: '隅中',
  午: '日中',
  未: '日昳',
  申: '晡时',
  酉: '日入',
  戌: '黄昏',
  亥: '人定',
};

export interface MomentInfo {
  yearGanZhi: string;
  monthGanZhi: string;
  dayGanZhi: string;
  hourGanZhi: string;
  lunarMonthDay: string; // 十月二十
  shengXiao: string;
  shichen: string; // 亥
  shichenAlias: string; // 人定
  jieQi: string; // 当前所处节气
  nextJieQi: string;
  yueXiang: string; // 月相名，如「更待」
  moonPhase: number; // 0 朔 → 0.5 望 → 1 晦
  isNight: boolean;
  isZi: boolean;
}

export function getMomentInfo(date: Date = new Date()): MomentInfo {
  const solar = Solar.fromYmdHms(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  );
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();
  const shichen = lunar.getTimeZhi();
  const h = date.getHours();
  const lunarDay = lunar.getDay();
  return {
    yearGanZhi: ec.getYear(),
    monthGanZhi: ec.getMonth(),
    dayGanZhi: ec.getDay(),
    hourGanZhi: ec.getTime(),
    lunarMonthDay: `${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    shengXiao: lunar.getYearShengXiao(),
    shichen,
    shichenAlias: SHICHEN_ALIAS[shichen] ?? '',
    jieQi: lunar.getPrevJieQi(true).getName(),
    nextJieQi: lunar.getNextJieQi(true).getName(),
    yueXiang: lunar.getYueXiang(),
    moonPhase: Math.min(0.999, Math.max(0, (lunarDay - 0.5) / 29.53)),
    isNight: h >= 18 || h < 6,
    isZi: h === 23 || h === 0,
  };
}

const CN_NUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 2026 → 二〇二六 */
export function toChineseYear(y: number): string {
  return String(y)
    .split('')
    .map((d) => CN_NUM[Number(d)])
    .join('');
}
