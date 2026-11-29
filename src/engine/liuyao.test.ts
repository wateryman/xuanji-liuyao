import { describe, expect, it } from 'vitest';
import { calculateLiuyao, isZiHour } from './liuyao';
import { HEXAGRAMS } from './constants';
import { ZHOUYI_TEXTS } from './zhouyi';
import { coinsToYaoValue } from './coins';
import { interpretLiuyao } from './interpreter';

describe('六爻排盘核心算法验证（以截图2026-11-17 22:50算例为准）', () => {
  it('64卦表完整且全部拥有周易原文', () => {
    const keys = Object.keys(HEXAGRAMS);
    expect(keys.length).toBe(64);
    for (const hex of Object.values(HEXAGRAMS)) {
      expect(ZHOUYI_TEXTS[hex.shortName]).toBeDefined();
      expect(ZHOUYI_TEXTS[hex.shortName].yaoCi.length).toBe(6);
    }
  });

  it('精确还原截图：2026年11月17日22时50分 风天小畜 变 火泽睽', () => {
    const res = calculateLiuyao({
      matter: '测试占问',
      date: new Date(2026, 10, 17, 22, 50, 0),
      // 初爻->六爻: 少阳(7), 少阳(7), 老阳(9), 老阴(6), 老阳(9), 少阳(7)
      yaos: [7, 7, 9, 6, 9, 7],
      midnightChangeDay: false,
    });

    expect(res.yearGanZhi).toBe('丙午');
    expect(res.monthGanZhi).toBe('己亥');
    expect(res.dayGanZhi).toBe('乙未');
    expect(res.hourGanZhi).toBe('丁亥');
    expect(res.xunKong).toBe('辰巳');
    expect(res.isZiHour).toBe(false);

    expect(res.mainHex.palace).toBe('巽');
    expect(res.mainHex.name).toBe('风天小畜');
    expect(res.changedHex.name).toBe('火泽睽');

    expect(res.guaShen).toBe('子');
    expect(res.xiangGui).toBe('巳午');
    expect(res.chuangZhang).toBe('寅卯');

    // 神煞全量核对
    expect(res.shenSha).toEqual({
      yiMa: '巳',
      taoHua: '子',
      luShen: '卯',
      guiRen: '子,申',
      wenChang: '午',
      jieSha: '申',
      huaGai: '未',
      jiangXing: '卯',
      tianXi: '未',
      tianYi: '戌',
      yangRen: '寅',
      zaiSha: '酉',
      mouXing: '丑',
    });

    // 自初爻到六爻核对六神、本卦纳甲六亲、世应、伏神、变卦纳甲六亲
    const expectedMain = [
      { shen: '龙', lq: '父', br: '子', wx: '水', sy: '世', mv: '' },
      { shen: '雀', lq: '兄', br: '寅', wx: '木', sy: '', mv: '' },
      { shen: '勾', lq: '财', br: '辰', wx: '土', sy: '', mv: 'O' },
      { shen: '蛇', lq: '财', br: '未', wx: '土', sy: '应', mv: 'X' },
      { shen: '虎', lq: '孙', br: '巳', wx: '火', sy: '', mv: 'O' },
      { shen: '玄', lq: '兄', br: '卯', wx: '木', sy: '', mv: '' },
    ];
    const expectedChanged = [
      { lq: '孙', br: '巳', wx: '火' },
      { lq: '兄', br: '卯', wx: '木' },
      { lq: '财', br: '丑', wx: '土' },
      { lq: '官', br: '酉', wx: '金' },
      { lq: '财', br: '未', wx: '土' },
      { lq: '孙', br: '巳', wx: '火' },
    ];

    res.rows.forEach((row, idx) => {
      expect(row.liuShenShort).toBe(expectedMain[idx].shen);
      expect(row.mainLiuQinShort).toBe(expectedMain[idx].lq);
      expect(row.mainBranch).toBe(expectedMain[idx].br);
      expect(row.mainWuXing).toBe(expectedMain[idx].wx);
      expect(row.shiYing).toBe(expectedMain[idx].sy);
      expect(row.moveSymbol).toBe(expectedMain[idx].mv);

      expect(row.changedLiuQinShort).toBe(expectedChanged[idx].lq);
      expect(row.changedBranch).toBe(expectedChanged[idx].br);
      expect(row.changedWuXing).toBe(expectedChanged[idx].wx);
    });

    // 伏神核对：三爻下伏 官 酉金
    expect(res.rows[2].fuShen).toEqual({
      liuQin: '官鬼',
      liuQinShort: '官',
      branch: '酉',
      wuxing: '金',
    });
  });

  it('子时检测准确（23:00-00:59 为子时）', () => {
    expect(isZiHour(new Date(2026, 10, 17, 22, 59))).toBe(false);
    expect(isZiHour(new Date(2026, 10, 17, 23, 0))).toBe(true);
    expect(isZiHour(new Date(2026, 10, 18, 0, 30))).toBe(true);
    expect(isZiHour(new Date(2026, 10, 18, 1, 0))).toBe(false);
  });

  it('三枚铜钱正反面判定符合正宗金钱课规则', () => {
    expect(coinsToYaoValue(['back', 'front', 'front'])).toBe(7); // 1背2字 -> 少阳
    expect(coinsToYaoValue(['back', 'back', 'front'])).toBe(8); // 2背1字 -> 少阴
    expect(coinsToYaoValue(['back', 'back', 'back'])).toBe(9); // 3背0字 -> 老阳
    expect(coinsToYaoValue(['front', 'front', 'front'])).toBe(6); // 0背3字 -> 老阴
  });

  it('深度解卦引擎可按门类取用神并量化旺衰', () => {
    const res = calculateLiuyao({
      matter: '问求财与事业',
      date: new Date(2026, 10, 17, 22, 50, 0),
      yaos: [7, 7, 9, 6, 9, 7],
      midnightChangeDay: false,
    });

    const wealth = interpretLiuyao(res, 'wealth');
    expect(wealth.yongShenLabel).toContain('妻财');
    expect(wealth.yaoAnalyses.length).toBe(6);
    expect(wealth.verdictScore).toBeGreaterThanOrEqual(18);
    expect(wealth.verdictScore).toBeLessThanOrEqual(96);

    // 事业取官鬼，风天小畜本卦无官鬼，应精准定位伏神 官鬼酉金
    const career = interpretLiuyao(res, 'career');
    expect(career.yongShenLabel).toContain('伏神');
    expect(career.yongShenLabel).toContain('酉金');
  });
});
