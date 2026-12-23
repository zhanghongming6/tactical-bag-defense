import {
  ITEMS,
  LEVEL_COLORS,
  type ItemId
} from '../config/items';
import {
  GRID_COLS,
  GRID_ROWS,
  getItemCells,
  getItemSize,
  type BagGrid,
  type PlacedItem
} from '../core/BagGrid';
import { CANVAS_W } from '../core/CombatEngine';
import { assetLoader } from '../services/AssetLoader';

export const BAG_CELL = 50;
export const BAG_GAP = 4;
export const BAG_STEP = BAG_CELL + BAG_GAP;
export const BAG_W = GRID_COLS * BAG_STEP - BAG_GAP;
export const BAG_H = GRID_ROWS * BAG_STEP - BAG_GAP;
export const BAG_X = Math.round((CANVAS_W - BAG_W) / 2);
export const BAG_Y = 414;

export interface DragState {
  source: 'shop' | 'bag';
  shopIndex?: number;
  bagUid?: string;
  itemId: ItemId;
  level: 1 | 2 | 3 | 4;
  rotated: boolean;
  pointerX: number;
  pointerY: number;
  startX: number;
  startY: number;
  moved: boolean;
  hoverCol: number | null;
  hoverRow: number | null;
}

const RARITY_GRADIENTS: readonly [string, string][] = [
  ['#334155', '#1E293B'],
  ['#0369A1', '#0C4A6E'],
  ['#7E22CE', '#3B0764'],
  ['#D97706', '#78350F']
];

export function screenToGridCell(x: number, y: number): { c: number; r: number } | null {
  const c = Math.floor((x - BAG_X) / BAG_STEP);
  const r = Math.floor((y - BAG_Y) / BAG_STEP);
  if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
  return { c, r };
}

export function getSnapCellForDrag(
  x: number,
  y: number,
  itemId: ItemId,
  rotated: boolean
): { col: number; row: number } | null {
  const { w, h } = getItemSize(itemId, rotated);
  const topLeftX = x - (w * BAG_STEP - BAG_GAP) / 2;
  const topLeftY = y - (h * BAG_STEP - BAG_GAP) / 2;
  const col = Math.round((topLeftX - BAG_X) / BAG_STEP);
  const row = Math.round((topLeftY - BAG_Y) / BAG_STEP);
  if (col < -1 || col > GRID_COLS || row < -1 || row > GRID_ROWS) return null;
  return { col, row };
}

function getItemCenter(item: PlacedItem): { x: number; y: number } {
  const { w, h } = getItemSize(item.itemId, item.rotated);
  return {
    x: BAG_X + item.col * BAG_STEP + (w * BAG_STEP - BAG_GAP) / 2,
    y: BAG_Y + item.row * BAG_STEP + (h * BAG_STEP - BAG_GAP) / 2
  };
}

export function renderBagArea(
  ctx: CanvasRenderingContext2D,
  bag: BagGrid,
  pendingExpands: number,
  drag: DragState | null,
  time: number
): void {
  ctx.save();

  // Heavy gunmetal tactical case container
  const frameX = BAG_X - 14;
  const frameY = BAG_Y - 22;
  const frameW = BAG_W + 28;
  const frameH = BAG_H + 34;

  const caseGrad = ctx.createLinearGradient(frameX, frameY, frameX, frameY + frameH);
  caseGrad.addColorStop(0, '#1E293B');
  caseGrad.addColorStop(0.12, '#131C2B');
  caseGrad.addColorStop(1, '#0B111C');

  roundRect(ctx, frameX, frameY, frameW, frameH, 14);
  ctx.fillStyle = caseGrad;
  ctx.fill();
  ctx.strokeStyle = pendingExpands > 0 ? '#4ADE80' : '#475569';
  ctx.lineWidth = pendingExpands > 0 ? 2.4 : 2;
  ctx.stroke();

  // Subtle metallic inner bevel
  roundRect(ctx, frameX + 2, frameY + 2, frameW - 4, frameH - 4, 12);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Corner steel rivets
  const rivets: Array<[number, number]> = [
    [frameX + 8, frameY + 8],
    [frameX + frameW - 8, frameY + 8],
    [frameX + 8, frameY + frameH - 8],
    [frameX + frameW - 8, frameY + frameH - 8]
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(rx + 0.6, ry + 0.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Case header label
  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`军火箱 · ${bag.getUnlockedCount()}/30 格`, BAG_X + 2, BAG_Y - 11);

  if (pendingExpands > 0) {
    ctx.fillStyle = '#4ADE80';
    ctx.textAlign = 'right';
    ctx.fillText(`点击绿框扩容 (剩 ${pendingExpands} 格)`, BAG_X + BAG_W - 2, BAG_Y - 11);
  } else {
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.fillText('轻点旋转 · 重叠升星 · 紧贴连携', BAG_X + BAG_W - 2, BAG_Y - 11);
  }

  const expandableSet = new Set(
    pendingExpands > 0 ? bag.getExpandableCells().map((c) => `${c.c},${c.r}`) : []
  );

  // Recessed armored grid slots
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cx = BAG_X + c * BAG_STEP;
      const cy = BAG_Y + r * BAG_STEP;
      const unlocked = bag.unlocked[r][c];
      const isExp = expandableSet.has(`${c},${r}`);

      roundRect(ctx, cx, cy, BAG_CELL, BAG_CELL, 8);
      if (unlocked) {
        const slotGrad = ctx.createLinearGradient(cx, cy, cx, cy + BAG_CELL);
        slotGrad.addColorStop(0, '#0F172A');
        slotGrad.addColorStop(1, '#1A2639');
        ctx.fillStyle = slotGrad;
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Subtle inner corner crosshairs
        ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.fillRect(cx + BAG_CELL / 2 - 3, cy + BAG_CELL / 2 - 0.5, 6, 1);
        ctx.fillRect(cx + BAG_CELL / 2 - 0.5, cy + BAG_CELL / 2 - 3, 1, 6);
      } else if (isExp) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 5.5);
        ctx.fillStyle = `rgba(34, 197, 94, ${0.15 + pulse * 0.18})`;
        ctx.fill();
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = `rgba(74, 222, 128, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#86EFAC';
        ctx.font = '900 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', cx + BAG_CELL / 2, cy + BAG_CELL / 2);
      } else {
        ctx.fillStyle = 'rgba(7, 11, 19, 0.55)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // Drag placement highlight
  if (drag && drag.moved && drag.hoverCol !== null && drag.hoverRow !== null) {
    const check = bag.canPlace(
      drag.itemId,
      drag.level,
      drag.hoverCol,
      drag.hoverRow,
      drag.rotated,
      drag.bagUid
    );
    const { w, h } = getItemSize(drag.itemId, drag.rotated);
    const cells = getItemCells(drag.hoverCol, drag.hoverRow, w, h);

    for (const cell of cells) {
      if (cell.c < 0 || cell.c >= GRID_COLS || cell.r < 0 || cell.r >= GRID_ROWS) continue;
      const cx = BAG_X + cell.c * BAG_STEP;
      const cy = BAG_Y + cell.r * BAG_STEP;
      roundRect(ctx, cx, cy, BAG_CELL, BAG_CELL, 8);
      if (check.mergeTarget) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.42)';
        ctx.strokeStyle = '#FDE047';
      } else if (check.ok) {
        ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
        ctx.strokeStyle = '#4ADE80';
      } else {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.32)';
        ctx.strokeStyle = '#F87171';
      }
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  // Placed items
  for (const item of bag.items) {
    if (drag && drag.moved && drag.bagUid === item.uid) continue;
    drawPlacedItem(ctx, item, bag, time);
  }

  // Synergy energy beams
  for (const link of bag.links) {
    const from = bag.items.find((i) => i.uid === link.fromUid);
    const to = bag.items.find((i) => i.uid === link.toUid);
    if (!from || !to) continue;
    if (drag && drag.moved && (drag.bagUid === from.uid || drag.bagUid === to.uid)) continue;
    const p1 = getItemCenter(from);
    const p2 = getItemCenter(to);
    drawSynergyBeam(ctx, p1.x, p1.y, p2.x, p2.y, link.color, time);
  }

  // Drag preview beams + floating dragged item
  if (drag && drag.moved) {
    if (drag.hoverCol !== null && drag.hoverRow !== null) {
      const previews = bag.previewSynergies(
        drag.itemId,
        drag.hoverCol,
        drag.hoverRow,
        drag.rotated,
        drag.bagUid
      );
      const { w, h } = getItemSize(drag.itemId, drag.rotated);
      const gx = BAG_X + drag.hoverCol * BAG_STEP + (w * BAG_STEP - BAG_GAP) / 2;
      const gy = BAG_Y + drag.hoverRow * BAG_STEP + (h * BAG_STEP - BAG_GAP) / 2;
      for (const p of previews) {
        const target = bag.items.find((i) => i.uid === p.targetUid);
        if (!target) continue;
        const tp = getItemCenter(target);
        drawSynergyBeam(ctx, gx, gy, tp.x, tp.y, p.color, time * 1.6);
      }
    }

    const { w, h } = getItemSize(drag.itemId, drag.rotated);
    const pw = w * BAG_STEP - BAG_GAP;
    const ph = h * BAG_STEP - BAG_GAP;
    drawItemCard(
      ctx,
      drag.pointerX - pw / 2,
      drag.pointerY - ph / 2,
      pw,
      ph,
      drag.itemId,
      drag.level,
      drag.rotated,
      0,
      time,
      0.95
    );
  }

  ctx.restore();
}

function drawPlacedItem(
  ctx: CanvasRenderingContext2D,
  item: PlacedItem,
  bag: BagGrid,
  time: number
): void {
  const { w, h } = getItemSize(item.itemId, item.rotated);
  const pw = w * BAG_STEP - BAG_GAP;
  const ph = h * BAG_STEP - BAG_GAP;
  const x = BAG_X + item.col * BAG_STEP;
  const y = BAG_Y + item.row * BAG_STEP + item.recoil * 3.5;

  const scale = 1 + item.mergePop * 0.24;
  const stats = bag.weaponStats.get(item.uid);

  ctx.save();
  if (scale !== 1) {
    ctx.translate(x + pw / 2, y + ph / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + pw / 2), -(y + ph / 2));
  }

  drawItemCard(ctx, x, y, pw, ph, item.itemId, item.level, item.rotated, stats?.buffCount ?? 0, time, 1);
  ctx.restore();
}

export function drawItemCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  itemId: ItemId,
  level: 1 | 2 | 3 | 4,
  rotated: boolean,
  buffCount: number,
  time: number,
  alpha: number
): void {
  const def = ITEMS[itemId];
  const borderCol = LEVEL_COLORS[level - 1];
  const [gTop, gBot] = RARITY_GRADIENTS[level - 1];

  ctx.save();
  ctx.globalAlpha = alpha;

  // Metallic rarity card body
  const cardGrad = ctx.createLinearGradient(x, y, x, y + h);
  cardGrad.addColorStop(0, gTop);
  cardGrad.addColorStop(1, gBot);

  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = cardGrad;
  ctx.fill();

  // Top glossy specular highlight bar
  ctx.save();
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 8);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, w, Math.min(18, h * 0.32));

  // Lv4 animated golden sheen sweep
  if (level === 4) {
    const sweep = ((time * 120) % (w + h + 60)) - 30;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x + sweep - 20, y);
    ctx.lineTo(x + sweep - 50, y + h);
    ctx.stroke();
  }
  ctx.restore();

  // Outer rarity border
  roundRect(ctx, x, y, w, h, 9);
  if (level >= 3) {
    ctx.shadowColor = borderCol;
    ctx.shadowBlur = level === 4 ? 12 : 6;
  }
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = level >= 3 ? 2.2 : 1.6;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Draw painted Nano Banana transparent sprite
  const sprite = assetLoader.getItemSprite(itemId);
  if (sprite) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2 - 2);
    if (rotated) ctx.rotate(Math.PI / 2);
    const boxW = (rotated ? h : w) - 10;
    const boxH = (rotated ? w : h) - 16;
    const scale = Math.min(boxW / sprite.width, boxH / sprite.height);
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.drawImage(sprite, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.fillStyle = def.color;
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.shortName, x + w / 2, y + h / 2);
  }

  // Star level pill top-left
  ctx.fillStyle = 'rgba(11, 15, 23, 0.78)';
  roundRect(ctx, x + 3, y + 3, 24, 13, 4);
  ctx.fill();
  ctx.fillStyle = borderCol;
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Lv${level}`, x + 15, y + 9.5);

  // Buff indicator badge top-right
  if (buffCount > 0) {
    ctx.fillStyle = 'rgba(8, 51, 68, 0.88)';
    roundRect(ctx, x + w - 25, y + 3, 22, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#22D3EE';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⚡${buffCount}`, x + w - 14, y + 9.5);
  }

  // Crisp outlined short name bottom-center
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(8, 12, 20, 0.92)';
  ctx.strokeText(def.shortName, x + w / 2, y + h - 2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(def.shortName, x + w / 2, y + h - 2);

  ctx.restore();
}

function drawSynergyBeam(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  time: number
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -time * 48;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x1, y1, 3.2, 0, Math.PI * 2);
  ctx.arc(x2, y2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
