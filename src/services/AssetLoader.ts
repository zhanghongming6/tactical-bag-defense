import { ALL_ITEM_IDS, type ItemId } from '../config/items';
import type { EnemyType } from '../config/waves';

const ENEMY_TYPES: EnemyType[] = ['walker', 'runner', 'tank', 'spitter', 'boss'];

class AssetLoader {
  private images = new Map<string, HTMLImageElement>();
  private ready = new Set<string>();

  preload(): void {
    this.load('bg:battlefield', './assets/battlefield-bg.jpg');
    this.load('bg:home', './assets/home-hero.jpg');
    this.load('turret', './assets/enemies/turret.png');

    for (const id of ALL_ITEM_IDS) {
      this.load(`item:${id}`, `./assets/items/${id}.png`);
    }
    for (const type of ENEMY_TYPES) {
      this.load(`enemy:${type}`, `./assets/enemies/${type}.png`);
    }
  }

  private load(key: string, src: string): void {
    if (this.images.has(key)) return;
    const img = new Image();
    img.onload = () => {
      this.ready.add(key);
    };
    img.src = src;
    this.images.set(key, img);
  }

  private get(key: string): HTMLImageElement | null {
    if (!this.ready.has(key)) return null;
    return this.images.get(key) ?? null;
  }

  getBattlefieldBg(): HTMLImageElement | null {
    return this.get('bg:battlefield');
  }

  getItemSprite(id: ItemId): HTMLImageElement | null {
    return this.get(`item:${id}`);
  }

  getEnemySprite(type: EnemyType): HTMLImageElement | null {
    return this.get(`enemy:${type}`);
  }

  getTurretSprite(): HTMLImageElement | null {
    return this.get('turret');
  }
}

export const assetLoader = new AssetLoader();
