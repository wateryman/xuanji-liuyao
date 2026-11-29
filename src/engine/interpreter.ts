import {
  BRANCH_WUXING,
  LiuQin,
  LiuShenFull,
  WuXing,
  WUXING_GENERATES,
  WUXING_OVERCOMES,
  YAO_LABELS,
} from './constants';
import { DivinationResult, YaoRowResult } from './liuyao';

export type TopicKey =
  | 'general'
  | 'wealth'
  | 'career'
  | 'love_male'
  | 'love_female'
  | 'study'
  | 'health'
  | 'travel';

export interface TopicOption {
  key: TopicKey;
  label: string;
  yongShen: LiuQin;
  desc: string;
}

export const DIVINATION_TOPICS: TopicOption[] = [
  { key: 'general', label: '综合运势', yongShen: '妻财', desc: '以世爻为主，兼看财官与动爻生克' },
  { key: 'wealth', label: '求财投资', yongShen: '妻财', desc: '取妻财为用神，子孙为财源，兄弟为劫财' },
  { key: 'career', label: '事业官运', yongShen: '官鬼', desc: '取官鬼为用神，妻财为原神，子孙为伤官' },
  { key: 'love_male', label: '姻缘（男测）', yongShen: '妻财', desc: '男测感情取妻财为用神，兼看世应生合' },
  { key: 'love_female', label: '姻缘（女测）', yongShen: '官鬼', desc: '女测感情取官鬼为用神，兼看世应生合' },
  { key: 'study', label: '学业考试', yongShen: '父母', desc: '取父母为成绩文书，兼看官鬼名次' },
  { key: 'health', label: '健康平安', yongShen: '子孙', desc: '子孙为医药福神，官鬼为病灶忧患' },
  { key: 'travel', label: '出行寻物', yongShen: '父母', desc: '父母为车船行李，世爻旺相则行程顺遂' },
];

// 地支六冲
const LIU_CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑',
  寅: '申', 申: '寅', 卯: '酉', 酉: '卯',
  辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

// 地支六合
const LIU_HE: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅',
  卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰',
  巳: '申', 申: '巳', 午: '未', 未: '午',
};

// 化进神 / 化退神
const JIN_SHEN_PAIRS = new Set(['亥子', '寅卯', '巳午', '申酉', '丑辰', '辰未', '未戌', '戌丑']);
const TUI_SHEN_PAIRS = new Set(['子亥', '卯寅', '午巳', '酉申', '辰丑', '未辰', '戌未', '丑戌']);

// 六神核心象意
const LIU_SHEN_MEANING: Record<LiuShenFull, string> = {
  青龙: '主喜庆、正直、体面、贵人相助，亦代表新机与正当财利。',
  朱雀: '主文书、口舌、沟通、信息往来，旺相主文采宣扬，休囚防是非争执。',
  勾陈: '主稳重、田土房产、老旧熟识、牵连迟缓，谋事多需耐心周旋。',
  螣蛇: '主虚惊、多思、变化莫测、纠缠牵挂，事态易生曲折或暗藏变数。',
  白虎: '主刚强、果决、威权、突发变动，亦主压力、损耗或伤病血光之象。',
  玄武: '主暗昧、隐私、谋划、不公开之事，防暗中损耗或信息不透明。',
};

export interface YaoAnalysis {
  index: number;
  label: string;
  score: number; // 0-100 旺衰能量分
  level: '极旺' | '旺相' | '平和' | '休囚' | '受克';
  tags: string[]; // 如：月扶、日冲暗动、旬空、回头生、化进神
  monthRelation: string;
  dayRelation: string;
  moveAnalysis: string;
  liuShenMeaning: string;
  roleTag: '' | '用神' | '原神' | '忌神' | '仇神' | '世爻';
}

export interface DeepInterpretation {
  topic: TopicOption;
  verdictTitle: string;
  verdictScore: number; // 0-100 综合吉凶指数
  specialPattern: string[]; // 如：六冲卦、六合卦、游魂卦、归魂卦
  yongShenLabel: string;
  yongShenStatus: string;
  shiYingAnalysis: string;
  movingSummary: string;
  timingHint: string; // 应期推演
  adviceList: string[]; // 趋吉避凶建议
  yaoAnalyses: YaoAnalysis[]; // index 0..5
}

function getWuXingRelationScore(sourceWx: WuXing, targetWx: WuXing): {
  label: string;
  delta: number;
} {
  if (sourceWx === targetWx) return { label: '比扶', delta: 16 };
  if (WUXING_GENERATES[sourceWx] === targetWx) return { label: '生助', delta: 18 };
  if (WUXING_OVERCOMES[sourceWx] === targetWx) return { label: '克制', delta: -18 };
  if (WUXING_GENERATES[targetWx] === sourceWx) return { label: '泄气', delta: -8 };
  return { label: '耗力', delta: -5 };
}

function isSixClashHex(rows: YaoRowResult[]): boolean {
  return (
    LIU_CHONG[rows[0].mainBranch] === rows[3].mainBranch &&
    LIU_CHONG[rows[1].mainBranch] === rows[4].mainBranch &&
    LIU_CHONG[rows[2].mainBranch] === rows[5].mainBranch
  );
}

function isSixHarmonyHex(rows: YaoRowResult[]): boolean {
  return (
    LIU_HE[rows[0].mainBranch] === rows[3].mainBranch &&
    LIU_HE[rows[1].mainBranch] === rows[4].mainBranch &&
    LIU_HE[rows[2].mainBranch] === rows[5].mainBranch
  );
}

export function interpretLiuyao(result: DivinationResult, topicKey: TopicKey): DeepInterpretation {
  const topic = DIVINATION_TOPICS.find((t) => t.key === topicKey) ?? DIVINATION_TOPICS[0];
  const monthBranch = result.monthGanZhi[1];
  const dayBranch = result.dayGanZhi[1];
  const monthWx = BRANCH_WUXING[monthBranch];
  const dayWx = BRANCH_WUXING[dayBranch];

  // 确定用神、原神、忌神对应的六亲
  const yongShenQin: LiuQin =
    topic.key === 'general' ? result.rows[result.mainHex.shiIndex].mainLiuQin : topic.yongShen;

  const qinCycle: Record<LiuQin, { yuan: LiuQin; ji: LiuQin; chou: LiuQin }> = {
    妻财: { yuan: '子孙', ji: '兄弟', chou: '父母' },
    官鬼: { yuan: '妻财', ji: '子孙', chou: '兄弟' },
    父母: { yuan: '官鬼', ji: '妻财', chou: '子孙' },
    子孙: { yuan: '兄弟', ji: '父母', chou: '官鬼' },
    兄弟: { yuan: '父母', ji: '官鬼', chou: '妻财' },
  };
  const relRoles = qinCycle[yongShenQin];

  // 逐爻旺衰与动变分析
  const yaoAnalyses: YaoAnalysis[] = result.rows.map((row) => {
    let score = 52;
    const tags: string[] = [];

    // 月建关系
    const mRel = getWuXingRelationScore(monthWx, row.mainWuXing);
    score += mRel.delta;
    let monthRelation = `月建${monthBranch}${monthWx}${mRel.label}此爻`;
    if (LIU_CHONG[monthBranch] === row.mainBranch) {
      score -= 18;
      tags.push('月破');
      monthRelation = `月建${monthBranch}冲破此爻（月破，当令失力）`;
    } else if (LIU_HE[monthBranch] === row.mainBranch) {
      score += 10;
      tags.push('月合');
      monthRelation = `月建${monthBranch}合住此爻（得月令相合）`;
    } else if (mRel.delta > 0) {
      tags.push(mRel.label === '比扶' ? '月旺' : '月生');
    }

    // 日辰关系
    const dRel = getWuXingRelationScore(dayWx, row.mainWuXing);
    score += dRel.delta;
    let dayRelation = `日辰${dayBranch}${dayWx}${dRel.label}此爻`;
    if (LIU_CHONG[dayBranch] === row.mainBranch) {
      if (score >= 52) {
        score += 8;
        tags.push('暗动');
        dayRelation = `日辰${dayBranch}冲之，此爻旺相为「暗动」，主暗中急速发动`;
      } else {
        score -= 14;
        tags.push('日破');
        dayRelation = `日辰${dayBranch}冲克休囚之爻（日破，根基受动摇）`;
      }
    } else if (LIU_HE[dayBranch] === row.mainBranch) {
      score += 8;
      tags.push('日合');
      dayRelation = `日辰${dayBranch}相合，主牵绊留恋或得日令合助`;
    } else if (dRel.delta > 0) {
      tags.push(dRel.label === '比扶' ? '日扶' : '日生');
    }

    // 旬空检查
    const isKong = result.xunKong.includes(row.mainBranch);
    if (isKong) {
      score -= 10;
      tags.push('旬空');
    }

    // 动变分析
    let moveAnalysis = '此爻安静未动，循序渐进，受月日与动爻影响。';
    if (row.isMoving) {
      tags.push('发动');
      const pair = row.mainBranch + row.changedBranch;
      if (JIN_SHEN_PAIRS.has(pair)) {
        score += 15;
        tags.push('化进神');
        moveAnalysis = `动而${row.mainBranch}化${row.changedBranch}为「化进神」，气势节节攀升、越走越顺。`;
      } else if (TUI_SHEN_PAIRS.has(pair)) {
        score -= 14;
        tags.push('化退神');
        moveAnalysis = `动而${row.mainBranch}化${row.changedBranch}为「化退神」，先热后冷、力量渐减。`;
      } else if (WUXING_GENERATES[row.changedWuXing] === row.mainWuXing) {
        score += 14;
        tags.push('回头生');
        moveAnalysis = `变爻${row.changedBranch}${row.changedWuXing}「回头生」本爻，根基稳固、后劲充足。`;
      } else if (WUXING_OVERCOMES[row.changedWuXing] === row.mainWuXing) {
        score -= 16;
        tags.push('回头克');
        moveAnalysis = `变爻${row.changedBranch}${row.changedWuXing}「回头克」本爻，事易生变或自招阻滞，宜防反复。`;
      } else if (row.changedWuXing === row.mainWuXing) {
        score += 6;
        tags.push('化比扶');
        moveAnalysis = `动化同五行比扶，声势相助、方向延续。`;
      } else {
        moveAnalysis = `动化${row.changedLiuQin}${row.changedBranch}${row.changedWuXing}，事态由此转折展开。`;
      }
      if (result.xunKong.includes(row.changedBranch)) {
        tags.push('化空');
        moveAnalysis += '（且变爻落空，前期易虚浮，出空方实）';
      }
    }

    const clamped = Math.max(12, Math.min(98, Math.round(score)));
    const level: YaoAnalysis['level'] =
      clamped >= 80
        ? '极旺'
        : clamped >= 64
          ? '旺相'
          : clamped >= 46
            ? '平和'
            : clamped >= 32
              ? '休囚'
              : '受克';

    let roleTag: YaoAnalysis['roleTag'] = '';
    if (row.shiYing === '世') roleTag = '世爻';
    if (row.mainLiuQin === yongShenQin) roleTag = '用神';
    else if (row.mainLiuQin === relRoles.yuan) roleTag = '原神';
    else if (row.mainLiuQin === relRoles.ji) roleTag = '忌神';
    else if (row.mainLiuQin === relRoles.chou) roleTag = '仇神';

    return {
      index: row.index,
      label: YAO_LABELS[row.index],
      score: clamped,
      level,
      tags,
      monthRelation,
      dayRelation,
      moveAnalysis,
      liuShenMeaning: `${row.liuShenFull}临爻：${LIU_SHEN_MEANING[row.liuShenFull]}`,
      roleTag,
    };
  });

  // 特殊卦格识别
  const specialPattern: string[] = [];
  if (isSixClashHex(result.rows)) {
    specialPattern.push('六冲卦（主变动迅疾、聚散分明，谋近事易快、谋长久需防散）');
  }
  if (isSixHarmonyHex(result.rows)) {
    specialPattern.push('六合卦（主和谐绵长、易得人缘合作，利长远规划与姻缘）');
  }
  if (result.mainHex.rank === '游魂') {
    specialPattern.push('游魂卦（主思绪飘忽、出行变动或心意未定，宜定心落地）');
  }
  if (result.mainHex.rank === '归魂') {
    specialPattern.push('归魂卦（主回归本位、尘埃落定、拘守故土，不利远行冒进）');
  }
  if (!result.hasMoving) {
    specialPattern.push('六爻安静（事态平稳循旧，暂无突发剧变，重看月日生克）');
  }

  // 查找用神所在爻（或伏神）
  const yongRows = result.rows.filter((r) => r.mainLiuQin === yongShenQin);
  const fuYongRow = result.rows.find((r) => r.fuShen?.liuQin === yongShenQin);
  const shiAnalysis = yaoAnalyses[result.mainHex.shiIndex];
  const yingAnalysis = yaoAnalyses[result.mainHex.yingIndex];

  let yongScore = shiAnalysis.score;
  let yongShenLabel = `${yongShenQin}（${topic.label}用神）`;
  let yongShenStatus = '';

  if (yongRows.length > 0) {
    const primaryYong = yongRows.reduce((best, cur) =>
      yaoAnalyses[cur.index].score > yaoAnalyses[best.index].score ? cur : best,
    );
    const ya = yaoAnalyses[primaryYong.index];
    yongScore = Math.round(ya.score * 0.65 + shiAnalysis.score * 0.35);
    yongShenLabel = `${YAO_LABELS[primaryYong.index]} ${primaryYong.mainLiuQin}${primaryYong.mainBranch}${primaryYong.mainWuXing}`;
    yongShenStatus = `用神显于${YAO_LABELS[primaryYong.index]}，能量「${ya.level}（${ya.score}分）」，${ya.monthRelation}，${ya.dayRelation}。${ya.moveAnalysis}`;
  } else if (fuYongRow?.fuShen) {
    yongScore = Math.max(30, Math.round(shiAnalysis.score * 0.72));
    yongShenLabel = `伏神 ${fuYongRow.fuShen.liuQin}${fuYongRow.fuShen.branch}${fuYongRow.fuShen.wuxing}（伏于${YAO_LABELS[fuYongRow.index]}下）`;
    yongShenStatus = `本卦用神${yongShenQin}不上卦，伏藏于${YAO_LABELS[fuYongRow.index]}（${fuYongRow.mainBranch}${fuYongRow.mainWuXing}）之下。主当前时机尚未完全浮现，须待飞神受冲或用神当值之日方能引拔而出。`;
  } else {
    yongShenStatus = `以世爻${YAO_LABELS[result.mainHex.shiIndex]}为太极核心，当前状态「${shiAnalysis.level}（${shiAnalysis.score}分）」。`;
  }

  // 世应分析
  const shiRow = result.rows[result.mainHex.shiIndex];
  const yingRow = result.rows[result.mainHex.yingIndex];
  let shiYingAnalysis = `世爻（我方）落${YAO_LABELS[shiRow.index]}「${shiRow.mainLiuQin}${shiRow.mainBranch}${shiRow.mainWuXing} · ${shiAnalysis.level}」，应爻（对方/环境）落${YAO_LABELS[yingRow.index]}「${yingRow.mainLiuQin}${yingRow.mainBranch}${yingRow.mainWuXing} · ${yingAnalysis.level}」。`;
  if (WUXING_GENERATES[yingRow.mainWuXing] === shiRow.mainWuXing) {
    shiYingAnalysis += '应爻生世，外部环境与对方倾向于成全我方，推进顺势。';
    yongScore += 6;
  } else if (WUXING_OVERCOMES[yingRow.mainWuXing] === shiRow.mainWuXing) {
    shiYingAnalysis += '应爻克世，外部掣肘或对方态度偏硬，切忌硬碰硬。';
    yongScore -= 6;
  } else if (WUXING_OVERCOMES[shiRow.mainWuXing] === yingRow.mainWuXing) {
    shiYingAnalysis += '世爻克应，我方占主导权但须防沟通生硬、排斥对方。';
  } else if (shiRow.mainWuXing === yingRow.mainWuXing) {
    shiYingAnalysis += '世应比和，彼此诉求相近，合作与沟通成本较低。';
    yongScore += 4;
  }

  // 动爻综合
  const movingRows = result.rows.filter((r) => r.isMoving);
  const movingSummary =
    movingRows.length === 0
      ? '全卦无动爻，为「静卦」，现状将沿既有惯性发展，无剧烈突转。'
      : `本卦共有 ${movingRows.length} 处动爻（${movingRows
          .map((r) => `${YAO_LABELS[r.index]}${r.mainLiuQin}${r.mainBranch}变${r.changedBranch}`)
          .join('、')}），变出「${result.changedHex.name}」卦，标志着事情正处于由「${result.mainHex.shortName}」向「${result.changedHex.shortName}」演化的关键转折期。`;

  // 应期推演
  const timingHints: string[] = [];
  if (yongRows.length > 0) {
    const primaryYong = yongRows[0];
    if (result.xunKong.includes(primaryYong.mainBranch)) {
      timingHints.push(`用神临旬空，出空或逢「${primaryYong.mainBranch}」日/月填实之时可见分晓。`);
    } else if (primaryYong.isMoving) {
      timingHints.push(
        `用神发动，常以「${primaryYong.mainBranch}」或变爻「${primaryYong.changedBranch}」当值、相合之日/月为应期。`,
      );
    } else {
      timingHints.push(
        `用神安静，可留意「${primaryYong.mainBranch}」日/月或冲起用神之「${LIU_CHONG[primaryYong.mainBranch]}」日/月。`,
      );
    }
  } else if (fuYongRow?.fuShen) {
    timingHints.push(
      `用神伏藏，宜待「${fuYongRow.fuShen.branch}」日/月出现或冲开飞神「${LIU_CHONG[fuYongRow.mainBranch]}」之时迎来转机。`,
    );
  }
  const timingHint = timingHints.join(' ') || `重点关注月建与日辰流转至世爻「${shiRow.mainBranch}」当令之时。`;

  // 综合分数与断语标题
  const verdictScore = Math.max(18, Math.min(96, Math.round(yongScore)));
  const verdictTitle =
    verdictScore >= 78
      ? '天时人和 · 顺势可成'
      : verdictScore >= 62
        ? '中平偏吉 · 稳步可图'
        : verdictScore >= 46
          ? '吉凶参半 · 审慎周旋'
          : '阻滞潜藏 · 宜守待时';

  // 趋吉避凶行动建议
  const adviceList: string[] = [];
  if (verdictScore >= 65) {
    adviceList.push(`当前${topic.label}局势向好，可抓住窗口期主动落子，顺势推进关键事项。`);
  } else {
    adviceList.push(`当前${topic.label}仍存掣肘或变数，宜以稳为主、先夯实基本盘，忌情绪化冒进。`);
  }
  if (movingRows.some((r) => r.mainLiuQin === relRoles.ji)) {
    adviceList.push(`卦中忌神（${relRoles.ji}）发动，须重点防范相关消耗、竞争或口舌干扰，提前留好备选方案。`);
  }
  if (movingRows.some((r) => r.mainLiuQin === relRoles.yuan)) {
    adviceList.push(`喜见原神（${relRoles.yuan}）发动生助用神，贵人助力与底层资源正在汇聚，宜善借外力。`);
  }
  adviceList.push(
    `结合《周易》「${result.mainHex.name}」卦义：处事当效法君子观象玩辞之道，顺应时势、知进退存亡而不失其正。`,
  );

  return {
    topic,
    verdictTitle,
    verdictScore,
    specialPattern,
    yongShenLabel,
    yongShenStatus,
    shiYingAnalysis,
    movingSummary,
    timingHint,
    adviceList,
    yaoAnalyses,
  };
}
