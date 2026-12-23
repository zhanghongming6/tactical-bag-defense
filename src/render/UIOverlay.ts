import { ITEMS, LEVEL_COLORS } from '../config/items';
import { TECH_CONFIGS } from '../config/meta';
import { WAVES } from '../config/waves';
import type { GameSession } from '../core/GameSession';
import { metaStore } from '../core/MetaStore';
import { soundFX } from '../services/SoundFX';

export interface UIHooks {
  onShopPointerDown: (slotIndex: number, ev: PointerEvent) => void;
}

export class UIOverlay {
  private root: HTMLElement;
  private session: GameSession;
  private hooks: UIHooks;
  public isDraggingBagItem = false;

  constructor(root: HTMLElement, session: GameSession, hooks: UIHooks) {
    this.root = root;
    this.session = session;
    this.hooks = hooks;
  }

  setDraggingBagItem(active: boolean): void {
    if (this.isDraggingBagItem === active) return;
    this.isDraggingBagItem = active;
    const zone = this.root.querySelector('.sell-drop-zone') as HTMLElement | null;
    if (zone) {
      zone.classList.toggle('visible', active);
    }
  }

  render(): void {
    const s = this.session;
    if (s.phase === 'home') {
      this.renderHome();
      return;
    }

    const hpPct = Math.max(0, Math.min(100, Math.round((s.wallHp / s.wallMaxHp) * 100)));
    const waveNum = Math.min(s.waveIndex + 1, WAVES.length);

    let html = `
      <div class="top-hud">
        <div class="hud-pill wave">W${waveNum}<span>/${WAVES.length}</span></div>
        <div class="hud-pill silver">🪙 <strong>${s.silver}</strong></div>
        <div class="hud-hp">
          <div class="hud-hp-fill" style="width:${hpPct}%"></div>
          <span>🛡 ${s.wallHp}/${s.wallMaxHp}</span>
        </div>
        <button class="hud-icon-btn ${s.speedMult === 2 ? 'active' : ''}" data-action="speed">${s.speedMult}x</button>
        <button class="hud-icon-btn" data-action="mute">${soundFX.muted ? '🔇' : '🔊'}</button>
        <button class="hud-icon-btn" data-action="home">⌂</button>
      </div>
    `;

    if (s.bannerMessage) {
      html += `<div class="banner-toast">${s.bannerMessage}</div>`;
    }

    if (s.phase === 'prep') {
      const cardsHtml = s.shopSlots
        .map((slot, idx) => {
          const def = ITEMS[slot.itemId];
          const lvCol = LEVEL_COLORS[slot.level - 1];
          const canAfford = s.silver >= slot.cost;
          if (slot.sold) {
            return `<div class="shop-card sold"><span>已入箱</span></div>`;
          }
          return `
            <div class="shop-card rarity-${slot.level} ${canAfford ? '' : 'locked'}" data-shop-index="${idx}" style="--rc:${lvCol}">
              <div class="shop-card-top">
                <span class="shop-size">${def.width}×${def.height}</span>
                <span class="shop-lv">Lv.${slot.level}</span>
              </div>
              <div class="shop-card-mid">
                <img class="shop-sprite" src="./assets/items/${slot.itemId}.png" alt="${def.shortName}" draggable="false" />
                <div class="shop-meta">
                  <div class="shop-name">${def.shortName}</div>
                  <div class="shop-price">${slot.cost === 0 ? '🎁 免费' : `🪙 ${slot.cost}`}</div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      html += `
        <div class="bottom-panel">
          <div class="sell-drop-zone ${this.isDraggingBagItem ? 'visible' : ''}">
            ♻ 松手回收装备（返还 60% 银币）
          </div>
          <div class="shop-row">${cardsHtml}</div>
          <div class="action-row">
            <button class="btn-sub" data-action="refresh">刷新 ${s.shopRefreshCost}🪙</button>
            <button class="btn-ad" data-action="ad-refresh" ${s.adRefreshUsedThisWave >= 2 ? 'disabled' : ''}>
              📺 免费刷新+2
            </button>
            <button class="btn-ad" data-action="ad-expand" ${s.adExpandUsedRun >= 2 ? 'disabled' : ''}>
              📺 扩格+2
            </button>
            <button class="btn-fight" data-action="fight">⚔ 开战</button>
          </div>
        </div>
      `;
    } else if (s.phase === 'combat') {
      const left = Math.max(0, s.combat.totalWaveSpawns - s.combat.killedCount);
      html += `
        <div class="bottom-panel combat-bar">
          <div class="combat-status">
            <span class="combat-wave-tag">🔥 ${s.currentWave.title}</span>
            <span class="combat-left">剩余尸潮 <strong>${left}</strong></span>
          </div>
          <div class="combat-tip">观察下方连携光束 · 点击右上角可切换 2x 极速清怪</div>
        </div>
      `;
    }

    if (s.phase === 'reward') {
      const optionsHtml = s.rewardOptions
        .map(
          (opt, idx) => `
          <button class="reward-card" data-reward-index="${idx}">
            <span class="reward-badge">${opt.badge}</span>
            <div class="reward-title">${opt.title}</div>
            <div class="reward-desc">${opt.desc}</div>
          </button>
        `
        )
        .join('');
      html += `
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="modal-hazard">WAVE CLEAR · 战备空投</div>
            <div class="modal-title">第 ${waveNum} 波防守成功！</div>
            <div class="modal-sub">军费到账 +${s.currentWave.rewardSilver} 银币，请选择 1 项强化：</div>
            <div class="reward-list">${optionsHtml}</div>
            <button class="btn-ad full" data-action="ad-claim-all" ${s.adClaimAllUsedRun >= 2 ? 'disabled' : ''}>
              📺 看激励广告 · 全部拿走 (剩 ${2 - s.adClaimAllUsedRun} 次)
            </button>
          </div>
        </div>
      `;
    }

    if (s.phase === 'revive') {
      html += `
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="modal-hazard danger">EMERGENCY · 防线告急</div>
            <div class="modal-title danger">防线已被攻破！</div>
            <div class="modal-sub">呼叫紧急空中支援，立即清空普通尸潮并恢复 50% 防线生命继续战斗？</div>
            <button class="btn-ad full" data-action="ad-revive">📺 看广告急救复活 + 清屏</button>
            <button class="btn-ghost full" data-action="decline-revive">放弃复活，直接结算</button>
          </div>
        </div>
      `;
    }

    if (s.phase === 'victory' || s.phase === 'gameover') {
      const isWin = s.phase === 'victory';
      html += `
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="modal-hazard ${isWin ? '' : 'danger'}">${isWin ? 'MISSION ACCOMPLISHED' : 'MISSION FAILED'}</div>
            <div class="modal-title ${isWin ? 'win' : 'danger'}">
              ${isWin ? '🏆 尸王陨落 · 防线守卫成功！' : '💀 防线失守 · 撤退整备'}
            </div>
            <div class="modal-sub">抵达波次：第 ${waveNum} / ${WAVES.length} 波</div>
            <div class="settle-gold">本局获得局外黄金：<strong>+${s.goldEarned} 🪙</strong></div>
            ${
              !s.doubleGoldClaimed
                ? `<button class="btn-ad full" data-action="ad-double">📺 看广告 · 黄金收益双倍 (+${s.goldEarned})</button>`
                : `<div class="claimed-tag">✓ 已领取双倍黄金收益</div>`
            }
            <div class="modal-btn-row">
              <button class="btn-ghost" data-action="home">返回基地升级</button>
              <button class="btn-fight" data-action="restart">再来一局</button>
            </div>
          </div>
        </div>
      `;
    }

    this.root.innerHTML = html;
    this.bindEvents();
  }

  private renderHome(): void {
    const st = metaStore.state;
    const techHtml = TECH_CONFIGS.map((cfg) => {
      const lv = st.tech[cfg.id];
      const maxed = lv >= cfg.maxLevel;
      const cost = cfg.getCost(lv);
      const canBuy = !maxed && st.gold >= cost;
      return `
        <div class="tech-card">
          <div class="tech-info">
            <div class="tech-name">${cfg.name} <span>Lv.${lv}/${cfg.maxLevel}</span></div>
            <div class="tech-desc">${cfg.desc}（当前 ${cfg.getEffectLabel(lv)}）</div>
          </div>
          <button class="tech-btn ${canBuy ? '' : 'disabled'}" data-tech="${cfg.id}" ${canBuy ? '' : 'disabled'}>
            ${maxed ? '已满级' : `${cost} 🪙`}
          </button>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="home-screen">
        <div class="home-header">
          <div class="home-tag">TACTICAL BAG ROGUELIKE</div>
          <h1 class="home-title">末日军火箱</h1>
          <p class="home-subtitle">拼装军火 · 相邻连携 · 合成升星横扫尸潮</p>
          <div class="home-stats">
            <span>🪙 黄金 <strong>${st.gold}</strong></span>
            <span>🚩 最高第 <strong>${st.bestWave}</strong> 波</span>
            <span>🏆 通关 <strong>${st.clears}</strong> 次</span>
          </div>
        </div>

        <div class="tech-panel">
          <div class="tech-panel-head">
            <span>⚙ 基地永久科技</span>
            <button class="btn-ad mini" data-action="ad-daily" ${metaStore.canClaimDailySupply() ? '' : 'disabled'}>
              📺 每日补给 +${metaStore.getDailySupplyAmount()}🪙 (${3 - st.dailyAdCount}/3)
            </button>
          </div>
          ${techHtml}
        </div>

        <button class="btn-fight home-start" data-action="start-run">⚔ 出击防守（10 波挑战）</button>
      </div>
    `;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.root.querySelectorAll<HTMLElement>('[data-action]').forEach((el) => {
      el.addEventListener('click', () => {
        const act = el.dataset.action;
        if (act === 'start-run' || act === 'restart') this.session.startNewRun();
        else if (act === 'home') this.session.returnHome();
        else if (act === 'speed') this.session.toggleSpeed();
        else if (act === 'mute') {
          soundFX.muted = !soundFX.muted;
          this.render();
        } else if (act === 'fight') this.session.startCombat();
        else if (act === 'refresh') this.session.refreshShopWithSilver();
        else if (act === 'ad-refresh') void this.session.adRefreshShop();
        else if (act === 'ad-expand') void this.session.adEmergencyExpand();
        else if (act === 'ad-claim-all') void this.session.adClaimAllRewards();
        else if (act === 'ad-revive') void this.session.adRevive();
        else if (act === 'decline-revive') this.session.declineRevive();
        else if (act === 'ad-double') void this.session.adDoubleGold();
        else if (act === 'ad-daily') void this.session.adDailySupply();
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-tech]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.tech as 'wallHp' | 'startSilver' | 'extraCells' | 'globalDamage';
        if (metaStore.upgradeTech(id)) {
          soundFX.merge(2);
          this.render();
        }
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-reward-index]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.rewardIndex);
        this.session.pickWaveReward(idx);
      });
    });

    this.root.querySelectorAll<HTMLElement>('[data-shop-index]').forEach((el) => {
      el.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        const idx = Number(el.dataset.shopIndex);
        this.hooks.onShopPointerDown(idx, ev);
      });
    });
  }
}
