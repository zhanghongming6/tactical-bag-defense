import {
  ALL_ITEM_IDS,
  ITEMS,
  getItemSellValue,
  getShopWeights,
  type ItemId
} from '../config/items';
import { WAVES, type WaveConfig } from '../config/waves';
import { adService } from '../services/AdService';
import { soundFX } from '../services/SoundFX';
import { BagGrid, nextUid, type ChipBonuses } from './BagGrid';
import { CombatEngine, CANVAS_W, WALL_Y } from './CombatEngine';
import { metaStore } from './MetaStore';

export type GamePhase = 'home' | 'prep' | 'combat' | 'reward' | 'revive' | 'victory' | 'gameover';

export interface ShopSlot {
  uid: string;
  itemId: ItemId;
  level: 1 | 2;
  cost: number;
  sold: boolean;
}

export interface WaveRewardOption {
  id: string;
  title: string;
  desc: string;
  badge: string;
  apply: () => void;
}

export class GameSession {
  public phase: GamePhase = 'home';
  public waveIndex = 0;
  public silver = 8;
  public wallHp = 100;
  public wallMaxHp = 100;
  public goldEarned = 0;
  public doubleGoldClaimed = false;
  public speedMult: 1 | 2 = 1;
  public pendingExpands = 0;

  public shopSlots: ShopSlot[] = [];
  public shopRefreshCost = 2;
  public adRefreshUsedThisWave = 0;
  public adExpandUsedRun = 0;
  public adClaimAllUsedRun = 0;
  public adReviveUsedRun = 0;

  public chips: ChipBonuses = { damageMult: 1, speedBonus: 0, critBonus: 0 };
  public rewardOptions: WaveRewardOption[] = [];
  public bannerMessage = '';
  public bannerTimer = 0;

  public bag: BagGrid;
  public combat: CombatEngine;
  private onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
    this.bag = new BagGrid(metaStore.getExtraStartCells());
    this.combat = new CombatEngine({
      onWallDamaged: (dmg) => this.handleWallDamaged(dmg),
      onEnemyKilled: (enemy) => {
        this.goldEarned += enemy.goldValue;
        if (enemy.elite) {
          this.showBanner('击败精英！空投 1 件 Lv2 免费军火！');
          this.injectFreeEliteDrop();
        }
      },
      onWaveCleared: () => this.handleWaveCleared()
    });
  }

  get currentWave(): WaveConfig {
    return WAVES[Math.min(this.waveIndex, WAVES.length - 1)];
  }

  notify(): void {
    this.bag.recomputeSynergies(metaStore.getGlobalDamageMult(), this.chips);
    this.onChange();
  }

  showBanner(msg: string, duration = 2.4): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  startNewRun(): void {
    soundFX.click();
    this.waveIndex = 0;
    this.wallMaxHp = metaStore.getWallMaxHp();
    this.wallHp = this.wallMaxHp;
    this.silver = metaStore.getStartSilver();
    this.goldEarned = 0;
    this.doubleGoldClaimed = false;
    this.pendingExpands = 0;
    this.adRefreshUsedThisWave = 0;
    this.adExpandUsedRun = 0;
    this.adClaimAllUsedRun = 0;
    this.adReviveUsedRun = 0;
    this.chips = { damageMult: 1, speedBonus: 0, critBonus: 0 };

    this.bag.reset(metaStore.getExtraStartCells());
    this.bag.placeNew('pistol', 1, 2, 2, false);
    this.combat.reset();
    this.phase = 'prep';
    this.rollShop(true);
    this.showBanner('拖动下方军火进箱，准备迎接第 1 波尸潮！', 3.0);
    this.notify();
  }

  returnHome(): void {
    soundFX.click();
    this.combat.reset();
    this.phase = 'home';
    this.notify();
  }

  toggleSpeed(): void {
    soundFX.click();
    this.speedMult = this.speedMult === 1 ? 2 : 1;
    this.notify();
  }

  startCombat(): void {
    if (this.phase !== 'prep') return;
    if (!this.bag.items.some((it) => ITEMS[it.itemId].category === 'weapon')) {
      soundFX.error();
      this.showBanner('武器箱里至少要放 1 把武器才能开战！');
      this.notify();
      return;
    }
    soundFX.click();
    this.pendingExpands = 0;
    this.phase = 'combat';
    this.bag.recomputeSynergies(metaStore.getGlobalDamageMult(), this.chips);
    this.combat.startWave(this.currentWave, this.bag);
    this.showBanner(this.currentWave.title, 2.2);
    this.notify();
  }

  private handleWallDamaged(dmg: number): void {
    if (this.phase !== 'combat') return;
    this.wallHp = Math.max(0, this.wallHp - dmg);
    if (this.wallHp <= 0) {
      this.combat.running = false;
      if (this.adReviveUsedRun < 1) {
        this.phase = 'revive';
      } else {
        this.finishRun(false);
      }
      this.notify();
    }
  }

  private handleWaveCleared(): void {
    const wave = this.currentWave;
    this.silver += wave.rewardSilver;
    this.goldEarned += 10 + wave.wave * 3;

    if (this.waveIndex >= WAVES.length - 1) {
      this.finishRun(true);
      return;
    }

    this.rewardOptions = this.buildWaveRewards();
    this.phase = 'reward';
    this.notify();
  }

  private finishRun(victory: boolean): void {
    this.combat.running = false;
    this.phase = victory ? 'victory' : 'gameover';
    if (victory) {
      this.goldEarned += 60;
      soundFX.victory();
    } else {
      soundFX.gameover();
    }
    metaStore.recordRun(this.waveIndex + (victory ? 1 : 0), victory, this.goldEarned);
    this.notify();
  }

  private buildWaveRewards(): WaveRewardOption[] {
    const canExpand = this.bag.getExpandableCells().length > 0;
    const pool: WaveRewardOption[] = [];

    if (canExpand) {
      pool.push({
        id: 'expand_2',
        title: '武器箱扩容 +2 格',
        desc: '点击武器箱外围绿色虚线格，永久拓宽战备空间',
        badge: '空间',
        apply: () => {
          this.pendingExpands += 2;
        }
      });
    }

    pool.push(
      {
        id: 'chip_speed',
        title: '战术芯片 · 过载',
        desc: '本局所有武器基础攻速永久 +12%',
        badge: '攻速',
        apply: () => {
          this.chips.speedBonus += 0.12;
        }
      },
      {
        id: 'chip_dmg',
        title: '战术芯片 · 穿甲弹',
        desc: '本局所有武器伤害永久 +15%',
        badge: '火力',
        apply: () => {
          this.chips.damageMult += 0.15;
        }
      },
      {
        id: 'chip_crit',
        title: '战术芯片 · 弱点锁敌',
        desc: '本局所有武器暴击率永久 +12%',
        badge: '暴击',
        apply: () => {
          this.chips.critBonus += 0.12;
        }
      },
      {
        id: 'airdrop_silver',
        title: '空投军费箱',
        desc: '立即获得 +9 局内银币，狂买合成！',
        badge: '经济',
        apply: () => {
          this.silver += 9;
        }
      },
      {
        id: 'repair_wall',
        title: '紧急抢修防线',
        desc: '立即恢复 40% 防线生命值',
        badge: '续航',
        apply: () => {
          this.wallHp = Math.min(this.wallMaxHp, Math.round(this.wallHp + this.wallMaxHp * 0.4));
        }
      }
    );

    // Always include expand if available + 2 random others
    const picked: WaveRewardOption[] = [];
    if (canExpand) {
      picked.push(pool.shift()!);
    }
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  pickWaveReward(index: number): void {
    if (this.phase !== 'reward') return;
    const opt = this.rewardOptions[index];
    if (!opt) return;
    soundFX.place();
    opt.apply();
    this.advanceToNextPrep();
  }

  async adClaimAllRewards(): Promise<void> {
    if (this.phase !== 'reward' || this.adClaimAllUsedRun >= 2) return;
    const ok = await adService.showRewardedVideo({
      placement: 'claim_all_rewards',
      title: '波间空投 · 全部拿走',
      rewardText: '同时获得全部 3 项波间奖励！'
    });
    if (!ok) return;
    this.adClaimAllUsedRun += 1;
    soundFX.merge(3);
    for (const opt of this.rewardOptions) {
      opt.apply();
    }
    this.advanceToNextPrep();
  }

  private advanceToNextPrep(): void {
    this.waveIndex += 1;
    this.adRefreshUsedThisWave = 0;
    this.phase = 'prep';
    this.rollShop(false);
    if (this.pendingExpands > 0) {
      this.showBanner(`请点击武器箱外围高亮格，解锁 ${this.pendingExpands} 个新格子！`, 3.2);
    } else {
      this.showBanner(`第 ${this.waveIndex + 1} 波整备中：${this.currentWave.subtitle}`, 2.6);
    }
    this.notify();
  }

  rollShop(starterGuaranteed: boolean): void {
    const waveNum = this.waveIndex + 1;
    const weights = getShopWeights(waveNum);
    const totalWeight = ALL_ITEM_IDS.reduce((s, id) => s + weights[id], 0);

    const pickWeighted = (): ItemId => {
      let r = Math.random() * totalWeight;
      for (const id of ALL_ITEM_IDS) {
        r -= weights[id];
        if (r <= 0) return id;
      }
      return 'pistol';
    };

    const slots: ShopSlot[] = [];
    for (let i = 0; i < 3; i++) {
      const itemId =
        starterGuaranteed && i === 0
          ? 'pistol'
          : starterGuaranteed && i === 1
            ? 'battery'
            : pickWeighted();
      const isLv2 = !starterGuaranteed && waveNum >= 6 && Math.random() < 0.16;
      const level: 1 | 2 = isLv2 ? 2 : 1;
      const baseCost = ITEMS[itemId].cost;
      const cost = isLv2 ? Math.round(baseCost * 1.8) : baseCost;
      slots.push({
        uid: nextUid('shop'),
        itemId,
        level,
        cost,
        sold: false
      });
    }
    this.shopSlots = slots;
  }

  private injectFreeEliteDrop(): void {
    const elitePool: ItemId[] = ['shotgun', 'sniper', 'gatling', 'battery', 'magazine', 'fuel'];
    const id = elitePool[Math.floor(Math.random() * elitePool.length)];
    if (this.shopSlots.length > 0) {
      this.shopSlots[0] = {
        uid: nextUid('elite'),
        itemId: id,
        level: 2,
        cost: 0,
        sold: false
      };
    }
  }

  refreshShopWithSilver(): void {
    if (this.phase !== 'prep') return;
    if (this.silver < this.shopRefreshCost) {
      soundFX.error();
      this.showBanner('银币不足！可点击看广告免费刷新');
      this.notify();
      return;
    }
    soundFX.click();
    this.silver -= this.shopRefreshCost;
    this.rollShop(false);
    this.notify();
  }

  async adRefreshShop(): Promise<void> {
    if (this.phase !== 'prep' || this.adRefreshUsedThisWave >= 2) return;
    const ok = await adService.showRewardedVideo({
      placement: 'refresh_shop',
      title: '军火库紧急补货',
      rewardText: '免费刷新商店 + 额外赠送 2 银币'
    });
    if (!ok) return;
    this.adRefreshUsedThisWave += 1;
    this.silver += 2;
    this.rollShop(false);
    soundFX.place();
    this.showBanner('已免费刷新军火库，并获得 +2 银币！');
    this.notify();
  }

  async adEmergencyExpand(): Promise<void> {
    if (this.phase !== 'prep' || this.adExpandUsedRun >= 2) return;
    if (this.bag.getExpandableCells().length === 0) {
      this.showBanner('武器箱已扩满至 30 格！');
      this.notify();
      return;
    }
    const ok = await adService.showRewardedVideo({
      placement: 'emergency_expand',
      title: '紧急扩格空投',
      rewardText: '立即获得 2 块武器箱免费扩格'
    });
    if (!ok) return;
    this.adExpandUsedRun += 1;
    this.pendingExpands += 2;
    soundFX.merge(2);
    this.showBanner('点击武器箱边缘虚线格，解锁 2 个新格子！');
    this.notify();
  }

  async adRevive(): Promise<void> {
    if (this.phase !== 'revive' || this.adReviveUsedRun >= 1) return;
    const ok = await adService.showRewardedVideo({
      placement: 'revive',
      title: '防线紧急支援复活',
      rewardText: '清空全屏普通怪 + 恢复 50% 防线血量'
    });
    if (!ok) return;
    this.adReviveUsedRun += 1;
    this.wallHp = Math.round(this.wallMaxHp * 0.5);
    this.phase = 'combat';
    this.combat.running = true;
    this.combat.reviveClear();
    this.notify();
  }

  declineRevive(): void {
    if (this.phase !== 'revive') return;
    this.finishRun(false);
  }

  async adDoubleGold(): Promise<void> {
    if ((this.phase !== 'victory' && this.phase !== 'gameover') || this.doubleGoldClaimed) return;
    const ok = await adService.showRewardedVideo({
      placement: 'double_gold',
      title: '战利品双倍结算',
      rewardText: `额外再得 +${this.goldEarned} 局外黄金`
    });
    if (!ok) return;
    this.doubleGoldClaimed = true;
    metaStore.addGold(this.goldEarned);
    this.goldEarned *= 2;
    soundFX.merge(4);
    this.notify();
  }

  async adDailySupply(): Promise<void> {
    if (!metaStore.canClaimDailySupply()) return;
    const amt = metaStore.getDailySupplyAmount();
    const ok = await adService.showRewardedVideo({
      placement: 'daily_supply',
      title: '每日军火补给箱',
      rewardText: `立即领取 +${amt} 局外黄金`
    });
    if (!ok) return;
    metaStore.claimDailySupply();
    soundFX.merge(3);
    this.notify();
  }

  buyAndPlaceShopItem(slotIndex: number, col: number, row: number, rotated: boolean): boolean {
    if (this.phase !== 'prep') return false;
    const slot = this.shopSlots[slotIndex];
    if (!slot || slot.sold) return false;
    if (this.silver < slot.cost) {
      soundFX.error();
      this.showBanner('银币不足！');
      this.notify();
      return false;
    }

    const res = this.bag.placeNew(slot.itemId, slot.level, col, row, rotated);
    if (!res) {
      soundFX.error();
      return false;
    }

    this.silver -= slot.cost;
    slot.sold = true;
    if (res.merged) {
      soundFX.merge(res.item.level);
      this.combat.addText(
        CANVAS_W / 2,
        WALL_Y + 30,
        `合成升星！${ITEMS[res.item.itemId].name} Lv.${res.item.level}`,
        '#FBBF24',
        16
      );
    } else {
      soundFX.place();
    }
    this.notify();
    return true;
  }

  sellBagItem(uid: string): boolean {
    if (this.phase !== 'prep') return false;
    const removed = this.bag.removeItem(uid);
    if (!removed) return false;
    const refund = getItemSellValue(removed.itemId, removed.level);
    this.silver += refund;
    soundFX.sell();
    this.showBanner(`已回收 ${ITEMS[removed.itemId].shortName}，返还 +${refund} 银币`);
    this.notify();
    return true;
  }

  tryExpandCell(c: number, r: number): boolean {
    if (this.phase !== 'prep' || this.pendingExpands <= 0) return false;
    if (!this.bag.unlockCell(c, r)) return false;
    this.pendingExpands -= 1;
    soundFX.place();
    this.notify();
    return true;
  }

  update(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerMessage = '';
    }
    const scaledDt = this.phase === 'combat' ? dt * this.speedMult : dt;
    this.combat.update(scaledDt, this.bag);
  }
}
