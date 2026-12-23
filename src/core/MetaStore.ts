import { TECH_CONFIGS, type TechId } from '../config/meta';

export interface MetaSaveData {
  gold: number;
  bestWave: number;
  clears: number;
  tech: Record<TechId, number>;
  dailyAdDate: string;
  dailyAdCount: number;
}

const STORAGE_KEY = 'tactical_bag_defense_meta_v1';

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function defaultSave(): MetaSaveData {
  return {
    gold: 60,
    bestWave: 0,
    clears: 0,
    tech: {
      wallHp: 0,
      startSilver: 0,
      extraCells: 0,
      globalDamage: 0
    },
    dailyAdDate: todayKey(),
    dailyAdCount: 0
  };
}

class MetaStore {
  private data: MetaSaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): MetaSaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw) as Partial<MetaSaveData>;
      const base = defaultSave();
      return {
        ...base,
        ...parsed,
        tech: {
          ...base.tech,
          ...(parsed.tech ?? {})
        }
      };
    } catch {
      return defaultSave();
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / private mode issues
    }
  }

  get state(): MetaSaveData {
    if (this.data.dailyAdDate !== todayKey()) {
      this.data.dailyAdDate = todayKey();
      this.data.dailyAdCount = 0;
      this.save();
    }
    return this.data;
  }

  addGold(amount: number): void {
    this.data.gold += Math.max(0, Math.round(amount));
    this.save();
  }

  recordRun(waveReached: number, victory: boolean, goldEarned: number): void {
    if (waveReached > this.data.bestWave) {
      this.data.bestWave = waveReached;
    }
    if (victory) {
      this.data.clears += 1;
    }
    this.data.gold += Math.max(0, Math.round(goldEarned));
    this.save();
  }

  upgradeTech(id: TechId): boolean {
    const cfg = TECH_CONFIGS.find((t) => t.id === id);
    if (!cfg) return false;
    const current = this.data.tech[id];
    if (current >= cfg.maxLevel) return false;
    const cost = cfg.getCost(current);
    if (this.data.gold < cost) return false;
    this.data.gold -= cost;
    this.data.tech[id] = current + 1;
    this.save();
    return true;
  }

  canClaimDailySupply(): boolean {
    return this.state.dailyAdCount < 3;
  }

  getDailySupplyAmount(): number {
    return 80 + this.state.bestWave * 15;
  }

  claimDailySupply(): number {
    if (!this.canClaimDailySupply()) return 0;
    const amount = this.getDailySupplyAmount();
    this.data.dailyAdCount += 1;
    this.data.gold += amount;
    this.save();
    return amount;
  }

  getWallMaxHp(): number {
    return 100 + this.data.tech.wallHp * 20;
  }

  getStartSilver(): number {
    return 8 + this.data.tech.startSilver * 2;
  }

  getExtraStartCells(): number {
    return this.data.tech.extraCells;
  }

  getGlobalDamageMult(): number {
    return 1 + this.data.tech.globalDamage * 0.05;
  }
}

export const metaStore = new MetaStore();
