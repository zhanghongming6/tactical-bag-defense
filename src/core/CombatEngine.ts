import { ENEMY_CONFIGS, type EnemyType, type WaveConfig } from '../config/waves';
import { soundFX } from '../services/SoundFX';
import type { BagGrid, ComputedWeaponStats, PlacedItem } from './BagGrid';

export const CANVAS_W = 450;
export const CANVAS_H = 800;
export const BATTLE_TOP = 62;
export const WALL_Y = 368;
export const BATTLE_BOTTOM = 398;

export interface EnemyEntity {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  color: string;
  stroke: string;
  goldValue: number;
  elite: boolean;
  hitFlash: number;
  burnTimer: number;
  burnTick: number;
  burnDps: number;
  burnExplode: boolean;
  attackTimer: number;
  summonTimer: number;
  wobblePhase: number;
}

export interface ProjectileEntity {
  id: number;
  weaponId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  crit: boolean;
  color: string;
  radius: number;
  pierceLeft: number;
  hitIds: Set<number>;
  knockback: number;
  burnRatio: number;
  burnExplode: boolean;
  isGrenade: boolean;
  targetX: number;
  targetY: number;
  aoeRadius: number;
  clusterCount: number;
  bounceLeft: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'shell' | 'ring' | 'beam';
  endX?: number;
  endY?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface PendingSpawn {
  at: number;
  type: EnemyType;
  elite: boolean;
}

export interface CombatCallbacks {
  onWallDamaged: (dmg: number) => void;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onWaveCleared: () => void;
}

let entityIdSeq = 1;

export class CombatEngine {
  public enemies: EnemyEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];
  public shakeTime = 0;
  public shakeIntensity = 0;
  public elapsed = 0;
  public totalWaveSpawns = 0;
  public spawnedCount = 0;
  public killedCount = 0;
  public running = false;

  private spawnQueue: PendingSpawn[] = [];
  private waveHpMult = 1;
  private callbacks: CombatCallbacks;

  constructor(callbacks: CombatCallbacks) {
    this.callbacks = callbacks;
  }

  reset(): void {
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.spawnQueue = [];
    this.shakeTime = 0;
    this.elapsed = 0;
    this.totalWaveSpawns = 0;
    this.spawnedCount = 0;
    this.killedCount = 0;
    this.running = false;
  }

  startWave(wave: WaveConfig, bag: BagGrid): void {
    this.enemies = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.elapsed = 0;
    this.spawnedCount = 0;
    this.killedCount = 0;
    this.waveHpMult = wave.hpMult;
    this.running = true;

    for (const item of bag.items) {
      item.cooldownLeft = Math.random() * 0.25;
    }

    for (const g of wave.groups) {
      const span = Math.max(2, wave.duration - g.delay - 3);
      for (let i = 0; i < g.count; i++) {
        const at = g.delay + (g.count === 1 ? 0 : (span * i) / (g.count - 1)) + Math.random() * 0.35;
        this.spawnQueue.push({ at, type: g.type, elite: Boolean(g.elite) });
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    this.totalWaveSpawns = this.spawnQueue.length;
  }

  addShake(intensity: number, duration = 0.16): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  addText(x: number, y: number, text: string, color: string, size = 13): void {
    this.texts.push({
      x,
      y,
      vy: -36 - Math.random() * 14,
      text,
      color,
      size,
      life: 0.72,
      maxLife: 0.72
    });
  }

  addRing(x: number, y: number, radius: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius,
      color,
      life: 0.28,
      maxLife: 0.28,
      kind: 'ring'
    });
  }

  reviveClear(): void {
    this.addShake(8, 0.35);
    this.addRing(CANVAS_W / 2, WALL_Y - 80, 220, '#38BDF8');
    soundFX.explode();
    const survivors: EnemyEntity[] = [];
    for (const e of this.enemies) {
      if (e.type === 'boss') {
        e.y = Math.max(BATTLE_TOP + 34, e.y - 140);
        e.hp = Math.max(e.hp * 0.85, 1);
        survivors.push(e);
      } else {
        this.spawnHitParticles(e.x, e.y, '#38BDF8', 8);
        this.killedCount += 1;
      }
    }
    this.enemies = survivors;
    this.addText(CANVAS_W / 2, WALL_Y - 70, '紧急支援清屏！', '#38BDF8', 20);
  }

  private spawnEnemy(type: EnemyType, elite: boolean, xOverride?: number, yOverride?: number): void {
    const cfg = ENEMY_CONFIGS[type];
    const eliteMult = elite ? 2.8 : 1;
    const hp = Math.round(cfg.baseHp * this.waveHpMult * eliteMult);
    const margin = 34;
    const x = xOverride ?? margin + Math.random() * (CANVAS_W - margin * 2);
    const y = yOverride ?? BATTLE_TOP - cfg.radius - Math.random() * 14;

    this.enemies.push({
      id: ++entityIdSeq,
      type,
      x,
      y,
      hp,
      maxHp: hp,
      speed: elite ? cfg.speed * 0.92 : cfg.speed,
      damage: elite ? Math.round(cfg.damage * 1.4) : cfg.damage,
      radius: elite ? cfg.radius * 1.32 : cfg.radius,
      color: elite ? '#B91C1C' : cfg.color,
      stroke: elite ? '#FBBF24' : cfg.stroke,
      goldValue: elite ? cfg.goldValue * 4 : cfg.goldValue,
      elite,
      hitFlash: 0,
      burnTimer: 0,
      burnTick: 0,
      burnDps: 0,
      burnExplode: false,
      attackTimer: 0.4,
      summonTimer: 5.5,
      wobblePhase: Math.random() * Math.PI * 2
    });
  }

  update(dt: number, bag: BagGrid): void {
    // Decay visual timers on placed items & particles even when not running
    for (const item of bag.items) {
      if (item.recoil > 0) item.recoil = Math.max(0, item.recoil - dt * 5.5);
      if (item.mergePop > 0) item.mergePop = Math.max(0, item.mergePop - dt * 3.5);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    this.updateParticles(dt);
    this.updateTexts(dt);

    if (!this.running) return;

    this.elapsed += dt;

    // 1. Process spawn queue
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].at <= this.elapsed) {
      const next = this.spawnQueue.shift()!;
      this.spawnEnemy(next.type, next.elite);
      this.spawnedCount += 1;
    }

    // 2. Fire weapons from BagGrid
    if (this.enemies.length > 0) {
      for (const item of bag.items) {
        const stats = bag.weaponStats.get(item.uid);
        if (!stats) continue;
        item.cooldownLeft -= dt;
        if (item.cooldownLeft <= 0) {
          item.cooldownLeft = stats.cooldown;
          this.fireWeapon(item, stats);
        }
      }
    }

    // 3. Update projectiles
    this.updateProjectiles(dt);

    // 4. Update enemies (movement, burn DoT, boss summon, wall attacks)
    this.updateEnemies(dt);

    // 5. Check wave clear
    if (this.running && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.running = false;
      this.projectiles = [];
      soundFX.waveClear();
      this.callbacks.onWaveCleared();
    }
  }

  private getTurretOrigin(item: PlacedItem): { x: number; y: number } {
    const colFrac = (item.col + 0.5) / 6;
    return {
      x: 42 + colFrac * (CANVAS_W - 84),
      y: WALL_Y - 8
    };
  }

  private pickTarget(itemId: string): EnemyEntity | null {
    if (this.enemies.length === 0) return null;
    if (itemId === 'sniper') {
      // Highest HP target
      return this.enemies.reduce((best, cur) => (cur.hp > best.hp ? cur : best), this.enemies[0]);
    }
    if (itemId === 'grenade') {
      // Densest cluster target
      let best = this.enemies[0];
      let bestScore = -1;
      for (const e of this.enemies) {
        let score = 0;
        for (const other of this.enemies) {
          if (Math.hypot(e.x - other.x, e.y - other.y) <= 75) score += 1;
        }
        if (score > bestScore) {
          bestScore = score;
          best = e;
        }
      }
      return best;
    }
    // Closest to wall (largest y)
    return this.enemies.reduce((best, cur) => (cur.y > best.y ? cur : best), this.enemies[0]);
  }

  private fireWeapon(item: PlacedItem, stats: ComputedWeaponStats): void {
    const target = this.pickTarget(stats.itemId);
    if (!target) return;

    item.recoil = 1;
    soundFX.shoot(stats.itemId);

    const origin = this.getTurretOrigin(item);
    // Shell casing particle
    this.particles.push({
      x: origin.x + (Math.random() - 0.5) * 8,
      y: origin.y,
      vx: (Math.random() - 0.5) * 70,
      vy: -35 - Math.random() * 35,
      size: 2.5,
      color: '#FBBF24',
      life: 0.35,
      maxLife: 0.35,
      kind: 'shell'
    });

    // Lv4 Sniper = instant full-screen railgun beam!
    if (stats.itemId === 'sniper' && stats.level === 4) {
      const dx = target.x - origin.x;
      const dy = target.y - origin.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dx / len;
      const ny = dy / len;

      for (let shot = 0; shot < stats.projectiles; shot++) {
        const spreadAngle = (shot - (stats.projectiles - 1) / 2) * 0.08;
        const cos = Math.cos(spreadAngle);
        const sin = Math.sin(spreadAngle);
        const rdx = nx * cos - ny * sin;
        const rdy = nx * sin + ny * cos;
        const ex = origin.x + rdx * 420;
        const ey = origin.y + rdy * 420;

        this.particles.push({
          x: origin.x,
          y: origin.y,
          endX: ex,
          endY: ey,
          vx: 0,
          vy: 0,
          size: 5,
          color: '#38BDF8',
          life: 0.22,
          maxLife: 0.22,
          kind: 'beam'
        });
        this.addShake(3, 0.12);

        for (const enemy of [...this.enemies]) {
          const dist = pointToSegmentDist(enemy.x, enemy.y, origin.x, origin.y, ex, ey);
          if (dist <= enemy.radius + 10) {
            const crit = Math.random() < stats.critRate;
            const dmg = stats.damage * (crit ? stats.critMult : 1);
            this.damageEnemy(enemy, dmg, crit, stats.knockback, stats.burnRatio, stats.burnExplode, true);
          }
        }
      }
      return;
    }

    const baseAngle = Math.atan2(target.y - origin.y, target.x - origin.x);
    const count = stats.projectiles;

    for (let i = 0; i < count; i++) {
      const crit = Math.random() < stats.critRate;
      const dmg = stats.damage * (crit ? stats.critMult : 1);

      if (stats.itemId === 'grenade') {
        const offsetX = count > 1 ? (i - (count - 1) / 2) * 28 : 0;
        const tx = Math.max(24, Math.min(CANVAS_W - 24, target.x + offsetX));
        const ty = Math.max(BATTLE_TOP + 20, Math.min(WALL_Y - 24, target.y));
        const ang = Math.atan2(ty - origin.y, tx - origin.x);
        const speed = 280;
        this.projectiles.push({
          id: ++entityIdSeq,
          weaponId: 'grenade',
          x: origin.x,
          y: origin.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          damage: dmg,
          crit,
          color: stats.level >= 4 ? '#FBBF24' : '#4ADE80',
          radius: 5.5,
          pierceLeft: 0,
          hitIds: new Set(),
          knockback: stats.knockback,
          burnRatio: stats.burnRatio,
          burnExplode: stats.burnExplode,
          isGrenade: true,
          targetX: tx,
          targetY: ty,
          aoeRadius: stats.aoeRadius,
          clusterCount: stats.level === 4 ? 4 : stats.level === 3 ? 2 : 0,
          bounceLeft: 0,
          life: 1.8
        });
        continue;
      }

      let spread = 0;
      if (stats.itemId === 'shotgun') {
        const maxArc = 0.42;
        spread = count === 1 ? 0 : -maxArc + (2 * maxArc * i) / (count - 1);
      } else if (stats.itemId === 'gatling') {
        spread = (Math.random() - 0.5) * 0.18 + (i - (count - 1) / 2) * 0.06;
      } else if (count > 1) {
        spread = (i - (count - 1) / 2) * 0.085;
      }

      const angle = baseAngle + spread;
      const speed = stats.itemId === 'sniper' ? 700 : stats.itemId === 'shotgun' ? 470 : 540;
      const color =
        stats.burnRatio > 0
          ? '#FB923C'
          : stats.itemId === 'sniper'
            ? '#60A5FA'
            : stats.itemId === 'gatling'
              ? '#FCA5A5'
              : '#E2E8F0';

      this.projectiles.push({
        id: ++entityIdSeq,
        weaponId: stats.itemId,
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: dmg,
        crit,
        color,
        radius: stats.itemId === 'sniper' ? 4 : 3.2,
        pierceLeft: stats.pierce,
        hitIds: new Set(),
        knockback: stats.knockback,
        burnRatio: stats.burnRatio,
        burnExplode: stats.burnExplode,
        isGrenade: false,
        targetX: 0,
        targetY: 0,
        aoeRadius: 0,
        clusterCount: 0,
        bounceLeft: stats.itemId === 'pistol' && stats.level === 4 ? 1 : 0,
        life: 1.4
      });
    }
  }

  private updateProjectiles(dt: number): void {
    const alive: ProjectileEntity[] = [];

    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.x < -20 || p.x > CANVAS_W + 20 || p.y < BATTLE_TOP - 30 || p.y > WALL_Y + 20) {
        continue;
      }

      if (p.isGrenade) {
        if (Math.hypot(p.x - p.targetX, p.y - p.targetY) <= 14) {
          this.detonateGrenade(p);
          continue;
        }
        alive.push(p);
        continue;
      }

      let consumed = false;
      for (const e of [...this.enemies]) {
        if (p.hitIds.has(e.id)) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + p.radius + 2) {
          p.hitIds.add(e.id);
          const killed = this.damageEnemy(
            e,
            p.damage,
            p.crit,
            p.knockback,
            p.burnRatio,
            p.burnExplode,
            p.weaponId === 'sniper'
          );

          // Lv3+ Sniper kill shockwave
          if (killed && p.weaponId === 'sniper' && p.damage > 180) {
            this.addRing(e.x, e.y, 52, '#60A5FA');
            for (const near of [...this.enemies]) {
              if (Math.hypot(near.x - e.x, near.y - e.y) <= 52) {
                this.damageEnemy(near, p.damage * 0.45, false, 6, 0, false, false);
              }
            }
          }

          if (p.pierceLeft > 0) {
            p.pierceLeft -= 1;
          } else if (p.bounceLeft > 0) {
            p.bounceLeft -= 1;
            const nextTarget = this.enemies.find((o) => !p.hitIds.has(o.id));
            if (nextTarget) {
              const ang = Math.atan2(nextTarget.y - p.y, nextTarget.x - p.x);
              const spd = Math.hypot(p.vx, p.vy);
              p.vx = Math.cos(ang) * spd;
              p.vy = Math.sin(ang) * spd;
            } else {
              consumed = true;
              break;
            }
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (!consumed) alive.push(p);
    }

    this.projectiles = alive;
  }

  private detonateGrenade(p: ProjectileEntity): void {
    soundFX.explode();
    this.addShake(p.clusterCount >= 4 ? 5 : 3, 0.14);
    this.addRing(p.x, p.y, p.aoeRadius, p.color);
    this.spawnHitParticles(p.x, p.y, '#FB923C', 10);

    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - p.x, e.y - p.y) <= p.aoeRadius + e.radius) {
        this.damageEnemy(e, p.damage, p.crit, p.knockback, p.burnRatio, p.burnExplode, false);
      }
    }

    // Cluster bomblets for Lv3/Lv4 grenade
    for (let i = 0; i < p.clusterCount; i++) {
      const ang = (Math.PI * 2 * i) / p.clusterCount + Math.random() * 0.4;
      const dist = 36 + Math.random() * 24;
      const cx = Math.max(24, Math.min(CANVAS_W - 24, p.x + Math.cos(ang) * dist));
      const cy = Math.max(BATTLE_TOP + 20, Math.min(WALL_Y - 20, p.y + Math.sin(ang) * dist));
      this.addRing(cx, cy, p.aoeRadius * 0.62, '#FBBF24');
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - cx, e.y - cy) <= p.aoeRadius * 0.62 + e.radius) {
          this.damageEnemy(e, p.damage * 0.45, false, 10, p.burnRatio, false, false);
        }
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    damage: number,
    crit: boolean,
    knockback: number,
    burnRatio: number,
    burnExplode: boolean,
    isHeavy: boolean
  ): boolean {
    if (enemy.hp <= 0) return false;
    const finalDmg = Math.max(1, Math.round(damage));
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.08;

    // Knockback (reduced on tanks/boss)
    const kbResist = enemy.type === 'boss' ? 0.08 : enemy.type === 'tank' ? 0.3 : 1;
    enemy.y = Math.max(BATTLE_TOP + 12, enemy.y - knockback * kbResist);

    // Apply burn DoT
    if (burnRatio > 0) {
      const totalBurn = damage * burnRatio;
      enemy.burnTimer = 3.0;
      enemy.burnDps = Math.max(enemy.burnDps, totalBurn / 3.0);
      if (burnExplode) enemy.burnExplode = true;
    }

    this.addText(
      enemy.x + (Math.random() - 0.5) * 14,
      enemy.y - enemy.radius,
      crit ? `${finalDmg}!` : `${finalDmg}`,
      crit ? '#FBBF24' : '#F8FAFC',
      crit ? 16 : 12
    );

    if (isHeavy || crit) {
      this.spawnHitParticles(enemy.x, enemy.y, crit ? '#FBBF24' : '#94A3B8', 4);
    }

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
      return true;
    }
    return false;
  }

  private killEnemy(enemy: EnemyEntity): void {
    const idx = this.enemies.findIndex((e) => e.id === enemy.id);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.killedCount += 1;
    this.spawnHitParticles(enemy.x, enemy.y, enemy.stroke, enemy.type === 'boss' ? 24 : 7);

    // Lv3+ fuel tank death explosion
    if (enemy.burnExplode && enemy.burnTimer > 0) {
      this.addRing(enemy.x, enemy.y, 48, '#F87171');
      for (const near of [...this.enemies]) {
        if (Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 48) {
          this.damageEnemy(near, enemy.maxHp * 0.25, false, 6, 0, false, false);
        }
      }
    }

    this.callbacks.onEnemyKilled(enemy);
  }

  private updateEnemies(dt: number): void {
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.wobblePhase += dt * (e.type === 'runner' ? 12 : 6);

      // Burn DoT tick every 0.5s
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick += dt;
        if (e.burnTick >= 0.5) {
          e.burnTick -= 0.5;
          const tickDmg = Math.max(1, Math.round(e.burnDps * 0.5));
          e.hp -= tickDmg;
          this.addText(e.x, e.y - e.radius - 4, `${tickDmg}`, '#FB923C', 11);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }

      // Boss periodic summon
      if (e.type === 'boss') {
        const enraged = e.hp < e.maxHp * 0.4;
        e.summonTimer -= dt * (enraged ? 1.35 : 1);
        if (e.summonTimer <= 0) {
          e.summonTimer = 6.0;
          this.addText(e.x, e.y - 34, '尸王召唤护卫！', '#F87171', 14);
          for (let i = 0; i < 4; i++) {
            const sx = Math.max(30, Math.min(CANVAS_W - 30, e.x + (i - 1.5) * 34));
            this.spawnEnemy('runner', false, sx, e.y + 18);
          }
        }
      }

      const stopY = WALL_Y - e.radius - 2;
      if (e.y < stopY) {
        const enrageMult = e.type === 'boss' && e.hp < e.maxHp * 0.4 ? 1.45 : 1;
        e.y = Math.min(stopY, e.y + e.speed * enrageMult * dt);
      } else {
        // Attacking defense wall
        const cfg = ENEMY_CONFIGS[e.type];
        if (cfg.isExploder) {
          this.addRing(e.x, e.y, 44, '#4ADE80');
          this.addShake(4, 0.16);
          soundFX.explode();
          this.callbacks.onWallDamaged(e.damage);
          this.killEnemy(e);
          continue;
        }
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = 1.05;
          this.addShake(2.5, 0.1);
          this.callbacks.onWallDamaged(e.damage);
        }
      }
    }
  }

  private spawnHitParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2 + Math.random() * 2.5,
        color,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
        kind: 'spark'
      });
    }
  }

  private updateParticles(dt: number): void {
    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      if (p.kind === 'shell') {
        p.vy += 240 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      alive.push(p);
    }
    this.particles = alive;
  }

  private updateTexts(dt: number): void {
    const alive: FloatingText[] = [];
    for (const t of this.texts) {
      t.life -= dt;
      if (t.life <= 0) continue;
      t.y += t.vy * dt;
      t.vy *= 0.94;
      alive.push(t);
    }
    this.texts = alive;
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
