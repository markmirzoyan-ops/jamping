import { World, T, TILE_WATER } from './world.js';
import { Player, RAFT_TIER } from './player.js';
import { Renderer } from './renderer.js';
import { UI } from './ui.js';
import { Story } from './story.js';
import { NpcSystem } from './npc.js';
import { UnderwaterCave } from './underwater.js';
import { AudioSystem } from './audio.js';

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
