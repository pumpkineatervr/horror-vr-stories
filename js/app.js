// The front page, and the controls around a walk.
const $ = (s) => document.querySelector(s), el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hsvr-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hsvr-' + k, JSON.stringify(v)); } catch {} } };
const WORLDS = { 'war-in-heaven': () => import('./worlds/war-in-heaven.js'), 'masque-of-the-red-death': () => import('./worlds/masque-of-the-red-death.js') };
let stories = [], walk = null, noteTimer; const texts = new Map();
const load = async (s) => { if (!texts.has(s.slug)) { const r = await fetch(`stories/${s.slug}/story.json`); if (!r.ok) throw new Error('story ' + r.status); texts.set(s.slug, await r.json()); } return texts.get(s.slug); };

async function home() {
  stories = (await (await fetch('stories/index.json')).json()).stories; const first = stories[0];
  $('#cover').src = first.cover; $('#name').textContent = first.title; $('#by').textContent = `${first.author}, ${first.year}`; $('#blurb').textContent = first.blurb; $('#enter').href = '#' + first.slug;
  $('#shelf').replaceChildren(...stories.map((s) => el('li', {}, el('a', { href: '#' + s.slug }, el('img', { src: s.thumb || s.cover, alt: '', loading: 'lazy' }), el('strong', { textContent: s.title }), el('span', { textContent: `${s.author}, ${s.year}` })))));
  const ok = await navigator.xr?.isSessionSupported?.('immersive-vr').catch(() => false); document.body.classList.toggle('vr', !!ok); route();
}
function note(t) { const n = $('#note'); n.textContent = t; n.hidden = !t; clearTimeout(noteTimer); if (t) noteTimer = setTimeout(() => (n.hidden = true), 7000); }
function press(id, on) { $(id).setAttribute('aria-pressed', on); }

async function open(s) {
  $('#home').hidden = true; $('#walk').hidden = false; $('#loading').hidden = false; $('#loading p').textContent = `Opening ${s.title}`; document.title = s.title;
  try {
    const [story, { Walk }, world, recordings] = await Promise.all([load(s), import('./walk.js'), (WORLDS[s.world] || WORLDS['war-in-heaven'])(), fetch(`stories/${s.slug}/audio/index.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})), ...['64px "Sorts Mill Goudy"', 'italic 64px "Sorts Mill Goudy"', '64px "Goudy Bookletter 1911"'].map((f) => document.fonts.load(f).catch(() => 0))]);
    // Don't hold the door for long: without its models a story uses simpler shapes.
    const { loadModels } = await import('./kit.js'); await Promise.race([loadModels(world.default.models), new Promise((r) => setTimeout(r, 6000))]);
    if (location.hash.slice(1) !== s.slug) return; await new Promise((r) => setTimeout(r, 60));
    const list = $('#stops'); const groups = new Map(); story.boards.forEach((b, i) => { const g = b.chapter ? `Chapter ${b.chapter}` : 'Boards'; if (!groups.has(g)) groups.set(g, el('optgroup', { label: g })); groups.get(g).append(el('option', { value: i, textContent: b.heading })); }); list.replaceChildren(...groups.values());
    const prefs = { voice: false, fade: true, sound: true, jump: false, ...store.get('prefs', {}), voice: false }; const place = store.get('at-' + s.slug, 0); const canvas = el('canvas', { id: 'view' }); canvas.setAttribute('aria-label', `${story.title}, a walk in three dimensions. Use the Text button for the words.`); canvas.setAttribute('role', 'img'); $('#view').replaceWith(canvas);
    let board = null; const show = () => { press('#voice', walk.prefs.voice); press('#fade', walk.prefs.fade); press('#sound', walk.prefs.sound); };
    walk = new Walk({ story, recordings, world: world.default, canvas, start: place < story.boards.length ? place : 0, prefs, onExit: () => (location.hash = ''),
      onChange(c) { if (c.note) note(c.note); if (c.prefs) { show(); store.set('prefs', c.prefs); } if (c.done) $('#next').classList.add('ready'); if (c.stop !== undefined) { $('#next').classList.remove('ready'); if (c.board) { board = c.board; list.value = c.stop; store.set('at-' + s.slug, c.stop); $('#say').textContent = `Board ${c.stop + 1} of ${story.boards.length}: ${board.heading}`; } $('#next').textContent = c.ended ? 'Leave' : 'Walk on'; if (c.ended) store.set('at-' + s.slug, 0); } if (c.vr !== undefined) $('#walk').classList.toggle('inside', c.vr); } });
    window.__walk = walk; show(); walk.startSound(); list.onchange = () => { const i = +list.value; walk.blink(() => walk.jump(i, true)); canvas.focus?.(); list.blur(); };
    $('#text').onclick = () => { const i = Math.max(0, walk.stop >= 0 ? walk.stop : +list.value), b = story.boards[i]; $('#words h2').textContent = b.heading; $('#words div').replaceChildren(...b.text.split(/\n\s*\n/).map((p) => el('p', { textContent: p }))); $('#source').href = /^https:\/\//.test(story.source_url) ? story.source_url : '#'; $('#words').showModal(); };
    $('#loading').hidden = true; note(place ? 'Picking up where you left off.' : matchMedia('(pointer:coarse)').matches ? 'Tap Walk on to begin. Drag to look around.' : 'Press Walk on or the space bar to begin. Drag to look around.');
  } catch (e) { console.error(e); $('#loading p').textContent = /webgl/i.test(e.message) ? 'This browser can’t draw 3D scenes. Try another browser or device.' : 'The story didn’t load. Check your connection and open it again.'; }
}
function close() { walk?.dispose(); walk = null; window.__walk = null; $('#words').close?.(); $('#walk').hidden = true; $('#home').hidden = false; document.title = 'Haunt Story VR'; }
function route() { const s = stories.find((x) => x.slug === location.hash.slice(1)); if (walk) close(); if (s) open(s); else { $('#walk').hidden = true; $('#home').hidden = false; } }

addEventListener('hashchange', route);
$('#next').onclick = () => walk?.go(1); $('#back').onclick = () => walk?.go(-1); $('#exit').onclick = () => (location.hash = '');
for (const k of ['voice', 'fade', 'sound']) $('#' + k).onclick = () => { walk?.startSound(); walk?.set(k, !walk.prefs[k]); };
$('#vr').onclick = () => { walk?.startSound(); walk?.enterVR().catch((e) => note('The headset didn’t start: ' + e.message)); };
$('#shut').onclick = () => $('#words').close();
addEventListener('pointerdown', () => { walk?.startSound(); walk?.sound?.resume(); });
home().catch((e) => { console.error(e); $('#blurb').textContent = 'The list of stories didn’t load. Reload the page to try again.'; });
