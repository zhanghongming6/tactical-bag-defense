export type AdPlacement =
  | 'refresh_shop'
  | 'emergency_expand'
  | 'claim_all_rewards'
  | 'revive'
  | 'double_gold'
  | 'daily_supply';

export interface AdRequest {
  placement: AdPlacement;
  title: string;
  rewardText: string;
}

class AdService {
  private active = false;

  /**
   * 统一激励视频抽象层：
   * H5 MVP 使用 1.5s 模拟激励视频弹窗；
   * 上线微信/抖音小游戏时，仅需在此方法内替换为 wx.createRewardedVideoAd 即可。
   */
  showRewardedVideo(req: AdRequest): Promise<boolean> {
    if (this.active) return Promise.resolve(false);
    this.active = true;

    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'ad-modal-backdrop';
      backdrop.innerHTML = `
        <div class="ad-modal">
          <div class="ad-badge">模拟 IAA 激励视频 · ${req.placement}</div>
          <div class="ad-title">${req.title}</div>
          <div class="ad-reward">观看完成即得：<strong>${req.rewardText}</strong></div>
          <div class="ad-progress-track"><div class="ad-progress-bar"></div></div>
          <div class="ad-countdown">正在播放激励广告 (1.5s)...</div>
          <div class="ad-actions">
            <button class="btn-ghost ad-cancel">放弃奖励</button>
            <button class="btn-primary ad-claim" disabled>领取奖励</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

      const bar = backdrop.querySelector('.ad-progress-bar') as HTMLDivElement;
      const countdown = backdrop.querySelector('.ad-countdown') as HTMLDivElement;
      const cancelBtn = backdrop.querySelector('.ad-cancel') as HTMLButtonElement;
      const claimBtn = backdrop.querySelector('.ad-claim') as HTMLButtonElement;

      requestAnimationFrame(() => {
        bar.style.width = '100%';
      });

      const timer = window.setTimeout(() => {
        countdown.textContent = '激励广告已播完，可领取奖励！';
        claimBtn.disabled = false;
      }, 1500);

      const finish = (ok: boolean) => {
        window.clearTimeout(timer);
        backdrop.remove();
        this.active = false;
        resolve(ok);
      };

      cancelBtn.addEventListener('click', () => finish(false));
      claimBtn.addEventListener('click', () => finish(true));
    });
  }
}

export const adService = new AdService();
