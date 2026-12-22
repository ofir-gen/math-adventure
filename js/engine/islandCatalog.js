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

// ===== חיית המחמד =====
// hearts = כמה לבבות ❤️ מצטברים צריך כדי להגיע לשלב (0 ביצה, 1 בקיעה ... 4 בוגרת)
export const PET_LEVELS = [{ hearts: 0 }, { hearts: 3 }, { hearts: 10 }, { hearts: 22 }, { hearts: 40 }];
export const PETS = [
  { kind: 'dragon', name: 'דרקון', color: '#ff8a5c' },
  { kind: 'dino', name: 'דינוזאור', color: '#5cc9b0' },
  { kind: 'bird', name: 'ציפור קסם', color: '#a987f0' },
];
export const petLevel = hearts => PET_LEVELS.reduce((lvl, l, i) => (hearts >= l.hearts ? i : lvl), 0);
// השם שנבחר, או שם ברירת מחדל לפי הסוג (לפני הבקיעה לא מגלים מה בפנים)
export const petName = pet => pet.name || (petLevel(pet.hearts) === 0 ? 'הביצה' : PETS.find(p => p.kind === pet.kind).name);

// ===== הפארק המשותף — נבנה לפי הסדר, משתי הקופות ביחד =====
export const RIDES = [
  { id: 'icecream', name: 'דוכן גלידה', icon: '🍦', cost: 30 },
  { id: 'carousel', name: 'קרוסלה', icon: '🎠', cost: 45 },
  { id: 'pool', name: 'בריכה ומגלשה', icon: '🏊', cost: 60 },
  { id: 'ship', name: 'ספינה מתנדנדת', icon: '⛵', cost: 80 },
  { id: 'parktrain', name: 'רכבת הפארק', icon: '🚂', cost: 100 },
  { id: 'ferris', name: 'גלגל ענק', icon: '🎡', cost: 120 },
  { id: 'coaster', name: 'רכבת הרים', icon: '🎢', cost: 150 },
  { id: 'fireworks', name: 'ארמון הזיקוקים', icon: '🎆', cost: 180 },
];
export const TEAM_BONUS = 10; // 🧱 לכל אחת, אם שתיהן תרמו לאותו מתקן

export const itemById = id => ISLAND_ITEMS.find(i => i.id === id);

// איזה סמל גדול עומד באזור של כל עולם באי (לפי הסדר של העולמות בקוריקולום)
export const LANDMARKS = {
  noya: ['blocks', 'arch', 'palms', 'ice', 'volcano', 'crystal', 'pizza', 'clock', 'shapes', 'palace', 'mountain', 'rocket'],
  alin: ['palms', 'barn', 'bigflower', 'arch', 'shapes', 'blocks', 'mushrooms', 'clock', 'train'],
};
