// "Find the spot": plan a course on the map, navigate with paper map and compass, then check yourself.
{
const $ = i => document.getElementById(i), KEY = 'course-v1', NEAR = 25;
const MAPS = [{"id": "hobsons", "name": "Hobsons Lake, 1:10,000", "x": 442733.0, "y": 4949500.0, "w": 2634.0, "h": 1700.0}, {"id": "a1", "name": "Practice sheet A1, 1:15,000", "x": 436600.0, "y": 4951050.0, "w": 3951.0, "h": 2550.0}, {"id": "a2", "name": "Practice sheet A2, 1:15,000", "x": 440401.0, "y": 4951050.0, "w": 3951.0, "h": 2550.0}, {"id": "a3", "name": "Practice sheet A3, 1:15,000", "x": 444202.0, "y": 4951050.0, "w": 3951.0, "h": 2550.0}, {"id": "b1", "name": "Practice sheet B1, 1:15,000", "x": 436600.0, "y": 4948650.0, "w": 3951.0, "h": 2550.0}, {"id": "b2", "name": "Practice sheet B2, 1:15,000", "x": 440401.0, "y": 4948650.0, "w": 3951.0, "h": 2550.0}, {"id": "b3", "name": "Practice sheet B3, 1:15,000", "x": 444202.0, "y": 4948650.0, "w": 3951.0, "h": 2550.0}, {"id": "c1", "name": "Practice sheet C1, 1:15,000", "x": 436600.0, "y": 4946250.0, "w": 3951.0, "h": 2550.0}, {"id": "c2", "name": "Practice sheet C2, 1:15,000", "x": 440401.0, "y": 4946250.0, "w": 3951.0, "h": 2550.0}, {"id": "c3", "name": "Practice sheet C3, 1:15,000", "x": 444202.0, "y": 4946250.0, "w": 3951.0, "h": 2550.0}];
let st = { map: 'hobsons', pts: [], go: 0, answers: false };   // pts: {e, n, looks, res:{e, n, d, acc, t}}; pts[0] is the start
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.pts)) st = { ...st, ...s }; } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
let zoom = 2, me = null, busy = false, note = '';

// GPS latitude/longitude to UTM zone 20 metres (the grid printed on the maps).
// The -0.16 and -1.03 are the local shift from WGS84 to NAD83(CSRS), constant across these maps.
function utm(la, lo) {
  const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), ep = e2 / (1 - e2), r = Math.PI / 180;
  const p = la * r, s = Math.sin(p), c = Math.cos(p), t = (s / c) ** 2, C = ep * c * c, A = (lo + 63) * r * c, N = a / Math.sqrt(1 - e2 * s * s);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
  return [499999.84 + .9996 * N * (A + (1 - t + C) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * C - 58 * ep) * A ** 5 / 120),
    -1.03 + .9996 * (M + N * s / c * (A * A / 2 + (5 - t + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * C - 330 * ep) * A ** 6 / 720))];
}
const leg = (a, b) => { const x = b.e - a.e, y = b.n - a.n; return { d: Math.hypot(x, y), b: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360 }; };
const deg = b => String(Math.round(b) % 360).padStart(3, '0') + '°';
const side = b => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(b / 45) % 8];
const near = m => Math.round(m / 5) * 5;
const name = i => i ? 'spot ' + i : 'the start';
const map = () => MAPS.find(m => m.id === st.map) || MAPS[0];

function bush() {   // average from the pace counter
  try { const w = JSON.parse(localStorage.getItem('pace100-v1')).walks.filter(x => x.ground === 'Bush'); return w.length ? w.reduce((s, x) => s + x.per, 0) / w.length : null; } catch { return null; }
}
function overlay() {
  const m = map(), W = 1000, H = W * m.h / m.w, k = W / ($('sheet').clientWidth || 800), X = e => (e - m.x) / m.w * W, Y = n => (m.y - n) / m.h * H, M = 'var(--mark)';
  let s = '';
  st.pts.slice(1).forEach((p, i) => { const a = st.pts[i], l = leg(a, p), pad = 17 * k * m.w / W; if (l.d > 2 * pad) { const u = (p.e - a.e) / l.d * pad, v = (p.n - a.n) / l.d * pad; s += `<line x1="${X(a.e + u)}" y1="${Y(a.n + v)}" x2="${X(p.e - u)}" y2="${Y(p.n - v)}" stroke="${M}" stroke-width="${2.5 * k}"/>`; } });
  st.pts.forEach((p, i) => {
    const x = X(p.e), y = Y(p.n), r = 14 * k;
    s += i ? `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${M}" stroke-width="${3 * k}"/><circle cx="${x}" cy="${y}" r="${1.6 * k}" fill="${M}"/><text x="${x + 17 * k}" y="${y - 10 * k}" font-size="${21 * k}" font-weight="800" fill="${M}" stroke="#fff" stroke-width="${4 * k}" paint-order="stroke">${i}</text>`
      : `<path d="M${x} ${y - r * 1.1}l${r} ${r * 1.7}h${-2 * r}z" fill="none" stroke="${M}" stroke-width="${3 * k}"/>`;
    if (p.res) s += `<circle cx="${X(p.res.e)}" cy="${Y(p.res.n)}" r="${5 * k}" fill="#0a58d0" stroke="#fff" stroke-width="${2 * k}"/>`;
  });
  if (me) s += `<circle cx="${X(me.e)}" cy="${Y(me.n)}" r="${8 * k}" fill="#0a58d0" stroke="#fff" stroke-width="${3 * k}"/>`;
  $('marks').setAttribute('viewBox', `0 0 ${W} ${H}`); $('marks').innerHTML = s;
}
function show() {
  const n = st.pts.length - 1, going = st.go > 0, done = going && st.go > n, pace = bush();
  $('plan-ui').hidden = going; $('go-ui').hidden = !going || done; $('end-ui').hidden = !done;
  $('back').disabled = $('wipe').disabled = !st.pts.length; $('leave').disabled = n < 1;
  $('which').disabled = going;
  $('tell').innerHTML = note || (!going ? (!st.pts.length ? '<b>Tap where you\'ll start.</b> Then tap each spot you want to find.' : n < 1 ? '<b>Now tap a spot to find:</b> a knoll, a bog corner, the end of a lake.' : 'Tap to add another spot, or go find them. Work out each bearing on your paper map first.')
    : done ? '<b>Course done!</b>' : `<b>Find spot ${st.go}.</b> Use only your paper map, compass and pace count.`);
  $('here').textContent = `I think I'm at spot ${st.go}`;
  for (const i of ['here', 'track-me', 'lost']) $(i).disabled = busy;
  const cur = st.pts[st.go]; $('next').hidden = !(going && !done && cur && cur.res); $('next').textContent = st.go < n ? `Go on to spot ${st.go + 1}` : 'Finish the course';
  $('legs').innerHTML = n < 1 ? '' : `<h2>${going ? 'Your course' : 'Check your bearings'}</h2>` + st.pts.slice(1).map((p, i) => {
    const l = leg(st.pts[i], p), r = p.res;
    return `<div class="leg"><b>${i ? i : 'Start'} to ${i + 1}</b><span>${st.answers ? `<strong>${deg(l.b)}, ${near(l.d)} m</strong>${pace ? `<br><small>about ${Math.round(l.d * pace / 100)} left steps in bush</small>` : ''}` : '<small>Work it out on paper</small>'}${r ? `<br>${r.d <= NEAR ? 'Found, ' : ''}${Math.round(r.d)} m off${p.looks ? `, ${p.looks} ${p.looks === 1 ? 'hint' : 'hints'}` : ', no hints'}` : ''}</span></div>`;
  }).join('') + `<p><button class="quiet" id="ans" style="width:100%">${st.answers ? 'Hide answers' : 'Show bearings and distances'}</button></p>`;
  if ($('ans')) $('ans').onclick = () => { st.answers = !st.answers; store(); show(); };
  overlay();
}
function size(keep) {
  const b = $('mapbox'), cx = (b.scrollLeft + b.clientWidth / 2) / (b.scrollWidth || 1), cy = (b.scrollTop + b.clientHeight / 2) / (b.scrollHeight || 1);
  $('sheet').style.width = zoom * 100 + '%'; $('sheet').style.aspectRatio = map().w + '/' + map().h;
  if (keep) { b.scrollLeft = cx * b.scrollWidth - b.clientWidth / 2; b.scrollTop = cy * b.scrollHeight - b.clientHeight / 2; }
  $('in').disabled = zoom >= 8; $('out').disabled = zoom <= 1; overlay();
}
function centre(p) { const m = map(), b = $('mapbox'); b.scrollLeft = (p.e - m.x) / m.w * b.scrollWidth - b.clientWidth / 2; b.scrollTop = (m.y - p.n) / m.h * b.scrollHeight - b.clientHeight / 2; }
function load() { $('img').src = 'maps/' + map().id + '.webp'; $('img').alt = 'Map: ' + map().name; size(); if (st.pts.length) centre(st.pts[Math.max(0, st.go - 1)] || st.pts[0]); }

// Average a few good GPS readings while the person stands still.
function locate(then) {
  if (!navigator.geolocation) { note = 'This phone or browser has no GPS access.'; show(); return; }
  busy = true; me = null; note = '<b>Stand still.</b> Checking GPS.'; show();
  const got = []; let id, timer;
  const end = msg => {
    navigator.geolocation.clearWatch(id); clearTimeout(timer); busy = false;
    const use = got.filter(g => g[2] <= 15).length >= 3 ? got.filter(g => g[2] <= 15) : got;
    if (msg || !use.length) { note = msg || '<b>No GPS here.</b> Move to a clearer spot and try again.'; show(); return; }
    const w = use.map(g => 1 / Math.max(g[2], 1) ** 2), W = w.reduce((a, b) => a + b, 0), avg = j => use.reduce((s, g, i) => s + g[j] * w[i], 0) / W;
    then({ e: avg(0), n: avg(1), acc: Math.round(Math.min(...use.map(g => g[2]))), t: Date.now() });
  };
  id = navigator.geolocation.watchPosition(p => {
    const c = p.coords; got.push([...utm(c.latitude, c.longitude), c.accuracy]);
    note = `<b>Stand still.</b> Checking GPS, within ${Math.round(c.accuracy)} m.`; $('tell').innerHTML = note;
    if (got.filter(g => g[2] <= 15).length >= 5) end();
  }, e => { if (e.code === 1) end("<b>Location is blocked.</b> Allow it for this site in your browser's settings."); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  timer = setTimeout(() => end(), 20000);
}
$('here').onclick = () => locate(g => {
  const p = st.pts[st.go], l = leg(g, p); p.res = { ...g, d: l.d };
  note = (l.d <= NEAR ? `<b>Found it! You're ${Math.round(l.d)} m from spot ${st.go}.</b>` : `<b>Not quite. You're ${Math.round(l.d)} m off.</b> Spot ${st.go} is to the ${side(l.b)} of you.`) + ` GPS is within ${g.acc} m.`;
  store(); show();
});
$('track-me').onclick = () => locate(g => {
  const a = st.pts[st.go - 1], p = st.pts[st.go], L = leg(a, p), ux = (p.e - a.e) / L.d, uy = (p.n - a.n) / L.d, x = g.e - a.e, y = g.n - a.n, on = x * ux + y * uy, off = x * uy - y * ux;
  p.looks = (p.looks || 0) + 1;
  note = (Math.abs(off) <= Math.max(15, g.acc) ? "<b>You're on your line.</b>" : `<b>You're about ${near(Math.abs(off))} m ${off > 0 ? 'right' : 'left'} of your line.</b>`) + (on > L.d + 10 ? ` You've gone about ${near(on - L.d)} m too far.` : ` About ${near(Math.max(0, L.d - on))} m to go.`) + ` GPS is within ${g.acc} m.`;
  store(); show();
});
$('lost').onclick = () => locate(g => {
  const m = map(), p = st.pts[st.go], l = leg(g, p), inside = g.e > m.x && g.e < m.x + m.w && g.n < m.y && g.n > m.y - m.h;
  p.looks = (p.looks || 0) + 1; me = g;
  note = (inside ? '<b>The blue dot is you.</b>' : "<b>You're off this map sheet.</b>") + ` Spot ${st.go} is ${near(l.d)} m away on a bearing of ${deg(l.b)}.`;
  store(); show(); if (inside) { if (zoom < 4) { zoom = 4; size(); } centre(g); }
});
$('next').onclick = () => { st.go++; me = null; note = ''; store(); show(); };
$('leave').onclick = () => { st.go = 1; st.answers = false; note = ''; me = null; for (const p of st.pts) { delete p.res; delete p.looks; } store(); show(); };
for (const i of ['edit', 'again']) $(i).onclick = () => { st.go = 0; note = ''; me = null; store(); show(); };
$('back').onclick = () => { st.pts.pop(); store(); note = ''; show(); };
let bin = null;
$('wipe').onclick = () => { bin = st.pts; st.pts = []; store(); note = 'Cleared. <button id="unwipe">Undo</button>'; show(); $('unwipe').onclick = () => { st.pts = bin; store(); note = ''; show(); }; };
$('sheet').onclick = e => {
  if (st.go || busy) return; const r = $('sheet').getBoundingClientRect(), m = map();
  st.pts.push({ e: m.x + (e.clientX - r.left) / r.width * m.w, n: m.y - (e.clientY - r.top) / r.height * m.h }); note = ''; store(); show();
};
$('in').onclick = () => { zoom = Math.min(8, zoom * 1.6); size(true); }; $('out').onclick = () => { zoom = Math.max(1, zoom / 1.6); size(true); };
$('which').innerHTML = MAPS.map(m => `<option value="${m.id}">${m.name}</option>`).join(''); $('which').value = map().id;
$('which').onchange = () => { st.map = $('which').value; me = null; store(); load(); show(); };
function tab(t) {
  for (const i of ['pace', 'spot']) { $(i).hidden = i !== t; $('tab-' + i).setAttribute('aria-pressed', i === t); }
  try { localStorage.setItem('tab-v1', t); } catch {}
  if (t === 'spot') { load(); show(); }
}
$('tab-pace').onclick = () => tab('pace'); $('tab-spot').onclick = () => tab('spot');
addEventListener('resize', () => { if (!$('spot').hidden) size(true); });
let first = 'pace'; try { first = localStorage.getItem('tab-v1') || first; } catch {}
tab(first === 'spot' ? 'spot' : 'pace');
window.__utm = utm;
}
