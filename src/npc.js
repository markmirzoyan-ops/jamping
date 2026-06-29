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

export class NpcSystem {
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
