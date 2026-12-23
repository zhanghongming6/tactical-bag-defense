export type EnemyType = 'walker' | 'runner' | 'tank' | 'spitter' | 'boss';

export interface EnemyConfig {
  type: EnemyType;
  name: string;
  baseHp: number;
  speed: number;
  damage: number;
  radius: number;
  color: string;
  stroke: string;
  goldValue: number;
  isExploder?: boolean;
}

export const ENEMY_CONFIGS: Record<EnemyType, EnemyConfig> = {
  walker: {
    type: 'walker',
    name: '行尸',
    baseHp: 45,
    speed: 26,
    damage: 8,
    radius: 11,
    color: '#4D7C0F',
    stroke: '#A3E635',
    goldValue: 1
  },
  runner: {
    type: 'runner',
    name: '疾跑者',
    baseHp: 32,
    speed: 54,
    damage: 10,
    radius: 9,
    color: '#CA8A04',
    stroke: '#FDE047',
    goldValue: 1
  },
  tank: {
    type: 'tank',
    name: '防爆胖子',
    baseHp: 180,
    speed: 16,
    damage: 20,
    radius: 17,
    color: '#6B21A8',
    stroke: '#D8B4FE',
    goldValue: 3
  },
  spitter: {
    type: 'spitter',
    name: '毒液自爆者',
    baseHp: 70,
    speed: 30,
    damage: 25,
    radius: 12,
    color: '#15803D',
    stroke: '#4ADE80',
    goldValue: 2,
    isExploder: true
  },
  boss: {
    type: 'boss',
    name: '尸王暴君',
    baseHp: 760,
    speed: 12,
    damage: 45,
    radius: 28,
    color: '#991B1B',
    stroke: '#F87171',
    goldValue: 35
  }
};

export interface WaveSpawnGroup {
  type: EnemyType;
  count: number;
  delay: number;
  elite?: boolean;
}

export interface WaveConfig {
  wave: number;
  duration: number;
  hpMult: number;
  rewardSilver: number;
  title: string;
  subtitle: string;
  groups: WaveSpawnGroup[];
}

export const WAVES: WaveConfig[] = [
  {
    wave: 1,
    duration: 18,
    hpMult: 1.0,
    rewardSilver: 10,
    title: '第 1 波 · 尸潮初现',
    subtitle: '拖动武器进箱，同级可合成升星',
    groups: [{ type: 'walker', count: 12, delay: 0.4 }]
  },
  {
    wave: 2,
    duration: 20,
    hpMult: 1.2,
    rewardSilver: 11,
    title: '第 2 波 · 疾跑突袭',
    subtitle: '小心高速疾跑者，霰弹枪可有效击退',
    groups: [
      { type: 'walker', count: 16, delay: 0.2 },
      { type: 'runner', count: 4, delay: 4.5 }
    ]
  },
  {
    wave: 3,
    duration: 22,
    hpMult: 1.45,
    rewardSilver: 12,
    title: '第 3 波 · 配件赋能',
    subtitle: '把电池/弹匣贴着武器放，触发连携光束！',
    groups: [
      { type: 'walker', count: 18, delay: 0.2 },
      { type: 'runner', count: 8, delay: 3.0 }
    ]
  },
  {
    wave: 4,
    duration: 24,
    hpMult: 1.75,
    rewardSilver: 13,
    title: '第 4 波 · 重装压境',
    subtitle: '防爆胖子登场，狙击穿透与灼烧是利器',
    groups: [
      { type: 'walker', count: 20, delay: 0.2 },
      { type: 'tank', count: 3, delay: 3.5 },
      { type: 'runner', count: 8, delay: 7.0 }
    ]
  },
  {
    wave: 5,
    duration: 28,
    hpMult: 2.1,
    rewardSilver: 16,
    title: '第 5 波 · 精英突围',
    subtitle: '击败重装精英必掉 Lv2 强力空投！',
    groups: [
      { type: 'walker', count: 22, delay: 0.2 },
      { type: 'runner', count: 10, delay: 2.5 },
      { type: 'tank', count: 1, delay: 6.0, elite: true }
    ]
  },
  {
    wave: 6,
    duration: 25,
    hpMult: 2.5,
    rewardSilver: 14,
    title: '第 6 波 · 毒液危机',
    subtitle: '毒液自爆者撞墙高伤，请远程集火清除',
    groups: [
      { type: 'walker', count: 24, delay: 0.2 },
      { type: 'spitter', count: 6, delay: 3.0 },
      { type: 'runner', count: 10, delay: 6.0 }
    ]
  },
  {
    wave: 7,
    duration: 26,
    hpMult: 3.0,
    rewardSilver: 15,
    title: '第 7 波 · 钢铁洪流',
    subtitle: '冲击 Lv3 质变武器，迎来弹幕爆发期',
    groups: [
      { type: 'tank', count: 6, delay: 1.0 },
      { type: 'walker', count: 28, delay: 0.2 },
      { type: 'spitter', count: 6, delay: 5.0 }
    ]
  },
  {
    wave: 8,
    duration: 28,
    hpMult: 3.6,
    rewardSilver: 16,
    title: '第 8 波 · 狂暴疾跑潮',
    subtitle: '大量疾跑者涌来，霰弹与加特林高光时刻',
    groups: [
      { type: 'runner', count: 26, delay: 0.3 },
      { type: 'tank', count: 6, delay: 3.5 },
      { type: 'spitter', count: 8, delay: 6.0 }
    ]
  },
  {
    wave: 9,
    duration: 30,
    hpMult: 4.2,
    rewardSilver: 18,
    title: '第 9 波 · 黎明前夜',
    subtitle: '决战前最后一次大整备，冲刺 Lv4 终极武器',
    groups: [
      { type: 'tank', count: 10, delay: 0.8 },
      { type: 'spitter', count: 10, delay: 3.0 },
      { type: 'runner', count: 18, delay: 5.0 },
      { type: 'walker', count: 20, delay: 0.2 }
    ]
  },
  {
    wave: 10,
    duration: 35,
    hpMult: 5.0,
    rewardSilver: 30,
    title: '第 10 波 · 尸王降临',
    subtitle: '终极检阅！全火力覆盖击杀尸王暴君',
    groups: [
      { type: 'walker', count: 16, delay: 0.3 },
      { type: 'boss', count: 1, delay: 3.5 },
      { type: 'tank', count: 4, delay: 8.0 },
      { type: 'spitter', count: 6, delay: 12.0 }
    ]
  }
];
