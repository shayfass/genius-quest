'use strict';
/* ================= מצב ושמירה ================= */
const STORE_KEY = 'geniusQuest_v1';
const AVATARS = ['🦊','🐯','🦁','🐼','🦉','🐙','🦄','🐲','🤖','👽','🧙','🦸','🐬','🦖','🚀','🐝'];
const RANKS = [
  [0,'🌱 סקרן מתחיל'],[150,'🔎 חוקר צעיר'],[500,'🕵️ בלש ידע'],[1100,'🔬 מדען'],
  [2200,'🎓 פרופסור'],[4000,'🧠 גאון'],[7000,'🌌 אנציקלופדיה מהלכת'],[12000,'👑 אגדת ידע']
];
const BADGES = [
  {id:'first',   e:'🎉', n:'צעד ראשון',         d:'סיימת שלב ראשון'},
  {id:'perfect', e:'💯', n:'מושלם!',            d:'5 מתוך 5 בשלב'},
  {id:'streak5', e:'🔥', n:'על האש',            d:'5 תשובות נכונות ברצף'},
  {id:'streak10',e:'☄️', n:'בלתי ניתן לעצירה',  d:'10 תשובות נכונות ברצף'},
  {id:'boss',    e:'👑', n:'מנצח בוסים',         d:'ניצחת שלב בוס'},
  {id:'explorer',e:'🧭', n:'חוקר עולמות',        d:'שיחקת ב-5 נושאים שונים'},
  {id:'speedy',  e:'⏱️', n:'זריז כמו ברק',      d:'תשובה נכונה תוך פחות מ-3 שניות'},
  {id:'nohelp',  e:'🧠', n:'בלי עזרה',           d:'שלב מושלם בלי גלגלי הצלה'},
  {id:'english', e:'🇬🇧', n:'דו-לשוני',          d:'10 תשובות נכונות באנגלית'},
  {id:'light10', e:'⚡', n:'סערת ברקים',          d:'10 נכונות בסיבוב בזק'},
  {id:'light20', e:'🌩️', n:'מלך הבזק',           d:'20 נכונות בסיבוב בזק'},
  {id:'level10', e:'🏔️', n:'מטפס פסגות',        d:'הגעת לשלב 10 בנושא כלשהו'},
  {id:'century', e:'🏅', n:'מאה!',               d:'100 תשובות נכונות בסך הכל'},
  {id:'allstar', e:'🌟', n:'אספן כוכבים',        d:'אספת 30 כוכבים'},
];
const QPER = 5;            // שאלות בשלב
const MAX_LIFE = 5;

let S = load();
function fresh(){ return {name:'',avatar:'🦊',xp:0,english:false,sound:true,topics:{},seen:[],
  life:{fifty:2,time:2,skip:2},badges:[],stats:{correct:0,answered:0,bestStreak:0,lightBest:0,bosses:0,en:0}}; }
function load(){ try{ const s = JSON.parse(localStorage.getItem(STORE_KEY)); if(s && s.name) return Object.assign(fresh(), s); }catch(e){} return fresh(); }
function save(){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(S)); }catch(e){} }
function topicState(id){ return S.topics[id] || (S.topics[id] = {level:1, stars:{}}); }

/* ================= כלים ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const shuffle = a => { a = a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];} return a; };
const topicById = id => TOPICS.find(t => t.id === id);
const diffOf = (lvl) => lvl <= 3 ? 1 : lvl <= 6 ? 2 : lvl <= 9 ? 3 : 4;
const isBoss = lvl => lvl % 5 === 0;
const DIFF_NAME = {1:'🟢 קל',2:'🟡 בינוני',3:'🔴 קשה',4:'🟣 מומחה'};
function rankOf(xp){ let r = RANKS[0], next = null; for(const k of RANKS){ if(xp >= k[0]) r = k; else { next = k; break; } } return {r, next}; }
function show(id){ $$('.screen').forEach(s => s.classList.remove('active')); $('#screen-'+id).classList.add('active'); window.scrollTo(0,0); }
let toastT; function toast(msg){ const t=$('#toast'); t.innerHTML=msg; t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),2600); }

/* ================= צלילים ================= */
let AC;
function tone(freq, dur=0.12, type='sine', delay=0, vol=0.15){
  if(!S.sound) return;
  try{
    AC = AC || new (window.AudioContext||window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t+dur);
  }catch(e){}
}
const SFX = {
  good(){ [523,659,784].forEach((f,i)=>tone(f,.15,'triangle',i*.07)); },
  bad(){ tone(180,.3,'sawtooth',0,.08); tone(140,.35,'sawtooth',.12,.08); },
  tick(){ tone(900,.05,'square',0,.04); },
  win(){ [523,659,784,1047,784,1047].forEach((f,i)=>tone(f,.18,'triangle',i*.11)); },
  click(){ tone(600,.05,'sine',0,.06); },
  badge(){ [784,988,1319].forEach((f,i)=>tone(f,.25,'sine',i*.12,.12)); },
};

/* ================= קונפטי ================= */
const cv = $('#confetti'), cx = cv.getContext('2d'); let parts = [], confRAF;
function confetti(n=140){
  cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#facc15','#f472b6','#a78bfa','#22c55e','#38bdf8','#fb923c'];
  for(let i=0;i<n;i++) parts.push({x:Math.random()*cv.width,y:-20-Math.random()*cv.height*.5,vx:(Math.random()-.5)*4,vy:2+Math.random()*4,
    r:4+Math.random()*6,c:cols[i%cols.length],a:Math.random()*6,va:(Math.random()-.5)*.3});
  if(!confRAF) loop();
  function loop(){
    cx.clearRect(0,0,cv.width,cv.height);
    parts = parts.filter(p => p.y < cv.height+20);
    for(const p of parts){ p.x+=p.vx; p.y+=p.vy; p.vy+=.05; p.a+=p.va;
      cx.save(); cx.translate(p.x,p.y); cx.rotate(p.a); cx.fillStyle=p.c; cx.fillRect(-p.r/2,-p.r/4,p.r,p.r/2); cx.restore(); }
    confRAF = parts.length ? requestAnimationFrame(loop) : (cx.clearRect(0,0,cv.width,cv.height), null);
  }
}

/* ================= Open Trivia DB ================= */
const OTDB = {
  token: null, last: 0,
  async get(url){
    const wait = 5200 - (Date.now() - this.last);           // מגבלת קצב: בקשה אחת ל-5 שניות
    if(wait > 0) await new Promise(r => setTimeout(r, wait));
    this.last = Date.now();
    const ctl = new AbortController(); const to = setTimeout(()=>ctl.abort(), 8000);
    try{ const r = await fetch(url, {signal:ctl.signal}); return await r.json(); } finally { clearTimeout(to); }
  },
  async ensureToken(){
    if(this.token) return;
    try{ this.token = sessionStorage.getItem('otdbToken'); }catch(e){}
    if(this.token) return;
    const j = await this.get('https://opentdb.com/api_token.php?command=request');
    if(j && j.token){ this.token = j.token; try{ sessionStorage.setItem('otdbToken', j.token); }catch(e){} }
  },
  async fetch(n, cats, diff){
    if(!cats || !cats.length || n <= 0) return [];
    try{
      await this.ensureToken();
      const dname = ['','easy','medium','hard','hard'][diff];
      const cat = cats[Math.random()*cats.length|0];
      const base = `https://opentdb.com/api.php?amount=${n}&type=multiple&encode=url3986` + (cat===9?'':`&category=${cat}`) + (this.token?`&token=${this.token}`:'');
      let j = await this.get(base + `&difficulty=${dname}`);
      if(j.response_code === 3 || j.response_code === 4){            // טוקן לא תקף / נגמרו שאלות
        if(j.response_code === 4 && this.token) await this.get(`https://opentdb.com/api_token.php?command=reset&token=${this.token}`);
        else { this.token = null; try{ sessionStorage.removeItem('otdbToken'); }catch(e){} }
        j = await this.get(base.replace(/&token=[^&]*/,'') + `&difficulty=${dname}`);
      }
      if(j.response_code === 1) j = await this.get(base);           // לא מספיק שאלות ברמה הזו
      if(j.response_code !== 0) return [];
      return j.results.map(r => {
        const d = decodeURIComponent;
        return { lang:'en', q:d(r.question), correct:d(r.correct_answer), options:shuffle([d(r.correct_answer), ...r.incorrect_answers.map(d)]),
                 fact:'', d: diff, cat: d(r.category) };
      });
    }catch(e){ console.warn('OTDB', e); return []; }
  }
};

/* ================= בחירת שאלות ================= */
function hebrewPool(topicId, diff){
  const idxs = [];
  QUESTIONS.forEach((q,i) => { if((topicId==='mix' || q.c===topicId) && q.d===diff) idxs.push(i); });
  return idxs;
}
function heQ(i){ const q = QUESTIONS[i]; return {lang:'he', id:i, q:q.q, correct:q.a[0], options:shuffle(q.a), fact:q.f, d:q.d, c:q.c, src:q.src}; }

// בוחר שאלות בעברית בלי חזרות:
// 1. קודם שאלות שעוד לא הופיעו – מהרמה המבוקשת, ואז מהרמות הקרובות (עדיפות לרמה קשה יותר)
// 2. רק כשנגמרו כל השאלות החדשות בנושא – חוזרים, החל מאלה שהופיעו הכי מזמן
function pickHebrew(topicId, diff, n, exclude=new Set()){
  const seenAt = new Map(S.seen.map((id, k) => [id, k]));
  const dist = d => d === diff ? 0 : d > diff ? 2*(d-diff) - 1 : 2*(diff-d);   // diff, diff+1, diff-1, diff+2...
  const cands = [];
  QUESTIONS.forEach((q,i) => { if((topicId==='mix' || q.c===topicId) && !exclude.has(i)) cands.push(i); });
  const unseen = shuffle(cands.filter(i => !seenAt.has(i))).sort((a,b) => dist(QUESTIONS[a].d) - dist(QUESTIONS[b].d));
  const old = cands.filter(i => seenAt.has(i)).sort((a,b) => seenAt.get(a) - seenAt.get(b));
  return unseen.concat(old).slice(0, n);
}
function markSeen(id){
  const k = S.seen.indexOf(id); if(k >= 0) S.seen.splice(k, 1);
  S.seen.push(id); save();
}

async function buildLevel(topicId, level){
  const t = topicById(topicId), diff = diffOf(level);
  const boss = isBoss(level);
  const useEn = S.english && t.otdb.length > 0;
  const qd = boss ? Math.min(4, diff+1) : diff;
  let nEn = useEn ? (boss ? 3 : 2) : 0;
  let en = [];
  if(nEn){ show('loading'); en = await OTDB.fetch(nEn, t.otdb, Math.min(3, qd)); }
  const nHe = QPER - en.length;
  const he = pickHebrew(topicId, qd, nHe);
  return shuffle(he.map(heQ).concat(en)).slice(0, QPER);
}

/* ================= בית ================= */
function renderHome(){
  $('#p-avatar').textContent = S.avatar; $('#p-name').textContent = S.name;
  const {r, next} = rankOf(S.xp);
  $('#p-rank').textContent = r[1];
  const pct = next ? (S.xp - r[0]) / (next[0] - r[0]) * 100 : 100;
  $('#p-xpfill').style.width = pct + '%';
  $('#p-xptext').textContent = next ? `${S.xp} נקודות · עוד ${next[0]-S.xp} לדרגה "${next[1]}"` : `${S.xp} נקודות · הדרגה הגבוהה ביותר!`;
  $('#p-lifelines').innerHTML = `<span>✂️ ${S.life.fifty}</span><span>⏳ ${S.life.time}</span><span>🔄 ${S.life.skip}</span>`;
  $('#lightning-best').textContent = S.stats.lightBest ? `· שיא: ${S.stats.lightBest}` : '';
  $('#badge-count').textContent = `${S.badges.length} מתוך ${BADGES.length} נפתחו`;
  $('#tg-english').checked = S.english; $('#tg-sound').checked = S.sound;
  show('home');
}

function renderTopics(){
  const g = $('#topic-grid'); g.innerHTML = '';
  TOPICS.forEach(t => {
    const ts = S.topics[t.id]; const lvl = ts ? ts.level : 1;
    const stars = ts ? Object.values(ts.stars).reduce((a,b)=>a+b,0) : 0;
    const b = document.createElement('button');
    b.className = 'topic'; b.style.background = `linear-gradient(145deg, ${t.color}, ${t.color}99)`;
    b.innerHTML = `<div class="t-emoji">${t.emoji}</div><div class="t-name">${t.name}</div><div class="t-lvl">שלב ${lvl} · ⭐ ${stars}</div>`;
    b.onclick = () => { SFX.click(); openMap(t.id); };
    g.appendChild(b);
  });
  show('topics');
}

/* ================= מפה ================= */
let curTopic = null;
function openMap(topicId){
  curTopic = topicId; const t = topicById(topicId), ts = topicState(topicId);
  $('#map-title').textContent = `${t.emoji} ${t.name}`;
  const p = $('#map-path'); p.innerHTML = '';
  const top = Math.max(ts.level + 2, 6);
  for(let l=1; l<=top; l++){
    const n = document.createElement('button');
    const done = l < ts.level, cur = l === ts.level;
    n.className = 'node' + (done?' done replay':'') + (cur?' current':'') + (isBoss(l)?' boss':'');
    n.innerHTML = (isBoss(l) ? '<span class="ntag">בוס</span>' : '') + (done||cur ? (isBoss(l)?'👹':l) : '🔒')
      + (done ? `<span class="nstars">${'⭐'.repeat(ts.stars[l]||0)}</span>` : '');
    if(done || cur) n.onclick = () => startLevel(topicId, l);
    p.appendChild(n);
    if(l < top){ const c = document.createElement('div'); c.className = 'connector'; p.appendChild(c); }
  }
  if(ts.level < 7){
    const j = document.createElement('button'); j.className = 'btn primary jump';
    j.innerHTML = '🚀 כבר יודע את הבסיס? מבחן קפיצה לרמה הקשה';
    j.onclick = () => startLevel(topicId, 7, true);
    p.appendChild(j);
  }
  const tip = document.createElement('div'); tip.className = 'map-tip';
  tip.textContent = `רמה ${DIFF_NAME[diffOf(ts.level)]} · משלב 10: רמת מומחה 🟣 · כל 5 שלבים מחכה בוס 👹 · צריך 3 מתוך 5 כדי לעבור`;
  p.appendChild(tip);
  show('map');
  setTimeout(()=>{ const c = p.querySelector('.current'); if(c) c.scrollIntoView({block:'center',behavior:'smooth'}); }, 100);
}

/* ================= משחק ================= */
let G = null, timerI = null;

async function startLevel(topicId, level, jump=false){
  SFX.click();
  const qs = await buildLevel(topicId, level);
  G = {mode:'level', topicId, level, jump, boss:isBoss(level), qs, i:0, score:0, right:0, streak:0, results:[], usedLife:false, newBadges:[]};
  if(!(S.topics[topicId].played)) { S.topics[topicId].played = true; }
  const played = Object.values(S.topics).filter(x=>x.played).length;
  if(played >= 5) award('explorer');
  $('#lifelines').style.display = '';
  show('play'); nextQ();
}

function startLightning(){
  SFX.click();
  const qs = pickHebrew('mix', 2, QUESTIONS.length).map(heQ);
  G = {mode:'lightning', qs, i:0, score:0, right:0, streak:0, results:[], usedLife:false, newBadges:[], end: Date.now()+60000};
  $('#lifelines').style.display = 'none';
  show('play'); nextQ();
  clearInterval(timerI);
  timerI = setInterval(() => {
    const left = Math.max(0, G.end - Date.now());
    setTimer(left/60000, Math.ceil(left/1000));
    if(left <= 0){ clearInterval(timerI); finishLightning(); }
  }, 200);
}

function setTimer(frac, num){
  const f = $('#timer-fill'); f.style.width = (frac*100)+'%'; f.classList.toggle('warn', frac < .3);
  $('#timer-num').textContent = num;
}

function renderDots(){
  const d = $('#hud-dots');
  if(G.mode === 'lightning'){ d.innerHTML = `<b>✅ ${G.right}</b>`; return; }
  d.innerHTML = '';
  for(let k=0;k<G.qs.length;k++){ const s=document.createElement('span'); s.className = k<G.results.length ? (G.results[k]?'ok':'no') : (k===G.i?'cur':''); d.appendChild(s); }
}

function nextQ(){
  const q = G.qs[G.i];
  if(!q){ if(G.mode==='lightning'){ G.qs = G.qs.concat(shuffle(QUESTIONS.map((_,i)=>i)).map(heQ)); return nextQ(); } return; }
  G.answered = false;
  if(G.mode === 'level' && q.lang === 'he') markSeen(q.id);
  const t = q.c ? topicById(q.c) : null;
  $('#hud-level').textContent = G.mode === 'lightning' ? '⚡ בזק' : G.jump ? '🚀 מבחן קפיצה' : (G.boss ? `👹 בוס ${G.level}` : `שלב ${G.level}`);
  $('#hud-score').textContent = G.score;
  renderDots();
  $('#q-topic').textContent = t ? `${t.emoji} ${t.name}` : (q.cat ? `🌐 ${q.cat}` : '');
  $('#q-diff').textContent = DIFF_NAME[q.d] || '';
  $('#q-src').textContent = q.lang === 'en' ? '🇬🇧 Open Trivia DB · ×1.5' : q.src === 'otdb' ? '🌐 מתורגם מ-Open Trivia DB' : '';
  const qt = $('#q-text'); qt.textContent = q.q; qt.classList.toggle('ltr', q.lang==='en');
  const A = $('#answers'); A.innerHTML = ''; A.classList.toggle('ltr', q.lang==='en');
  const keys = q.lang==='en' ? ['A','B','C','D'] : ['א','ב','ג','ד'];
  q.options.forEach((o,k) => {
    const b = document.createElement('button'); b.className = 'ans';
    b.innerHTML = `<span class="key">${keys[k]}</span><span></span>`; b.lastChild.textContent = o;
    b.onclick = () => answer(b, o);
    A.appendChild(b);
  });
  $('#feedback').className = 'feedback hidden';
  updateLifeButtons();
  if(G.mode === 'level'){
    G.total = (G.boss ? 20 : 30) + (q.lang==='en' ? 10 : 0); G.left = G.total; G.qStart = Date.now();
    setTimer(1, G.left);
    clearInterval(timerI);
    timerI = setInterval(() => {
      G.left = Math.max(0, G.total - (Date.now()-G.qStart)/1000);
      setTimer(G.left/G.total, Math.ceil(G.left));
      if(G.left <= 5 && G.left > 0 && Math.ceil(G.left) !== G.lastTick){ G.lastTick = Math.ceil(G.left); SFX.tick(); }
      if(G.left <= 0){ clearInterval(timerI); answer(null, null); }
    }, 100);
  } else G.qStart = Date.now();
}

function comboMult(st){ return st >= 8 ? 3 : st >= 5 ? 2 : st >= 3 ? 1.5 : 1; }

function answer(btn, opt){
  if(G.answered) return; G.answered = true;
  const q = G.qs[G.i]; const ok = opt === q.correct;
  const secs = (Date.now() - G.qStart)/1000;
  if(G.mode === 'level') clearInterval(timerI);
  $$('.ans').forEach(b => { b.disabled = true; if(b.lastChild.textContent === q.correct) b.classList.add('correct'); });
  if(btn && !ok) btn.classList.add('wrong');
  S.stats.answered++;
  let pts = 0;
  if(ok){
    G.streak++; G.right++; S.stats.correct++;
    if(q.lang==='en'){ S.stats.en++; if(S.stats.en >= 10) award('english'); }
    if(secs < 3) award('speedy');
    S.stats.bestStreak = Math.max(S.stats.bestStreak, G.streak);
    if(G.streak >= 5) award('streak5'); if(G.streak >= 10) award('streak10');
    if(S.stats.correct >= 100) award('century');
    const base = 10 * (q.d || 1);
    const speed = G.mode==='level' ? Math.round(10 * G.left / G.total) : 5;
    pts = Math.round((base + speed) * comboMult(G.streak) * (q.lang==='en' ? 1.5 : 1) * (G.boss ? 1.5 : 1));
    G.score += pts; SFX.good();
    if(G.mode==='level' && G.streak > 0 && G.streak % 5 === 0) giveLife('רצף של ' + G.streak + '!');
  } else { G.streak = 0; SFX.bad(); }
  G.results.push(ok);
  $('#hud-score').textContent = G.score;
  const cb = $('#combo');
  cb.textContent = G.streak >= 3 ? `🔥 רצף ${G.streak} · ×${comboMult(G.streak)}` : '';
  cb.classList.remove('pop'); void cb.offsetWidth; if(G.streak>=3) cb.classList.add('pop');
  save();

  if(G.mode === 'lightning'){
    renderDots();
    setTimeout(() => { if(Date.now() < G.end){ G.i++; nextQ(); } }, ok ? 450 : 900);
    return;
  }
  renderDots();
  const fb = $('#feedback');
  const praise = ['מעולה!','גאוני!','בול!','איזה ידע!','אלוף!','מדויק!','וואו!'];
  const title = ok ? `✅ ${praise[Math.random()*praise.length|0]} +${pts}` : (btn ? '❌ לא הפעם' : '⏰ נגמר הזמן');
  const last = G.i >= G.qs.length - 1;
  fb.innerHTML = `<div class="fb-title"></div>${ok ? '' : `<div>התשובה הנכונה: <b class="ca"></b></div>`}${q.fact ? `<div class="fact">💡 הידעת? <span></span></div>` : ''}<button class="btn primary">${last ? 'לסיכום השלב 🏁' : 'לשאלה הבאה ←'}</button>`;
  fb.querySelector('.fb-title').textContent = title;
  if(!ok) fb.querySelector('.ca').textContent = q.correct;
  if(q.fact) fb.querySelector('.fact span').textContent = q.fact;
  fb.querySelector('button').onclick = () => { SFX.click(); if(last) finishLevel(); else { G.i++; nextQ(); } };
  fb.className = 'feedback';
  setTimeout(()=>fb.scrollIntoView({block:'nearest',behavior:'smooth'}), 50);
}

/* ================= גלגלי הצלה ================= */
function updateLifeButtons(){
  $$('.btn.life').forEach(b => { const k = b.dataset.life; b.querySelector('i').textContent = S.life[k]; b.disabled = !S.life[k] || G.answered; });
}
function useLife(k){
  if(!G || G.answered || !S.life[k]) return;
  const q = G.qs[G.i];
  if(k === 'fifty'){
    const wrong = shuffle($$('.ans').filter(b => b.lastChild.textContent !== q.correct && !b.classList.contains('gone'))).slice(0,2);
    if(!wrong.length) return; wrong.forEach(b => b.classList.add('gone'));
  } else if(k === 'time'){
    G.total += 15;
  } else if(k === 'skip'){
    const repl = pickHebrew(G.topicId, q.d || diffOf(G.level), 1, new Set(G.qs.filter(x=>x.lang==='he').map(x=>x.id)));
    if(!repl.length) return;
    G.qs[G.i] = heQ(repl[0]); S.life.skip--; G.usedLife = true; save(); SFX.click(); return nextQ();
  }
  S.life[k]--; G.usedLife = true; save(); SFX.click(); updateLifeButtons();
}
function giveLife(why){
  const keys = ['fifty','time','skip'].filter(k => S.life[k] < MAX_LIFE);
  if(!keys.length) return;
  const k = keys[Math.random()*keys.length|0]; S.life[k]++; save();
  const nm = {fifty:'✂️ 50:50', time:'⏳ תוספת זמן', skip:'🔄 החלפת שאלה'}[k];
  toast(`🎁 ${why} קיבלת גלגל הצלה: ${nm}`); updateLifeButtons && G && updateLifeButtons();
}

/* ================= הישגים ================= */
function award(id){
  if(S.badges.includes(id)) return;
  S.badges.push(id); save();
  const b = BADGES.find(x=>x.id===id);
  if(G) G.newBadges.push(b);
  SFX.badge(); toast(`${b.e} הישג חדש: <b>${b.n}</b>`);
}
function totalStars(){ return Object.values(S.topics).reduce((a,t)=>a+Object.values(t.stars||{}).reduce((x,y)=>x+y,0),0); }

function renderBadges(){
  const st = S.stats;
  $('#stats').innerHTML = `<div><b>${st.correct}</b>תשובות נכונות</div><div><b>${st.answered ? Math.round(st.correct/st.answered*100) : 0}%</b>דיוק</div>
    <div><b>${st.bestStreak}</b>רצף שיא</div><div><b>${totalStars()}</b>כוכבים</div><div><b>${st.lightBest}</b>שיא בזק</div><div><b>${st.bosses}</b>בוסים שהובסו</div>`;
  $('#badge-grid').innerHTML = BADGES.map(b => `<div class="badge ${S.badges.includes(b.id)?'':'locked'}"><div class="b-emoji">${b.e}</div><b>${b.n}</b><small>${b.d}</small></div>`).join('');
  show('badges');
}

/* ================= סוף שלב ================= */
function finishLevel(){
  clearInterval(timerI);
  const ts = topicState(G.topicId), r = G.right, pass = G.jump ? r >= 4 : r >= 3;
  const stars = r >= 5 ? 3 : r >= 4 ? 2 : r >= 3 ? 1 : 0;
  let xp = G.score;
  if(pass){
    xp += G.boss ? 100 : 25;
    ts.stars[G.level] = Math.max(ts.stars[G.level]||0, stars);
    if(G.jump) ts.level = Math.max(ts.level, G.level + 1);
    else if(G.level === ts.level) ts.level++;
    award('first');
    if(r === 5) award('perfect');
    if(r === 5 && !G.usedLife) award('nohelp');
    if(G.boss){ S.stats.bosses++; award('boss'); }
    if(ts.level >= 10) award('level10');
    if(totalStars() >= 30) award('allstar');
    if(stars === 3) giveLife('שלב מושלם!');
  }
  const before = rankOf(S.xp).r; S.xp += xp; const after = rankOf(S.xp).r; save();
  $('#res-emoji').textContent = pass ? (G.boss ? '🏆' : stars===3 ? '🤩' : '😄') : '💪';
  $('#res-title').textContent = pass ? (G.jump ? 'קפצת לרמה הקשה! 🚀' : G.boss ? 'ניצחת את הבוס!' : `שלב ${G.level} הושלם!`) : 'כמעט! עוד ניסיון?';
  $('#res-stars').innerHTML = [0,1,2].map(k => `<span>${k < stars ? '⭐' : '☆'}</span>`).join('');
  $('#res-text').textContent = `ענית נכון על ${r} מתוך ${G.qs.length}` + (pass ? '' : (G.jump ? ' – במבחן קפיצה צריך לפחות 4.' : ' – צריך לפחות 3 כדי לעבור.'));
  $('#res-xp').textContent = `+${xp} נקודות` + (after !== before ? `  ·  דרגה חדשה: ${after[1]}!` : '');
  $('#res-badges').innerHTML = G.newBadges.map(b => `<span class="new-badge">${b.e} ${b.n}</span>`).join('');
  const nextLvl = pass ? G.level + 1 : G.level;
  $('#res-next').textContent = pass ? (isBoss(nextLvl) ? `לשלב הבוס 👹` : `לשלב ${nextLvl} ←`) : 'נסה שוב 🔁';
  $('#res-next').onclick = () => G.jump && !pass ? startLevel(G.topicId, 7, true) : startLevel(G.topicId, Math.min(nextLvl, ts.level));
  $('#res-map').textContent = 'למפה';
  $('#res-map').onclick = () => openMap(G.topicId);
  show('result');
  if(pass){ SFX.win(); confetti(G.boss ? 260 : stars*60+40); }
}

function finishLightning(){
  const r = G.right; const best = r > S.stats.lightBest;
  if(best) S.stats.lightBest = r;
  if(r >= 10) award('light10'); if(r >= 20) award('light20');
  S.xp += G.score; save();
  $('#res-emoji').textContent = '⚡';
  $('#res-title').textContent = best && r ? 'שיא חדש!' : 'הזמן נגמר!';
  $('#res-stars').innerHTML = '';
  $('#res-text').textContent = `ענית נכון על ${r} שאלות ב-60 שניות` + (best ? '' : ` · השיא שלך: ${S.stats.lightBest}`);
  $('#res-xp').textContent = `+${G.score} נקודות`;
  $('#res-badges').innerHTML = G.newBadges.map(b => `<span class="new-badge">${b.e} ${b.n}</span>`).join('');
  $('#res-next').textContent = 'עוד סיבוב ⚡'; $('#res-next').onclick = startLightning;
  $('#res-map').textContent = 'לתפריט'; $('#res-map').onclick = () => { $('#res-map').textContent='למפה'; renderHome(); };
  show('result');
  if(best && r){ SFX.win(); confetti(); }
}

/* ================= אירועים ================= */
function initOnboard(){
  const g = $('#avatar-pick');
  g.innerHTML = AVATARS.map(a => `<button class="${a===S.avatar?'sel':''}">${a}</button>`).join('');
  g.querySelectorAll('button').forEach(b => b.onclick = () => { g.querySelectorAll('button').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); S.avatar = b.textContent; SFX.click(); });
  $('#btn-start').onclick = () => {
    const n = $('#in-name').value.trim(); if(!n){ $('#in-name').focus(); toast('רגע, איך קוראים לך? 🙂'); return; }
    S.name = n; save(); SFX.win(); confetti(80); renderHome();
  };
  $('#in-name').onkeydown = e => { if(e.key==='Enter') $('#btn-start').click(); };
  show('onboard');
}

document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]'); if(!go) return;
  SFX.click(); clearInterval(timerI);
  ({home:renderHome, topics:renderTopics, badges:renderBadges})[go.dataset.go]();
});
$$('.btn.life').forEach(b => b.onclick = () => useLife(b.dataset.life));
$('#btn-lightning').onclick = startLightning;
$('#btn-quit').onclick = () => { if(confirm('לצאת מהשלב? ההתקדמות בשלב הזה לא תישמר.')){ clearInterval(timerI); G && G.mode==='level' ? openMap(G.topicId) : renderHome(); } };
$('#tg-english').onchange = e => { S.english = e.target.checked; save(); toast(S.english ? '🇬🇧 מעולה! בכל שלב יופיעו גם שאלות באנגלית' : 'רק שאלות בעברית'); };
$('#tg-sound').onchange = e => { S.sound = e.target.checked; save(); SFX.click(); };
$('#btn-reset').onclick = () => { if(confirm('למחוק את כל ההתקדמות, הנקודות וההישגים?')){ localStorage.removeItem(STORE_KEY); S = fresh(); initOnboard(); } };
document.addEventListener('keydown', e => {
  if(!$('#screen-play').classList.contains('active') || !G) return;
  const map = {'1':0,'2':1,'3':2,'4':3,'a':0,'b':1,'c':2,'d':3};
  const k = map[e.key.toLowerCase()];
  if(k !== undefined && !G.answered){ const b = $$('.ans')[k]; if(b && !b.classList.contains('gone')) b.click(); }
  else if(e.key === 'Enter' && G.answered){ const b = $('#feedback:not(.hidden) button'); if(b) b.click(); }
});

S.name ? renderHome() : initOnboard();
