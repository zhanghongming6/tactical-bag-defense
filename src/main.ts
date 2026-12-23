import './styles.css';
import { ITEMS } from './config/items';
import { CANVAS_H, CANVAS_W, WALL_Y } from './core/CombatEngine';
import { GameSession } from './core/GameSession';
import {
  getSnapCellForDrag,
  screenToGridCell,
  type DragState
} from './render/BagRenderer';
import { renderFrame } from './render/CanvasRenderer';
import { UIOverlay } from './render/UIOverlay';
import { assetLoader } from './services/AssetLoader';
import { soundFX } from './services/SoundFX';

assetLoader.preload();

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiLayer = document.getElementById('ui-layer') as HTMLElement;
const ctx = canvas.getContext('2d')!;

function setupCanvasDpi(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CANVAS_W * dpr;
  canvas.height = CANVAS_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
setupCanvasDpi();
window.addEventListener('resize', setupCanvasDpi);

function clientToLogical(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((clientY - rect.top) / rect.height) * CANVAS_H
  };
}

let drag: DragState | null = null;
let ui: UIOverlay;

const session = new GameSession(() => {
  ui?.render();
});

ui = new UIOverlay(uiLayer, session, {
  onShopPointerDown: (slotIndex, ev) => {
    if (session.phase !== 'prep') return;
    const slot = session.shopSlots[slotIndex];
    if (!slot || slot.sold) return;
    if (session.silver < slot.cost) {
      soundFX.error();
      session.showBanner('银币不足！可看广告免费刷新并领银币');
      session.notify();
      return;
    }
    const pt = clientToLogical(ev.clientX, ev.clientY);
    drag = {
      source: 'shop',
      shopIndex: slotIndex,
      itemId: slot.itemId,
      level: slot.level,
      rotated: false,
      pointerX: pt.x,
      pointerY: pt.y,
      startX: pt.x,
      startY: pt.y,
      moved: false,
      hoverCol: null,
      hoverRow: null
    };
  }
});

ui.render();

canvas.addEventListener('pointerdown', (ev) => {
  if (session.phase !== 'prep') return;
  const pt = clientToLogical(ev.clientX, ev.clientY);
  const cell = screenToGridCell(pt.x, pt.y);
  if (!cell) return;

  // Check if clicking an expandable cell first
  if (session.pendingExpands > 0 && !session.bag.isCellUnlocked(cell.c, cell.r)) {
    session.tryExpandCell(cell.c, cell.r);
    return;
  }

  const existing = session.bag.getItemAtCell(cell.c, cell.r);
  if (!existing) return;

  drag = {
    source: 'bag',
    bagUid: existing.uid,
    itemId: existing.itemId,
    level: existing.level,
    rotated: existing.rotated,
    pointerX: pt.x,
    pointerY: pt.y,
    startX: pt.x,
    startY: pt.y,
    moved: false,
    hoverCol: existing.col,
    hoverRow: existing.row
  };
});

window.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const pt = clientToLogical(ev.clientX, ev.clientY);
  drag.pointerX = pt.x;
  drag.pointerY = pt.y;

  if (!drag.moved && Math.hypot(pt.x - drag.startX, pt.y - drag.startY) > 7) {
    drag.moved = true;
    if (drag.source === 'bag') {
      ui.setDraggingBagItem(true);
    }
  }

  if (drag.moved) {
    const snap = getSnapCellForDrag(pt.x, pt.y, drag.itemId, drag.rotated);
    drag.hoverCol = snap ? snap.col : null;
    drag.hoverRow = snap ? snap.row : null;
  }
});

window.addEventListener('pointerup', () => {
  if (!drag) return;
  const current = drag;
  drag = null;
  ui.setDraggingBagItem(false);

  if (session.phase !== 'prep') return;

  // Tap without dragging
  if (!current.moved) {
    if (current.source === 'bag' && current.bagUid) {
      if (session.bag.rotateItem(current.bagUid)) {
        soundFX.rotate();
        session.notify();
      } else {
        const def = ITEMS[current.itemId];
        if (def.width !== def.height) {
          soundFX.error();
          session.showBanner('周围空间不足，无法旋转！', 1.5);
          session.notify();
        }
      }
    } else if (current.source === 'shop' && current.shopIndex !== undefined) {
      // Quick-tap shop card = auto-place into first valid/mergeable spot
      const spot = session.bag.autoFindSpot(current.itemId, current.level);
      if (spot) {
        session.buyAndPlaceShopItem(current.shopIndex, spot.col, spot.row, spot.rotated);
      } else {
        soundFX.error();
        session.showBanner('武器箱放不下，请先整理、合成或扩格！');
        session.notify();
      }
    }
    return;
  }

  // Dragged onto bottom sell zone
  if (current.source === 'bag' && current.bagUid && current.pointerY >= 696) {
    session.sellBagItem(current.bagUid);
    return;
  }

  // Dragged onto bag grid
  if (current.hoverCol !== null && current.hoverRow !== null) {
    if (current.source === 'shop' && current.shopIndex !== undefined) {
      session.buyAndPlaceShopItem(
        current.shopIndex,
        current.hoverCol,
        current.hoverRow,
        current.rotated
      );
    } else if (current.source === 'bag' && current.bagUid) {
      const res = session.bag.moveExisting(
        current.bagUid,
        current.hoverCol,
        current.hoverRow,
        current.rotated
      );
      if (res) {
        if (res.merged) {
          soundFX.merge(res.item.level);
          session.combat.addText(
            CANVAS_W / 2,
            WALL_Y + 28,
            `合成升星！${ITEMS[res.item.itemId].name} Lv.${res.item.level}`,
            '#FBBF24',
            16
          );
        } else {
          soundFX.place();
        }
        session.notify();
      } else {
        soundFX.error();
      }
    }
  }
});

let lastTime = performance.now();
let uiSyncAcc = 0;

function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  session.update(dt);
  renderFrame(ctx, session, drag, now / 1000);

  // Periodic lightweight HUD sync during combat for enemy count & HP bar
  if (session.phase === 'combat') {
    uiSyncAcc += dt;
    if (uiSyncAcc >= 0.25) {
      uiSyncAcc = 0;
      ui.render();
    }
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
