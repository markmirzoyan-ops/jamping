import { createStack, ITEMS } from './items.js';

export const RAFT_TIER = { NONE: 0, LOG: 1, OUTRIGGER: 2, SAIL: 3 };

const MOVE_SPEED = 0.055;
const TURN_SPEED = 0.045;
const COLLISION_R = 0.25;

export class Player {
  constructor(x, y) {
    // Float world position
    this.wx = x + 0.5;
    this.wy = y + 0.5;
    this.angle = 0; // radians, 0 = east
    this.pitch = 0; // vertical look offset in pixels (+ = down, - = up)

    // Tile position (integer, for world queries)
    this.x = x;
    this.y = y;

    // Stats
    this.hp      = 100; this.maxHp      = 100;
    this.hunger  = 100; this.maxHunger  = 100;
    this.thirst  = 100; this.maxThirst  = 100;
    this.breath  = 100; this.maxBreath  = 100;

    // Inventory: 20 slots
    this.inventory = new Array(20).fill(null);
    this.hotbarIdx = 0;

    // Raft
    this.raftTier = RAFT_TIER.NONE;
    this.onRaft   = false;

    this.isDiving  = false;

    // Stat drain timers
    this._hungerTimer = 0;
    this._thirstTimer = 0;
    this._breathTimer = 0;

    this.addItem('wood', 2);
    this.addItem('coconut', 1);
  }

  addItem(id, qty = 1) {
    const def = ITEMS[id];
    if (!def) return false;
    if (def.stackable) {
      for (const slot of this.inventory) {
        if (slot && slot.id === id && slot.qty < def.max) {
          const take = Math.min(def.max - slot.qty, qty);
          slot.qty += take; qty -= take;
          if (qty === 0) return true;
        }
      }
    }
    for (let i = 0; i < this.inventory.length; i++) {
      if (!this.inventory[i]) {
        this.inventory[i] = createStack(id, Math.min(qty, def.max));
        return true;
      }
    }
    return false;
  }

  hasItem(id, qty = 1) {
    let total = 0;
    for (const slot of this.inventory)
      if (slot && slot.id === id) total += slot.qty;
    return total >= qty;
  }

  removeItem(id, qty = 1) {
    for (let i = 0; i < this.inventory.length; i++) {
      const slot = this.inventory[i];
      if (!slot || slot.id !== id) continue;
      const take = Math.min(slot.qty, qty);
      slot.qty -= take; qty -= take;
      if (slot.qty === 0) this.inventory[i] = null;
      if (qty === 0) return true;
    }
    return false;
  }

  countItem(id) {
    let n = 0;
    for (const s of this.inventory) if (s && s.id === id) n += s.qty;
    return n;
  }

  // Move: dir = 1 forward, -1 backward
  moveForward(dir, world) {
    const speed = (this.onRaft ? MOVE_SPEED * 0.7 : MOVE_SPEED) * dir;
    const nx = this.wx + Math.cos(this.angle) * speed;
    const ny = this.wy + Math.sin(this.angle) * speed;
    this._tryMove(nx, ny, world);
  }

  strafe(dir, world) {
    const speed = MOVE_SPEED * dir;
    const nx = this.wx + Math.cos(this.angle + Math.PI / 2) * speed;
    const ny = this.wy + Math.sin(this.angle + Math.PI / 2) * speed;
    this._tryMove(nx, ny, world);
  }

  turn(dir) {
    this.angle += TURN_SPEED * dir;
  }

  look(dy, canvasH) {
    const MAX = canvasH * 0.42;
    this.pitch = Math.max(-MAX, Math.min(MAX, this.pitch + dy));
  }

  _tryMove(nx, ny, world) {
    const canGo = (x, y) => {
      const tx = Math.floor(x), ty = Math.floor(y);
      if (world.isSolid(tx, ty)) return false;
      if (!this.onRaft && world.isWater(tx, ty)) return false;
      return true;
    };
    if (canGo(nx, this.wy)) this.wx = nx;
    if (canGo(this.wx, ny)) this.wy = ny;
    this.x = Math.floor(this.wx);
    this.y = Math.floor(this.wy);
  }

  tick(world, dt) {
    this._hungerTimer += dt;
    this._thirstTimer += dt;
    if (this._hungerTimer >= 8000) { this._hungerTimer = 0; this.hunger = Math.max(0, this.hunger - 1); }
    if (this._thirstTimer >= 5000) { this._thirstTimer = 0; this.thirst = Math.max(0, this.thirst - 1); }
    if (this.hunger === 0 || this.thirst === 0) this.hp = Math.max(0, this.hp - 0.01 * dt / 16);

    if (this.isDiving) {
      this._breathTimer += dt;
      if (this._breathTimer >= 500) { this._breathTimer = 0; this.breath = Math.max(0, this.breath - 5); }
      if (this.breath === 0) this.hp = Math.max(0, this.hp - 10);
    } else {
      this.breath = Math.min(this.maxBreath, this.breath + 0.1 * dt / 16);
    }

    if (Math.random() < 0.001) world.tickRespawn();
  }

  consume(id) {
    if (id === 'fish' && this.hasItem('fish')) {
      this.removeItem('fish');
      this.hunger = Math.min(this.maxHunger, this.hunger + 30);
      this.hp     = Math.min(this.maxHp, this.hp + 5);
      return 'Рыба съедена. +30 голод, +5 HP';
    }
    if (id === 'coconut' && this.hasItem('coconut')) {
      this.removeItem('coconut');
      this.thirst = Math.min(this.maxThirst, this.thirst + 35);
      this.hunger = Math.min(this.maxHunger, this.hunger + 10);
      return 'Кокос выпит. +35 жажда, +10 голод';
    }
    if (id === 'herb' && this.hasItem('herb')) {
      this.removeItem('herb'); this.hp = Math.min(this.maxHp, this.hp + 20);
      return 'Трава использована. +20 HP';
    }
    if (id === 'potion' && this.hasItem('potion')) {
      this.removeItem('potion');
      this.hp = this.maxHp; this.hunger = this.maxHunger; this.thirst = this.maxThirst;
      return 'Зелье выпито. Полное восстановление!';
    }
    return null;
  }

  tryCraftRaft() {
    if (this.raftTier === RAFT_TIER.NONE) {
      if (this.hasItem('wood', 5) && this.hasItem('rope', 2)) {
        this.removeItem('wood', 5); this.removeItem('rope', 2);
        this.raftTier = RAFT_TIER.LOG; this.addItem('raft_log');
        return 'Бревенчатый плот построен!';
      }
      return 'Нужно: 5🪵 + 2🪢';
    }
    if (this.raftTier === RAFT_TIER.OUTRIGGER) {
      if (this.hasItem('wood', 10) && this.hasItem('rope', 6) && this.hasItem('sail')) {
        this.removeItem('wood', 10); this.removeItem('rope', 6); this.removeItem('sail');
        this.raftTier = RAFT_TIER.SAIL; this.removeItem('raft_out'); this.addItem('raft_sail');
        return 'Парусный плот готов!';
      }
      return 'Нужно: 10🪵 + 6🪢 + ⛵';
    }
    return 'Плот уже максимален.';
  }

  boardRaft() {
    if (this.raftTier === RAFT_TIER.NONE) return 'Сначала построй плот. [C]';
    this.onRaft = true;
    return 'На плоту. Плыви в море!';
  }

  leaveRaft() { this.onRaft = false; return 'Ты сошёл с плота.'; }
}
