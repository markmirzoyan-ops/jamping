import { TILE_SIZE, T, TILE_WATER, WORLD_W, WORLD_H } from './world.js';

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

export class Renderer {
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
