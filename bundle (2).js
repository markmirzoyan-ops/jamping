(() => {
  const canvas = document.getElementById('game');
  const hint = document.getElementById('hint');
  canvas.tabIndex = 0;
  canvas.focus();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 24, 46); // hides the chunk streaming edge

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a5a5a, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(60, 90, 30);
  scene.add(sun);

  // ---- Voxel world ----
  const BLOCK = 1;
  // fresh random seed each load → a different world every time
  const SEED = Math.floor(Math.random() * 100000);
  const BLOCK_TYPES = {
    grass: { top: 0x6abe30, side: 0x8a6a3d },
    dirt: { top: 0x8a6a3d, side: 0x8a6a3d },
    stone: { top: 0x9a9a9a, side: 0x9a9a9a },
    sand: { top: 0xe0d18b, side: 0xe0d18b },
    obsidian: { top: 0x1a1226, side: 0x1a1226 },
    portal: { top: 0x9b30ff, side: 0x9b30ff },
    netherrack: { top: 0x5a2323, side: 0x5a2323 },
    lava: { top: 0xff7a1a, side: 0xff7a1a },
    glowstone: { top: 0xf6c96a, side: 0xf6c96a },
    water: { top: 0x3f7fbf, side: 0x3f7fbf },
    wood: { top: 0xb08a4a, side: 0x6b4f2a },
    leaves: { top: 0x4a8f2a, side: 0x4a8f2a },
    crafting: { top: 0x9c6b3a, side: 0x7a5228 },
    furnace: { top: 0x6e6e6e, side: 0x5a5a5a },
    chest: { top: 0x8a5a24, side: 0x9c6b2e },
    torch: { top: 0xffcf5a, side: 0x8a5a24 },
  };

  // ore spot colors (drawn over a stone base)
  const ORE_COLORS = {
    coal:     0x2b2b2b,
    iron:     0xd8a06a,
    gold:     0xf2d045,
    diamond:  0x5ff0e0,
    redstone: 0xe02020,
    lapis:    0x2848d0,
  };

  // ---- Pixel-art textures (Minecraft-style) ----
  function hexToRgb(hex) {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  }

  function shade([r, g, b], amt) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
    return `rgb(${c(r)},${c(g)},${c(b)})`;
  }

  // deterministic pseudo-random per-pixel hash, so textures are stable but noisy
  function hash(x, y, seed) {
    const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
    return n - Math.floor(n);
  }

  function newCanvas(size) {
    const cnv = document.createElement('canvas');
    cnv.width = cnv.height = size;
    return { cnv, ctx: cnv.getContext('2d') };
  }

  function finishTexture(cnv, repeat) {
    const tex = new THREE.CanvasTexture(cnv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeNoiseTexture(baseColor, seed = 0, spread = 40) {
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const rgb = hexToRgb(baseColor);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const noise = (hash(x, y, seed) - 0.5) * spread + (hash(x * 0.3, y * 0.3, seed + 50) - 0.5) * spread * 0.6;
        ctx.fillStyle = shade(rgb, noise);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, true);
  }

  function makeDirtTexture() {
    // brown base with lighter/darker clumps and speckled grey pebbles, like the reference
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const dirt = hexToRgb(BLOCK_TYPES.dirt.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const clump = (hash(x * 0.25, y * 0.25, 1) - 0.5) * 45;
        const fine = (hash(x, y, 11) - 0.5) * 18;
        ctx.fillStyle = shade(dirt, clump + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const r = hash(x, y, 5);
        if (r > 0.94) {
          ctx.fillStyle = 'rgba(150,150,150,0.85)';
          ctx.fillRect(x, y, 1, 1);
        } else if (r > 0.9) {
          ctx.fillStyle = 'rgba(100,75,50,0.6)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return finishTexture(cnv, true);
  }

  function makeGrassTopTexture() {
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const grass = hexToRgb(BLOCK_TYPES.grass.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const clump = (hash(x * 0.2, y * 0.2, 2) - 0.5) * 30;
        const fine = (hash(x, y, 12) - 0.5) * 20;
        ctx.fillStyle = shade(grass, clump + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (hash(x, y, 6) > 0.8) {
          ctx.fillStyle = shade(grass, 45);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return finishTexture(cnv, true);
  }

  function makeGrassSideTexture() {
    // dirt body with jagged grass blades hanging down from the top, like the reference
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const dirt = hexToRgb(BLOCK_TYPES.dirt.top);
    const grass = hexToRgb(BLOCK_TYPES.grass.top);
    const darkSeam = [40, 60, 25];
    for (let x = 0; x < size; x++) {
      const bladeLen = 4 + Math.floor(hash(x, 0, 3) * 8); // 4..11 px jagged blades
      for (let y = 0; y < size; y++) {
        const clump = (hash(x * 0.25, y * 0.25, 1) - 0.5) * 40;
        const fine = (hash(x, y, 11) - 0.5) * 16;
        const noise = clump + fine;
        if (y < bladeLen) {
          ctx.fillStyle = shade(grass, noise * 1.1);
        } else if (y < bladeLen + 2) {
          ctx.fillStyle = shade(darkSeam, noise * 0.5);
        } else {
          ctx.fillStyle = shade(dirt, noise);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // grey pebbles in the dirt part
    for (let y = 6; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (hash(x, y, 5) > 0.94) {
          ctx.fillStyle = 'rgba(150,150,150,0.85)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return finishTexture(cnv, false);
  }

  function makeStoneTexture() {
    // mossy cobble: rounded grey/brown stones with highlight+shadow, green moss filling the gaps
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const mossBase = [70, 100, 45];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const noise = (hash(x, y, 9) - 0.5) * 30;
        ctx.fillStyle = shade(mossBase, noise);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const stoneCenters = [
      [6, 6, 5], [22, 5, 6], [14, 12, 5], [26, 18, 6], [7, 20, 6], [20, 27, 5], [3, 29, 4],
    ];
    const stoneBase = hexToRgb(BLOCK_TYPES.stone.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        for (const [cx, cy, r] of stoneCenters) {
          const dx = x - cx, dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist <= r) {
            const rimShade = (r - dist) * -8; // darker toward the edge
            const lightDir = (-dx - dy) * 4; // fake directional highlight top-left
            const noise = (hash(x, y, 4) - 0.5) * 18;
            ctx.fillStyle = shade(stoneBase, rimShade + lightDir * 0.3 + noise);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    return finishTexture(cnv, true);
  }

  function makeWoodSideTexture() {
    // vertical bark: brown base with darker vertical streaks
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const bark = hexToRgb(BLOCK_TYPES.wood.side);
    for (let x = 0; x < size; x++) {
      const streak = (hash(x * 0.5, 0, 21) - 0.5) * 40;
      for (let y = 0; y < size; y++) {
        const fine = (hash(x, y, 22) - 0.5) * 16;
        ctx.fillStyle = shade(bark, streak + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, false);
  }

  function makeWoodTopTexture() {
    // concentric-ish rings around the center
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const ring = hexToRgb(BLOCK_TYPES.wood.top);
    const c = size / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - c, y - c);
        const band = Math.sin(d * 1.4) * 22;
        const noise = (hash(x, y, 23) - 0.5) * 12;
        ctx.fillStyle = shade(ring, band + noise);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, false);
  }

  function makeLeavesTexture() {
    // clumpy green foliage with lighter/darker leaves
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const leaf = hexToRgb(BLOCK_TYPES.leaves.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const clump = (hash(x * 0.3, y * 0.3, 31) - 0.5) * 40;
        const fine = (hash(x, y, 32) - 0.5) * 30;
        ctx.fillStyle = shade(leaf, clump + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, true);
  }

  // paint the smooth grey stone base into a ctx (shared by stone + ores)
  function paintStone(ctx, size) {
    const base = [140, 140, 140];
    for (let y = 0; y < size; y++) {
      const band = (hash(0, y, 43) - 0.5) * 30; // whole-row tint → horizontal streaks
      for (let x = 0; x < size; x++) {
        const blocky = (hash(Math.floor(x / 2), y, 41) - 0.5) * 20; // wide-ish cells
        const fine = (hash(x, y, 42) - 0.5) * 10;
        ctx.fillStyle = shade(base, band + blocky + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  function makePlainStoneTexture() {
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    paintStone(ctx, size);
    return finishTexture(cnv, true);
  }

  function makeCraftingTopTexture() {
    // wooden plank base with a dark 3x3 crafting grid drawn on top
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    const plank = hexToRgb(BLOCK_TYPES.crafting.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const grain = (hash(x, Math.floor(y / 4), 71) - 0.5) * 22;
        ctx.fillStyle = shade(plank, grain);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = 'rgba(40,25,10,0.85)';
    for (const c of [0, 5, 10, 15]) { ctx.fillRect(0, c, size, 1); ctx.fillRect(c, 0, 1, size); }
    return finishTexture(cnv, false);
  }

  function makeCraftingSideTexture() {
    // planks with a crossed-tool mark, like the workbench side
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    const plank = hexToRgb(BLOCK_TYPES.crafting.side);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const grain = (hash(x, Math.floor(y / 4), 72) - 0.5) * 20;
        ctx.fillStyle = shade(plank, grain);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = 'rgba(30,18,6,0.8)';
    ctx.fillRect(0, 4, size, 1); // plank seams
    ctx.fillRect(0, 9, size, 1);
    for (let i = 3; i < 13; i++) { ctx.fillRect(i, i, 1, 1); ctx.fillRect(size - 1 - i, i, 1, 1); } // X mark
    return finishTexture(cnv, false);
  }

  function makeFurnaceSideTexture(front) {
    // grey stone body; front face has a dark furnace mouth
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    const base = [95, 95, 95];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        ctx.fillStyle = shade(base, (hash(x, y, 81) - 0.5) * 30);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (front) {
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(4, 6, 8, 7); // mouth
      ctx.fillStyle = '#111';
      ctx.fillRect(5, 8, 6, 4);
    }
    return finishTexture(cnv, false);
  }

  function makeChestTexture(top) {
    // brown wood with a lighter panel border and a metal latch
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    const wood = hexToRgb(BLOCK_TYPES.chest.side);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        ctx.fillStyle = shade(wood, (hash(x, Math.floor(y / 3), 82) - 0.5) * 24);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.strokeStyle = 'rgba(40,25,10,0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    if (!top) {
      ctx.fillStyle = '#3a3a3a';
      ctx.fillRect(7, 7, 2, 3); // latch
    }
    return finishTexture(cnv, false);
  }

  function makeTorchTexture() {
    // dark handle with a glowing tip
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    ctx.fillStyle = '#5a3c1a';
    for (let y = 0; y < size; y++) ctx.fillRect(7, y, 2, 1); // wooden stick
    ctx.fillStyle = '#ffcf5a';
    ctx.fillRect(6, 1, 4, 4); // flame
    ctx.fillStyle = '#fff2b0';
    ctx.fillRect(7, 2, 2, 2);
    return finishTexture(cnv, false);
  }

  // fixed, hand-drawn ore-spot layout (16x16). 'X' marks an ore pixel.
  // recolored per ore; edge pixels are auto-shadowed for a 3D look.
  const ORE_MASK = [
    '................',
    '...XX.......XX..',
    '..XXXX.....XXX..',
    '..XXX......XX...',
    '...X............',
    '.......XX.......',
    '....X.XXXX..X...',
    '...XXX.XX..XXX..',
    '...XX......XXX..',
    '............X...',
    '.....XX.........',
    '..X.XXXX....XX..',
    '.XXX.XX....XXXX.',
    '.XXX.......XXX..',
    '..X.........X...',
    '................',
  ];

  function makeOreTexture(spotHex) {
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    paintStone(ctx, size);
    const rgb = hexToRgb(spotHex);
    const on = (x, y) => x >= 0 && y >= 0 && x < size && y < size && ORE_MASK[y][x] === 'X';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!on(x, y)) continue;
        // shadow where the blob ends on the bottom/right → fake depth
        const edge = !on(x + 1, y) || !on(x, y + 1);
        const highlight = !on(x - 1, y) && !on(x, y - 1); // top-left rim brighter
        let amt = edge ? -55 : 8;
        if (highlight) amt = 45;
        ctx.fillStyle = shade(rgb, amt);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, true);
  }

  function makeBedrockTexture() {
    // dark grey rubble with scattered near-black and light-grey blocky patches
    const size = 16;
    const { cnv, ctx } = newCanvas(size);
    const base = [88, 88, 88];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const r = hash(x, y, 51);
        let amt = (hash(Math.floor(x / 2), y, 52) - 0.5) * 30; // subtle blocky grey variation
        if (r > 0.96) amt = 40;        // rare lighter chip
        else if (r < 0.06) amt = -45;  // rare darker chip
        ctx.fillStyle = shade(base, amt);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, true);
  }

  // loads an image via Image()+canvas (reliable path, unlike THREE.TextureLoader
  // which rendered black under the local dev server); starts grey, swaps in once loaded
  function loadImageTexture(url) {
    const { cnv, ctx } = newCanvas(4);
    ctx.fillStyle = '#999';
    ctx.fillRect(0, 0, 4, 4);
    const tex = finishTexture(cnv, false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // draw into a fresh canvas rather than assigning the <img> directly —
      // this is the same approach the (working) procedural textures use
      const out = newCanvas(img.width);
      out.cnv.height = img.height;
      out.ctx.drawImage(img, 0, 0);
      // the placeholder was already uploaded to the GPU at 4x4; swapping to a
      // larger image without disposing first makes WebGL try a texSubImage2D
      // update at the old size, which overflows and silently fails (blank/white)
      tex.dispose();
      tex.image = out.cnv;
      tex.needsUpdate = true;
    };
    img.onerror = () => console.error('failed to load texture:', url);
    img.src = url;
    return tex;
  }

  const TEXTURES = {
    grassTop: makeGrassTopTexture(),
    grassSide: makeGrassSideTexture(),
    dirt: makeDirtTexture(),
    stone: makePlainStoneTexture(),
    bedrock: makeBedrockTexture(),
    sand: makeNoiseTexture(BLOCK_TYPES.sand.top, 7, 25),
    obsidian: makeNoiseTexture(BLOCK_TYPES.obsidian.top, 6, 14),
    netherrack: makeNoiseTexture(BLOCK_TYPES.netherrack.top, 7, 24),
    lava: makeNoiseTexture(BLOCK_TYPES.lava.top, 6, 34),
    glowstone: makeNoiseTexture(BLOCK_TYPES.glowstone.top, 6, 22),
    water: makeNoiseTexture(BLOCK_TYPES.water.top, 8, 20),
    woodSide: makeWoodSideTexture(),
    woodTop: makeWoodTopTexture(),
    leaves: makeLeavesTexture(),
    coalOre: makeOreTexture(ORE_COLORS.coal),
    ironOre: makeOreTexture(ORE_COLORS.iron),
    goldOre: makeOreTexture(ORE_COLORS.gold),
    diamondOre: makeOreTexture(ORE_COLORS.diamond),
    redstoneOre: makeOreTexture(ORE_COLORS.redstone),
    lapisOre: makeOreTexture(ORE_COLORS.lapis),
    craftingTop: makeCraftingTopTexture(),
    craftingSide: makeCraftingSideTexture(),
    furnaceFront: makeFurnaceSideTexture(true),
    furnaceSide: makeFurnaceSideTexture(false),
    chestTop: makeChestTexture(true),
    chestSide: makeChestTexture(false),
    torch: makeTorchTexture(),
  };

  function makeMaterial(tex) {
    return new THREE.MeshLambertMaterial({ map: tex });
  }

  // BoxGeometry face order: +x, -x, +y (top), -y (bottom), +z, -z
  const MATERIAL_SETS = {
    grass: [
      makeMaterial(TEXTURES.grassSide), makeMaterial(TEXTURES.grassSide),
      makeMaterial(TEXTURES.grassTop), makeMaterial(TEXTURES.dirt),
      makeMaterial(TEXTURES.grassSide), makeMaterial(TEXTURES.grassSide),
    ],
    dirt: makeMaterial(TEXTURES.dirt),
    stone: makeMaterial(TEXTURES.stone),
    bedrock: makeMaterial(TEXTURES.bedrock),
    sand: makeMaterial(TEXTURES.sand),
    obsidian: makeMaterial(TEXTURES.obsidian),
    portal: new THREE.MeshLambertMaterial({ color: 0x9b30ff, emissive: 0x6a0dad, transparent: true, opacity: 0.72 }),
    netherrack: makeMaterial(TEXTURES.netherrack),
    lava: new THREE.MeshLambertMaterial({ map: TEXTURES.lava, emissive: 0xff5500, emissiveIntensity: 0.9 }),
    glowstone: new THREE.MeshLambertMaterial({ map: TEXTURES.glowstone, emissive: 0xffb84d, emissiveIntensity: 0.6 }),
    water: makeMaterial(TEXTURES.water),
    wood: [
      makeMaterial(TEXTURES.woodSide), makeMaterial(TEXTURES.woodSide),
      makeMaterial(TEXTURES.woodTop), makeMaterial(TEXTURES.woodTop),
      makeMaterial(TEXTURES.woodSide), makeMaterial(TEXTURES.woodSide),
    ],
    leaves: makeMaterial(TEXTURES.leaves),
    coalOre: makeMaterial(TEXTURES.coalOre),
    ironOre: makeMaterial(TEXTURES.ironOre),
    goldOre: makeMaterial(TEXTURES.goldOre),
    diamondOre: makeMaterial(TEXTURES.diamondOre),
    redstoneOre: makeMaterial(TEXTURES.redstoneOre),
    lapisOre: makeMaterial(TEXTURES.lapisOre),
    crafting: [
      makeMaterial(TEXTURES.craftingSide), makeMaterial(TEXTURES.craftingSide),
      makeMaterial(TEXTURES.craftingTop), makeMaterial(TEXTURES.craftingTop),
      makeMaterial(TEXTURES.craftingSide), makeMaterial(TEXTURES.craftingSide),
    ],
    furnace: [
      makeMaterial(TEXTURES.furnaceSide), makeMaterial(TEXTURES.furnaceSide),
      makeMaterial(TEXTURES.furnaceSide), makeMaterial(TEXTURES.furnaceSide),
      makeMaterial(TEXTURES.furnaceFront), makeMaterial(TEXTURES.furnaceSide),
    ],
    chest: [
      makeMaterial(TEXTURES.chestSide), makeMaterial(TEXTURES.chestSide),
      makeMaterial(TEXTURES.chestTop), makeMaterial(TEXTURES.chestTop),
      makeMaterial(TEXTURES.chestSide), makeMaterial(TEXTURES.chestSide),
    ],
    torch: new THREE.MeshBasicMaterial({ map: TEXTURES.torch }), // glows (unlit)
  };

  const geo = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
  const world = new Map(); // key "x,y,z" -> mesh (currently loaded blocks only)
  function key(x, y, z) { return `${x},${y},${z}`; }

  // ---- Chunk streaming (Minecraft-style) ----
  const CHUNK = 8;          // columns per chunk edge
  const VIEW = 4;           // load radius in chunks around the player
  const WORLD_LIMIT = 5000; // half-extent → a 10000 × 10000 world
  const chunks = new Map(); // "cx,cz" -> { keys: [world-keys created by this chunk] }
  let dim = 'overworld';    // current dimension: 'overworld' | 'nether'
  const editsByDim = { overworld: new Map(), nether: new Map() };
  let edits = editsByDim.overworld; // "x,y,z" -> type (player-placed/changed) or null (removed)
  let genKeys = null;       // while loading a chunk, created keys are pushed here
  function chunkKeyOf(x, z) { return Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK); }

  // smooth value noise from the per-pixel hash, interpolated on an integer grid
  function vnoise(x, z, freq, seed) {
    const xf = x * freq, zf = z * freq;
    const x0 = Math.floor(xf), z0 = Math.floor(zf);
    const tx = xf - x0, tz = zf - z0;
    const s = (t) => t * t * (3 - 2 * t); // smoothstep
    const lerp = (a, b, t) => a + (b - a) * t;
    const a = lerp(hash(x0, z0, seed), hash(x0 + 1, z0, seed), s(tx));
    const b = lerp(hash(x0, z0 + 1, seed), hash(x0 + 1, z0 + 1, seed), s(tx));
    return lerp(a, b, s(tz));
  }

  // multi-octave terrain height, seeded per world → randomized, rolling hills
  const heightCache = new Map();
  function heightAt(x, z) {
    const ck = x + ',' + z;
    if (heightCache.has(ck)) return heightCache.get(ck);
    let n = vnoise(x, z, 0.045, SEED) * 1.0
          + vnoise(x, z, 0.11, SEED + 17) * 0.5
          + vnoise(x, z, 0.24, SEED + 51) * 0.25;
    n /= 1.75; // normalize to ~0..1
    const h = Math.floor(1 + n * 16); // surface between y=1 and y=17
    heightCache.set(ck, h);
    return h;
  }

  // ---- Nether ("Ад") generation: netherrack terrain under a roof, with lava lakes ----
  const NETHER_CEIL = 30;   // solid netherrack roof
  const NETHER_LAVA = 5;    // lava fills low ground up to this level
  const netherHCache = new Map();
  function netherHeightAt(x, z) {
    const ck = x + ',' + z;
    if (netherHCache.has(ck)) return netherHCache.get(ck);
    let n = vnoise(x, z, 0.06, SEED + 400) * 1.0 + vnoise(x, z, 0.15, SEED + 401) * 0.45;
    n /= 1.45;
    const h = Math.floor(3 + n * 12); // rugged floor between 3 and 15
    netherHCache.set(ck, h);
    return h;
  }
  function netherBlockTypeAt(x, y, z) {
    if (y > NETHER_CEIL) return null;
    if (y >= NETHER_CEIL - 1) return 'netherrack';                 // roof
    const h = netherHeightAt(x, z);
    if (y <= h) return 'netherrack';                               // solid ground
    if (y <= NETHER_LAVA) return 'lava';                           // lava lakes in the lows
    if (y >= NETHER_CEIL - 4 && hash(x, z * 3 + y * 7, 410) > 0.92) return 'glowstone'; // ceiling glow
    return null;
  }

  const WORLD_BOTTOM = -80;   // absolute floor for physics scans
  const CRUST_DEPTH = 75;     // how many blocks of ground exist below each surface column

  function isUnbreakable(t) { return t === 'bedrock' || t === 'lava'; } // lava & bedrock can't be mined
  function addBlock(x, y, z, type, unbreakable = false) {
    const k = key(x, y, z);
    if (world.has(k)) return;
    const mesh = new THREE.Mesh(geo, MATERIAL_SETS[type]);
    mesh.position.set(x, y, z);
    mesh.userData.unbreakable = unbreakable;
    mesh.userData.type = type;
    scene.add(mesh);
    world.set(k, mesh);
    // track this block under its owning chunk so it can be unloaded later
    const list = genKeys || (chunks.get(chunkKeyOf(x, z)) || {}).keys;
    if (list) list.push(k);
  }

  // gen-time placement that respects player edits (removed → skip, changed → override)
  function genPlace(x, y, z, type, unbreakable) {
    const k = key(x, y, z);
    if (edits.has(k)) { const t = edits.get(k); if (t) addBlock(x, y, z, t, false); return; }
    addBlock(x, y, z, type, unbreakable);
  }

  function removeBlock(x, y, z) {
    const k = key(x, y, z);
    const mesh = world.get(k);
    if (!mesh || mesh.userData.unbreakable) return;
    scene.remove(mesh);
    world.delete(k);
  }

  // plant a tree: wood trunk topped with a rounded blob of leaves
  function plantTree(x, groundY, z) {
    const trunkH = 4 + Math.floor(hash(x, z, 71) * 2); // 4..5 tall
    const topY = groundY + trunkH;
    for (let i = 1; i <= trunkH; i++) genPlace(x, groundY + i, z, 'wood', false);
    // leaf canopy: two wide layers around the top, then a small cap
    for (let ly = topY - 1; ly <= topY + 1; ly++) {
      const r = ly < topY ? 2 : 1; // wider below, narrower on top
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r) continue; // trim corners
          if (dx === 0 && dz === 0 && ly < topY) continue; // leave trunk space
          genPlace(x + dx, ly, z + dz, 'leaves', false);
        }
      }
    }
    genPlace(x, topY + 1, z, 'leaves', false); // crown
  }

  // pick an ore for a stone block, or null. `d` = blocks below the surface.
  function oreAt(x, y, z, d) {
    const r = hash(x + y * 7 + SEED, z - y * 3, 88);
    if (r > 0.965) return 'coal';                 // common, any depth
    if (d > 2 && r > 0.945) return 'iron';
    if (d > 5 && r > 0.925) return 'gold';
    if (d > 5 && r > 0.905) return 'redstone';
    if (d > 3 && r > 0.895) return 'lapis';
    if (d > 8 && r > 0.885) return 'diamond';     // deep and rare
    return null;
  }

  const ORE_BLOCK = {
    coal: 'coalOre', iron: 'ironOre', gold: 'goldOre',
    diamond: 'diamondOre', redstone: 'redstoneOre', lapis: 'lapisOre',
  };

  function treeAt(x, z) {
    if (Math.abs(x) <= 1 && Math.abs(z) <= 1) return false; // keep spawn clear
    if (structureFootprintAt(x, z)) return false;           // no trees inside structures
    return hash(x + SEED, z, 99) > 0.985;
  }
  function trunkHeight(cx, cz) { return 4 + Math.floor(hash(cx, cz, 71) * 2); } // 4..5

  // is (x,y,z) part of a tree above the terrain? mirrors the old plantTree shape
  function treeBlockAt(x, y, z) {
    for (let cx = x - 2; cx <= x + 2; cx++) {
      for (let cz = z - 2; cz <= z + 2; cz++) {
        if (!treeAt(cx, cz)) continue;
        const gh = heightAt(cx, cz);
        if (gh <= 2) continue;
        const topY = gh + trunkHeight(cx, cz);
        if (x === cx && z === cz && y >= gh + 1 && y <= topY) return 'wood'; // trunk
        if (y >= topY - 1 && y <= topY + 1) {                                // leaf canopy
          const r = y < topY ? 2 : 1;
          const dx = x - cx, dz = z - cz;
          if (Math.abs(dx) <= r && Math.abs(dz) <= r
            && !(Math.abs(dx) === r && Math.abs(dz) === r)
            && !(dx === 0 && dz === 0 && y < topY)) return 'leaves';
        }
      }
    }
    return null;
  }

  // ---- Structures: villages (plank houses w/ chests) and ruined portals ----
  // Deterministic placement on a coarse grid; each cell may hold one structure,
  // anchored fully inside the cell so only the containing cell must be checked.
  const STRUCT_GRID = 26;                        // smaller cells → houses cluster into big villages
  const HOUSE_W = 7, HOUSE_D = 7, HOUSE_WALL = 4; // roomy wooden houses
  function cellOf(v) { return Math.floor(v / STRUCT_GRID); }

  function structAnchor(gx, gz) {
    if (hash(gx * 13 + 7, gz * 29 + 3, 555) < 0.82) return null; // ~18% of cells populated (rarer structures)
    const isPortal = hash(gx * 5 + 1, gz * 11 + 9, 556) > 0.82;  // ~18% portals, rest houses
    const foot = isPortal ? 4 : HOUSE_W;
    const span = STRUCT_GRID - foot - 3;
    const ax = gx * STRUCT_GRID + 1 + Math.floor(hash(gx, gz, 557) * span);
    const az = gz * STRUCT_GRID + 1 + Math.floor(hash(gx, gz, 558) * span);
    if (Math.abs(ax) < 8 && Math.abs(az) < 8) return null; // keep spawn area clear
    const gy = heightAt(ax, az);
    if (gy <= 2) return null;                              // not in/near water
    return { type: isPortal ? 'portal' : 'house', ax, az, gy };
  }

  // a wooden house on a stone foundation, with a door, windows and a corner chest
  function houseBlock(dx, dy, dz) {
    const W = HOUSE_W, D = HOUSE_D, WH = HOUSE_WALL;
    if (dx < 0 || dx >= W || dz < 0 || dz >= D) return undefined; // outside footprint
    if (dy < 0) return dy >= -5 ? 'stone' : undefined;            // foundation / leg fill
    if (dy === 0) return 'wood';                                  // wooden floor
    if (dy === WH + 1) return 'wood';                             // wooden roof
    if (dy > WH + 1) return undefined;
    const onWall = dx === 0 || dx === W - 1 || dz === 0 || dz === D - 1;
    if (onWall) {
      if (dz === 0 && dx === (W >> 1) && (dy === 1 || dy === 2)) return 'air'; // doorway
      if (dy === 2 && (dx === (W >> 1) || dz === (D >> 1))) return 'air';      // windows
      return 'wood';                                                           // wooden walls
    }
    if (dx === 1 && dz === 1 && dy === 1) return 'chest';         // loot chest inside
    return 'air';                                                 // interior
  }

  // a complete obsidian portal: 4 wide (dx 0..3) × 5 tall (dy 0..4), standing in the dz===1 plane
  function portalBlock(dx, dy, dz) {
    if (dx < 0 || dx > 3 || dz < 0 || dz > 2) return undefined;
    if (dy < 0) return dy >= -2 ? 'stone' : undefined;            // stone foundation
    if (dz === 1) {                                               // the frame's plane
      const bottomTop = (dy === 0 || dy === 4);                   // full bottom & top bars
      const sides = (dx === 0 || dx === 3) && dy >= 1 && dy <= 3;  // full side pillars
      if (bottomTop || sides) return 'obsidian';
      if (dx >= 1 && dx <= 2 && dy >= 1 && dy <= 3) return 'air';  // open interior (light it)
      return undefined;
    }
    if (dy === 0) return 'stone';                                 // stone platform around it
    if (dx === 0 && dz === 0 && dy === 1) return 'chest';         // chest beside the portal
    return undefined;
  }

  function structureBlockAt(x, y, z) {
    const s = structAnchor(cellOf(x), cellOf(z));
    if (!s) return undefined;
    const dx = x - s.ax, dz = z - s.az, dy = y - s.gy;
    return s.type === 'house' ? houseBlock(dx, dy, dz) : portalBlock(dx, dy, dz);
  }

  // does a structure occupy this column? (used to suppress trees on top of it)
  function structureFootprintAt(x, z) {
    const s = structAnchor(cellOf(x), cellOf(z));
    if (!s) return false;
    const dx = x - s.ax, dz = z - s.az;
    const w = s.type === 'portal' ? 4 : HOUSE_W;
    const d = s.type === 'portal' ? 3 : HOUSE_D;
    return dx >= -1 && dx <= w && dz >= -1 && dz <= d;
  }

  // logical block type at any coordinate (edits override procedural terrain + trees)
  function blockTypeAt(x, y, z) {
    const k = key(x, y, z);
    if (edits.has(k)) return edits.get(k); // placed type, or null if removed
    if (dim === 'nether') return netherBlockTypeAt(x, y, z);
    const st = structureBlockAt(x, y, z);
    if (st !== undefined) return st === 'air' ? null : st; // structures override terrain
    const h = heightAt(x, z);
    const bottom = h - CRUST_DEPTH;
    if (y > h) return treeBlockAt(x, y, z);
    if (y < bottom) return null;
    if (y === h) return h <= 2 ? 'sand' : 'grass';
    if (y >= h - 2) return 'dirt';
    if (y === bottom) return 'bedrock';
    const ore = oreAt(x, y, z, h - y);
    return ore ? ORE_BLOCK[ore] : 'stone';
  }

  // a block needs a mesh only if at least one neighbor is air (visible face)
  function isExposed(x, y, z) {
    return !blockTypeAt(x + 1, y, z) || !blockTypeAt(x - 1, y, z)
      || !blockTypeAt(x, y + 1, z) || !blockTypeAt(x, y - 1, z)
      || !blockTypeAt(x, y, z + 1) || !blockTypeAt(x, y, z - 1);
  }

  function loadChunk(cx, cz) {
    const kk = cx + ',' + cz;
    if (chunks.has(kk)) return;
    const rec = { keys: [] };
    chunks.set(kk, rec);
    genKeys = rec.keys;
    const x0 = cx * CHUNK, z0 = cz * CHUNK;
    const isNether = dim === 'nether';
    for (let x = x0; x < x0 + CHUNK; x++) {
      for (let z = z0; z < z0 + CHUNK; z++) {
        const yBot = isNether ? -2 : heightAt(x, z) - CRUST_DEPTH;
        const yTop = isNether ? NETHER_CEIL : heightAt(x, z) + 12; // +12 covers trees & structures
        for (let y = yBot; y <= yTop; y++) {
          const t = blockTypeAt(x, y, z);
          if (t && isExposed(x, y, z)) addBlock(x, y, z, t, isUnbreakable(t));
        }
      }
    }
    // player-placed blocks in this chunk outside the scanned band (towers, etc.)
    for (const [k, t] of edits) {
      if (t == null || world.has(k)) continue;
      const c = k.indexOf(','), c2 = k.indexOf(',', c + 1);
      const ex = +k.slice(0, c), ez = +k.slice(c2 + 1);
      if (chunkKeyOf(ex, ez) === kk) { const ey = +k.slice(c + 1, c2); addBlock(ex, ey, ez, t, false); }
    }
    genKeys = null;
  }

  function unloadChunk(kk) {
    const rec = chunks.get(kk);
    if (!rec) return;
    for (const k of rec.keys) {
      const mesh = world.get(k);
      if (mesh) { scene.remove(mesh); world.delete(k); }
    }
    chunks.delete(kk);
  }

  // after a block is removed, give its now-exposed neighbors meshes (so you can dig deeper)
  function revealAround(x, y, z) {
    const nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [dx, dy, dz] of nb) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (world.has(key(nx, ny, nz))) continue;
      const t = blockTypeAt(nx, ny, nz);
      if (t) addBlock(nx, ny, nz, t, isUnbreakable(t));
    }
  }

  let lastChunkKey = null;
  function updateChunks() {
    const pcx = Math.floor(player.pos.x / CHUNK), pcz = Math.floor(player.pos.z / CHUNK);
    const ck = pcx + ',' + pcz;
    if (ck === lastChunkKey) return;
    lastChunkKey = ck;
    for (let dcx = -VIEW; dcx <= VIEW; dcx++) {
      for (let dcz = -VIEW; dcz <= VIEW; dcz++) loadChunk(pcx + dcx, pcz + dcz);
    }
    for (const kk of [...chunks.keys()]) {
      const c = kk.indexOf(',');
      const cx = +kk.slice(0, c), cz = +kk.slice(c + 1);
      if (Math.abs(cx - pcx) > VIEW + 1 || Math.abs(cz - pcz) > VIEW + 1) unloadChunk(kk);
    }
  }

  // ---- Player (first person) ----
  const player = {
    pos: new THREE.Vector3(0, heightAt(0, 0) + 2, 0),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    onGround: false,
    height: 1.7,
    speed: 6,
  };

  updateChunks(); // build the spawn area before the first frame

  // ---- Character model (visible in third person, wears armor) ----
  let thirdPerson = false;
  const playerModel = new THREE.Group();
  playerModel.visible = false;
  scene.add(playerModel);

  function bodyPart(w, h, d, color, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    playerModel.add(m);
    return m;
  }
  // proportions relative to the group origin at the feet (total height ~1.7)
  bodyPart(0.28, 0.65, 0.28, 0x3a5a8a, -0.14, 0.325, 0); // left leg (jeans)
  bodyPart(0.28, 0.65, 0.28, 0x3a5a8a, 0.14, 0.325, 0);  // right leg
  bodyPart(0.5, 0.6, 0.28, 0x1f8fb0, 0, 0.95, 0);        // torso (shirt)
  bodyPart(0.18, 0.6, 0.24, 0xe8b48a, -0.34, 0.95, 0);   // left arm (skin)
  bodyPart(0.18, 0.6, 0.24, 0xe8b48a, 0.34, 0.95, 0);    // right arm
  bodyPart(0.5, 0.5, 0.5, 0xe8b48a, 0, 1.5, 0);          // head

  // armor overlay shells (slightly larger, hidden until the piece is equipped)
  const armorMesh = {
    helmet:     bodyPart(0.6, 0.6, 0.6, 0xffffff, 0, 1.5, 0),
    chestplate: bodyPart(0.62, 0.68, 0.36, 0xffffff, 0, 0.95, 0),
    leggings:   bodyPart(0.6, 0.4, 0.34, 0xffffff, 0, 0.5, 0),
    boots:      bodyPart(0.62, 0.28, 0.34, 0xffffff, 0, 0.14, 0),
  };
  for (const piece of Object.keys(armorMesh)) armorMesh[piece].visible = false;

  function updateArmorModel() {
    for (const piece of Object.keys(armorMesh)) {
      const worn = equipped[piece];
      const mesh = armorMesh[piece];
      if (worn) {
        mesh.visible = true;
        mesh.material.color.set(TOOL_MAT[toolInfo(worn.tool).mat].color);
      } else {
        mesh.visible = false;
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    if ((e.key || '').toLowerCase() === 'v' || e.code === 'KeyV') thirdPerson = !thirdPerson;
  });

  const GRAVITY = -20;
  const JUMP_SPEED = 8;

  const CODE_TO_KEY = {
    KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', Space: ' ',
  };
  const CHAR_TO_KEY = {
    w: 'w', a: 'a', s: 's', d: 'd', ' ': ' ',
    ц: 'w', ф: 'a', ы: 's', в: 'd',
  };
  const KEYCODE_TO_KEY = {
    87: 'w', 65: 'a', 83: 's', 68: 'd', 32: ' ',
  };
  function resolveKey(e) {
    return CODE_TO_KEY[e.code] || CHAR_TO_KEY[(e.key || '').toLowerCase()] || KEYCODE_TO_KEY[e.keyCode] || null;
  }
  const keys = {};
  const keydebugEl = document.getElementById('keydebug');
  function renderKeyDebug() {
    if (!keydebugEl) return;
    const pressed = Object.keys(keys).filter(k => keys[k]);
    keydebugEl.textContent = 'keys: ' + (pressed.length ? pressed.join(',') : '—');
  }
  window.addEventListener('keydown', (e) => {
    const k = resolveKey(e);
    if (!k) return;
    keys[k] = true;
    e.preventDefault();
    renderKeyDebug();
  });
  window.addEventListener('keyup', (e) => {
    const k = resolveKey(e);
    if (!k) return;
    keys[k] = false;
    e.preventDefault();
    renderKeyDebug();
  });

  canvas.addEventListener('click', () => {
    canvas.focus();
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    }
  });
  document.addEventListener('pointerlockchange', () => {
    hint.style.display = document.pointerLockElement === canvas ? 'none' : 'block';
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  const MOUSE_SENS = 0.0022;
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    player.yaw -= e.movementX * MOUSE_SENS;
    player.pitch -= e.movementY * MOUSE_SENS;
    const limit = Math.PI / 2 - 0.05;
    player.pitch = Math.max(-limit, Math.min(limit, player.pitch));
  });

  function solidAt(x, y, z) {
    const m = world.get(key(Math.round(x), Math.round(y), Math.round(z)));
    return !!m && m.userData.type !== 'portal'; // portal blocks are walk-through
  }

  const PLAYER_RADIUS = 0.3;
  function collidesAt(x, z, topY) {
    // блоки, чей центр попадает в тело игрока: от чуть выше ступней до головы
    // (блок пола под ногами не учитываем, иначе стоять на месте = столкновение)
    const feetY = topY - player.height;
    const yStart = Math.round(feetY + 0.5);
    const yEnd = Math.round(topY);
    for (const dx of [-PLAYER_RADIUS, PLAYER_RADIUS]) {
      for (const dz of [-PLAYER_RADIUS, PLAYER_RADIUS]) {
        for (let y = yStart; y <= yEnd; y++) {
          if (solidAt(x + dx, y, z + dz)) return true;
        }
      }
    }
    return false;
  }

  function raycastBlock() {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone();
    const step = 0.1;
    const maxDist = 6;
    let prev = null;
    for (let d = 0; d < maxDist; d += step) {
      const p = origin.clone().addScaledVector(dir, d);
      const bx = Math.round(p.x), by = Math.round(p.y), bz = Math.round(p.z);
      if (world.has(key(bx, by, bz))) {
        return { hit: { x: bx, y: by, z: bz }, prev };
      }
      prev = { x: bx, y: by, z: bz };
    }
    return null;
  }

  // ---- Tools & mining rules (Minecraft-style) ----
  // materials define tier / crafting resource / color; kinds define icon + which blocks they speed up
  const TOOL_MAT = {
    wood:    { tier: 1, res: 'wood',       color: '#8a6a3d', short: 'Дерев.' },
    stone:   { tier: 2, res: 'stone',      color: '#9a9a9a', short: 'Камен.' },
    iron:    { tier: 3, res: 'ironOre',    color: '#e8e8e8', short: 'Желез.' },
    gold:    { tier: 3, res: 'goldOre',    color: '#f2d045', short: 'Золот.' },
    diamond: { tier: 4, res: 'diamondOre', color: '#5ff0e0', short: 'Алмаз.' },
  };
  const TOOL_KIND = {
    pickaxe: { icon: '⛏', name: 'кирка',  fast: ['stone', 'coalOre', 'ironOre', 'lapisOre', 'goldOre', 'redstoneOre', 'diamondOre'] },
    axe:     { icon: '🪓', name: 'топор',  fast: ['wood', 'leaves', 'crafting', 'chest'] },
    shovel:  { icon: '🥄', name: 'лопата', fast: ['dirt', 'grass', 'sand'] },
    sword:   { icon: '🗡️', name: 'меч',    fast: ['leaves'] },
    hoe:     { icon: '🌾', name: 'мотыга', fast: [] },
  };
  // armor pieces are craftable, stored/held, but purely cosmetic in this demo
  const ARMOR_KIND = { helmet: '🪖', chestplate: '🦺', leggings: '👖', boots: '🥾' };
  const ARMOR_NAME = { helmet: 'шлем', chestplate: 'нагрудник', leggings: 'поножи', boots: 'ботинки' };

  // build lookup maps for every tool/armor id (e.g. "iron_pickaxe", "iron_helmet")
  const TOOL_ICON = {}, TOOL_COLOR = {}, TOOL_NAME = {};
  for (const [mat, m] of Object.entries(TOOL_MAT)) {
    for (const [kind, k] of Object.entries(TOOL_KIND)) {
      const id = `${mat}_${kind}`;
      TOOL_ICON[id] = k.icon; TOOL_COLOR[id] = m.color; TOOL_NAME[id] = `${m.short} ${k.name}`;
    }
  }
  const ARMOR_MATS = ['iron', 'gold', 'diamond'];
  for (const mat of ARMOR_MATS) {
    for (const [piece, icon] of Object.entries(ARMOR_KIND)) {
      const id = `${mat}_${piece}`;
      TOOL_ICON[id] = icon; TOOL_COLOR[id] = TOOL_MAT[mat].color; TOOL_NAME[id] = `${TOOL_MAT[mat].short} ${ARMOR_NAME[piece]}`;
    }
  }

  // special standalone item: the lighter (flint & steel) — lights ruined portals
  TOOL_ICON['lighter'] = '🔥';
  TOOL_COLOR['lighter'] = '#d8d8d8';
  TOOL_NAME['lighter'] = 'Зажигалка';

  function toolInfo(id) {
    const [mat, kind] = id.split('_');
    return { mat, kind, tier: TOOL_MAT[mat] ? TOOL_MAT[mat].tier : 0 };
  }

  // ---- Tool durability ----
  // max uses per material; armor pieces have no durability (cosmetic)
  const DURA_BY_MAT = { wood: 60, stone: 132, iron: 250, gold: 33, diamond: 1562 };
  const TOOL_MAX_USES = {};
  for (const mat of Object.keys(TOOL_MAT)) {
    for (const kind of Object.keys(TOOL_KIND)) TOOL_MAX_USES[`${mat}_${kind}`] = DURA_BY_MAT[mat];
  }
  TOOL_MAX_USES['lighter'] = 65;

  // build a tool slot, stamping full durability if the tool wears out
  function makeTool(tool) {
    const u = TOOL_MAX_USES[tool];
    return u != null ? { kind: 'tool', tool, uses: u, maxUses: u } : { kind: 'tool', tool };
  }

  // small durability bar drawn inside a tool slot
  function duraBarHTML(slot) {
    if (!slot || !slot.maxUses) return '';
    const r = Math.max(0, slot.uses / slot.maxUses);
    const col = r > 0.5 ? '#6ac54a' : r > 0.25 ? '#e0c020' : '#e05030';
    return `<div style="position:absolute;left:6px;right:6px;bottom:4px;height:4px;background:#333;border-radius:2px;">`
      + `<div style="width:${r * 100}%;height:100%;background:${col};border-radius:2px;"></div></div>`;
  }

  // minimum pickaxe tier to break a block (0 = bare hand is fine).
  // blocks needing a pickaxe drop nothing when broken without one.
  const MINE_TIER = {
    grass: 0, dirt: 0, sand: 0, wood: 0, leaves: 0, crafting: 0, chest: 0, torch: 0,
    stone: 1, coalOre: 1, furnace: 1,
    ironOre: 2, lapisOre: 2,
    goldOre: 3, redstoneOre: 3, diamondOre: 3,
    obsidian: 4, // only a diamond pickaxe can break obsidian
  };

  // nice labels + swatch color for blocks shown in the hotbar
  const BLOCK_LABEL = {
    grass: 'Трава', dirt: 'Земля', sand: 'Песок', stone: 'Камень',
    wood: 'Дерево', leaves: 'Листва',
    coalOre: 'Уголь', ironOre: 'Железо', goldOre: 'Золото',
    diamondOre: 'Алмаз', redstoneOre: 'Редстоун', lapisOre: 'Лазурит',
    crafting: 'Верстак', furnace: 'Печь', chest: 'Сундук', torch: 'Факел',
    obsidian: 'Обсидиан', portal: 'Портал',
    netherrack: 'Адский камень', lava: 'Лава', glowstone: 'Светокамень',
  };
  function blockSwatch(type) {
    if (BLOCK_TYPES[type]) return '#' + BLOCK_TYPES[type].top.toString(16).padStart(6, '0');
    // ores share the stone base; tint by ore color
    const oreKey = { coalOre: 'coal', ironOre: 'iron', goldOre: 'gold', diamondOre: 'diamond', redstoneOre: 'redstone', lapisOre: 'lapis' }[type];
    if (oreKey) return '#' + ORE_COLORS[oreKey].toString(16).padStart(6, '0');
    return '#888';
  }

  // ---- Inventory / hotbar ----
  const HOTBAR_SIZE = 9;
  const hotbar = new Array(HOTBAR_SIZE).fill(null);
  const MAIN_SIZE = 18;
  const mainInv = new Array(MAIN_SIZE).fill(null);
  const stores = [hotbar, mainInv]; // search hotbar first, then backpack
  const equipped = { helmet: null, chestplate: null, leggings: null, boots: null }; // worn armor
  let selected = 0;

  // only a pickaxe gates stone/ore; returns its tier (0 if not holding a pickaxe)
  function heldPickTier() {
    const slot = hotbar[selected];
    if (slot && slot.kind === 'tool') {
      const info = toolInfo(slot.tool);
      if (info.kind === 'pickaxe') return info.tier;
    }
    return 0;
  }

  // how much faster the held tool mines a given block (1 = bare hand)
  function miningSpeed(type) {
    const slot = hotbar[selected];
    if (!slot || slot.kind !== 'tool') return 1;
    const info = toolInfo(slot.tool);
    const kind = TOOL_KIND[info.kind];
    if (kind && kind.fast.includes(type)) return 1 + info.tier; // right tool → faster
    return 1;
  }

  // ---- Chest storage (each chest has its own slots, keyed by world position) ----
  const CHEST_SLOTS = 15; // 3 rows × 5
  const chestStores = new Map();
  function fillChestLoot(store, x, y, z) {
    const pool = ['wood', 'stone', 'coalOre', 'ironOre', 'torch', 'goldOre', 'diamondOre', 'sand', 'crafting'];
    const n = 3 + Math.floor(hash(x, z, 700 + y) * 4); // 3..6 stacks
    for (let i = 0; i < n; i++) {
      const item = pool[Math.floor(hash(x + i * 7, z - i * 3, 701) * pool.length)];
      const cnt = 1 + Math.floor(hash(x - i, z + i * 5, 702) * 8);
      store[i] = { kind: 'block', block: item, count: cnt };
    }
    // sometimes a bonus lighter tucked inside
    if (hash(x, z, 703) > 0.6) store[Math.min(n, CHEST_SLOTS - 1)] = makeTool('lighter');
  }
  function getChestStore(x, y, z) {
    const ck = x + ',' + y + ',' + z;
    let s = chestStores.get(ck);
    if (!s) {
      s = new Array(CHEST_SLOTS).fill(null);
      if (!edits.has(key(x, y, z))) fillChestLoot(s, x, y, z); // structure chests come with loot
      chestStores.set(ck, s);
    }
    return s;
  }

  const MAX_STACK = 64;
  function collectBlock(type) {
    // stack into an existing slot of the same block that isn't full yet
    for (const store of stores) {
      for (const slot of store) {
        if (slot && slot.kind === 'block' && slot.block === type && slot.count < MAX_STACK) { slot.count++; return; }
      }
    }
    // otherwise drop into the first empty slot
    for (const store of stores) {
      for (let i = 0; i < store.length; i++) {
        if (!store[i]) { store[i] = { kind: 'block', block: type, count: 1 }; return; }
      }
    }
  }

  function addTool(tool) {
    for (const store of stores) {
      for (let i = 0; i < store.length; i++) {
        if (!store[i]) { store[i] = makeTool(tool); return true; }
      }
    }
    return false; // no room
  }

  // wear down the selected tool by one use; remove it when it breaks
  function damageHeldTool() {
    const slot = hotbar[selected];
    if (!slot || slot.kind !== 'tool' || slot.uses == null) return;
    slot.uses--;
    if (slot.uses <= 0) { hotbar[selected] = null; flashName('Инструмент сломался!'); }
    renderHotbar();
  }

  function countItem(block) {
    let n = 0;
    for (const store of stores) {
      for (const slot of store) if (slot && slot.kind === 'block' && slot.block === block) n += slot.count;
    }
    return n;
  }

  function consumeItem(block, amount) {
    for (const store of stores) {
      for (const slot of store) {
        if (amount <= 0) break;
        if (slot && slot.kind === 'block' && slot.block === block) {
          const take = Math.min(slot.count, amount);
          slot.count -= take; amount -= take;
        }
      }
    }
    for (const store of stores) {
      for (let i = 0; i < store.length; i++) {
        if (store[i] && store[i].kind === 'block' && store[i].count <= 0) store[i] = null;
      }
    }
  }

  // ---- Crafting ----
  // table:false → craftable from the personal inventory (E); table:true → needs a workbench
  const RECIPES = [];
  // building blocks
  RECIPES.push({ name: 'Верстак', block: 'crafting', cost: { wood: 4 }, table: false });
  RECIPES.push({ name: 'Факел ×2', block: 'torch', out: 2, cost: { wood: 1, coalOre: 1 }, table: false });
  RECIPES.push({ name: 'Сундук', block: 'chest', cost: { wood: 8 }, table: true });
  RECIPES.push({ name: 'Печь', block: 'furnace', cost: { stone: 8 }, table: true });
  RECIPES.push({ name: 'Зажигалка', tool: 'lighter', cost: { ironOre: 1, coalOre: 1 }, table: true });
  // every tool: material × kind (all need a workbench)
  const KIND_COST = { pickaxe: 3, axe: 3, shovel: 1, sword: 2, hoe: 2 };
  for (const mat of Object.keys(TOOL_MAT)) {
    for (const kind of Object.keys(TOOL_KIND)) {
      const id = `${mat}_${kind}`;
      RECIPES.push({ name: TOOL_NAME[id], tool: id, cost: { [TOOL_MAT[mat].res]: KIND_COST[kind] }, table: true });
    }
  }
  // armor sets (iron/gold/diamond, cosmetic)
  const ARMOR_COST = { helmet: 5, chestplate: 8, leggings: 7, boots: 4 };
  for (const mat of ARMOR_MATS) {
    for (const piece of Object.keys(ARMOR_KIND)) {
      const id = `${mat}_${piece}`;
      RECIPES.push({ name: TOOL_NAME[id], tool: id, cost: { [TOOL_MAT[mat].res]: ARMOR_COST[piece] }, table: true });
    }
  }
  function canCraft(r) {
    return Object.entries(r.cost).every(([b, n]) => countItem(b) >= n);
  }
  function craft(r) {
    if (!canCraft(r)) return;
    if (r.tool && !addTool(r.tool)) { flashName('Нет места в инвентаре'); return; }
    Object.entries(r.cost).forEach(([b, n]) => consumeItem(b, n));
    if (r.block) { for (let i = 0; i < (r.out || 1); i++) collectBlock(r.block); }
    renderHotbar();
    renderCraft();
  }

  // build the hotbar UI
  const hotbarEl = document.createElement('div');
  hotbarEl.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;gap:4px;z-index:60;';
  const slotEls = [];
  for (let i = 0; i < HOTBAR_SIZE; i++) {
    const s = document.createElement('div');
    s.style.cssText = 'width:52px;height:52px;border:2px solid #222;background:rgba(20,20,20,0.6);border-radius:6px;position:relative;display:flex;align-items:center;justify-content:center;font-size:22px;color:#fff;text-shadow:0 1px 2px #000;cursor:pointer;';
    s.addEventListener('click', () => { selected = i; renderHotbar(); });
    hotbarEl.appendChild(s);
    slotEls.push(s);
  }
  document.body.appendChild(hotbarEl);

  const nameEl = document.createElement('div');
  nameEl.style.cssText = 'position:fixed;bottom:74px;left:50%;transform:translateX(-50%);color:#fff;font-size:0.9rem;text-shadow:0 1px 3px #000;z-index:60;pointer-events:none;';
  document.body.appendChild(nameEl);

  function renderHotbar() {
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const el = slotEls[i];
      const slot = hotbar[i];
      el.style.borderColor = i === selected ? '#fff' : '#222';
      el.innerHTML = '';
      if (!slot) continue;
      if (slot.kind === 'tool') {
        el.style.color = TOOL_COLOR[slot.tool];
        el.innerHTML = `<span>${TOOL_ICON[slot.tool]}</span>` + duraBarHTML(slot);
      } else {
        el.style.color = '#fff';
        const sw = document.createElement('div');
        sw.style.cssText = `width:30px;height:30px;border-radius:3px;background:${blockSwatch(slot.block)};box-shadow:inset 0 0 0 1px rgba(0,0,0,0.4);`;
        el.appendChild(sw);
        const cnt = document.createElement('span');
        cnt.textContent = slot.count;
        cnt.style.cssText = 'position:absolute;right:3px;bottom:1px;font-size:13px;font-weight:bold;';
        el.appendChild(cnt);
      }
    }
    const slot = hotbar[selected];
    nameEl.textContent = slot
      ? (slot.kind === 'tool' ? TOOL_NAME[slot.tool] : (BLOCK_LABEL[slot.block] || slot.block))
      : '';
  }
  renderHotbar();

  // ---- Inventory / crafting panel UI ----
  let craftOpen = false;
  let craftMode = 'inventory'; // 'inventory' (E), 'table' (workbench), or 'chest'
  let openChest = null;        // the chest store array currently being viewed
  const craftEl = document.createElement('div');
  craftEl.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(15,20,12,0.96);border:2px solid #8bc34a;border-radius:10px;padding:18px 22px;z-index:80;color:#e0e0e0;min-width:320px;max-width:92vw;max-height:86vh;overflow-y:auto;display:none;font-family:sans-serif;';
  document.body.appendChild(craftEl);

  // stack currently "picked up" with the cursor while rearranging the inventory
  let heldStack = null;
  const cursorEl = document.createElement('div');
  cursorEl.style.cssText = 'position:fixed;width:40px;height:40px;display:none;align-items:center;justify-content:center;pointer-events:none;z-index:90;transform:translate(-50%,-50%);';
  document.body.appendChild(cursorEl);
  function renderCursor() {
    cursorEl.style.display = heldStack ? 'flex' : 'none';
    cursorEl.innerHTML = heldStack ? slotHTML(heldStack) : '';
  }
  document.addEventListener('mousemove', (e) => {
    if (!craftOpen) return;
    cursorEl.style.left = e.clientX + 'px';
    cursorEl.style.top = e.clientY + 'px';
  });

  // click a slot to pick up / drop / swap / merge its stack
  function slotClick(store, i) {
    const cur = store[i];
    if (!heldStack) {
      if (cur) { heldStack = cur; store[i] = null; }
    } else if (!cur) {
      store[i] = heldStack; heldStack = null;
    } else if (cur.kind === 'block' && heldStack.kind === 'block' && cur.block === heldStack.block) {
      const total = cur.count + heldStack.count; // merge same blocks, capped at 64
      cur.count = Math.min(MAX_STACK, total);
      const rest = total - cur.count;
      heldStack = rest > 0 ? { kind: 'block', block: cur.block, count: rest } : null;
    } else {
      store[i] = heldStack; heldStack = cur; // swap
    }
    renderCursor(); renderCraft(); renderHotbar();
  }

  // click an armor slot to equip / unequip / swap the worn piece
  function armorSlotClick(piece) {
    const cur = equipped[piece];
    if (!heldStack) {
      if (cur) { heldStack = cur; equipped[piece] = null; }
    } else if (heldStack.kind === 'tool' && toolInfo(heldStack.tool).kind === piece) {
      equipped[piece] = heldStack; heldStack = cur; // equip (swap with worn)
    } else {
      return; // only matching armor can go here
    }
    updateArmorModel();
    renderCursor(); renderCraft(); renderHotbar();
  }

  function slotHTML(slot) {
    if (!slot) return '';
    if (slot.kind === 'tool') {
      return `<span style="font-size:22px;color:${TOOL_COLOR[slot.tool]};text-shadow:0 1px 2px #000;">${TOOL_ICON[slot.tool]}</span>` + duraBarHTML(slot);
    }
    return `<div style="width:26px;height:26px;border-radius:3px;background:${blockSwatch(slot.block)};box-shadow:inset 0 0 0 1px rgba(0,0,0,0.4);"></div>`
      + `<span style="position:absolute;right:3px;bottom:1px;font-size:12px;font-weight:bold;">${slot.count}</span>`;
  }

  function renderCraft() {
    if (!craftOpen) { craftEl.style.display = 'none'; return; }
    craftEl.style.display = 'block';
    const title = craftMode === 'chest' ? '📦 Сундук' : craftMode === 'table' ? '🔨 Верстак' : '🎒 Инвентарь';
    craftEl.innerHTML = `<h3 style="color:#8bc34a;margin-bottom:12px;letter-spacing:0.05em;">${title}</h3>`;

    // inventory grid: backpack (18) then hotbar row (9)
    const gridWrap = document.createElement('div');
    gridWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-bottom:14px;';
    // store = the backing array, start = first index in it, isHotbar highlights the selected slot
    const makeRow = (store, start, count, isHotbar) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;';
      for (let i = 0; i < count; i++) {
        const idx = start + i;
        const slot = store[idx];
        const cell = document.createElement('div');
        const sel = isHotbar && idx === selected;
        cell.style.cssText = `width:40px;height:40px;border:2px solid ${sel ? '#fff' : '#2a331f'};background:rgba(20,20,20,0.6);border-radius:5px;position:relative;display:flex;align-items:center;justify-content:center;cursor:pointer;`;
        cell.innerHTML = slotHTML(slot);
        cell.addEventListener('click', () => slotClick(store, idx));
        row.appendChild(cell);
      }
      return row;
    };
    for (let r = 0; r < 2; r++) gridWrap.appendChild(makeRow(mainInv, r * 9, 9, false));
    const hb = makeRow(hotbar, 0, 9, true);
    hb.style.marginTop = '6px';
    gridWrap.appendChild(hb);

    // worn-armor slots (click to equip/unequip)
    const armorWrap = document.createElement('div');
    armorWrap.style.cssText = 'display:flex;gap:6px;align-items:center;margin-bottom:14px;';
    armorWrap.innerHTML = '<span style="font-size:0.85rem;color:#aed581;">🛡️ Броня:</span>';
    for (const piece of ['helmet', 'chestplate', 'leggings', 'boots']) {
      const cell = document.createElement('div');
      cell.title = ARMOR_NAME[piece];
      cell.style.cssText = 'width:40px;height:40px;border:2px solid #556b2f;background:rgba(20,20,20,0.6);border-radius:5px;position:relative;display:flex;align-items:center;justify-content:center;cursor:pointer;';
      cell.innerHTML = equipped[piece] ? slotHTML(equipped[piece]) : `<span style="opacity:0.35;font-size:18px;">${ARMOR_KIND[piece]}</span>`;
      cell.addEventListener('click', () => armorSlotClick(piece));
      armorWrap.appendChild(cell);
    }

    // chest contents grid (shown above the player inventory when a chest is open)
    if (craftMode === 'chest' && openChest) {
      const chestWrap = document.createElement('div');
      chestWrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-bottom:14px;';
      const lbl = document.createElement('div');
      lbl.textContent = 'Содержимое сундука:';
      lbl.style.cssText = 'font-size:0.85rem;color:#aed581;margin-bottom:2px;';
      chestWrap.appendChild(lbl);
      for (let r = 0; r < 3; r++) chestWrap.appendChild(makeRow(openChest, r * 5, 5, false));
      craftEl.appendChild(chestWrap);
    }

    craftEl.appendChild(gridWrap);
    if (craftMode !== 'chest') craftEl.appendChild(armorWrap);

    if (craftMode !== 'chest') {
    // recipes for this mode
    const recipes = RECIPES.filter((r) => craftMode === 'table' || !r.table);
    recipes.forEach((r) => {
      const ok = canCraft(r);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:14px;padding:8px 0;border-top:1px solid #2a331f;';
      const cost = Object.entries(r.cost).map(([b, n]) => `${BLOCK_LABEL[b] || b} ${countItem(b)}/${n}`).join(', ');
      const icon = r.tool ? TOOL_ICON[r.tool] : '🧱';
      const info = document.createElement('div');
      info.innerHTML = `<div style="font-weight:bold;">${icon} ${r.name}</div><div style="font-size:0.8rem;color:${ok ? '#aed581' : '#e57373'};">${cost}</div>`;
      const btn = document.createElement('button');
      btn.textContent = 'Сделать';
      btn.disabled = !ok;
      btn.style.cssText = `padding:6px 14px;border:none;border-radius:6px;font-weight:bold;cursor:${ok ? 'pointer' : 'not-allowed'};background:${ok ? '#8bc34a' : '#3a3a3a'};color:${ok ? '#142006' : '#777'};`;
      btn.addEventListener('click', () => craft(r));
      row.appendChild(info); row.appendChild(btn);
      craftEl.appendChild(row);
    });
    }

    const tip = document.createElement('div');
    tip.style.cssText = 'margin-top:12px;font-size:0.78rem;color:#78909c;';
    tip.textContent = craftMode === 'chest'
      ? 'Клик — переложить предмет между сундуком и инвентарём. E — закрыть'
      : craftMode === 'table'
      ? 'Клик — взять/переложить предмет. Кирки крафтятся тут. E — закрыть'
      : 'Клик — взять/переложить предмет между слотами. E — закрыть';
    craftEl.appendChild(tip);
  }

  function openCraft(mode) {
    craftMode = mode;
    craftOpen = true;
    mouseHeld = false; stopMining();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    renderCraft();
  }
  function openChestUI(x, y, z) {
    openChest = getChestStore(x, y, z);
    craftMode = 'chest';
    craftOpen = true;
    mouseHeld = false; stopMining();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    renderCraft();
  }
  function closeCraft() {
    // don't lose a picked-up stack: drop it back into the first free slot
    if (heldStack) {
      const pools = openChest ? [hotbar, mainInv, openChest] : stores;
      for (const store of pools) {
        const i = store.indexOf(null);
        if (i !== -1) { store[i] = heldStack; heldStack = null; break; }
      }
      heldStack = null;
      renderCursor(); renderHotbar();
    }
    craftOpen = false;
    openChest = null;
    renderCraft();
  }
  function toggleCraft() { craftOpen ? closeCraft() : openCraft('inventory'); }

  window.addEventListener('keydown', (e) => {
    if ((e.key || '').toLowerCase() === 'e' || e.code === 'KeyE' || e.keyCode === 69) toggleCraft();
  });

  // select slots with number keys 1-9 and the mouse wheel
  window.addEventListener('keydown', (e) => {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= HOTBAR_SIZE) { selected = n - 1; renderHotbar(); }
  });
  // slot selection is number-keys only (1–9); mouse wheel is intentionally ignored

  // ---- Breaking animation (hold LMB) ----
  const BREAK_TIME = {
    grass: 0.5, dirt: 0.5, sand: 0.5, wood: 0.6, leaves: 0.35, crafting: 0.6,
    chest: 0.6, torch: 0.2, furnace: 1.2,
    stone: 1.0, coalOre: 1.0, ironOre: 1.4, lapisOre: 1.4,
    goldOre: 1.8, redstoneOre: 1.8, diamondOre: 1.8,
    obsidian: 5.0, // very slow to mine
  };
  const breakOverlay = new THREE.Mesh(
    new THREE.BoxGeometry(1.03, 1.03, 1.03),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })
  );
  breakOverlay.visible = false;
  scene.add(breakOverlay);
  let mining = null;        // { x, y, z, progress, total }
  let mouseHeld = false;
  let wrongToolNotified = false;

  function stopMining() {
    mining = null;
    breakOverlay.visible = false;
  }

  function updateMining(dt) {
    if (!mouseHeld || craftOpen || document.pointerLockElement !== canvas) { if (mining) stopMining(); return; }
    const r = raycastBlock();
    if (!r) { stopMining(); return; }
    const { x, y, z } = r.hit;
    const mesh = world.get(key(x, y, z));
    if (!mesh || mesh.userData.unbreakable) { stopMining(); return; }
    const type = mesh.userData.type;
    const need = MINE_TIER[type] || 0;
    if (need > 0 && heldPickTier() < need) {
      stopMining();
      if (!wrongToolNotified) { flashName('Нужна кирка получше!'); wrongToolNotified = true; }
      return;
    }
    if (!mining || mining.x !== x || mining.y !== y || mining.z !== z) {
      const base = BREAK_TIME[type] != null ? BREAK_TIME[type] : 0.6;
      mining = { x, y, z, progress: 0, total: base / miningSpeed(type) };
      breakOverlay.position.set(x, y, z);
      breakOverlay.visible = true;
    }
    mining.progress += dt;
    const t = Math.min(1, mining.progress / mining.total);
    breakOverlay.material.opacity = 0.15 + t * 0.55;
    breakOverlay.scale.setScalar(1.03 - t * 0.07); // shrinks slightly as it "cracks"
    if (mining.progress >= mining.total) {
      edits.set(key(x, y, z), null); // remember the removal so the chunk won't regen it
      removeBlock(x, y, z);
      revealAround(x, y, z); // expose neighbors so you can keep digging
      collectBlock(type);
      damageHeldTool();      // wear down the tool used to break it
      renderHotbar();
      stopMining();
    }
  }

  canvas.addEventListener('mousedown', (e) => {
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) { mouseHeld = true; wrongToolNotified = false; }
    else if (e.button === 2) placeBlock();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) { mouseHeld = false; stopMining(); }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // flood-fill the enclosed interior of an obsidian frame in one vertical plane.
  // axis 'x' varies x&y (constant z); axis 'z' varies z&y (constant x).
  // returns the air/portal cells if fully enclosed by obsidian within a cap, else null.
  function fillPortalPlane(px, py, pz, axis) {
    const cells = [], seen = new Set(), stack = [[px, py, pz]], cap = 60;
    while (stack.length) {
      const [x, y, z] = stack.pop();
      const kk = x + ',' + y + ',' + z;
      if (seen.has(kk)) continue;
      seen.add(kk);
      const t = blockTypeAt(x, y, z);
      if (t === 'obsidian') continue;            // frame edge → boundary
      if (t && t !== 'portal') return null;        // solid non-frame block → not a clean interior
      cells.push([x, y, z]);                        // air or already-portal → interior
      if (cells.length > cap) return null;          // too big / not enclosed
      stack.push([x, y + 1, z], [x, y - 1, z]);
      if (axis === 'x') stack.push([x + 1, y, z], [x - 1, y, z]);
      else stack.push([x, y, z + 1], [x, y, z - 1]);
    }
    return cells.length ? cells : null;
  }

  function placeBlock() {
    const result = raycastBlock();
    if (!result) return;
    // right-clicking a workbench opens the full crafting menu instead of placing
    const target = world.get(key(result.hit.x, result.hit.y, result.hit.z));
    if (target && target.userData.type === 'crafting') { openCraft('table'); return; }
    if (target && target.userData.type === 'chest') { openChestUI(result.hit.x, result.hit.y, result.hit.z); return; }
    const slot = hotbar[selected];
    // lighter: right-click obsidian to light a portal block in the empty space in front
    if (slot && slot.kind === 'tool' && slot.tool === 'lighter') {
      if (target && target.userData.type === 'obsidian' && result.prev) {
        const p = result.prev;
        // light the whole enclosed frame at once (auto-detect its plane), else just this cell
        const cells = fillPortalPlane(p.x, p.y, p.z, 'x') || fillPortalPlane(p.x, p.y, p.z, 'z')
          || [[p.x, p.y, p.z]];
        for (const [x, y, z] of cells) {
          if (blockTypeAt(x, y, z) === 'portal') continue;
          edits.set(key(x, y, z), 'portal');
          addBlock(x, y, z, 'portal');
        }
        damageHeldTool(); // the lighter wears out
      } else if (!(target && target.userData.type === 'obsidian')) {
        flashName('Нужен обсидиан');
      }
      return;
    }
    if (!slot || slot.kind !== 'block' || slot.count <= 0) return;
    if (!result.prev) return;
    // don't place inside the player
    const px = Math.round(player.pos.x), pz = Math.round(player.pos.z);
    const py = Math.round(player.pos.y), fy = Math.round(player.pos.y - player.height);
    if (result.prev.x === px && result.prev.z === pz && (result.prev.y === py || result.prev.y === fy)) return;
    edits.set(key(result.prev.x, result.prev.y, result.prev.z), slot.block); // persist across chunk reload
    addBlock(result.prev.x, result.prev.y, result.prev.z, slot.block);
    slot.count--;
    if (slot.count <= 0) hotbar[selected] = null;
    renderHotbar();
  }

  let nameTimer = null;
  function flashName(msg) {
    nameEl.textContent = msg;
    if (nameTimer) clearTimeout(nameTimer);
    nameTimer = setTimeout(renderHotbar, 900);
  }

  function update(dt) {
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    const forward = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.sin(player.yaw + Math.PI / 2), 0, Math.cos(player.yaw + Math.PI / 2));

    let move = new THREE.Vector3();
    if (keys['w']) move.sub(forward);
    if (keys['s']) move.add(forward);
    if (keys['a']) move.sub(right);
    if (keys['d']) move.add(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(player.speed * dt);

    if (!collidesAt(player.pos.x + move.x, player.pos.z, player.pos.y)) {
      player.pos.x += move.x;
    }
    if (!collidesAt(player.pos.x, player.pos.z + move.z, player.pos.y)) {
      player.pos.z += move.z;
    }
    // keep the player inside the 10000 × 10000 world
    player.pos.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, player.pos.x));
    player.pos.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, player.pos.z));

    player.vel.y += GRAVITY * dt;
    if (keys[' '] && player.onGround) {
      player.vel.y = JUMP_SPEED;
      player.onGround = false;
    }
    player.pos.y += player.vel.y * dt;

    const groundY = groundHeightBelow(player.pos.x, player.pos.z, player.pos.y);
    const feetY = player.pos.y - player.height;
    if (feetY <= groundY) {
      player.pos.y = groundY + player.height;
      player.vel.y = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    // position the visible character at the player's feet, facing the look direction
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    playerModel.position.set(player.pos.x, player.pos.y - player.height, player.pos.z);
    playerModel.rotation.y = Math.atan2(dir.x, dir.z);
    playerModel.visible = thirdPerson;

    if (thirdPerson) {
      // orbit the camera behind and slightly above the character
      camera.position.copy(player.pos).addScaledVector(dir, -4);
      camera.position.y += 0.6;
    } else {
      camera.position.copy(player.pos);
    }
    updateChunks(); // stream chunks in/out as the player moves
    handlePortal(); // step into a lit portal to travel between dimensions
    updateMining(dt);
  }

  function groundHeightBelow(x, z, fromY) {
    for (let y = Math.floor(fromY); y >= WORLD_BOTTOM; y--) {
      if (solidAt(x, y, z)) return y + 0.5;
    }
    return WORLD_BOTTOM;
  }

  // ---- Dimension travel through portals ----
  let returnPos = null;      // where to arrive back in the overworld
  let portalCooldown = false; // block re-teleport until the player steps out of the portal

  function reloadWorld() {
    for (const kk of [...chunks.keys()]) unloadChunk(kk);
    lastChunkKey = null;
    updateChunks();
  }
  function isPortalBlock(x, y, z) {
    const m = world.get(key(x, y, z));
    return !!m && m.userData.type === 'portal';
  }
  // feet level of the walkable nether floor at x,z (ground top, or lava surface in the lows)
  function netherFloorY(x, z) {
    return Math.max(netherHeightAt(x, z), NETHER_LAVA) + 1;
  }
  // build an obsidian pad + a lit portal in the nether so the player can return
  function buildNetherArrival(x, z) {
    const e = editsByDim.nether;
    const fy = netherFloorY(x, z);
    for (let dx = -1; dx <= 2; dx++) for (let dz = -1; dz <= 1; dz++) e.set(key(x + dx, fy - 1, z + dz), 'obsidian'); // safe pad
    // a small obsidian frame with portal blocks inside, standing along x
    for (let dy = 0; dy <= 4; dy++) {
      for (let dx = 0; dx <= 2; dx++) {
        const frame = dy === 0 || dy === 4 || dx === 0 || dx === 2;
        if (frame) e.set(key(x + dx, fy + dy, z), 'obsidian');
        else e.set(key(x + dx, fy + dy, z), 'portal');
      }
    }
    return fy;
  }
  function applyDimensionSky() {
    const nether = dim === 'nether';
    scene.background = new THREE.Color(nether ? 0x2a0d0d : 0x87ceeb);
    scene.fog.color.set(nether ? 0x2a0d0d : 0x87ceeb);
  }
  function teleportDimension() {
    if (dim === 'overworld') {
      returnPos = { x: player.pos.x, y: player.pos.y, z: player.pos.z };
      dim = 'nether'; edits = editsByDim.nether;
      const ax = Math.round(player.pos.x), az = Math.round(player.pos.z);
      const fy = buildNetherArrival(ax, az);
      // portal column is at ax+1 (dx=1); stand the player inside it, feet at fy+1
      player.pos.set(ax + 1, fy + 1 + player.height, az);
      flashName('⛧ Ад');
    } else {
      dim = 'overworld'; edits = editsByDim.overworld;
      if (returnPos) player.pos.set(returnPos.x, returnPos.y, returnPos.z);
      flashName('☀ Верхний мир');
    }
    player.vel.set(0, 0, 0);
    applyDimensionSky();
    reloadWorld();
  }
  function handlePortal() {
    const bx = Math.round(player.pos.x), bz = Math.round(player.pos.z);
    const feet = Math.round(player.pos.y - player.height + 0.3);
    const head = Math.round(player.pos.y - 0.2);
    const inPortal = isPortalBlock(bx, feet, bz) || isPortalBlock(bx, head, bz);
    if (!inPortal) { portalCooldown = false; return; }
    if (portalCooldown) return;
    portalCooldown = true;
    teleportDimension();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame((t) => { last = t; loop(t); });
})();
