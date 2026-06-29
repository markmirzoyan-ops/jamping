import { ITEMS } from './items.js';

export class UI {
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
