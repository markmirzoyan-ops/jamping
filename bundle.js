const ITEMS = {
  wood:       { id: 'wood',       name: 'Дерево',       icon: '🪵', stackable: true,  max: 99 },
  rope:       { id: 'rope',       name: 'Верёвка',      icon: '🪢', stackable: true,  max: 99 },
  fish:       { id: 'fish',       name: 'Рыба',         icon: '🐟', stackable: true,  max: 20 },
  coconut:    { id: 'coconut',    name: 'Кокос',        icon: '🥥', stackable: true,  max: 10 },
  stone:      { id: 'stone',      name: 'Камень',       icon: '🪨', stackable: true,  max: 99 },
  flint:      { id: 'flint',      name: 'Кремень',      icon: '◈',  stackable: true,  max: 10 },
  leaf:       { id: 'leaf',       name: 'Листья',       icon: '🍃', stackable: true,  max: 99 },
  torch:      { id: 'torch',      name: 'Факел',        icon: '🔦', stackable: true,  max: 5  },
  pearl:      { id: 'pearl',      name: 'Жемчуг',       icon: '⭕', stackable: true,  max: 10 },
  coral:      { id: 'coral',      name: 'Коралл',       icon: '🪸', stackable: true,  max: 10 },
  herb:       { id: 'herb',       name: 'Трава',        icon: '🌿', stackable: true,  max: 30 },
  obsidian:   { id: 'obsidian',   name: 'Обсидиан',     icon: '◆',  stackable: true,  max: 10 },
  sail:       { id: 'sail',       name: 'Парус',        icon: '⛵', stackable: false, max: 1  },
  raft_log:   { id: 'raft_log',   name: 'Плот (бревно)',icon: '🛖', stackable: false, max: 1  },
  raft_out:   { id: 'raft_out',   name: 'Аутригер',     icon: '⛵', stackable: false, max: 1  },
  raft_sail:  { id: 'raft_sail',  name: 'Парусный плот',icon: '🚢', stackable: false, max: 1  },
  tablet:     { id: 'tablet',     name: 'Каменная плита', icon: '📜', stackable: false, max: 8 },
  diving_gear:{ id: 'diving_gear',name: 'Снаряж. для дайвинга', icon: '🤿', stackable: false, max: 1 },
  potion:     { id: 'potion',     name: 'Зелье',        icon: '🧪', stackable: true,  max: 5  },
};

function createStack(id, qty = 1) {
  return { id, qty };
}
// Tile types
const T = {
  DEEP_SEA: 0,
  SEA:      1,
  SAND:     2,
  GRASS:    3,
  JUNGLE:   4,
  ROCK:     5,
  LAVA:     6,
  SNOW:     7,
  SWAMP:    8,
  CAVE_ENT: 9,
  MUSHROOM: 10,
  RUINS:    11,
  TREE:     12,
  PALM:     13,
  STONE_OBJ:14,
  ITEM_SPOT:15,
  TRIBE_HUT:16,
  WATER_SHALLOW: 17,
};

const TILE_COLORS = {
  [T.DEEP_SEA]:      '#0a2a4a',
  [T.SEA]:           '#1a6b9f',
  [T.WATER_SHALLOW]: '#2196c4',
  [T.SAND]:          '#e8d5a3',
  [T.GRASS]:         '#4caf50',
  [T.JUNGLE]:        '#2e7d32',
  [T.ROCK]:          '#757575',
  [T.LAVA]:          '#e64a19',
  [T.SNOW]:          '#e3f2fd',
  [T.SWAMP]:         '#558b2f',
  [T.CAVE_ENT]:      '#212121',
  [T.MUSHROOM]:      '#ab47bc',
  [T.RUINS]:         '#8d6e63',
  [T.TREE]:          '#1b5e20',
  [T.PALM]:          '#33691e',
  [T.STONE_OBJ]:     '#616161',
  [T.ITEM_SPOT]:     '#ffd54f',
  [T.TRIBE_HUT]:     '#a1887f',
};

const TILE_SOLID = new Set([T.ROCK, T.LAVA, T.TREE, T.PALM, T.STONE_OBJ, T.TRIBE_HUT]);
const TILE_WATER = new Set([T.DEEP_SEA, T.SEA, T.WATER_SHALLOW]);

const W = 256; // world width in tiles
const H = 256; // world height in tiles
const WORLD_W = W;
const WORLD_H = H;
const TILE_SIZE = 32;

function fill(grid, x, y, w, h, tile) {
  for (let dy = 0; dy < h; dy++)
    for (let dx = 0; dx < w; dx++)
      grid[(y + dy) * W + (x + dx)] = tile;
}

function ellipse(grid, cx, cy, rx, ry, tile) {
  for (let dy = -ry; dy <= ry; dy++)
    for (let dx = -rx; dx <= rx; dx++)
      if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1)
        grid[(cy + dy) * W + (cx + dx)] = tile;
}

function ring(grid, cx, cy, rx, ry, innerScale, tile) {
  for (let dy = -ry; dy <= ry; dy++)
    for (let dx = -rx; dx <= rx; dx++) {
      const ratio = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (ratio <= 1 && ratio >= innerScale)
        grid[(cy + dy) * W + (cx + dx)] = tile;
    }
}

// Seeded pseudo-random
function seededRng(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 4294967296; };
}

// Island definitions: each hand-crafted or parameterized
const ISLAND_DEFS = [
  // Starting island — tropical
  { cx: 30,  cy: 30,  rx: 9, ry: 7, biome: 'tropical',  hasRaft: true,  hasCave: false, tribe: null,     story: 0 },
  // Volcanic island
  { cx: 70,  cy: 40,  rx: 7, ry: 6, biome: 'volcanic',  hasRaft: false, hasCave: true,  tribe: 'hostile',story: 1 },
  // Arctic island
  { cx: 50,  cy: 80,  rx: 8, ry: 5, biome: 'arctic',    hasRaft: false, hasCave: true,  tribe: 'neutral',story: 2 },
  // Swamp island
  { cx: 100, cy: 30,  rx: 6, ry: 8, biome: 'swamp',     hasRaft: false, hasCave: false, tribe: 'friendly',story: 3 },
  // Desert island
  { cx: 130, cy: 60,  rx: 7, ry: 5, biome: 'desert',    hasRaft: false, hasCave: false, tribe: 'neutral',story: -1 },
  // Coral island
  { cx: 90,  cy: 110, rx: 5, ry: 5, biome: 'coral',     hasRaft: false, hasCave: true,  tribe: 'friendly',story: 4 },
  // Mushroom island
  { cx: 160, cy: 30,  rx: 6, ry: 6, biome: 'mushroom',  hasRaft: false, hasCave: false, tribe: 'neutral',story: -1 },
  // Ruins island
  { cx: 180, cy: 80,  rx: 8, ry: 7, biome: 'ruins',     hasRaft: false, hasCave: true,  tribe: 'hostile',story: 5 },
  // Small tropical
  { cx: 150, cy: 130, rx: 4, ry: 4, biome: 'tropical',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  // Lava island (caldera)
  { cx: 40,  cy: 150, rx: 7, ry: 6, biome: 'volcanic',  hasRaft: false, hasCave: true,  tribe: null,     story: 6 },
  // Arctic 2
  { cx: 200, cy: 40,  rx: 5, ry: 5, biome: 'arctic',    hasRaft: false, hasCave: false, tribe: 'friendly',story: -1 },
  // Swamp 2
  { cx: 220, cy: 120, rx: 6, ry: 5, biome: 'swamp',     hasRaft: false, hasCave: false, tribe: 'neutral',story: -1 },
  // Desert 2 — final story island
  { cx: 200, cy: 200, rx: 9, ry: 8, biome: 'ruins',     hasRaft: false, hasCave: true,  tribe: 'friendly',story: 7 },
  // Extra small islands
  { cx: 110, cy: 170, rx: 3, ry: 3, biome: 'tropical',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 60,  cy: 200, rx: 4, ry: 4, biome: 'coral',     hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 170, cy: 170, rx: 4, ry: 3, biome: 'mushroom',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 230, cy: 180, rx: 5, ry: 4, biome: 'desert',    hasRaft: false, hasCave: false, tribe: 'neutral',story: -1 },
  { cx: 20,  cy: 100, rx: 3, ry: 3, biome: 'tropical',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 130, cy: 200, rx: 4, ry: 4, biome: 'swamp',     hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 240, cy: 240, rx: 5, ry: 5, biome: 'ruins',     hasRaft: false, hasCave: false, tribe: 'hostile',story: -1 },
  { cx: 80,  cy: 190, rx: 4, ry: 3, biome: 'arctic',    hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 30,  cy: 220, rx: 3, ry: 3, biome: 'coral',     hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 180, cy: 230, rx: 4, ry: 4, biome: 'volcanic',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 120, cy: 90,  rx: 3, ry: 3, biome: 'tropical',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
  { cx: 210, cy: 160, rx: 3, ry: 3, biome: 'mushroom',  hasRaft: false, hasCave: false, tribe: null,     story: -1 },
];

const BIOME_INNER = {
  tropical: T.GRASS,
  volcanic: T.LAVA,
  arctic:   T.SNOW,
  swamp:    T.SWAMP,
  desert:   T.SAND,
  coral:    T.SAND,
  mushroom: T.MUSHROOM,
  ruins:    T.RUINS,
};

const BIOME_TREE = {
  tropical: T.PALM,
  volcanic: T.ROCK,
  arctic:   T.ROCK,
  swamp:    T.TREE,
  desert:   T.STONE_OBJ,
  coral:    T.PALM,
  mushroom: T.MUSHROOM,
  ruins:    T.STONE_OBJ,
};

const BIOME_RESOURCES = {
  tropical: ['wood', 'coconut', 'rope', 'leaf'],
  volcanic: ['obsidian', 'stone', 'flint'],
  arctic:   ['stone', 'herb', 'flint'],
  swamp:    ['rope', 'herb', 'wood', 'leaf'],
  desert:   ['stone', 'flint', 'herb'],
  coral:    ['coral', 'pearl', 'fish'],
  mushroom: ['herb', 'leaf', 'wood'],
  ruins:    ['stone', 'rope', 'flint'],
};

class World {
  constructor() {
    this.tiles = new Uint8Array(W * H);
    this.islands = [];
    this.resourceNodes = []; // {x, y, item, qty, respawnIn}
    this.npcSpawns = [];     // {x, y, tribeIdx}
    this.caveEntrances = []; // {x, y, islandIdx}
    this._generate();
  }

  _generate() {
    const rng = seededRng(42);
    // Fill all with deep sea
    this.tiles.fill(T.DEEP_SEA);

    ISLAND_DEFS.forEach((def, idx) => {
      const { cx, cy, rx, ry, biome, hasRaft, hasCave, tribe, story } = def;
      const innerTile = BIOME_INNER[biome];
      const treeTile  = BIOME_TREE[biome];
      const resources = BIOME_RESOURCES[biome];

      // Shallow water ring around island
      ring(this.tiles, cx, cy, rx + 3, ry + 3, 0.6, T.WATER_SHALLOW);
      // Beach / sand ring
      ring(this.tiles, cx, cy, rx, ry, 0.7, T.SAND);
      // Inner terrain
      ellipse(this.tiles, cx, cy, Math.floor(rx * 0.75), Math.floor(ry * 0.75), innerTile);

      // Trees / objects scattered
      const treeCount = 3 + Math.floor(rng() * 5);
      for (let t = 0; t < treeCount; t++) {
        const tx = cx + Math.floor((rng() - 0.5) * rx * 1.2);
        const ty = cy + Math.floor((rng() - 0.5) * ry * 1.2);
        if (this.getTile(tx, ty) === innerTile)
          this.setTile(tx, ty, treeTile);
      }

      // Resource spots
      const resCount = 4 + Math.floor(rng() * 6);
      for (let r = 0; r < resCount; r++) {
        const rx2 = cx + Math.floor((rng() - 0.5) * rx * 1.5);
        const ry2 = cy + Math.floor((rng() - 0.5) * ry * 1.5);
        if (!TILE_SOLID.has(this.getTile(rx2, ry2)) && !TILE_WATER.has(this.getTile(rx2, ry2))) {
          const item = resources[Math.floor(rng() * resources.length)];
          this.resourceNodes.push({ x: rx2, y: ry2, item, qty: 1 + Math.floor(rng() * 3), respawnIn: 0 });
          this.setTile(rx2, ry2, T.ITEM_SPOT);
        }
      }

      // Cave entrance
      if (hasCave) {
        const caveTile = { x: cx - 1, y: cy - Math.floor(ry * 0.6) };
        this.setTile(caveTile.x, caveTile.y, T.CAVE_ENT);
        this.caveEntrances.push({ ...caveTile, islandIdx: idx });
      }

      // Tribe hut
      if (tribe) {
        const hutX = cx + Math.floor(rx * 0.4);
        const hutY = cy + 1;
        this.setTile(hutX, hutY, T.TRIBE_HUT);
        this.npcSpawns.push({ x: hutX + 1, y: hutY, tribeIdx: idx, attitude: tribe });
      }

      // Raft components on starting island
      if (hasRaft) {
        this.resourceNodes.push({ x: cx + 2, y: cy + 2, item: 'wood',  qty: 5, respawnIn: 0 });
        this.resourceNodes.push({ x: cx - 2, y: cy + 2, item: 'rope',  qty: 3, respawnIn: 0 });
        this.setTile(cx + 2, cy + 2, T.ITEM_SPOT);
        this.setTile(cx - 2, cy + 2, T.ITEM_SPOT);
      }

      this.islands.push({ ...def, idx, story });
    });
  }

  getTile(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) return T.DEEP_SEA;
    return this.tiles[y * W + x];
  }

  setTile(x, y, tile) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    this.tiles[y * W + x] = tile;
  }

  isSolid(x, y) {
    return TILE_SOLID.has(this.getTile(x, y));
  }

  isWater(x, y) {
    return TILE_WATER.has(this.getTile(x, y));
  }

  // Returns resource node at tile position, or null
  getResource(x, y) {
    return this.resourceNodes.find(n => n.x === x && n.y === y && n.qty > 0) || null;
  }

  tickRespawn() {
    for (const node of this.resourceNodes) {
      if (node.qty === 0 && node.respawnIn > 0) {
        node.respawnIn--;
        if (node.respawnIn === 0) {
          node.qty = 1;
          this.setTile(node.x, node.y, T.ITEM_SPOT);
        }
      }
    }
  }

  getNpcAt(x, y) {
    return this.npcSpawns.find(n => n.x === x && n.y === y) || null;
  }

  getCaveAt(x, y) {
    return this.caveEntrances.find(c => c.x === x && c.y === y) || null;
  }

  getIslandAt(tileX, tileY) {
    for (const island of this.islands) {
      const dx = tileX - island.cx;
      const dy = tileY - island.cy;
      if ((dx*dx)/(island.rx*island.rx) + (dy*dy)/(island.ry*island.ry) <= 1.5)
        return island;
    }
    return null;
  }
}

const RAFT_TIER = { NONE: 0, LOG: 1, OUTRIGGER: 2, SAIL: 3 };

const MOVE_SPEED = 0.055;
const TURN_SPEED = 0.045;
const COLLISION_R = 0.25;

class Player {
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
const ACTS = [
  {
    id: 0,
    title: 'Пробуждение',
    text: 'Ты нашёл обломки корабля. На борту выбита надпись: "ЭКС-ПИДИЦИЯ-7". Что это значит?',
    hint: 'Найди обломки на стартовом острове.',
  },
  {
    id: 1,
    title: 'Огонь под землёй',
    text: 'В вулканической пещере найдена карта архипелага — нарисована чьей-то рукой ОЧЕНЬ давно. Ты здесь не первый.',
    hint: 'Исследуй подводную пещеру вулканического острова.',
  },
  {
    id: 2,
    title: 'Голос льда',
    text: 'Старец из арктического племени рассказал о "Хранителях Архипелага" — тайном ордене, который выбирает "испытуемых".',
    hint: 'Поговори с племенем на арктическом острове.',
  },
  {
    id: 3,
    title: 'Болотная правда',
    text: 'Шаман болотного племени знает твоё имя. "Мы ждали тебя, избранный". Орден знал о твоём корабле.',
    hint: 'Найди шамана на болотном острове.',
  },
  {
    id: 4,
    title: 'Коралловый ключ',
    text: 'На дне кораллового рифа — металлический ящик с символом экспедиции. Внутри — зашифрованные координаты.',
    hint: 'Нырни в коралловую пещеру.',
  },
  {
    id: 5,
    title: 'Руины говорят',
    text: 'Древние надписи в руинах открывают правду: архипелаг — испытательный полигон Хранителей. Прошедший — получает "Дар".',
    hint: 'Расшифруй руины на острове Руин.',
  },
  {
    id: 6,
    title: 'Сердце вулкана',
    text: 'В самом глубоком кратере — маяк. Он работает. Кто-то знает, что ты здесь. И ждёт сигнала.',
    hint: 'Доберись до маяка в кальдере.',
  },
  {
    id: 7,
    title: 'Выход',
    text: 'На финальном острове — субмарина Хранителей. Ты прошёл испытание. Теперь выбор: остаться и стать Хранителем — или уплыть домой навсегда.',
    hint: 'Достигни острова Руин на юго-востоке (200, 200).',
  },
];

class Story {
  constructor() {
    this.found = new Set(); // set of act IDs found
    this.ending = null;     // 'keeper' | 'escape' | null
  }

  unlock(actId) {
    if (this.found.has(actId)) return null;
    this.found.add(actId);
    return ACTS[actId];
  }

  getAct(id) { return ACTS[id]; }

  get progress() { return this.found.size; }
  get total()    { return ACTS.length; }
  get complete() { return this.found.size >= ACTS.length; }

  getHint() {
    for (const act of ACTS)
      if (!this.found.has(act.id)) return act.hint;
    return 'Все тайны раскрыты. Финал ждёт тебя.';
  }

  chooseEnding(choice) {
    this.ending = choice; // 'keeper' | 'escape'
  }
}
const TRIBE_DATA = [
  // idx matches island index in ISLAND_DEFS
  {
    name: 'Племя Тропиков',
    greeting: 'Привет, чужестранец! Мы рады гостям.',
    trades: [
      { give: { id: 'fish', qty: 3 },    get: { id: 'rope',   qty: 2 } },
      { give: { id: 'wood', qty: 5 },    get: { id: 'coconut',qty: 3 } },
    ],
    storyClue: null,
  },
  {
    name: 'Огненные',
    greeting: 'Убирайся! Чужак не пройдёт дальше.',
    trades: [],
    storyClue: null,
  },
  {
    name: 'Ледяные Старцы',
    greeting: 'Мы ждали тебя много зим, странник.',
    trades: [
      { give: { id: 'wood', qty: 4 },    get: { id: 'herb',   qty: 5 } },
      { give: { id: 'coral',qty: 2 },    get: { id: 'torch',  qty: 2 } },
    ],
    storyClue: 2,
  },
  {
    name: 'Болотные Шаманы',
    greeting: 'О... ты наконец пришёл. Шаман тебя звал.',
    trades: [
      { give: { id: 'fish',  qty: 5 },   get: { id: 'potion', qty: 1 } },
      { give: { id: 'pearl', qty: 2 },   get: { id: 'diving_gear', qty: 1 } },
    ],
    storyClue: 3,
  },
  {
    name: 'Торговцы Пустыни',
    greeting: 'Торговля — наш закон. Что принёс?',
    trades: [
      { give: { id: 'stone', qty: 5 },   get: { id: 'rope',   qty: 3 } },
      { give: { id: 'flint', qty: 3 },   get: { id: 'torch',  qty: 3 } },
    ],
    storyClue: null,
  },
  {
    name: 'Коралловые Ныряльщики',
    greeting: 'Привет! Хочешь узнать, что под водой?',
    trades: [
      { give: { id: 'wood',  qty: 3 },   get: { id: 'pearl',  qty: 2 } },
      { give: { id: 'herb',  qty: 4 },   get: { id: 'coral',  qty: 3 } },
    ],
    storyClue: 4,
  },
  {
    name: 'Грибники',
    greeting: 'Грибы говорят нам всё. Присядь, послушай.',
    trades: [
      { give: { id: 'fish',  qty: 2 },   get: { id: 'herb',   qty: 6 } },
    ],
    storyClue: null,
  },
  {
    name: 'Стражи Руин',
    greeting: 'Стой. Только достойный войдёт в наш город.',
    trades: [
      { give: { id: 'pearl', qty: 5 },   get: { id: 'obsidian',qty: 3 } },
      { give: { id: 'coral', qty: 4 },   get: { id: 'sail',    qty: 1 } },
    ],
    storyClue: 5,
  },
  null, null, // islands 8,9 no tribe
  {
    name: 'Северные Охотники',
    greeting: 'Хо! Гость с юга. Давно не видели людей.',
    trades: [
      { give: { id: 'wood',  qty: 6 },   get: { id: 'rope',   qty: 4 } },
    ],
    storyClue: null,
  },
  {
    name: 'Болотные Отшельники',
    greeting: 'Тихо... нас не трогай и мы не тронем.',
    trades: [
      { give: { id: 'stone', qty: 3 },   get: { id: 'herb',   qty: 4 } },
    ],
    storyClue: null,
  },
  {
    name: 'Хранители',
    greeting: 'Наконец-то. Испытание пройдено. Ты достиг финала.',
    trades: [],
    storyClue: 7,
  },
  null, null, null,
  {
    name: 'Торговцы Востока',
    greeting: 'Товары! Обменяем что угодно.',
    trades: [
      { give: { id: 'fish',  qty: 4 },   get: { id: 'torch',  qty: 2 } },
      { give: { id: 'herb',  qty: 3 },   get: { id: 'rope',   qty: 3 } },
    ],
    storyClue: null,
  },
  null, null, null,
  {
    name: 'Дикари',
    greeting: 'ААААА!!!',
    trades: [],
    storyClue: null,
  },
];

class NpcSystem {
  constructor() {
    this.attitudes = {}; // islandIdx → attitude delta (-2..+2)
  }

  getData(islandIdx) {
    return TRIBE_DATA[islandIdx] || null;
  }

  getAttitude(spawn) {
    const base = spawn.attitude; // 'friendly'|'neutral'|'hostile'
    const delta = this.attitudes[spawn.tribeIdx] || 0;
    const score = { friendly: 1, neutral: 0, hostile: -1 }[base] + delta;
    if (score >= 1) return 'friendly';
    if (score <= -1) return 'hostile';
    return 'neutral';
  }

  gift(spawn, player, itemId, qty) {
    if (!player.hasItem(itemId, qty)) return 'Нет такого предмета.';
    player.removeItem(itemId, qty);
    this.attitudes[spawn.tribeIdx] = Math.min(2, (this.attitudes[spawn.tribeIdx] || 0) + 1);
    return `Ты подарил ${qty}x ${itemId}. Отношение улучшилось!`;
  }

  trade(spawn, player, tradeIdx) {
    const data = this.getData(spawn.tribeIdx);
    if (!data || !data.trades[tradeIdx]) return 'Такой сделки нет.';
    if (this.getAttitude(spawn) === 'hostile') return 'Они не хотят торговать с тобой.';
    const t = data.trades[tradeIdx];
    if (!player.hasItem(t.give.id, t.give.qty))
      return `Нужно: ${t.give.qty}x ${t.give.id}`;
    player.removeItem(t.give.id, t.give.qty);
    player.addItem(t.get.id, t.get.qty);
    return `Обмен: ${t.give.qty}x ${t.give.id} → ${t.get.qty}x ${t.get.id}`;
  }

  attack(spawn) {
    this.attitudes[spawn.tribeIdx] = Math.max(-2, (this.attitudes[spawn.tribeIdx] || 0) - 2);
    return 'Ты атаковал племя! Отношение резко упало.';
  }
}

const CAVE_LOOT = {
  0: [],
  1: [{ id: 'obsidian', qty: 2 }, { id: 'tablet', qty: 1 }],  // volcanic — story 1
  2: [{ id: 'pearl', qty: 3 }, { id: 'herb', qty: 4 }],        // arctic
  4: [{ id: 'coral', qty: 5 }, { id: 'pearl', qty: 2 }, { id: 'tablet', qty: 1 }], // coral — story 4
  7: [{ id: 'tablet', qty: 1 }, { id: 'obsidian', qty: 3 }],   // ruins
  9: [{ id: 'tablet', qty: 1 }, { id: 'flint', qty: 3 }],      // lava — story 6
  12:[{ id: 'tablet', qty: 1 }, { id: 'pearl', qty: 4 }],      // final — story 7
};

const CAVE_HAZARDS = {
  1: { name: 'Электрический угорь', damage: 15 },
  7: { name: 'Акула', damage: 25 },
  9: { name: 'Магма-слизень', damage: 20 },
};

class UnderwaterCave {
  constructor(islandIdx) {
    this.islandIdx = islandIdx;
    this.explored  = false;
    this.loot      = (CAVE_LOOT[islandIdx] || []).map(l => ({ ...l, taken: false }));
    this.hazard    = CAVE_HAZARDS[islandIdx] || null;
    this.depth     = 0; // 0-10, increases as player descends
    this.storyActId = this._storyAct();
  }

  _storyAct() {
    const map = { 1: 1, 2: 2, 4: 4, 7: 5, 9: 6, 12: 7 };
    return map[this.islandIdx] ?? -1;
  }

  // Returns array of events when player enters
  enter(player) {
    if (!player.hasItem('diving_gear') && !player.isDiving) {
      return [{ type: 'msg', text: 'Нужно снаряжение для дайвинга (торгуй с племенем болота).' }];
    }
    player.isDiving = true;
    const events = [{ type: 'msg', text: `🌊 Ты нырнул в подводную пещеру острова ${this.islandIdx + 1}. Воздух убывает!` }];

    if (this.hazard) {
      events.push({ type: 'hazard', name: this.hazard.name, damage: this.hazard.damage });
    }
    return events;
  }

  // Returns loot events
  collectLoot(player) {
    const events = [];
    for (const item of this.loot) {
      if (!item.taken) {
        item.taken = true;
        player.addItem(item.id, item.qty);
        events.push({ type: 'loot', id: item.id, qty: item.qty,
          text: `Найдено: ${item.qty}x ${item.id}` });
      }
    }
    if (events.length === 0) events.push({ type: 'msg', text: 'Пещера уже обыскана.' });
    return events;
  }

  exit(player) {
    player.isDiving = false;
    player.breath   = player.maxBreath;
    this.explored   = true;
    return [{ type: 'msg', text: '🏖️ Ты выбрался на поверхность. Дыхание восстановлено.' }];
  }
}

// Wall colors per tile type
const WALL_COLOR = {
  [T.ROCK]:       [120, 110, 100],
  [T.LAVA]:       [220,  80,  20],
  [T.TREE]:       [ 30, 100,  30],
  [T.PALM]:       [ 50, 130,  30],
  [T.STONE_OBJ]:  [100, 100,  90],
  [T.TRIBE_HUT]:  [160, 130,  90],
  [T.CAVE_ENT]:   [ 20,  20,  20],
  [T.MUSHROOM]:   [170,  80, 200],
  [T.RUINS]:      [140, 110,  80],
};

// Floor colors per tile type
const FLOOR_COLOR = {
  [T.DEEP_SEA]:      [ 10,  42,  74],
  [T.SEA]:           [ 26, 107, 159],
  [T.WATER_SHALLOW]: [ 33, 150, 196],
  [T.SAND]:          [232, 213, 163],
  [T.GRASS]:         [ 76, 175,  80],
  [T.JUNGLE]:        [ 46, 125,  50],
  [T.SWAMP]:         [ 85, 139,  47],
  [T.SNOW]:          [220, 235, 245],
  [T.MUSHROOM]:      [100,  50, 130],
  [T.RUINS]:         [130, 110,  90],
  [T.LAVA]:          [200,  60,  10],
  [T.ITEM_SPOT]:     [240, 200,  60],
};

// Sky gradient stops per biome
const BIOME_SKY = {
  tropical:  ['#87CEEB', '#1a6b9f'],
  volcanic:  ['#c0451a', '#3b0d0d'],
  arctic:    ['#d0e8f8', '#7bafd4'],
  swamp:     ['#556b2f', '#2a3a1a'],
  desert:    ['#f4a460', '#c68642'],
  coral:     ['#40c4ff', '#0277bd'],
  mushroom:  ['#9c27b0', '#4a148c'],
  ruins:     ['#607d8b', '#263238'],
  sea:       ['#1565c0', '#0a1a4a'],
};

const FOV   = Math.PI / 2.8;   // ~64 degrees
const HALF  = FOV / 2;

class Renderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.world  = world;
    this.fog    = new Uint8Array(WORLD_W * WORLD_H);
    this._zbuf  = [];   // z-buffer per column
    this._curBiome = 'sea';
  }

  fogReveal(tx, ty, radius) {
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx*dx + dy*dy > radius*radius) continue;
        const nx = tx+dx, ny = ty+dy;
        if (nx<0||ny<0||nx>=WORLD_W||ny>=WORLD_H) continue;
        const d = Math.sqrt(dx*dx+dy*dy);
        this.fog[ny*WORLD_W+nx] = d < radius*0.55 ? 2 : 1;
      }
  }

  render(player, isDiving) {
    const { ctx, canvas, world } = this;
    const W = canvas.width, H = canvas.height;

    const island = world.getIslandAt(player.x, player.y);
    this._curBiome = isDiving ? 'sea' : (island ? island.biome : 'sea');

    if (isDiving) {
      this._renderUnderwater(player, W, H);
    } else {
      this._renderSky(player, W, H);
      this._renderFloorCeiling(player, W, H);
      this._renderWalls(player, W, H);
    }

    this._renderMinimap(player, W, H);
    this._renderCrosshair(W, H);
  }

  _renderSky(player, W, H) {
    const { ctx } = this;
    const horizon = H / 2 + player.pitch;
    const sky = BIOME_SKY[this._curBiome] || BIOME_SKY.sea;
    // Sky fills from top to horizon
    const grad = ctx.createLinearGradient(0, 0, 0, horizon);
    grad.addColorStop(0, sky[0]);
    grad.addColorStop(1, sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, Math.max(0, horizon));
    // If looking far down, fill the gap below horizon with ground color
    if (horizon < 0) {
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, W, H);
    }
  }

  _renderUnderwater(player, W, H) {
    const { ctx } = this;
    // Dark blue gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#001a40');
    grad.addColorStop(1, '#003366');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Bioluminescent particles
    ctx.fillStyle = 'rgba(0,255,180,0.25)';
    for (let i = 0; i < 60; i++) {
      const bx = ((Math.floor(player.wx * 7 + i * 31)) % W + W) % W;
      const by = ((Math.floor(player.wy * 11 + i * 47)) % H + H) % H;
      ctx.beginPath();
      ctx.arc(bx, by, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
    // Caustic lines
    ctx.strokeStyle = 'rgba(100,200,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, H * 0.3 + i * 30);
      ctx.bezierCurveTo(W*0.3, H*0.2+i*25, W*0.7, H*0.4+i*35, W, H*0.3+i*30);
      ctx.stroke();
    }
  }

  _renderFloorCeiling(player, W, H) {
    const { ctx, world } = this;
    const posX = player.wx, posY = player.wy;
    const angle = player.angle;
    const dirX = Math.cos(angle), dirY = Math.sin(angle);
    const planeLen = Math.tan(HALF);
    const planeX = -dirY * planeLen, planeY = dirX * planeLen;

    const halfH = (H >> 1) + player.pitch;
    const imageData = ctx.createImageData(W, H);
    const data = imageData.data;

    for (let y = Math.floor(halfH) + 1; y < H; y++) {
      if (y - halfH < 0.5) continue;
      const rowDist = (H >> 1) / (y - halfH);

      const floorStepX = rowDist * 2 * planeX / W;
      const floorStepY = rowDist * 2 * planeY / W;

      let floorX = posX + rowDist * (dirX - planeX);
      let floorY = posY + rowDist * (dirY - planeY);

      for (let x = 0; x < W; x++) {
        const tx = Math.floor(floorX), ty = Math.floor(floorY);
        const tile = world.getTile(tx, ty);
        const fogVal = this.fog[ty * WORLD_W + tx];
        const [fr, fg, fb] = FLOOR_COLOR[tile] || [50, 50, 50];

        // distance dimming
        const dim = Math.max(0.15, 1 - rowDist * 0.08);
        const fog  = fogVal === 0 ? 0 : fogVal === 1 ? 0.45 : 1;
        const f    = dim * fog;

        const i = (y * W + x) * 4;
        data[i]   = fr * f;
        data[i+1] = fg * f;
        data[i+2] = fb * f;
        data[i+3] = 255;

        floorX += floorStepX;
        floorY += floorStepY;
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }

  _renderWalls(player, W, H) {
    const { ctx, world } = this;
    const posX = player.wx, posY = player.wy;
    const angle = player.angle;
    const dirX = Math.cos(angle), dirY = Math.sin(angle);
    const planeLen = Math.tan(HALF);
    const planeX = -dirY * planeLen, planeY = dirX * planeLen;
    const halfH = (H >> 1) + player.pitch;

    this._zbuf.length = W;

    for (let x = 0; x < W; x++) {
      const cameraX = 2 * x / W - 1;
      const rayDX = dirX + planeX * cameraX;
      const rayDY = dirY + planeY * cameraX;

      let mapX = Math.floor(posX), mapY = Math.floor(posY);

      // DDA setup
      const dDX = Math.abs(rayDX) < 1e-10 ? 1e30 : Math.abs(1 / rayDX);
      const dDY = Math.abs(rayDY) < 1e-10 ? 1e30 : Math.abs(1 / rayDY);
      let stepX, stepY, sideDistX, sideDistY;

      if (rayDX < 0) { stepX = -1; sideDistX = (posX - mapX) * dDX; }
      else           { stepX =  1; sideDistX = (mapX + 1 - posX) * dDX; }
      if (rayDY < 0) { stepY = -1; sideDistY = (posY - mapY) * dDY; }
      else           { stepY =  1; sideDistY = (mapY + 1 - posY) * dDY; }

      let hit = false, side = 0, dist = 0;
      let hitTile = 0;
      const MAX_DIST = 24;

      for (let step = 0; step < MAX_DIST * 4 && !hit; step++) {
        if (sideDistX < sideDistY) { sideDistX += dDX; mapX += stepX; side = 0; }
        else                        { sideDistY += dDY; mapY += stepY; side = 1; }
        hitTile = world.getTile(mapX, mapY);
        if (world.isSolid(mapX, mapY)) { hit = true; }
        // also stop at CAVE_ENT as a wall
        if (hitTile === T.CAVE_ENT) { hit = true; }
      }

      if (!hit) { this._zbuf[x] = MAX_DIST; continue; }

      dist = side === 0
        ? (mapX - posX + (1 - stepX) / 2) / rayDX
        : (mapY - posY + (1 - stepY) / 2) / rayDY;

      dist = Math.max(0.01, dist);
      this._zbuf[x] = dist;

      const lineH = Math.min(H * 3, Math.floor(H / dist));
      const drawStart = Math.max(0, halfH - lineH >> 1);
      const drawEnd   = Math.min(H - 1, halfH + lineH >> 1);

      // Wall color
      const fogVal = this.fog[mapY * WORLD_W + mapX];
      const [wr, wg, wb] = WALL_COLOR[hitTile] || [160, 140, 120];
      const brightness = Math.max(0.1, Math.min(1, 1.8 / (dist + 0.3)));
      const sideDim    = side === 1 ? 0.72 : 1;
      const fogDim     = fogVal === 0 ? 0 : fogVal === 1 ? 0.4 : 1;
      const f = brightness * sideDim * fogDim;

      ctx.fillStyle = `rgb(${wr*f|0},${wg*f|0},${wb*f|0})`;
      ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
    }
  }

  _renderMinimap(player, W, H) {
    const { ctx, world } = this;
    const mSize = 120, tSize = 3;
    const cols = Math.floor(mSize / tSize);
    const mx = W - mSize - 10, my = 10;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(mx - 2, my - 2, mSize + 4, mSize + 4);

    const startX = Math.floor(player.wx) - cols / 2;
    const startY = Math.floor(player.wy) - cols / 2;

    const MCOLOR = {
      [T.DEEP_SEA]: '#0a2a4a', [T.SEA]: '#1a6b9f', [T.WATER_SHALLOW]: '#2196c4',
      [T.SAND]: '#e8d5a3', [T.GRASS]: '#4caf50', [T.JUNGLE]: '#2e7d32',
      [T.ROCK]: '#757575', [T.LAVA]: '#e64a19', [T.SNOW]: '#cce8ff',
      [T.SWAMP]: '#558b2f', [T.CAVE_ENT]: '#111', [T.TREE]: '#1b5e20',
      [T.PALM]: '#33691e', [T.STONE_OBJ]: '#616161', [T.TRIBE_HUT]: '#a1887f',
      [T.ITEM_SPOT]: '#ffd54f', [T.MUSHROOM]: '#ab47bc', [T.RUINS]: '#8d6e63',
    };

    for (let ty = 0; ty < cols; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const wx = Math.floor(startX + tx), wy = Math.floor(startY + ty);
        const fog = wx >= 0 && wy >= 0 && wx < WORLD_W && wy < WORLD_H
          ? this.fog[wy * WORLD_W + wx] : 0;
        if (fog === 0) continue;
        const tile = world.getTile(wx, wy);
        ctx.fillStyle = MCOLOR[tile] || '#333';
        ctx.globalAlpha = fog === 1 ? 0.5 : 1;
        ctx.fillRect(mx + tx * tSize, my + ty * tSize, tSize, tSize);
      }
    }
    ctx.globalAlpha = 1;

    // Player dot + direction line
    const px = mx + cols/2 * tSize, py = my + cols/2 * tSize;
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(player.angle) * 7, py + Math.sin(player.angle) * 7);
    ctx.stroke();
  }

  _renderCrosshair(W, H) {
    const { ctx } = this;
    const cx = W/2, cy = H/2, sz = 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - sz, cy); ctx.lineTo(cx + sz, cy);
    ctx.moveTo(cx, cy - sz); ctx.lineTo(cx, cy + sz);
    ctx.stroke();
  }
}

class UI {
  constructor(canvas, player, story, npcSystem) {
    this.canvas    = canvas;
    this.ctx       = canvas.getContext('2d');
    this.player    = player;
    this.story     = story;
    this.npcSystem = npcSystem;

    this.showInventory = false;
    this.showMap       = false;
    this.showCraft     = false;
    this.dialogue      = null; // { npc, lines, choices, tradeIdx }
    this.message       = null; // { text, timer }
    this.storyPopup    = null; // { act }
    this.endingPopup   = null; // { text }
  }

  showMsg(text, duration = 3000) {
    this.message = { text, timer: duration };
  }

  showStoryAct(act) {
    this.storyPopup = { act };
  }

  showEnding(text) {
    this.endingPopup = { text };
  }

  openDialogue(spawn, npcData, attitude) {
    const trades = npcData.trades.map((t, i) =>
      `${i+1}. Обмен: ${t.give.qty}x ${ITEMS[t.give.id]?.name} → ${t.get.qty}x ${ITEMS[t.get.id]?.name}`
    );
    this.dialogue = {
      spawn,
      npcData,
      attitude,
      trades,
      phase: 'main', // 'main' | 'trade'
    };
  }

  closeDialogue() { this.dialogue = null; }

  tick(dt) {
    if (this.message) {
      this.message.timer -= dt;
      if (this.message.timer <= 0) this.message = null;
    }
  }

  render(world) {
    const { ctx, canvas, player } = this;
    const W = canvas.width, H = canvas.height;

    // Stats bars (top-left)
    this._drawBars(ctx, player, W, H);

    // Hotbar (bottom centre)
    this._drawHotbar(ctx, player, W, H);

    // Raft indicator
    if (player.onRaft) {
      ctx.fillStyle = 'rgba(255,165,0,0.85)';
      this._roundRect(ctx, W/2 - 60, 10, 120, 24, 6);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⛵ НА ПЛОТУ — [Q] сойти', W/2, 27);
      ctx.textAlign = 'left';
    }

    // Story progress (top-right)
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    this._roundRect(ctx, W - 160, 10, 150, 24, 6);
    ctx.fillStyle = '#ffd54f';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`📜 Тайна: ${this.story.progress}/${this.story.total}`, W - 18, 27);
    ctx.textAlign = 'left';

    // Controls hint (bottom-right)
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    this._roundRect(ctx, W - 200, H - 100, 190, 90, 8);
    ctx.fillStyle = '#ccc';
    ctx.font = '11px monospace';
    const hints = ['WASD — движение','Мышь — поворот + взгляд','E — взаимодействие','R — плот','Клик на экран — точный прицел','C — крафт  I — инвентарь  M — карта'];
    hints.forEach((h, i) => ctx.fillText(h, W - 195, H - 85 + i * 14));

    // Message
    if (this.message) {
      const alpha = Math.min(1, this.message.timer / 500);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      this._roundRect(ctx, W/2 - 220, H/2 - 20, 440, 40, 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.message.text, W/2, H/2 + 5);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    // Inventory overlay
    if (this.showInventory) this._drawInventory(ctx, player, W, H);

    // Craft overlay
    if (this.showCraft) this._drawCraft(ctx, player, W, H);

    // Dialogue overlay
    if (this.dialogue) this._drawDialogue(ctx, W, H);

    // Story popup
    if (this.storyPopup) this._drawStoryPopup(ctx, W, H);

    // Ending popup
    if (this.endingPopup) this._drawEndingPopup(ctx, W, H);

    // Map overlay
    if (this.showMap) this._drawMap(ctx, world, player, W, H);
  }

  _drawBars(ctx, player, W, H) {
    const bars = [
      { label: '❤️', val: player.hp,     max: player.maxHp,     color: '#e53935' },
      { label: '🍖', val: player.hunger, max: player.maxHunger, color: '#fb8c00' },
      { label: '💧', val: player.thirst, max: player.maxThirst, color: '#1e88e5' },
      { label: '🌊', val: player.breath, max: player.maxBreath, color: '#00acc1' },
    ];
    bars.forEach((bar, i) => {
      const bx = 10, by = 10 + i * 26, bw = 130, bh = 18;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      this._roundRect(ctx, bx, by, bw, bh, 4);
      ctx.fillStyle = bar.color;
      this._roundRect(ctx, bx, by, bw * bar.val / bar.max, bh, 4);
      ctx.fillStyle = '#fff';
      ctx.font = '11px sans-serif';
      ctx.fillText(`${bar.label} ${Math.ceil(bar.val)}`, bx + 4, by + 13);
    });
  }

  _drawHotbar(ctx, player, W, H) {
    const slots = 8;
    const size  = 44;
    const gap   = 4;
    const totalW = slots * (size + gap) - gap;
    const startX = W/2 - totalW/2;
    const startY = H - size - 10;

    for (let i = 0; i < slots; i++) {
      const sx = startX + i * (size + gap);
      const selected = i === player.hotbarIdx;
      ctx.fillStyle = selected ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.55)';
      this._roundRect(ctx, sx, startY, size, size, 6);
      if (selected) {
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2;
        this._roundRectStroke(ctx, sx, startY, size, size, 6);
      }
      const item = player.inventory[i];
      if (item) {
        const def = ITEMS[item.id];
        ctx.font = '22px serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(def?.icon || '?', sx + size/2, startY + 28);
        if (item.qty > 1) {
          ctx.font = 'bold 10px sans-serif';
          ctx.fillStyle = '#ffd54f';
          ctx.fillText(item.qty, sx + size - 8, startY + size - 4);
        }
        ctx.textAlign = 'left';
      }
      // Slot number
      ctx.font = '9px sans-serif';
      ctx.fillStyle = '#888';
      ctx.fillText(i + 1, sx + 3, startY + 11);
    }
  }

  _drawInventory(ctx, player, W, H) {
    const cols = 5, rows = 4, size = 54, gap = 6;
    const pw = cols * (size + gap) + 20;
    const ph = rows * (size + gap) + 60;
    const ox = W/2 - pw/2, oy = H/2 - ph/2;

    ctx.fillStyle = 'rgba(10,20,40,0.92)';
    this._roundRect(ctx, ox, oy, pw, ph, 12);
    ctx.strokeStyle = '#455a64';
    ctx.lineWidth = 2;
    this._roundRectStroke(ctx, ox, oy, pw, ph, 12);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ИНВЕНТАРЬ  [I] закрыть', ox + pw/2, oy + 22);
    ctx.textAlign = 'left';

    for (let i = 0; i < 20; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const sx = ox + 10 + col * (size + gap);
      const sy = oy + 35 + row * (size + gap);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      this._roundRect(ctx, sx, sy, size, size, 6);
      const item = player.inventory[i];
      if (item) {
        const def = ITEMS[item.id];
        ctx.font = '24px serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(def?.icon || '?', sx + size/2, sy + 32);
        ctx.font = '10px sans-serif';
        ctx.fillStyle = '#aaa';
        ctx.fillText(def?.name || item.id, sx + size/2, sy + size - 6);
        if (item.qty > 1) {
          ctx.font = 'bold 11px sans-serif';
          ctx.fillStyle = '#ffd54f';
          ctx.fillText('×' + item.qty, sx + size/2, sy + 46);
        }
        ctx.textAlign = 'left';
      }
    }
  }

  _drawCraft(ctx, player, W, H) {
    const pw = 320, ph = 200;
    const ox = W/2 - pw/2, oy = H/2 - ph/2;
    ctx.fillStyle = 'rgba(10,30,20,0.93)';
    this._roundRect(ctx, ox, oy, pw, ph, 12);
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 2;
    this._roundRectStroke(ctx, ox, oy, pw, ph, 12);

    ctx.fillStyle = '#a5d6a7';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚒️ КРАФТ ПЛОТА  [C] закрыть', ox + pw/2, oy + 22);

    const tiers = [
      { label: 'Бревенчатый плот', req: '5🪵 + 2🪢', tier: 0 },
      { label: 'Аутригер',         req: '8🪵 + 4🪢 + 3 бамбука', tier: 1 },
      { label: 'Парусный плот',    req: '10🪵 + 6🪢 + ⛵парус', tier: 2 },
    ];
    tiers.forEach((t, i) => {
      const sy = oy + 40 + i * 48;
      const active = player.raftTier === t.tier;
      ctx.fillStyle = active ? 'rgba(76,175,80,0.3)' : 'rgba(255,255,255,0.05)';
      this._roundRect(ctx, ox + 10, sy, pw - 20, 40, 6);
      ctx.fillStyle = active ? '#81c784' : '#ccc';
      ctx.font = '13px sans-serif';
      ctx.fillText(t.label, ox + 20, sy + 16);
      ctx.fillStyle = '#aaa';
      ctx.font = '11px sans-serif';
      ctx.fillText(t.req, ox + 20, sy + 32);
      if (active) {
        ctx.fillStyle = '#a5d6a7';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText('[ENTER] построить', ox + pw - 130, sy + 24);
      }
    });
    ctx.textAlign = 'left';
  }

  _drawDialogue(ctx, W, H) {
    const d = this.dialogue;
    const pw = 420, ph = 280;
    const ox = W/2 - pw/2, oy = H - ph - 60;

    ctx.fillStyle = 'rgba(10,15,30,0.95)';
    this._roundRect(ctx, ox, oy, pw, ph, 12);
    ctx.strokeStyle = '#546e7a';
    ctx.lineWidth = 2;
    this._roundRectStroke(ctx, ox, oy, pw, ph, 12);

    // NPC name + attitude
    const attColor = { friendly: '#81c784', neutral: '#fff176', hostile: '#ef9a9a' };
    ctx.fillStyle = attColor[d.attitude] || '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.npcData.name, ox + pw/2, oy + 24);

    ctx.fillStyle = '#b0bec5';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Отношение: ${d.attitude}`, ox + pw/2, oy + 42);

    // Greeting
    ctx.fillStyle = '#eceff1';
    ctx.font = 'italic 13px serif';
    this._wrapText(ctx, `"${d.npcData.greeting}"`, ox + 16, oy + 65, pw - 32, 18);

    // Choices
    const choices = [];
    if (d.attitude !== 'hostile') {
      d.trades.forEach((t, i) => choices.push({ key: String(i + 1), label: t }));
    }
    choices.push({ key: 'G', label: 'Подарить рыбу (улучшить отношения)' });
    choices.push({ key: 'ESC', label: 'Уйти' });

    choices.forEach((c, i) => {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      this._roundRect(ctx, ox + 10, oy + 110 + i * 34, pw - 20, 28, 5);
      ctx.fillStyle = '#80cbc4';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`[${c.key}]`, ox + 16, oy + 129 + i * 34);
      ctx.fillStyle = '#eceff1';
      ctx.font = '12px sans-serif';
      ctx.fillText(c.label, ox + 48, oy + 129 + i * 34);
    });
    ctx.textAlign = 'left';
  }

  _drawStoryPopup(ctx, W, H) {
    const act = this.storyPopup.act;
    const pw = 460, ph = 200;
    const ox = W/2 - pw/2, oy = H/2 - ph/2;

    ctx.fillStyle = 'rgba(5,10,25,0.97)';
    this._roundRect(ctx, ox, oy, pw, ph, 14);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 2;
    this._roundRectStroke(ctx, ox, oy, pw, ph, 14);

    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`📜 АКТ ${act.id + 1}: ${act.title}`, ox + pw/2, oy + 28);

    ctx.fillStyle = '#e0e0e0';
    ctx.font = '13px serif';
    this._wrapText(ctx, act.text, ox + 20, oy + 55, pw - 40, 20);

    ctx.fillStyle = '#90a4ae';
    ctx.font = '11px sans-serif';
    ctx.fillText('[ENTER / ESC] закрыть', ox + pw/2, oy + ph - 14);
    ctx.textAlign = 'left';
  }

  _drawEndingPopup(ctx, W, H) {
    const pw = 480, ph = 280;
    const ox = W/2 - pw/2, oy = H/2 - ph/2;

    ctx.fillStyle = 'rgba(0,5,15,0.98)';
    this._roundRect(ctx, ox, oy, pw, ph, 16);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 3;
    this._roundRectStroke(ctx, ox, oy, pw, ph, 16);

    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏁 ФИНАЛ', ox + pw/2, oy + 34);

    ctx.fillStyle = '#e8eaf6';
    ctx.font = '14px serif';
    this._wrapText(ctx, this.endingPopup.text, ox + 24, oy + 60, pw - 48, 22);

    ctx.fillStyle = '#80cbc4';
    ctx.font = '13px sans-serif';
    ctx.fillText('[1] Стать Хранителем   [2] Уплыть домой', ox + pw/2, oy + ph - 40);
    ctx.fillStyle = '#546e7a';
    ctx.font = '11px sans-serif';
    ctx.fillText('(Перезагрузи страницу для новой игры)', ox + pw/2, oy + ph - 18);
    ctx.textAlign = 'left';
  }

  _drawMap(ctx, world, player, W, H) {
    const mw = 420, mh = 420;
    const ox = W/2 - mw/2, oy = H/2 - mh/2;
    ctx.fillStyle = 'rgba(5,15,30,0.95)';
    this._roundRect(ctx, ox, oy, mw, mh, 14);
    ctx.strokeStyle = '#37474f';
    ctx.lineWidth = 2;
    this._roundRectStroke(ctx, ox, oy, mw, mh, 14);

    ctx.fillStyle = '#b0bec5';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🗺️ КАРТА АРХИПЕЛАГА  [M] закрыть', ox + mw/2, oy + 20);
    ctx.textAlign = 'left';

    const scale  = (mw - 30) / 256;
    const mapOx  = ox + 15;
    const mapOy  = oy + 30;
    const fogArr = world._renderer_fog || null; // passed externally if needed

    // Draw each island as a dot
    world.islands.forEach(isl => {
      const ix = mapOx + isl.cx * scale;
      const iy = mapOy + isl.cy * scale;
      const biomeColors = {
        tropical: '#4caf50', volcanic: '#e64a19', arctic: '#90caf9',
        swamp: '#558b2f',    desert: '#ffa000',   coral: '#00bcd4',
        mushroom: '#ab47bc', ruins: '#8d6e63',
      };
      ctx.fillStyle = biomeColors[isl.biome] || '#aaa';
      ctx.beginPath();
      const r = Math.max(isl.rx, isl.ry) * scale * 0.8;
      ctx.arc(ix, iy, Math.max(4, r), 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '9px sans-serif';
      ctx.fillText(isl.biome[0].toUpperCase(), ix - 3, iy + 3);
    });

    // Player dot
    const px2 = mapOx + player.x * scale;
    const py2 = mapOy + player.y * scale;
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(px2, py2, 4, 0, Math.PI*2);
    ctx.fill();

    // Hint
    ctx.fillStyle = '#78909c';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Подсказка: ${this.story.getHint()}`, ox + mw/2, oy + mh - 10);
    ctx.textAlign = 'left';
  }

  _wrapText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lineH;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  _roundRectStroke(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.stroke();
  }
}
class AudioSystem {
  constructor() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.3;
      this.masterGain.connect(this.ctx.destination);
      this._ambientNode = null;
      this._ambientType = null;
    } catch (e) {
      this.ctx = null;
    }
  }

  _note(freq, duration, type = 'sine', vol = 0.15) {
    if (!this.ctx) return;
    const osc  = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playCollect()  { this._note(880, 0.12, 'sine',   0.2); }
  playInteract() { this._note(440, 0.15, 'triangle',0.15); }
  playError()    { this._note(220, 0.2,  'sawtooth',0.1); }
  playStory()    {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this._note(f, 0.3, 'sine', 0.18), i * 120)
    );
  }
  playEnding() {
    [262, 330, 392, 523, 659].forEach((f, i) =>
      setTimeout(() => this._note(f, 0.5, 'sine', 0.2), i * 180)
    );
  }

  setAmbient(type) {
    if (!this.ctx || type === this._ambientType) return;
    this._ambientType = type;
    if (this._ambientNode) { this._ambientNode.stop(); this._ambientNode = null; }

    const freqs = {
      sea:       [110, 220],
      underwater:[55,  82],
      tropical:  [220, 330],
      volcanic:  [90,  135],
      arctic:    [165, 247],
    };
    const pair = freqs[type] || freqs.sea;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop   = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = pair[0] + pair[1];
    src.connect(filter);
    filter.connect(this.masterGain);
    src.start();
    this._ambientNode = src;
  }
}

const canvas = document.getElementById('game');
const world   = new World();
const player  = new Player(30, 30);
const story   = new Story();
const npcSys  = new NpcSystem();
const audio   = new AudioSystem();
const renderer = new Renderer(canvas, world);
const ui      = new UI(canvas, player, story, npcSys);

const caves = {};
world.caveEntrances.forEach(c => { caves[c.islandIdx] = new UnderwaterCave(c.islandIdx); });

setTimeout(() => {
  const act = story.unlock(0);
  if (act) { ui.showStoryAct(act); audio.playStory(); }
}, 1500);

// ── Input ──────────────────────────────────────────────────
// keys keyed by e.code (layout-independent) for movement
// keys_key keyed by e.key for character-sensitive actions
const keys = {};
window.addEventListener('keydown', e => {
  if (!keys[e.code]) handleKeyPress(e.key, e.code);
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// Mouse look — pointer lock (precision) + fallback (edge-based)
let mouseX = 0, mouseY = 0;

canvas.addEventListener('click', () => {
  if (!ui.dialogue && !ui.showInventory && !ui.showMap) canvas.requestPointerLock();
});

document.addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas) {
    // Pointer lock: use raw delta
    player.angle += e.movementX * 0.002;
    player.look(e.movementY * 0.6, canvas.height);
  } else {
    // Fallback: track absolute mouse position
    mouseX = e.clientX;
    mouseY = e.clientY;
  }
});

// Apply edge-based look every frame when no pointer lock
function applyMouseLook() {
  if (document.pointerLockElement === canvas) return;
  if (!ui.dialogue && !ui.showInventory && !ui.showMap && !ui.storyPopup) {
    const cx = canvas.width  / 2;
    const cy = canvas.height / 2;
    const dx = mouseX - cx;
    const dy = mouseY - cy;
    const deadzone = 80; // px from centre — no movement
    if (Math.abs(dx) > deadzone) player.angle += (dx - Math.sign(dx) * deadzone) * 0.00008;
    if (Math.abs(dy) > deadzone) player.look((dy - Math.sign(dy) * deadzone) * 0.12, canvas.height);
  }
}

function handleKeyPress(key, code) {
  // code = physical key (layout-independent), key = character
  const k = key.toLowerCase();
  const c = code; // e.g. 'KeyE', 'KeyR', 'Escape', 'Enter', 'Digit1'

  if (ui.storyPopup  && (c === 'Enter' || c === 'Escape')) { ui.storyPopup = null; return; }
  if (ui.endingPopup) {
    if (c === 'Digit1') { story.chooseEnding('keeper'); showEndingResult('keeper'); return; }
    if (c === 'Digit2') { story.chooseEnding('escape'); showEndingResult('escape'); return; }
    return;
  }
  if (ui.dialogue) { handleDialogueKey(key, code); return; }

  if (c === 'KeyI')   { ui.showInventory = !ui.showInventory; if (ui.showInventory) document.exitPointerLock(); return; }
  if (c === 'KeyM')   { ui.showMap       = !ui.showMap;       if (ui.showMap)       document.exitPointerLock(); return; }
  if (c === 'KeyC')   { ui.showCraft     = !ui.showCraft;     return; }
  if (c === 'Escape') { ui.showInventory = false; ui.showMap = false; ui.showCraft = false; ui.closeDialogue(); document.exitPointerLock(); return; }

  if (c >= 'Digit1' && c <= 'Digit8') { player.hotbarIdx = parseInt(c.slice(-1)) - 1; return; }

  if (c === 'KeyE')   { handleInteract(); return; }
  if (c === 'KeyR')   { handleRaft();     return; }
  if (c === 'Enter' && ui.showCraft) {
    const msg = player.tryCraftRaft();
    ui.showMsg(msg);
    audio[msg.includes('построен') || msg.includes('готов') ? 'playStory' : 'playError']();
    return;
  }
  if (c === 'KeyU' || c === 'KeyF') {
    const slot = player.inventory[player.hotbarIdx];
    if (slot) {
      const msg = player.consume(slot.id);
      if (msg) { ui.showMsg(msg); audio.playCollect(); }
      else ui.showMsg('Этот предмет нельзя использовать так.');
    }
    return;
  }
}

function handleDialogueKey(key, code) {
  const d = ui.dialogue;
  if (code === 'Escape') { ui.closeDialogue(); return; }
  // Digit keys 1-9 for trade
  if (code >= 'Digit1' && code <= 'Digit9') {
    const tradeIdx = parseInt(code.slice(-1)) - 1;
    if (d.npcData.trades[tradeIdx]) {
      const msg = npcSys.trade(d.spawn, player, tradeIdx);
      ui.showMsg(msg);
      audio[msg.includes('→') ? 'playCollect' : 'playError']();
    }
    return;
  }
  if (code === 'KeyG') {
    const msg = npcSys.gift(d.spawn, player, 'fish', 1);
    ui.showMsg(msg); audio.playCollect();
    d.attitude = npcSys.getAttitude(d.spawn);
    return;
  }
  if (d.npcData.storyClue != null && code === 'Enter') {
    const act = story.unlock(d.npcData.storyClue);
    if (act) { ui.storyPopup = { act }; audio.playStory(); }
    ui.closeDialogue();
  }
}

function handleInteract() {
  // Resource in current or adjacent tile
  const res = world.getResource(player.x, player.y)
    || findAdjacent(world.getResource.bind(world));
  if (res && res.qty > 0) {
    const collected = res.qty;
    const ok = player.addItem(res.item, collected);
    if (ok) {
      res.qty = 0; res.respawnIn = 300;
      world.setTile(res.x, res.y, T.GRASS);
      ui.showMsg(`Подобрал ${collected}x ${res.item}`);
      audio.playCollect();
    } else { ui.showMsg('Инвентарь полон!'); audio.playError(); }
    return;
  }

  // NPC
  const npcSpawn = findAdjacentSpawn(world.getNpcAt.bind(world));
  if (npcSpawn) {
    const data = npcSys.getData(npcSpawn.tribeIdx);
    if (!data) { ui.showMsg('Никого нет.'); return; }
    const att = npcSys.getAttitude(npcSpawn);
    document.exitPointerLock();
    if (att === 'hostile') {
      ui.showMsg(`${data.name}: "${data.greeting}" Они атакуют!`);
      player.hp = Math.max(0, player.hp - 20);
      audio.playError();
    } else {
      ui.openDialogue(npcSpawn, data, att);
      audio.playInteract();
    }
    return;
  }

  // Cave
  const cave = findAdjacentSpawn(world.getCaveAt.bind(world));
  if (cave) {
    const caveObj = caves[cave.islandIdx];
    if (!caveObj) return;
    if (player.isDiving) {
      const lootEvents = caveObj.collectLoot(player);
      lootEvents.forEach(ev => { ui.showMsg(ev.text); if (ev.type==='loot') audio.playCollect(); });
      if (caveObj.storyActId >= 0) {
        const act = story.unlock(caveObj.storyActId);
        if (act) setTimeout(() => { ui.storyPopup = { act }; audio.playStory(); }, 600);
      }
      caveObj.exit(player).forEach(ev => ui.showMsg(ev.text));
    } else {
      caveObj.enter(player).forEach(ev => {
        if (ev.type === 'hazard') { player.hp = Math.max(0, player.hp - ev.damage); ui.showMsg(`⚡ ${ev.name}! -${ev.damage} HP`); audio.playError(); }
        else ui.showMsg(ev.text);
      });
    }
    return;
  }

  ui.showMsg('Здесь ничего нет. [WASD] — ходи, [E] — взаимодействуй.');
}

function findAdjacent(fn) {
  for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
    const r = fn(player.x + dx, player.y + dy);
    if (r) return r;
  }
  return null;
}

function findAdjacentSpawn(fn) {
  for (const [dx, dy] of [[0,0],[0,-1],[0,1],[-1,0],[1,0]]) {
    const r = fn(player.x + dx, player.y + dy);
    if (r) return r;
  }
  return null;
}

function handleRaft() {
  if (player.onRaft) {
    const tile = world.getTile(player.x, player.y);
    if (!TILE_WATER.has(tile)) { ui.showMsg(player.leaveRaft()); return; }
    for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]) {
      const nx = player.x+dx, ny = player.y+dy;
      if (!TILE_WATER.has(world.getTile(nx,ny)) && !world.isSolid(nx,ny)) {
        player.onRaft = false;
        player.wx = nx + 0.5; player.wy = ny + 0.5;
        player.x = nx; player.y = ny;
        ui.showMsg('Ты причалил.'); return;
      }
    }
    ui.showMsg('Нет берега рядом.');
    return;
  }
  const msg = player.boardRaft();
  ui.showMsg(msg);
  if (!msg.includes('построй')) audio.playInteract(); else audio.playError();
}

function showEndingResult(choice) {
  ui.endingPopup = null;
  ui.showMsg(choice === 'keeper'
    ? '✨ Ты стал Хранителем Архипелага. Твоя история продолжается здесь.'
    : '🚢 Ты уплыл домой. Архипелаг остался за горизонтом... навсегда.', 8000);
  audio.playEnding();
}

function checkFinalIsland() {
  const island = world.getIslandAt(player.x, player.y);
  if (island && island.story === 7 && story.progress >= 6 && !story.ending) {
    const act = story.unlock(7);
    if (act) {
      ui.storyPopup = { act };
      setTimeout(() => {
        ui.endingPopup = {
          text: 'Перед тобой субмарина Хранителей. Ты прошёл все испытания. Выбор за тобой: остаться и защищать этот мир — или вернуться домой.',
        };
      }, 3000);
      audio.playEnding();
    }
  }
}

function updateAmbient() {
  if (player.isDiving) { audio.setAmbient('underwater'); return; }
  const tile = world.getTile(player.x, player.y);
  if (TILE_WATER.has(tile)) { audio.setAmbient('sea'); return; }
  const island = world.getIslandAt(player.x, player.y);
  audio.setAmbient(island ? ({ volcanic:'volcanic', arctic:'arctic', tropical:'tropical' }[island.biome] || 'tropical') : 'sea');
}

// Resize
function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resize);
resize();

let lastTime = 0;

function loop(ts) {
  const dt = Math.min(ts - lastTime, 50);
  lastTime = ts;

  // Continuous movement
  if (!ui.dialogue && !ui.storyPopup && !ui.endingPopup && !ui.showInventory && !ui.showMap) {
    if (keys['KeyW'] || keys['ArrowUp'])    { player.moveForward( 1, world); updateAmbient(); checkFinalIsland(); }
    if (keys['KeyS'] || keys['ArrowDown'])  { player.moveForward(-1, world); updateAmbient(); }
    if (keys['KeyA'] || keys['ArrowLeft'])  { player.turn(-1); }
    if (keys['KeyD'] || keys['ArrowRight']) { player.turn( 1); }
    if (keys['KeyQ']) { player.strafe(-1, world); }
    if (keys['KeyZ']) { player.strafe( 1, world); }
    // Vertical look with keyboard
    if (keys['PageUp']   || keys['KeyT']) { player.look(-8, canvas.height); }
    if (keys['PageDown'] || keys['KeyG']) { player.look( 8, canvas.height); }
    if (keys['Home']) { player.pitch = 0; } // reset to horizon
    // Strafe right with E only when no dialogue — but E is also interact, handled by keydown
  }

  applyMouseLook();
  player.tick(world, dt);
  ui.tick(dt);
  renderer.fogReveal(player.x, player.y, 7);

  renderer.render(player, player.isDiving);
  ui.render(world);

  // HUD: raft indicator
  if (player.onRaft) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(255,165,0,0.85)';
    _roundRect(ctx, canvas.width/2 - 80, 10, 160, 24, 6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⛵ НА ПЛОТУ — [R] причалить', canvas.width/2, 27);
    ctx.textAlign = 'left';
  }

  if (player.hp <= 0) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(120,0,0,0.82)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☠️ Ты погиб — обнови страницу', canvas.width/2, canvas.height/2);
    return;
  }

  requestAnimationFrame(loop);
}

function _roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
  ctx.fill();
}

requestAnimationFrame(ts => { lastTime = ts; loop(ts); });
