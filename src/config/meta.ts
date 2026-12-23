export type TechId = 'wallHp' | 'startSilver' | 'extraCells' | 'globalDamage';

export interface TechConfig {
  id: TechId;
  name: string;
  desc: string;
  maxLevel: number;
  getCost: (currentLevel: number) => number;
  getEffectLabel: (level: number) => string;
}

export const TECH_CONFIGS: TechConfig[] = [
  {
    id: 'wallHp',
    name: '钢筋防线',
    desc: '每级 +20 初始防线血量',
    maxLevel: 10,
    getCost: (lv) => Math.round(50 * Math.pow(1.35, lv)),
    getEffectLabel: (lv) => `+${lv * 20} HP`
  },
  {
    id: 'startSilver',
    name: '军需补给',
    desc: '每级 +2 开局初始银币',
    maxLevel: 5,
    getCost: (lv) => Math.round(80 * Math.pow(1.5, lv)),
    getEffectLabel: (lv) => `+${lv * 2} 银币`
  },
  {
    id: 'extraCells',
    name: '战术扩容',
    desc: '每级开局额外解锁 +1 个武器箱格子',
    maxLevel: 3,
    getCost: (lv) => [150, 400, 900][lv] ?? 9999,
    getEffectLabel: (lv) => `+${lv} 格`
  },
  {
    id: 'globalDamage',
    name: '全局火力',
    desc: '每级 +5% 全武器基础伤害',
    maxLevel: 20,
    getCost: (lv) => Math.round(60 * Math.pow(1.3, lv)),
    getEffectLabel: (lv) => `+${lv * 5}% 伤害`
  }
];
