import { YaoValue } from './constants';

/** front = 字面（乾隆通寶），back = 背面（满文） */
export type CoinSide = 'front' | 'back';
export type CoinTriple = [CoinSide, CoinSide, CoinSide];

/**
 * 金钱课判定（少者为主）：
 * 一背两字 → 单 · 少阳(7)
 * 两背一字 → 拆 · 少阴(8)
 * 三背     → 重 · 老阳(9)
 * 三字     → 交 · 老阴(6)
 */
export function coinsToYaoValue(coins: CoinTriple): YaoValue {
  const backCount = coins.filter((c) => c === 'back').length;
  if (backCount === 1) return 7;
  if (backCount === 2) return 8;
  if (backCount === 3) return 9;
  return 6;
}

export function describeCoins(coins: CoinTriple): string {
  const back = coins.filter((c) => c === 'back').length;
  return ['三字', '一背两字', '两背一字', '三背'][back];
}

/** 使用浏览器加密级随机源，模拟铜钱落地的真随机 */
export function secureRandomSide(): CoinSide {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % 2 === 0 ? 'front' : 'back';
  }
  return Math.random() < 0.5 ? 'front' : 'back';
}

export function tossThreeCoins(): CoinTriple {
  return [secureRandomSide(), secureRandomSide(), secureRandomSide()];
}
