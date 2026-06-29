import { createStack } from './items.js';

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

export class UnderwaterCave {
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
