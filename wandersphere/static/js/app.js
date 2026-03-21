/* ═══════════════════════════════════════════════
   WanderPeak – app.js
   • True full-page navigation with transitions
   • Cinematic card animations (plane, footprints, compass, flash)
   • Leaflet interactive map with animated route drawing
   • Flask API integration for all features
═══════════════════════════════════════════════ */
'use strict';

/* ─────────────────────────────────────────────
   PAGE NAVIGATION
───────────────────────────────────────────── */
let currentPage = 'pg-landing';

function navigateTo(targetId, delay = 0) {
  if (targetId === currentPage) return;

  setTimeout(() => {
    const current = document.getElementById(currentPage);
    const target  = document.getElementById(targetId);
    if (!current || !target) return;

    // Wipe animation
    const wipe = document.getElementById('page-wipe');
    wipe.classList.remove('wiping');
    void wipe.offsetWidth;
    wipe.classList.add('wiping');

    setTimeout(() => {
      current.classList.remove('active');
      current.classList.add('exit');
      setTimeout(() => current.classList.remove('exit'), 600);

      target.classList.add('active');
      target.scrollTop = 0;
      currentPage = targetId;

      // Trigger data loads
      if (targetId === 'pg-history')  loadTrips();
      if (targetId === 'pg-plan')     loadPlans();
      if (targetId === 'pg-memories') loadMemories();
    }, 280);
  }, delay);
}

/* ─────────────────────────────────────────────
   CARD ANIMATIONS + NAVIGATION
───────────────────────────────────────────── */
const cardAnimConfig = {
  route: {
    anim: 'plane',
    dest: 'pg-route',
    particles: { color: '#4ECDC4', count: 18 }
  },
  history: {
    anim: 'footprints',
    dest: 'pg-history',
    particles: { color: '#FFAA33', count: 14 }
  },
  plan: {
    anim: 'compass',
    dest: 'pg-plan',
    particles: { color: '#56CF8A', count: 16 }
  },
  memories: {
    anim: 'flash',
    dest: 'pg-memories',
    particles: { color: '#C77DFF', count: 20 }
  },
};

function triggerCardAnim(type) {
  const cfg = cardAnimConfig[type];
  if (!cfg) return;

  // Ripple on card
  const card = document.querySelector(`.fc-${type}`);
  if (card) {
    card.classList.add('clicked');
    setTimeout(() => card.classList.remove('clicked'), 600);
  }

  // Burst particles
  spawnParticles(cfg.particles.color, cfg.particles.count);

  // Type-specific animation
  if (cfg.anim === 'plane')      animPlane();
  if (cfg.anim === 'footprints') animFootprints();
  if (cfg.anim === 'compass')    animCompass();
  if (cfg.anim === 'flash')      animFlash();

  // Navigate after animation starts
  navigateTo(cfg.dest, cfg.anim === 'compass' ? 800 : 600);
}

/* ── Plane ── */
function animPlane() {
  const el = document.getElementById('anim-plane');
  el.classList.remove('flying');
  void el.offsetWidth;
  el.classList.add('flying');
  setTimeout(() => el.classList.remove('flying'), 2000);
}

/* ── Footprints ── */
function animFootprints() {
  const container = document.getElementById('anim-footprints');
  container.innerHTML = '';
  const prints = ['👣','👟','🥾','👣','🥾','👟','👣'];
  prints.forEach((emoji, i) => {
    const fp = document.createElement('div');
    fp.className = 'footprint';
    fp.textContent = emoji;
    fp.style.left = `${10 + i * 12}%`;
    fp.style.bottom = `${15 + (i % 3) * 8}%`;
    fp.style.animationDelay = `${i * 0.12}s`;
    fp.style.fontSize = `${1.5 + Math.random()}rem`;
    container.appendChild(fp);
  });
  setTimeout(() => { container.innerHTML = ''; }, 1500);
}

/* ── Compass ── */
function animCompass() {
  const el = document.getElementById('anim-compass');
  el.classList.remove('spinning');
  void el.offsetWidth;
  el.classList.add('spinning');
  setTimeout(() => el.classList.remove('spinning'), 1600);
}

/* ── Camera Flash ── */
function animFlash() {
  const el = document.getElementById('anim-flash');
  el.classList.remove('flashing');
  void el.offsetWidth;
  el.classList.add('flashing');
  setTimeout(() => el.classList.remove('flashing'), 800);
}

/* ── Particle burst ── */
function spawnParticles(color, count) {
  const container = document.getElementById('anim-particles');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = 6 + Math.random() * 10;
    const angle = (Math.random() * 360) * (Math.PI / 180);
    const dist  = 80 + Math.random() * 200;
    p.style.cssText = `
      left:${20 + Math.random()*60}%;
      top:${20 + Math.random()*60}%;
      width:${size}px; height:${size}px;
      background:${color};
      opacity:${0.5 + Math.random()*0.5};
      --tx:${Math.cos(angle)*dist}px;
      --ty:${Math.sin(angle)*dist}px;
      --dur:${0.6 + Math.random()*0.8}s;
      animation-delay:${Math.random()*0.15}s;
    `;
    container.appendChild(p);
  }
  setTimeout(() => { container.innerHTML = ''; }, 1500);
}

/* ─────────────────────────────────────────────
   UTILITY
───────────────────────────────────────────── */
async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res  = await fetch(path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/* ─────────────────────────────────────────────
   ROUTE FINDER
───────────────────────────────────────────── */
let leafletMap    = null;
let routeLayer    = null;
let currentRoute  = null;
let activeMode    = 'steps';

async function findRoute() {
  const from = document.getElementById('from-loc').value.trim();
  const to   = document.getElementById('to-loc').value.trim();
  if (!from || !to) { showRouteError('Please enter both a start and destination.'); return; }

  const btn = document.getElementById('btn-find');
  btn.disabled = true;
  showEl('route-spinner');
  hideEl('route-error');
  hideEl('route-result');

  try {
    const data = await api('POST', '/api/route', { from, to });
    currentRoute = data;
    renderRouteResult(data);
    showEl('route-result');
    // Default to steps tab
    switchMode('steps');
  } catch(err) {
    showRouteError(err.message);
  } finally {
    btn.disabled = false;
    hideEl('route-spinner');
  }
}

function renderRouteResult(data) {
  document.getElementById('route-meta').innerHTML = `
    <div>🟢 <strong>From:</strong> ${data.from}</div>
    <div style="margin-top:.4rem">🔴 <strong>To:</strong> ${data.to}</div>
  `;

  // Steps
  const list = document.getElementById('route-steps-list');
  list.innerHTML = data.steps.map((s, i) => `
    <li style="animation-delay:${i*0.04}s">
      <span>${s.instruction}</span>
      <span class="step-dist">${s.distance}</span>
    </li>
  `).join('');

  document.getElementById('route-total').innerHTML = `
    <span>📍 Total: ${data.distance}</span>
    <span>⏱ Time: ${data.duration}</span>
  `;
}

function switchMode(mode) {
  activeMode = mode;
  document.getElementById('tab-steps').classList.toggle('active', mode === 'steps');
  document.getElementById('tab-map').classList.toggle('active',   mode === 'map');
  document.getElementById('view-steps').style.display = mode === 'steps' ? '' : 'none';
  document.getElementById('view-map').style.display   = mode === 'map'   ? '' : 'none';

  if (mode === 'map' && currentRoute) {
    setTimeout(() => buildMap(currentRoute), 80);
  }
}

function buildMap(data) {
  const mapEl = document.getElementById('leaflet-map');

  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  // Centre on midpoint
  const midLat = (data.from_coords[0] + data.to_coords[0]) / 2;
  const midLon = (data.from_coords[1] + data.to_coords[1]) / 2;

  leafletMap = L.map('leaflet-map', { zoomControl: true }).setView([midLat, midLon], 10);

  // Dark tile layer
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '© OpenStreetMap, © CartoDB',
    subdomains: 'abcd', maxZoom: 19
  }).addTo(leafletMap);

  // Custom markers
  const startIcon = L.divIcon({
    html: '<div style="width:16px;height:16px;background:#22c55e;border:3px solid #fff;border-radius:50%;box-shadow:0 0 10px rgba(34,197,94,.8)"></div>',
    className: '', iconAnchor: [8, 8]
  });
  const endIcon = L.divIcon({
    html: '<div style="width:16px;height:16px;background:#ef4444;border:3px solid #fff;border-radius:50%;box-shadow:0 0 10px rgba(239,68,68,.8)"></div>',
    className: '', iconAnchor: [8, 8]
  });

  L.marker(data.from_coords, { icon: startIcon })
   .addTo(leafletMap)
   .bindPopup(`<b style="color:#4ECDC4">Start</b><br>${data.from}`);

  L.marker(data.to_coords, { icon: endIcon })
   .addTo(leafletMap)
   .bindPopup(`<b style="color:#ef4444">End</b><br>${data.to}`);

  // Animated polyline
  if (data.geometry && data.geometry.length) {
    // Draw route progressively
    const coords = data.geometry;
    let drawn = 0;
    const chunkSize = Math.max(1, Math.floor(coords.length / 40));

    const line = L.polyline([], {
      color: '#4ECDC4',
      weight: 5,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(leafletMap);

    // Fit bounds to full route immediately
    leafletMap.fitBounds(L.latLngBounds(coords).pad(0.15));

    // Animate drawing
    function drawNextChunk() {
      if (drawn >= coords.length) return;
      const end = Math.min(drawn + chunkSize, coords.length);
      for (let i = drawn; i < end; i++) {
        line.addLatLng(coords[i]);
      }
      drawn = end;
      if (drawn < coords.length) {
        requestAnimationFrame(drawNextChunk);
      }
    }
    setTimeout(drawNextChunk, 300);

    // Animated car marker along route
    if (coords.length > 1) {
      const carIcon = L.divIcon({
        html: '<div style="font-size:1.6rem;filter:drop-shadow(0 2px 6px rgba(0,0,0,.6))">🚗</div>',
        className: '', iconAnchor: [14, 14]
      });
      const car = L.marker(coords[0], { icon: carIcon }).addTo(leafletMap);
      let carIdx = 0;
      const moveStep = Math.max(1, Math.floor(coords.length / 60));
      function moveCar() {
        if (carIdx >= coords.length - 1) return;
        carIdx = Math.min(carIdx + moveStep, coords.length - 1);
        car.setLatLng(coords[carIdx]);
        if (carIdx < coords.length - 1) {
          setTimeout(moveCar, 80);
        } else {
          // Replace car with flag at destination
          leafletMap.removeLayer(car);
          const flag = L.divIcon({
            html: '<div style="font-size:1.8rem">🏁</div>',
            className: '', iconAnchor: [12, 24]
          });
          L.marker(data.to_coords, { icon: flag }).addTo(leafletMap);
        }
      }
      setTimeout(moveCar, 800);
    }
  }
}

function showRouteError(msg) {
  const el = document.getElementById('route-error');
  el.textContent = '⚠️ ' + msg;
  el.style.display = 'block';
}

/* ─────────────────────────────────────────────
   TRAVEL HISTORY
───────────────────────────────────────────── */
async function loadTrips() {
  try {
    const trips = await api('GET', '/api/trips');
    renderTimeline(trips);
  } catch(e) { console.error(e); }
}

async function addTrip() {
  const dest  = document.getElementById('th-dest').value.trim();
  const date  = document.getElementById('th-date').value;
  const notes = document.getElementById('th-notes').value.trim();
  if (!dest || !date) { alert('Please enter destination and date!'); return; }
  try {
    await api('POST', '/api/trips', { destination:dest, date, notes });
    ['th-dest','th-date','th-notes'].forEach(id => document.getElementById(id).value = '');
    loadTrips();
  } catch(e) { alert('Error: ' + e.message); }
}

async function deleteTrip(id) {
  if (!confirm('Remove this trip?')) return;
  try { await api('DELETE', '/api/trips/'+id); loadTrips(); }
  catch(e) { alert(e.message); }
}

function renderTimeline(trips) {
  const list = document.getElementById('timeline-list');
  if (!trips.length) {
    list.innerHTML = `<div class="empty-state"><div class="es-icon">🌍</div><p>No trips recorded yet. Add your first adventure above!</p></div>`;
    return;
  }
  list.innerHTML = trips.map(t => `
    <div class="trip-entry">
      <div class="trip-entry-top">
        <div>
          <h3>${t.destination}</h3>
          <div class="trip-meta">📅 ${new Date(t.date).toDateString()}</div>
          ${t.notes ? `<div class="trip-notes">${t.notes}</div>` : ''}
        </div>
        <button class="btn-del" onclick="deleteTrip(${t.id})">✕</button>
      </div>
    </div>
  `).join('');
}

/* ─────────────────────────────────────────────
   TRIP PLANNER
───────────────────────────────────────────── */
async function loadPlans() {
  try {
    const plans = await api('GET', '/api/plans');
    renderPlans(plans);
  } catch(e) { console.error(e); }
}

async function addPlan() {
  const name   = document.getElementById('pl-name').value.trim();
  const dest   = document.getElementById('pl-dest').value.trim();
  const start  = document.getElementById('pl-start').value;
  const end    = document.getElementById('pl-end').value;
  const mode   = document.getElementById('pl-mode').value;
  const budget = document.getElementById('pl-budget').value;
  const notes  = document.getElementById('pl-notes').value.trim();
  if (!name || !dest || !start) { alert('Fill in Name, Destination and Start Date!'); return; }
  try {
    await api('POST', '/api/plans', { name, destination:dest, start_date:start, end_date:end, mode, budget, notes });
    ['pl-name','pl-dest','pl-start','pl-end','pl-budget','pl-notes'].forEach(id => document.getElementById(id).value = '');
    loadPlans();
  } catch(e) { alert('Error: ' + e.message); }
}

async function deletePlan(id) {
  if (!confirm('Remove this plan?')) return;
  try { await api('DELETE', '/api/plans/'+id); loadPlans(); }
  catch(e) { alert(e.message); }
}

function renderPlans(plans) {
  const list = document.getElementById('itin-list');
  if (!plans.length) {
    list.innerHTML = `<div class="empty-state"><div class="es-icon">🧭</div><p>No trips planned yet.</p></div>`;
    return;
  }
  list.innerHTML = plans.map(p => {
    const s = p.start_date ? new Date(p.start_date).toDateString() : '';
    const e = p.end_date   ? ' → ' + new Date(p.end_date).toDateString() : '';
    const b = p.budget     ? ` | ₹${Number(p.budget).toLocaleString()}` : '';
    return `
      <div class="itin-card">
        <div class="itin-info">
          <h4>${p.name} — ${p.destination}</h4>
          <p>${p.mode} | ${s}${e}${b}</p>
          ${p.notes ? `<div class="itin-notes">${p.notes}</div>` : ''}
        </div>
        <div class="itin-right">
          <span class="itin-badge">Planned</span>
          <button class="btn-del" onclick="deletePlan(${p.id})">✕</button>
        </div>
      </div>
    `;
  }).join('');
}

/* ─────────────────────────────────────────────
   MEMORIES
───────────────────────────────────────────── */
let memoriesData = [];

async function loadMemories() {
  try {
    memoriesData = await api('GET', '/api/memories');
    renderMemories();
  } catch(e) { console.error(e); }
}

async function handleMemFiles(e) {
  const files = Array.from(e.target.files);
  if (!files.length) return;
  const loc = document.getElementById('mem-location').value.trim();
  const prog = document.getElementById('mem-progress');
  const fill = document.getElementById('prog-fill');
  const text = document.getElementById('prog-text');

  prog.style.display = 'flex';
  let done = 0;

  for (const f of files) {
    text.textContent = `Uploading ${f.name}…`;
    fill.style.width = `${Math.round(done/files.length*100)}%`;
    const fd = new FormData();
    fd.append('file', f);
    if (loc) fd.append('location', loc);
    try {
      const res  = await fetch('/api/memories', { method:'POST', body:fd });
      const data = await res.json();
      if (res.ok) memoriesData.unshift(data);
    } catch(err) { console.error(err); }
    done++;
    fill.style.width = `${Math.round(done/files.length*100)}%`;
  }

  text.textContent = '✅ Done!';
  setTimeout(() => { prog.style.display = 'none'; fill.style.width = '0'; }, 1000);
  e.target.value = '';
  renderMemories();
}

async function deleteMemory(id, ev) {
  ev.stopPropagation();
  if (!confirm('Delete this memory?')) return;
  try {
    await api('DELETE', '/api/memories/'+id);
    memoriesData = memoriesData.filter(m => m.id !== id);
    renderMemories();
  } catch(e) { alert(e.message); }
}

function renderMemories() {
  const grid = document.getElementById('memories-grid');
  if (!memoriesData.length) {
    grid.innerHTML = `<div class="empty-state" id="mem-empty" style="grid-column:1/-1"><div class="es-icon">🖼️</div><p>No memories yet. Upload your first one above!</p></div>`;
    return;
  }
  grid.innerHTML = memoriesData.map((m, i) => {
    const media = m.file_type === 'video'
      ? `<video src="${m.url}" muted playsinline></video>`
      : `<img src="${m.url}" alt="Memory" loading="lazy">`;
    return `
      <div class="memory-thumb" onclick="openLightbox(${i})">
        ${media}
        <div class="mem-meta">
          <span class="mem-date">${m.date}</span>
          <span class="mem-loc">📍 ${m.location}</span>
        </div>
        ${m.file_type==='video' ? '<div class="mem-play">▶️</div>' : ''}
        <button class="mem-del" onclick="deleteMemory('${m.id}',event)">✕</button>
      </div>
    `;
  }).join('');
}

function openLightbox(i) {
  const m = memoriesData[i];
  document.getElementById('lb-media').innerHTML = m.file_type === 'video'
    ? `<video src="${m.url}" controls autoplay></video>`
    : `<img src="${m.url}" alt="Memory">`;
  document.getElementById('lb-date').textContent = '📅 ' + m.date;
  document.getElementById('lb-loc').textContent  = '📍 ' + m.location;
  document.getElementById('lightbox').classList.add('open');
}

function closeLightbox() {
  const lb = document.getElementById('lightbox');
  lb.classList.remove('open');
  const v = document.querySelector('#lb-media video');
  if (v) v.pause();
  document.getElementById('lb-media').innerHTML = '';
}

/* ─────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────── */
function showEl(id) { document.getElementById(id).style.display = ''; }
function hideEl(id) { document.getElementById(id).style.display = 'none'; }

/* ─────────────────────────────────────────────
   INIT
───────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // File input
  const memInput = document.getElementById('mem-input');
  if (memInput) memInput.addEventListener('change', handleMemFiles);

  // Enter on route inputs
  ['from-loc','to-loc'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', e => { if (e.key==='Enter') findRoute(); });
  });

  // Escape closes lightbox
  document.addEventListener('keydown', e => { if (e.key==='Escape') closeLightbox(); });
});
