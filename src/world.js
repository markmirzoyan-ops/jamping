// Tile types
export const T = {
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

export const TILE_COLORS = {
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

export const TILE_SOLID = new Set([T.ROCK, T.LAVA, T.TREE, T.PALM, T.STONE_OBJ, T.TRIBE_HUT]);
export const TILE_WATER = new Set([T.DEEP_SEA, T.SEA, T.WATER_SHALLOW]);

const W = 256; // world width in tiles
const H = 256; // world height in tiles
export const WORLD_W = W;
export const WORLD_H = H;
export const TILE_SIZE = 32;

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

export class World {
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
