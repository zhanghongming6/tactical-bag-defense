import {
  BATTLE_BOTTOM,
  BATTLE_TOP,
  CANVAS_H,
  CANVAS_W,
  WALL_Y,
  type EnemyEntity
} from '../core/CombatEngine';
import type { GameSession } from '../core/GameSession';
import { assetLoader } from '../services/AssetLoader';
import { renderBagArea, roundRect, type DragState } from './BagRenderer';

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  session: GameSession,
  drag: DragState | null,
  time: number
): void {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Deep gunmetal backdrop
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const shakeX =
    session.combat.shakeTime > 0 ? (Math.random() - 0.5) * session.combat.shakeIntensity * 2 : 0;
  const shakeY =
    session.combat.shakeTime > 0 ? (Math.random() - 0.5) * session.combat.shakeIntensity * 2 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);
  renderBattlefield(ctx, session, time);
  ctx.restore();

  if (session.phase !== 'home') {
    renderBagArea(ctx, session.bag, session.pendingExpands, drag, time);
  }

  // Low HP heartbeat red vignette
  if (session.phase === 'combat' && session.wallHp / session.wallMaxHp < 0.35) {
    const pulse = 0.16 + 0.14 * Math.sin(time * 7.5);
    const grad = ctx.createRadialGradient(
      CANVAS_W / 2,
      CANVAS_H / 2,
      140,
      CANVAS_W / 2,
      CANVAS_H / 2,
      460
    );
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  ctx.restore();
}

function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  session: GameSession,
  time: number
): void {
  const h = BATTLE_BOTTOM - BATTLE_TOP;

  // Clip battlefield viewport
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, BATTLE_TOP, CANVAS_W, h);
  ctx.clip();

  const bg = assetLoader.getBattlefieldBg();
  if (bg) {
    // Cover-fit battlefield art cleanly so sandbag barricade aligns with WALL_Y
    const scale = Math.max(CANVAS_W / bg.width, h / bg.height);
    const dw = bg.width * scale;
    const dh = bg.height * scale;
    const dx = (CANVAS_W - dw) / 2;
    const dy = BATTLE_BOTTOM - dh;
    ctx.drawImage(bg, dx, dy, dw, dh);

    // Subtle dark atmospheric tint so neon projectiles & sprites pop
    const scrim = ctx.createLinearGradient(0, BATTLE_TOP, 0, BATTLE_BOTTOM);
    scrim.addColorStop(0, 'rgba(9, 13, 22, 0.52)');
    scrim.addColorStop(0.55, 'rgba(9, 13, 22, 0.18)');
    scrim.addColorStop(1, 'rgba(9, 13, 22, 0.42)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, BATTLE_TOP, CANVAS_W, h);
  } else {
    const grad = ctx.createLinearGradient(0, BATTLE_TOP, 0, BATTLE_BOTTOM);
    grad.addColorStop(0, '#111827');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, BATTLE_TOP, CANVAS_W, h);
  }

  // Yellow-black hazard defense perimeter strip along WALL_Y
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, WALL_Y - 2, CANVAS_W, 8);
  ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
  for (let x = -12; x < CANVAS_W + 20; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, WALL_Y - 2);
    ctx.lineTo(x + 10, WALL_Y - 2);
    ctx.lineTo(x + 4, WALL_Y + 6);
    ctx.lineTo(x - 6, WALL_Y + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Draw automated defense turrets for each active weapon in bag
  const turretSprite = assetLoader.getTurretSprite();
  for (const item of session.bag.items) {
    if (!session.bag.weaponStats.has(item.uid)) continue;
    const tx = 42 + ((item.col + 0.5) / 6) * (CANVAS_W - 84);
    const ty = WALL_Y + 2 + item.recoil * 4;
    if (turretSprite) {
      const tw = 26;
      const th = (turretSprite.height / turretSprite.width) * tw;
      ctx.drawImage(turretSprite, tx - tw / 2, ty - th * 0.65, tw, th);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(tx - 4, ty - 12, 8, 12);
    }
    if (item.recoil > 0.5) {
      ctx.save();
      ctx.fillStyle = '#FEF08A';
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(tx, ty - 19, 7 * item.recoil, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Sort enemies by Y for proper top-down depth overlap
  const sortedEnemies = [...session.combat.enemies].sort((a, b) => a.y - b.y);
  for (const e of sortedEnemies) {
    drawEnemy(ctx, e, time);
  }

  // Projectiles with arcade glow trails
  for (const p of session.combat.projectiles) {
    ctx.save();
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.crit ? 14 : 7;
    if (p.isGrenade) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const ang = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.fillRect(-p.radius * 3.0, -p.radius * 0.75, p.radius * 5.2, p.radius * 1.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-p.radius * 0.6, -p.radius * 0.4, p.radius * 2.2, p.radius * 0.8);
    }
    ctx.restore();
  }

  // Particles
  for (const pt of session.combat.particles) {
    const ratio = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = ratio;
    if (pt.kind === 'ring') {
      const curR = pt.size * (1 - ratio * 0.62);
      ctx.strokeStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 4 * ratio;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, curR, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'beam' && pt.endX !== undefined && pt.endY !== undefined) {
      ctx.strokeStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = pt.size * ratio * 1.4;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.endX, pt.endY);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, pt.size * ratio * 0.45);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.restore();
  }

  // Floating arcade damage numbers
  for (const t of session.combat.texts) {
    const alpha = Math.min(1, (t.life / t.maxLife) * 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${t.size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(5, 8, 15, 0.92)';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }

  // Boss HP Banner at top of battlefield when Boss is present
  const boss = session.combat.enemies.find((e) => e.type === 'boss');
  if (boss) {
    const bx = 56;
    const by = BATTLE_TOP + 10;
    const bw = CANVAS_W - 112;
    const pct = Math.max(0, boss.hp / boss.maxHp);
    roundRect(ctx, bx - 4, by - 4, bw + 8, 24, 8);
    ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    roundRect(ctx, bx, by, bw, 16, 5);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    roundRect(ctx, bx, by, bw * pct, 16, 5);
    ctx.fillStyle = '#EF4444';
    ctx.fill();

    ctx.fillStyle = '#FEF2F2';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`☠ 尸王暴君  ${Math.ceil(boss.hp)} / ${boss.maxHp}`, CANVAS_W / 2, by + 8);
  }

  ctx.restore();

  // Crisp steel divider between battlefield and tactical case
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, BATTLE_BOTTOM - 2, CANVAS_W, 3);
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
  const wobble = Math.sin(e.wobblePhase) * 2;
  const tilt = Math.sin(e.wobblePhase) * 0.08;

  ctx.save();
  ctx.translate(e.x + wobble, e.y);

  // Soft ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, e.radius * 0.72, e.radius * 0.88, e.radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Elite golden aura ring
  if (e.elite || e.type === 'boss') {
    ctx.strokeStyle = e.type === 'boss' ? '#EF4444' : '#FBBF24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.62, e.radius * 1.05, e.radius * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Burn fire aura
  if (e.burnTimer > 0) {
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.65 + 0.3 * Math.sin(time * 18)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sprite = assetLoader.getEnemySprite(e.type);
  if (sprite) {
    const targetH = e.radius * 2.75;
    const targetW = (sprite.width / sprite.height) * targetH;
    ctx.save();
    ctx.rotate(tilt);
    if (e.hitFlash > 0) {
      ctx.filter = 'brightness(2.8) contrast(1.4)';
    }
    ctx.drawImage(sprite, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  } else {
    ctx.fillStyle = e.hitFlash > 0 ? '#FFFFFF' : e.color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp mini HP bar (skip for boss since boss has top banner)
  if (e.type !== 'boss') {
    const bw = Math.max(24, e.radius * 2.2);
    const bh = 4.5;
    const by = -e.radius * 1.38 - 6;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
    roundRect(ctx, -bw / 2 - 1, by - 1, bw + 2, bh + 2, 2);
    ctx.fill();
    ctx.fillStyle = e.elite ? '#FBBF24' : '#22C55E';
    roundRect(ctx, -bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), bh, 1.5);
    ctx.fill();
  }

  ctx.restore();
}
