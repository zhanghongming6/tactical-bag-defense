import {
  ITEMS,
  LEVEL_MULT,
  SYNERGY_COLORS,
  type ItemId,
  type SynergyType
} from '../config/items';

export const GRID_COLS = 6;
export const GRID_ROWS = 5;

export interface PlacedItem {
  uid: string;
  itemId: ItemId;
  level: 1 | 2 | 3 | 4;
  col: number;
  row: number;
  rotated: boolean;
  recoil: number;
  mergePop: number;
  cooldownLeft: number;
}

export interface SynergyLink {
  fromUid: string;
  toUid: string;
  type: SynergyType;
  color: string;
}

export interface ComputedWeaponStats {
  uid: string;
  itemId: ItemId;
  level: 1 | 2 | 3 | 4;
  damage: number;
  cooldown: number;
  projectiles: number;
  critRate: number;
  critMult: number;
  burnRatio: number;
  burnExplode: boolean;
  knockback: number;
  pierce: number;
  aoeRadius: number;
  buffCount: number;
}

export interface ChipBonuses {
  damageMult: number;
  speedBonus: number;
  critBonus: number;
}

export interface PlaceCheckResult {
  ok: boolean;
  mergeTarget?: PlacedItem;
}

let uidSeq = 1;
export function nextUid(prefix = 'it'): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}`;
}

export function getItemSize(itemId: ItemId, rotated: boolean): { w: number; h: number } {
  const def = ITEMS[itemId];
  return rotated ? { w: def.height, h: def.width } : { w: def.width, h: def.height };
}

export function getItemCells(
  col: number,
  row: number,
  w: number,
  h: number
): Array<{ c: number; r: number }> {
  const cells: Array<{ c: number; r: number }> = [];
  for (let dc = 0; dc < w; dc++) {
    for (let dr = 0; dr < h; dr++) {
      cells.push({ c: col + dc, r: row + dr });
    }
  }
  return cells;
}

export class BagGrid {
  public unlocked: boolean[][] = [];
  public items: PlacedItem[] = [];
  public links: SynergyLink[] = [];
  public weaponStats = new Map<string, ComputedWeaponStats>();

  constructor(extraStartCells = 0) {
    this.reset(extraStartCells);
  }

  reset(extraStartCells = 0): void {
    this.items = [];
    this.links = [];
    this.weaponStats.clear();
    this.unlocked = Array.from({ length: GRID_ROWS }, (_, r) =>
      Array.from({ length: GRID_COLS }, (_, c) => c >= 1 && c <= 3 && r >= 1 && r <= 3)
    );
    // Unlock extra starter cells from meta tech
    const extraOrder: Array<[number, number]> = [
      [4, 2],
      [4, 1],
      [4, 3]
    ];
    for (let i = 0; i < Math.min(extraStartCells, extraOrder.length); i++) {
      const [c, r] = extraOrder[i];
      this.unlocked[r][c] = true;
    }
  }

  isCellUnlocked(c: number, r: number): boolean {
    return c >= 0 && c < GRID_COLS && r >= 0 && r < GRID_ROWS && this.unlocked[r][c];
  }

  getUnlockedCount(): number {
    let n = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (this.unlocked[r][c]) n++;
      }
    }
    return n;
  }

  getExpandableCells(): Array<{ c: number; r: number }> {
    const res: Array<{ c: number; r: number }> = [];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (this.unlocked[r][c]) continue;
        const adj = dirs.some(([dc, dr]) => this.isCellUnlocked(c + dc, r + dr));
        if (adj) res.push({ c, r });
      }
    }
    return res;
  }

  unlockCell(c: number, r: number): boolean {
    if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return false;
    if (this.unlocked[r][c]) return false;
    const expandable = this.getExpandableCells().some((cell) => cell.c === c && cell.r === r);
    if (!expandable) return false;
    this.unlocked[r][c] = true;
    return true;
  }

  getItemAtCell(c: number, r: number, ignoreUid?: string): PlacedItem | undefined {
    for (const item of this.items) {
      if (item.uid === ignoreUid) continue;
      const { w, h } = getItemSize(item.itemId, item.rotated);
      if (c >= item.col && c < item.col + w && r >= item.row && r < item.row + h) {
        return item;
      }
    }
    return undefined;
  }

  canPlace(
    itemId: ItemId,
    level: number,
    col: number,
    row: number,
    rotated: boolean,
    ignoreUid?: string
  ): PlaceCheckResult {
    const { w, h } = getItemSize(itemId, rotated);
    const cells = getItemCells(col, row, w, h);

    // First check if dragging directly onto a matching item for synthesis
    const overlapped = new Map<string, PlacedItem>();
    let allUnlocked = true;

    for (const cell of cells) {
      if (!this.isCellUnlocked(cell.c, cell.r)) {
        allUnlocked = false;
      }
      const existing = this.getItemAtCell(cell.c, cell.r, ignoreUid);
      if (existing) {
        overlapped.set(existing.uid, existing);
      }
    }

    if (overlapped.size === 1) {
      const target = Array.from(overlapped.values())[0];
      if (target.itemId === itemId && target.level === level && target.level < 4) {
        return { ok: true, mergeTarget: target };
      }
    }

    if (!allUnlocked || overlapped.size > 0) {
      return { ok: false };
    }

    return { ok: true };
  }

  placeNew(
    itemId: ItemId,
    level: 1 | 2 | 3 | 4,
    col: number,
    row: number,
    rotated: boolean
  ): { item: PlacedItem; merged: boolean } | null {
    const check = this.canPlace(itemId, level, col, row, rotated);
    if (!check.ok) return null;

    if (check.mergeTarget) {
      check.mergeTarget.level = Math.min(4, check.mergeTarget.level + 1) as 1 | 2 | 3 | 4;
      check.mergeTarget.mergePop = 1;
      return { item: check.mergeTarget, merged: true };
    }

    const placed: PlacedItem = {
      uid: nextUid('bag'),
      itemId,
      level,
      col,
      row,
      rotated,
      recoil: 0,
      mergePop: 0.65,
      cooldownLeft: 0.15
    };
    this.items.push(placed);
    return { item: placed, merged: false };
  }

  moveExisting(
    uid: string,
    col: number,
    row: number,
    rotated: boolean
  ): { item: PlacedItem; merged: boolean } | null {
    const item = this.items.find((it) => it.uid === uid);
    if (!item) return null;

    const check = this.canPlace(item.itemId, item.level, col, row, rotated, uid);
    if (!check.ok) return null;

    if (check.mergeTarget) {
      this.items = this.items.filter((it) => it.uid !== uid);
      check.mergeTarget.level = Math.min(4, check.mergeTarget.level + 1) as 1 | 2 | 3 | 4;
      check.mergeTarget.mergePop = 1;
      return { item: check.mergeTarget, merged: true };
    }

    item.col = col;
    item.row = row;
    item.rotated = rotated;
    return { item, merged: false };
  }

  rotateItem(uid: string): boolean {
    const item = this.items.find((it) => it.uid === uid);
    if (!item) return false;
    const def = ITEMS[item.itemId];
    if (def.width === def.height) return false;

    const nextRot = !item.rotated;
    const nudges: Array<[number, number]> = [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1]
    ];
    for (const [dc, dr] of nudges) {
      const check = this.canPlace(
        item.itemId,
        item.level,
        item.col + dc,
        item.row + dr,
        nextRot,
        uid
      );
      if (check.ok && !check.mergeTarget) {
        item.col += dc;
        item.row += dr;
        item.rotated = nextRot;
        return true;
      }
    }
    return false;
  }

  removeItem(uid: string): PlacedItem | null {
    const idx = this.items.findIndex((it) => it.uid === uid);
    if (idx === -1) return null;
    const [removed] = this.items.splice(idx, 1);
    return removed;
  }

  autoFindSpot(itemId: ItemId, level: number): { col: number; row: number; rotated: boolean } | null {
    for (const rotated of [false, true]) {
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const check = this.canPlace(itemId, level, c, r, rotated);
          if (check.ok) return { col: c, row: r, rotated };
        }
      }
    }
    return null;
  }

  private areItemsAdjacent(a: PlacedItem, b: PlacedItem): boolean {
    const sa = getItemSize(a.itemId, a.rotated);
    const sb = getItemSize(b.itemId, b.rotated);
    const cellsA = getItemCells(a.col, a.row, sa.w, sa.h);
    const cellsB = getItemCells(b.col, b.row, sb.w, sb.h);

    for (const ca of cellsA) {
      for (const cb of cellsB) {
        if (Math.abs(ca.c - cb.c) + Math.abs(ca.r - cb.r) === 1) {
          return true;
        }
      }
    }
    return false;
  }

  previewSynergies(
    itemId: ItemId,
    col: number,
    row: number,
    rotated: boolean,
    ignoreUid?: string
  ): Array<{ targetUid: string; color: string }> {
    const def = ITEMS[itemId];
    const ghost: PlacedItem = {
      uid: '__ghost__',
      itemId,
      level: 1,
      col,
      row,
      rotated,
      recoil: 0,
      mergePop: 0,
      cooldownLeft: 0
    };
    const previews: Array<{ targetUid: string; color: string }> = [];
    for (const other of this.items) {
      if (other.uid === ignoreUid) continue;
      const otherDef = ITEMS[other.itemId];
      if (def.category === 'accessory' && otherDef.category === 'weapon' && def.synergyType) {
        if (this.areItemsAdjacent(ghost, other)) {
          previews.push({ targetUid: other.uid, color: SYNERGY_COLORS[def.synergyType] });
        }
      } else if (def.category === 'weapon' && otherDef.category === 'accessory' && otherDef.synergyType) {
        if (this.areItemsAdjacent(ghost, other)) {
          previews.push({ targetUid: other.uid, color: SYNERGY_COLORS[otherDef.synergyType] });
        }
      }
    }
    return previews;
  }

  recomputeSynergies(globalDamageMult: number, chips: ChipBonuses): void {
    this.links = [];
    this.weaponStats.clear();

    const accessories = this.items.filter((it) => ITEMS[it.itemId].category === 'accessory');
    const weapons = this.items.filter((it) => ITEMS[it.itemId].category === 'weapon');

    for (const w of weapons) {
      const def = ITEMS[w.itemId];
      let speedBonus = chips.speedBonus;
      let extraProj = 0;
      let critBonus = chips.critBonus;
      let burnRatio = 0;
      let burnExplode = false;
      let buffCount = 0;

      for (const acc of accessories) {
        if (!this.areItemsAdjacent(acc, w)) continue;
        const accDef = ITEMS[acc.itemId];
        if (!accDef.synergyType || !accDef.synergyValues) continue;
        const val = accDef.synergyValues[acc.level - 1];
        buffCount += 1;
        this.links.push({
          fromUid: acc.uid,
          toUid: w.uid,
          type: accDef.synergyType,
          color: SYNERGY_COLORS[accDef.synergyType]
        });

        if (accDef.synergyType === 'speed') {
          speedBonus += val;
        } else if (accDef.synergyType === 'projectiles') {
          extraProj += val;
        } else if (accDef.synergyType === 'crit') {
          critBonus += val;
        } else if (accDef.synergyType === 'burn') {
          burnRatio += val;
          if (acc.level >= 3) burnExplode = true;
        }
      }

      // Weapon Lv3/Lv4 innate evolutions
      const levelMult = LEVEL_MULT[w.level - 1];
      let baseCd = def.cooldown ?? 1.0;
      let baseProj = def.projectiles ?? 1;
      let pierce = def.pierce ?? 0;
      let aoeRadius = def.aoeRadius ?? 0;

      if (w.itemId === 'pistol') {
        if (w.level === 3) baseProj += 1;
        if (w.level === 4) baseProj += 2;
      } else if (w.itemId === 'shotgun') {
        if (w.level >= 3) pierce += 1;
        if (w.level === 4) {
          burnRatio = Math.max(burnRatio, 0.55);
          burnExplode = true;
        }
      } else if (w.itemId === 'gatling') {
        if (w.level >= 3) baseProj += 1;
        if (w.level === 4) speedBonus += 0.35;
      } else if (w.itemId === 'grenade') {
        if (w.level >= 3) aoeRadius = Math.round(aoeRadius * 1.35);
      }

      const rawCrit = (def.critRate ?? 0.05) + critBonus;
      const critRate = Math.min(1, rawCrit);
      const critMult = rawCrit > 1 ? 2.0 + (rawCrit - 1) * 1.5 : 2.0;

      const finalCd = Math.max(0.12, baseCd / (1 + speedBonus));
      const finalDamage = (def.damage ?? 10) * levelMult * globalDamageMult * chips.damageMult;

      this.weaponStats.set(w.uid, {
        uid: w.uid,
        itemId: w.itemId,
        level: w.level,
        damage: finalDamage,
        cooldown: finalCd,
        projectiles: baseProj + extraProj,
        critRate,
        critMult,
        burnRatio,
        burnExplode,
        knockback: def.knockback ?? 0,
        pierce,
        aoeRadius,
        buffCount
      });
    }
  }
}
