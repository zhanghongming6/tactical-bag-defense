export type ItemCategory = 'weapon' | 'accessory';
export type WeaponId = 'pistol' | 'shotgun' | 'sniper' | 'gatling' | 'grenade';
export type AccessoryId = 'battery' | 'magazine' | 'scope' | 'fuel';
export type ItemId = WeaponId | AccessoryId;
export type SynergyType = 'speed' | 'projectiles' | 'crit' | 'burn';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortName: string;
  category: ItemCategory;
  width: number;
  height: number;
  cost: number;
  color: string;
  accent: string;
  desc: string;
  // Weapon stats (Lv1 base)
  cooldown?: number;
  damage?: number;
  projectiles?: number;
  critRate?: number;
  knockback?: number;
  pierce?: number;
  aoeRadius?: number;
  lv3Note?: string;
  lv4Note?: string;
  // Accessory stats
  synergyType?: SynergyType;
  synergyValues?: [number, number, number, number];
}

export const LEVEL_MULT: readonly [number, number, number, number] = [1, 1.9, 3.6, 6.8];
export const LEVEL_COLORS: readonly [string, string, string, string] = [
  '#94A3B8',
  '#38BDF8',
  '#C084FC',
  '#FBBF24'
];
export const LEVEL_BG: readonly [string, string, string, string] = [
  'rgba(30, 41, 59, 0.92)',
  'rgba(12, 74, 110, 0.88)',
  'rgba(88, 28, 135, 0.88)',
  'rgba(120, 53, 15, 0.92)'
];
export const SYNERGY_COLORS: Record<SynergyType, string> = {
  speed: '#22D3EE',
  projectiles: '#FB923C',
  crit: '#F472B6',
  burn: '#F87171'
};

export const ITEMS: Record<ItemId, ItemDef> = {
  pistol: {
    id: 'pistol',
    name: '战术手枪',
    shortName: '手枪',
    category: 'weapon',
    width: 1,
    height: 1,
    cost: 3,
    color: '#CBD5E1',
    accent: '#38BDF8',
    desc: '自动锁定最近目标，1×1 万金油填缝神器',
    cooldown: 0.9,
    damage: 18,
    projectiles: 1,
    critRate: 0.05,
    knockback: 3,
    pierce: 0,
    lv3Note: '二连点射',
    lv4Note: '三连点射+跳弹'
  },
  shotgun: {
    id: 'shotgun',
    name: '防暴霰弹枪',
    shortName: '霰弹',
    category: 'weapon',
    width: 1,
    height: 2,
    cost: 5,
    color: '#F59E0B',
    accent: '#FDE68A',
    desc: '扇形多发散射并击退尸潮，专克疾跑者',
    cooldown: 1.5,
    damage: 12,
    projectiles: 4,
    critRate: 0.05,
    knockback: 18,
    pierce: 0,
    lv3Note: '弹丸穿透+1',
    lv4Note: '龙息灼烧弹'
  },
  sniper: {
    id: 'sniper',
    name: '反器材狙击',
    shortName: '狙击',
    category: 'weapon',
    width: 1,
    height: 3,
    cost: 7,
    color: '#60A5FA',
    accent: '#BAE6FD',
    desc: '锁定最高血量目标，直线穿透 3 人，高暴击',
    cooldown: 2.1,
    damage: 65,
    projectiles: 1,
    critRate: 0.2,
    knockback: 8,
    pierce: 2,
    lv3Note: '击杀触发冲击波',
    lv4Note: '轨道电磁贯穿炮'
  },
  gatling: {
    id: 'gatling',
    name: '火神加特林',
    shortName: '加特林',
    category: 'weapon',
    width: 2,
    height: 2,
    cost: 9,
    color: '#EF4444',
    accent: '#FCA5A5',
    desc: '极高频扫射弹幕，配合电池与燃烧罐毁天灭地',
    cooldown: 0.28,
    damage: 11,
    projectiles: 1,
    critRate: 0.05,
    knockback: 2,
    pierce: 0,
    lv3Note: '双联管齐射',
    lv4Note: '过热狂暴+35%射速'
  },
  grenade: {
    id: 'grenade',
    name: '高爆手雷',
    shortName: '手雷',
    category: 'weapon',
    width: 1,
    height: 1,
    cost: 5,
    color: '#4ADE80',
    accent: '#BBF7D0',
    desc: '抛投至尸群密集处范围轰炸，附带短暂击退',
    cooldown: 2.4,
    damage: 42,
    projectiles: 1,
    critRate: 0.05,
    knockback: 22,
    aoeRadius: 68,
    lv3Note: '爆炸+35%且分裂2子雷',
    lv4Note: '温压集束分裂4子雷'
  },
  battery: {
    id: 'battery',
    name: '高能电池',
    shortName: '电池',
    category: 'accessory',
    width: 1,
    height: 1,
    cost: 4,
    color: '#22D3EE',
    accent: '#A5F3FC',
    desc: '上下左右相邻武器攻速 +25%/45%/75%/120%',
    synergyType: 'speed',
    synergyValues: [0.25, 0.45, 0.75, 1.2]
  },
  magazine: {
    id: 'magazine',
    name: '扩容弹匣',
    shortName: '弹匣',
    category: 'accessory',
    width: 1,
    height: 2,
    cost: 6,
    color: '#FB923C',
    accent: '#FED7AA',
    desc: '相邻武器每次攻击额外弹丸/连发 +1/2/3/5',
    synergyType: 'projectiles',
    synergyValues: [1, 2, 3, 5]
  },
  scope: {
    id: 'scope',
    name: '全息瞄准镜',
    shortName: '瞄具',
    category: 'accessory',
    width: 1,
    height: 1,
    cost: 4,
    color: '#F472B6',
    accent: '#FBCFE8',
    desc: '相邻武器暴击率 +20%/35%/55%/85%（溢出转爆伤）',
    synergyType: 'crit',
    synergyValues: [0.2, 0.35, 0.55, 0.85]
  },
  fuel: {
    id: 'fuel',
    name: '高危燃烧罐',
    shortName: '燃烧罐',
    category: 'accessory',
    width: 1,
    height: 1,
    cost: 5,
    color: '#F87171',
    accent: '#FECACA',
    desc: '相邻武器附魔灼烧 DoT（Lv3+ 击杀殉爆）',
    synergyType: 'burn',
    synergyValues: [0.35, 0.6, 0.95, 1.4]
  }
};

export const ALL_ITEM_IDS = Object.keys(ITEMS) as ItemId[];

export function getShopWeights(wave: number): Record<ItemId, number> {
  if (wave <= 2) {
    return {
      pistol: 30,
      shotgun: 24,
      grenade: 18,
      battery: 20,
      scope: 8,
      sniper: 0,
      gatling: 0,
      magazine: 0,
      fuel: 0
    };
  }
  if (wave <= 5) {
    return {
      pistol: 16,
      shotgun: 16,
      sniper: 14,
      gatling: 10,
      grenade: 14,
      battery: 12,
      magazine: 9,
      scope: 9,
      fuel: 10
    };
  }
  return {
    pistol: 10,
    shotgun: 13,
    sniper: 15,
    gatling: 14,
    grenade: 13,
    battery: 12,
    magazine: 12,
    scope: 10,
    fuel: 12
  };
}

export function getItemSellValue(id: ItemId, level: number): number {
  const baseCost = ITEMS[id].cost;
  const totalCost = baseCost * Math.pow(2, level - 1);
  return Math.max(1, Math.round(totalCost * 0.6));
}
