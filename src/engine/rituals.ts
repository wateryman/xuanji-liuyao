export interface TabooItem {
  title: string;
  subtitle: string;
  detail: string;
}

export const SIX_TABOOS: TabooItem[] = [
  {
    title: '无事不占',
    subtitle: '无惑不卜',
    detail: '心中无真实困惑与抉择，切忌闲极无聊或出于猎奇随手起卦。',
  },
  {
    title: '不诚不占',
    subtitle: '卦不戏试',
    detail: '须怀敬畏虔诚之心，切忌抱戏谑、试探、考核之心起卦。',
  },
  {
    title: '怒醉不占',
    subtitle: '心乱不卜',
    detail: '盛怒、大悲、惊惶或醉酒之时，意念难聚，宜待心静再问。',
  },
  {
    title: '重问不占',
    subtitle: '再三则渎',
    detail: '一事一占，初卦为准。忌因不合心意而反复重占。',
  },
  {
    title: '不义不占',
    subtitle: '正道为本',
    detail: '凡损人利己、谋求不义或赌博投机之事，皆不可问卦。',
  },
  {
    title: '非己不占',
    subtitle: '已知不卜',
    detail: '与己无关之隐私，或已知结局故意试测之事，皆不宜占。',
  },
];

/**
 * 古法请卦祝词（参《卜筮正宗》《增删卜易》），嵌入所问之事
 */
export function buildPrayer(matter: string): string[] {
  const m = matter.trim();
  return [
    '天何言哉，叩之即应；',
    '神之灵矣，感而遂通。',
    m ? `今有弟子，为「${m}」一事，` : '今有弟子，有事关心，',
    '不知休咎，罔释厥疑。',
    '惟神惟灵，若可若否，',
    '望垂昭报。',
  ];
}

export const QUESTION_EXAMPLES = [
  '今冬调岗新部门，前景如何？',
  '与某君合伙开店，是否可行？',
  '此番面试，能否顺利录取？',
  '所失之物，能否寻回？',
  '家母近日抱恙，何时可愈？',
  '明年春天考研，能否上岸？',
];
