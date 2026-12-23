// נקודת הכניסה: ניתוב מסכים, שחרור קול במחווה ראשונה, רישום service worker
import { profileSelect } from './screens/profileSelect.js';
import { levels } from './screens/levels.js';
import { exercise } from './screens/exercise.js';
import { report } from './screens/report.js';
import { parent } from './screens/parent.js';
import { parentReport } from './screens/parentReport.js';
import { island } from './screens/island.js';
import { park } from './screens/park.js';
import { letters } from './screens/letters.js';
import { letterGame } from './screens/letterGame.js';
import { voiceStudio } from './screens/voiceStudio.js';
import { installVoice } from './voice/voice.js';
import { unlock } from './audio.js';

const screens = { profileSelect, levels, exercise, report, parent, parentReport, island, park, letters, letterGame, voiceStudio };
const app = document.getElementById('app');
const ctx = {
  state: { profileId: null },
  navigate,
};

function navigate(name, params = {}) {
  app.innerHTML = '';
  screens[name](app, ctx, params);
}

// אנדרואיד דורש מחווה לפני קול — הנגיעה הראשונה משחררת TTS ו-WebAudio
window.addEventListener('pointerdown', unlock, { once: true });
installVoice();

// חסימת תפריט לחיצה-ארוכה בתוך המשחק
window.addEventListener('contextmenu', e => e.preventDefault());

// בקשת אחסון עמיד — מגן על ההתקדמות מפני פינוי אוטומטי
if (navigator.storage?.persist) navigator.storage.persist();

// service worker למשחק אופליין — לא בפיתוח מקומי (המטמון מסתיר שינויי קוד)
const isLocalDev = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  if (isLocalDev) {
    // ניקוי פעיל: SW ישן שנרשם פעם ב-localhost ימשיך להגיש קבצים ישנים — מסירים אותו ואת המטמון
    navigator.serviceWorker.getRegistrations()
      .then(regs => Promise.all(regs.map(r => r.unregister())))
      .then(had => { if (had.some(Boolean)) location.reload(); });
    if (window.caches) caches.keys().then(keys => keys.forEach(k => caches.delete(k)));
  } else {
    // גרסה חדשה הותקנה ברקע: אם עדיין במסך הפתיחה — טוענים אותה מיד
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (ctx.state.profileId === null) location.reload();
      }, { once: true });
    }
    navigator.serviceWorker.register('./sw.js').catch(() => { /* בלי אופליין — המשחק עדיין עובד */ });
  }
}

navigate('profileSelect');
