export const ITEMS = {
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

export function createStack(id, qty = 1) {
  return { id, qty };
}
