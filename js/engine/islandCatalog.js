// הפריטים לבנייה באי. cost = אבני בנייה 🧱, stars = כמה כוכבים צריך כדי שהפריט ייפתח
export const ISLAND_ITEMS = [
  { id: 'path', name: 'שביל', icon: '🟫', cost: 2, stars: 0 },
  { id: 'flowers', name: 'פרחים', icon: '🌷', cost: 4, stars: 0 },
  { id: 'fence', name: 'גדר', icon: '🪵', cost: 4, stars: 0 },
  { id: 'tree', name: 'עץ', icon: '🌳', cost: 6, stars: 0 },
  { id: 'rabbit', name: 'ארנב', icon: '🐰', cost: 12, stars: 0 },
  { id: 'palm', name: 'דקל', icon: '🌴', cost: 9, stars: 4 },
  { id: 'bench', name: 'ספסל', icon: '🪑', cost: 8, stars: 7 },
  { id: 'tent', name: 'אוהל', icon: '⛺', cost: 14, stars: 10 },
  { id: 'lamp', name: 'פנס', icon: '🏮', cost: 10, stars: 14 },
  { id: 'cat', name: 'חתול', icon: '🐱', cost: 16, stars: 18 },
  { id: 'pond', name: 'בריכת ברווז', icon: '🦆', cost: 18, stars: 23 },
  { id: 'house', name: 'בית', icon: '🏠', cost: 25, stars: 28 },
  { id: 'sheep', name: 'כבשה', icon: '🐑', cost: 18, stars: 34 },
  { id: 'slide', name: 'מגלשה', icon: '🛝', cost: 28, stars: 42 },
  { id: 'fountain', name: 'מזרקה', icon: '⛲', cost: 32, stars: 52 },
  { id: 'windmill', name: 'טחנת רוח', icon: '🌀', cost: 40, stars: 64 },
  { id: 'balloon', name: 'כדור פורח', icon: '🎈', cost: 50, stars: 80 },
  { id: 'castle', name: 'ארמון', icon: '🏰', cost: 60, stars: 100 },
  { id: 'unicorn', name: 'חד־קרן', icon: '🦄', cost: 70, stars: 120 },
];

export const itemById = id => ISLAND_ITEMS.find(i => i.id === id);

// איזה סמל גדול עומד באזור של כל עולם באי (לפי הסדר של העולמות בקוריקולום)
export const LANDMARKS = {
  noya: ['blocks', 'arch', 'palms', 'ice', 'volcano', 'crystal', 'pizza', 'clock', 'shapes', 'palace', 'mountain', 'rocket'],
  alin: ['palms', 'barn', 'bigflower', 'arch', 'shapes', 'blocks', 'mushrooms', 'clock', 'train'],
};
