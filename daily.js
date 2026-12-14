
/* ==========================================================================
   SMART AUTOMOTIVE AUTO-SCROLL ENGINE (SLOW RELAXED PAN + EXTENDED PAUSES)
   ========================================================================== */
const SmartMarqueeEngine = (() => {
  const activeAnims = new WeakMap();
  const pausedEls = new WeakSet();

  function stopAnim(el, inner) {
    const prev = activeAnims.get(el);
    if (prev) {
      if (prev.cancel) prev.cancel();
      if (prev.rafId) cancelAnimationFrame(prev.rafId);
      activeAnims.delete(el);
    }
    if (inner) inner.style.transform = 'translate3d(0, 0, 0)';
    el.classList.remove('is-overflow');
  }

  function measureOne(el) {
    if (!el || !el.isConnected) return;
    const inner = el.querySelector('.am-track');
    if (!inner) return;

    const boxW = el.getBoundingClientRect().width;
    if (boxW <= 0) return;

    const prevAnim = activeAnims.get(el);
    const textW = Math.max(inner.scrollWidth, inner.getBoundingClientRect().width);
    const overflowPx = Math.ceil(textW - boxW);

    if (overflowPx <= 3) {
      stopAnim(el, inner);
      return;
    }

    const shiftPx = -(overflowPx + 12);
    if (prevAnim && prevAnim.shiftPx === shiftPx) return;

    stopAnim(el, inner);
    el.classList.add('is-overflow');

    // Calm reading speed (~24 px/sec) + generous pauses at start (2.6s) & end (2.3s)
    const panMs = Math.max(3800, Math.min(22000, Math.round((overflowPx / 24) * 1000)));
    const pauseStartMs = 2600;
    const pauseEndMs = 2300;
    const resetMs = 450;
    const totalMs = pauseStartMs + panMs + pauseEndMs + resetMs;
    const p1 = pauseStartMs / totalMs;
    const p2 = (pauseStartMs + panMs) / totalMs;
    const p3 = (pauseStartMs + panMs + pauseEndMs) / totalMs;

    if (typeof inner.animate === 'function') {
      const anim = inner.animate(
        [
          { transform: 'translate3d(0px, 0, 0)', offset: 0 },
          { transform: 'translate3d(0px, 0, 0)', offset: p1 },
          { transform: `translate3d(${shiftPx}px, 0, 0)`, offset: p2 },
          { transform: `translate3d(${shiftPx}px, 0, 0)`, offset: p3 },
          { transform: 'translate3d(0px, 0, 0)', offset: 1 }
        ],
        {
          duration: totalMs,
          iterations: Infinity,
          easing: 'linear'
        }
      );
      if (pausedEls.has(el)) anim.pause();
      activeAnims.set(el, { shiftPx, anim, cancel: () => anim.cancel() });
    } else {
      let startTs = performance.now();
      let rafId = 0;
      const tick = (now) => {
        if (!el.isConnected) return;
        if (!pausedEls.has(el)) {
          const elapsed = (now - startTs) % totalMs;
          let x = 0;
          if (elapsed > pauseStartMs && elapsed <= pauseStartMs + panMs) {
            const t = (elapsed - pauseStartMs) / panMs;
            x = shiftPx * t;
          } else if (elapsed > pauseStartMs + panMs && elapsed <= pauseStartMs + panMs + pauseEndMs) {
            x = shiftPx;
          }
          inner.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      activeAnims.set(el, { shiftPx, rafId, cancel: () => cancelAnimationFrame(rafId) });
    }
  }

  function refreshAll(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.auto-marquee').forEach(measureOne);
  }

  function setPaused(el, paused) {
    if (!el) return;
    const rec = activeAnims.get(el);
    if (paused) {
      pausedEls.add(el);
      el.classList.add('is-paused');
      if (rec && rec.anim) rec.anim.pause();
    } else {
      pausedEls.delete(el);
      el.classList.remove('is-paused');
      if (rec && rec.anim) rec.anim.play();
    }
  }

  function init() {
    if (typeof window === 'undefined') return;
    window.addEventListener('resize', () => refreshAll(), { passive: true });
    document.addEventListener('pointerdown', e => {
      const m = e.target.closest('.auto-marquee');
      if (m) setPaused(m, true);
    }, { passive: true });
    document.addEventListener('pointerup', () => {
      setTimeout(() => {
        document.querySelectorAll('.auto-marquee.is-paused').forEach(el => setPaused(el, false));
      }, 1200);
    }, { passive: true });

    if ('MutationObserver' in window) {
      let rafPending = false;
      const obs = new MutationObserver(() => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          refreshAll();
        });
      });
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => refreshAll());
    }
    setTimeout(() => refreshAll(), 80);
    setTimeout(() => refreshAll(), 450);
    setInterval(() => {
      if (!document.hidden) refreshAll();
    }, 2000);
  }

  return { refreshAll, measureOne, init };
})();

/* ==========================================================================
   PHUOTNAV DAILY — MAPLIBRE GL JS 3D/2D TURN-BY-TURN NAVIGATION +
   GPS SPEEDOMETER, CAMERA RADAR, 1-TAP PINNING, HUD & DECREE 168 FINES
   ========================================================================== */

let dailyStartTime = Date.now();
let dailyStartRoadName = '';
let dailyDistanceKm = 0;
let dailyMaxSpeed = 0;
let dailyCurrentSpeed = 0;
let lastTrackPos = null;
let lastGpsFixTime = 0;
let smoothedFallbackSpeed = 0;
let dailyGeoWatchId = null;
let dailyWakeLock = null;
let toastTimer = null;
let selectedPinType = 'camera';

// MapLibre GL JS 3D/2D Navigation Map State
let navMap = null;
let mapStyleDark = null;
let vehicleMarker = null;
let destMarker = null;
let cameraMarkersList = [];
let currentVehicleLngLat = [106.3507, 10.4608];
let currentVehicleHeading = 0;
let mapCameraMode = '3d-follow'; // '3d-follow' | '2d-follow' | '2d-north'
let userFreePanning = false;
let routeGeoJsonData = null;

let navState = {
  active: false,
  destLat: null,
  destLon: null,
  destName: '',
  steps: [],
  routeCoords: [],     // [[lat, lon], ...]
  totalDistMeters: 0,
  totalDurationSec: 0,
  lastRerouteAt: 0,
  lastSpokenStepIdx: -1,
  currentStepIdx: 1,
  arrivedAnnounced: false
};
let searchDebounceTimer = null;

let bottomSheetExpanded = false;


function toggleCompactSearch(forceState) {
  const drawer = document.getElementById('hudSearchDrawer');
  const btn = document.getElementById('searchToggleBtn');
  if (!drawer) return;
  const open = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('is-open');
  drawer.classList.toggle('is-open', open);
  if (btn) btn.classList.toggle('is-active', open);
  if (open) {
    const inp = document.getElementById('destSearchInput');
    if (inp) setTimeout(() => inp.focus(), 60);
  } else {
    const res = document.getElementById('destSearchResults');
    if (res) res.style.display = 'none';
  }
}

function cycleDailyQuickVehicle() {
  const order = ['moto', 'car', 'truck'];
  const cur = RoadRadarEngine.getConfig().vehicle || 'moto';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  selectDailyVehicle(next);
  const vp = RoadRadarEngine.getVehicleProfile();
  showToast(`${vp.icon} Đã chuyển quy chuẩn: ${vp.name}`);
}

function toggleBottomSheet(forceState) {
  bottomSheetExpanded = typeof forceState === 'boolean' ? forceState : !bottomSheetExpanded;
  const sheet = document.getElementById('navBottomSheet');
  const hint = document.getElementById('sheetExpandHint');
  if (sheet) sheet.classList.toggle('is-expanded', bottomSheetExpanded);
  if (hint) hint.innerHTML = bottomSheetExpanded ? '<span>▼</span>' : '<span>▲</span>';
  requestAnimationFrame(() => SmartMarqueeEngine.refreshAll());
  setTimeout(() => SmartMarqueeEngine.refreshAll(), 360);
}

function cycleMapCameraMode() {
  const order = ['3d-follow', '2d-follow', '2d-north'];
  const next = order[(order.indexOf(mapCameraMode) + 1) % order.length];
  setMapCameraMode(next, false);
}


function escapeHtmlDaily(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setTextSafe(id, val) {
  const el = document.getElementById(id);
  if (el) {
    el.textContent = val;
    const marqueeBox = el.closest('.auto-marquee');
    if (marqueeBox && typeof SmartMarqueeEngine !== 'undefined') {
      requestAnimationFrame(() => SmartMarqueeEngine.measureOne(marqueeBox));
    }
  }
  return el;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  const txt = document.getElementById('toastText');
  if (!t || !txt) return;
  txt.textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

let dailyTtsWatchdog = null;
function speakDailyVi(text, force = false) {
  const cfg = RoadRadarEngine.getConfig();
  if (!cfg.voiceEnabled && !force) return;
  if (!('speechSynthesis' in window)) return;
  try {
    if (dailyTtsWatchdog) { clearTimeout(dailyTtsWatchdog); dailyTtsWatchdog = null; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'vi-VN';
    u.rate = 1.06;
    const voices = window.speechSynthesis.getVoices();
    const vi = voices.find(v => v.lang.toLowerCase().includes('vi'));
    if (vi) u.voice = vi;
    u.onend = () => { if (dailyTtsWatchdog) { clearTimeout(dailyTtsWatchdog); dailyTtsWatchdog = null; } };
    u.onerror = () => { if (dailyTtsWatchdog) { clearTimeout(dailyTtsWatchdog); dailyTtsWatchdog = null; } };
    dailyTtsWatchdog = setTimeout(() => {
      try { window.speechSynthesis.cancel(); } catch (e) {}
      dailyTtsWatchdog = null;
    }, 9000);
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

function handleDestSearchKeydown(event) {
  if (event && event.key === 'Enter') {
    event.preventDefault();
    triggerDestSearchNow();
  }
}

// ==========================================================================
// 1. GOOGLE-MAPS STYLE DESTINATION SEARCH (PHOTON OSM + NOMINATIM OSM)
// ==========================================================================
function onDestSearchInput(val) {
  const q = val.trim();
  const clearBtn = document.getElementById('clearDestBtn');
  if (clearBtn) clearBtn.style.display = (q.length > 0 || navState.active) ? 'inline-block' : 'none';

  clearTimeout(searchDebounceTimer);
  if (q.length < 2) {
    document.getElementById('destSearchResults').style.display = 'none';
    return;
  }
  searchDebounceTimer = setTimeout(() => searchPlacesOsm(q), 380);
}

function triggerDestSearchNow() {
  const q = document.getElementById('destSearchInput').value.trim();
  if (q.length < 2) {
    showToast('🔍 Nhập tên địa điểm, đường hoặc tỉnh thành để tìm');
    return;
  }
  searchPlacesOsm(q);
}

async function searchPlacesOsm(query) {
  const box = document.getElementById('destSearchResults');
  box.style.display = 'block';
  box.innerHTML = `<div style="padding:12px; font-size:0.8rem; color:var(--d-muted);">⏳ Đang tìm "${escapeHtmlDaily(query)}" trên OpenStreetMap...</div>`;

  const cur = RoadRadarEngine.getState().currentCoords;
  const biasLat = cur ? cur.lat : currentVehicleLngLat[1];
  const biasLon = cur ? cur.lon : currentVehicleLngLat[0];

  let results = [];

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${biasLat}&lon=${biasLon}&limit=6`;
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(tid);
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.features)) {
        results = data.features.map(f => {
          const p = f.properties || {};
          const [lon, lat] = f.geometry.coordinates;
          const parts = [p.name, p.street, p.district || p.city || p.state, p.country].filter(Boolean);
          return {
            name: p.name || p.street || query,
            subtitle: parts.join(', '),
            lat,
            lon
          };
        });
      }
    }
  } catch (e) {}

  if (!results.length) {
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=vn&limit=6&q=${encodeURIComponent(query)}`;
      const res2 = await fetchWithTimeout(nomUrl, {}, 8000);
      if (res2.ok) {
        const arr = await res2.json();
        results = arr.map(item => ({
          name: item.display_name.split(',')[0],
          subtitle: item.display_name,
          lat: parseFloat(item.lat),
          lon: parseFloat(item.lon)
        }));
      }
    } catch (e) {}
  }

  if (!results.length) {
    box.innerHTML = `<div style="padding:12px; font-size:0.8rem; color:var(--d-muted);">Không tìm thấy địa điểm phù hợp. Bạn có thể chạm trực tiếp lên bản đồ bên dưới để chọn điểm đến!</div>`;
    return;
  }

  box.innerHTML = results.map((r, idx) => `
    <div class="search-result-item" data-idx="${idx}">
      <span style="font-size:1.1rem;">📍</span>
      <div style="min-width:0; flex:1;">
        <div style="font-size:0.83rem; font-weight:800;">${escapeHtmlDaily(r.name)}</div>
        <div style="font-size:0.71rem; color:var(--d-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtmlDaily(r.subtitle)}</div>
      </div>
    </div>
  `).join('');
  box.querySelectorAll('.search-result-item').forEach(el => {
    el.addEventListener('click', () => {
      const r = results[Number(el.dataset.idx)];
      if (r) selectSearchDestination(r.lat, r.lon, r.name);
    });
  });
}

// ==========================================================================
// 2. OSRM TURN-BY-TURN ROUTING & LIVE PROGRESS TRACKING
// ==========================================================================
async function selectSearchDestination(destLat, destLon, destName) {
  document.getElementById('destSearchResults').style.display = 'none';
  document.getElementById('destSearchInput').value = destName;
  document.getElementById('clearDestBtn').style.display = 'inline-block';
  toggleCompactSearch(false);

  const startLon = currentVehicleLngLat[0];
  const startLat = currentVehicleLngLat[1];

  navState.active = true;
  navState.destLat = destLat;
  navState.destLon = destLon;
  navState.destName = destName;
  navState.lastSpokenStepIdx = -1;
  userFreePanning = false;

  document.getElementById('turnNavBanner').style.display = 'flex';
  document.body.classList.add('is-nav-routing');
  setTextSafe('turnDistText', '⏳ Đang tính tuyến đường...');
  setTextSafe('turnInstructionText', `Hướng tới: ${destName}`);

  if (navMap && typeof maplibregl !== 'undefined') {
    if (destMarker) destMarker.remove();
    destMarker = new maplibregl.Marker({ color: '#ef4444' })
      .setLngLat([destLon, destLat])
      .setPopup(new maplibregl.Popup({ offset: 24 }).setText(`🏁 Điểm đến: ${destName}`))
      .addTo(navMap);
  }

  await calculateOsrmRoute(startLat, startLon, destLat, destLon, true);
}

function drawRouteOnMapLibre() {
  if (!navMap || !routeGeoJsonData) return;
  const applyLayer = () => {
    if (navMap.getSource('nav-route-src')) {
      navMap.getSource('nav-route-src').setData(routeGeoJsonData);
    } else {
      navMap.addSource('nav-route-src', {
        type: 'geojson',
        data: routeGeoJsonData
      });
      navMap.addLayer({
        id: 'nav-route-casing',
        type: 'line',
        source: 'nav-route-src',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#064e3b', 'line-width': 10, 'line-opacity': 0.85 }
      });
      navMap.addLayer({
        id: 'nav-route-line',
        type: 'line',
        source: 'nav-route-src',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#2dd4bf', 'line-width': 6, 'line-opacity': 0.95 }
      });
    }
  };
  if (navMap.isStyleLoaded()) applyLayer();
  else navMap.once('styledata', applyLayer);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

async function calculateOsrmRoute(startLat, startLon, destLat, destLon, isStart = false) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLon},${startLat};${destLon},${destLat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetchWithTimeout(url, {}, 8500);
    if (!res.ok) throw new Error('OSRM error');
    const data = await res.json();
    if (!data.routes || !data.routes.length) {
      showToast('⚠️ Không tìm thấy tuyến đường bộ phù hợp');
      return;
    }

    const route = data.routes[0];
    navState.totalDistMeters = route.distance;
    navState.totalDurationSec = route.duration;
    navState.routeCoords = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
    navState.steps = (route.legs && route.legs[0] && route.legs[0].steps) ? route.legs[0].steps : [];
    navState.currentStepIdx = navState.steps.length > 1 ? 1 : 0;
    navState.lastSpokenStepIdx = -1;
    navState.arrivedAnnounced = false;
    navState.lastRerouteAt = Date.now();

    routeGeoJsonData = {
      type: 'Feature',
      geometry: route.geometry
    };
    drawRouteOnMapLibre();

    if (isStart) {
      // Switch automatically to 3D Driving Perspective when starting navigation
      setMapCameraMode('3d-follow', true);
    }

    updateTurnByTurnProgress(startLat, startLon, true);
  } catch (e) {
    setTextSafe('turnDistText', '⚠️ Lỗi kết nối máy chủ dẫn đường');
    setTextSafe('turnInstructionText', 'Kiểm tra kết nối mạng để tải tuyến OSRM');
  }
}

function formatViManeuver(step) {
  if (!step || !step.maneuver) return { arrow: '⬆️', text: 'Đi thẳng theo tuyến đường' };
  const m = step.maneuver;
  const mod = m.modifier || '';
  const road = step.name ? ` vào ${step.name}` : '';

  if (m.type === 'arrive') return { arrow: '🏁', text: `Đã tới điểm đến: ${navState.destName}` };
  if (m.type === 'roundabout' || m.type === 'rotary') {
    const exit = m.exit ? ` lối ra thứ ${m.exit}` : '';
    return { arrow: '🔄', text: `Vào vòng xuyến, đi theo${exit}${road}` };
  }
  if (mod.includes('sharp left')) return { arrow: '↙️', text: `Quặt gấp sang trái${road}` };
  if (mod.includes('slight left')) return { arrow: '↖️', text: `Chếch sang trái${road}` };
  if (mod.includes('left')) return { arrow: '⬅️', text: `Rẽ trái${road}` };
  if (mod.includes('sharp right')) return { arrow: '↘️', text: `Quặt gấp sang phải${road}` };
  if (mod.includes('slight right')) return { arrow: '↗️', text: `Chếch sang phải${road}` };
  if (mod.includes('right')) return { arrow: '➡️', text: `Rẽ phải${road}` };
  if (mod.includes('uturn')) return { arrow: '↩️', text: `Quay đầu xe${road}` };
  return { arrow: '⬆️', text: `Đi thẳng${road}` };
}

function calcDistMetersSimple(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateTurnByTurnProgress(curLat, curLon, isInitial = false) {
  if (!navState.active || !navState.steps.length) return;

  const distToDest = Math.round(calcDistMetersSimple(curLat, curLon, navState.destLat, navState.destLon));
  if (distToDest <= 35 && !isInitial) {
    setTextSafe('turnArrowIcon', '🏁');
    setTextSafe('turnDistText', 'Đã đến nơi!');
    setTextSafe('turnInstructionText', navState.destName);
    setTextSafe('turnEtaStrip', 'Hoàn thành hành trình');
    if (!navState.arrivedAnnounced) {
      navState.arrivedAnnounced = true;
      speakDailyVi(`Bạn đã đến điểm đến ${navState.destName}.`, true);
    }
    return;
  }

  let idx = Math.max(navState.steps.length > 1 ? 1 : 0, navState.currentStepIdx || 0);
  if (idx >= navState.steps.length) idx = navState.steps.length - 1;
  while (idx < navState.steps.length - 1) {
    const [mLon, mLat] = navState.steps[idx].maneuver.location;
    const dCurr = calcDistMetersSimple(curLat, curLon, mLat, mLon);
    const [nLon, nLat] = navState.steps[idx + 1].maneuver.location;
    const dNext = calcDistMetersSimple(curLat, curLon, nLat, nLon);
    if (dCurr <= 28 || (dNext < dCurr && dCurr < 90)) {
      idx++;
    } else {
      break;
    }
  }
  navState.currentStepIdx = idx;
  const nextStepIdx = idx;

  const step = navState.steps[nextStepIdx];
  const [stepLon, stepLat] = step.maneuver.location;
  const distToTurn = Math.round(calcDistMetersSimple(curLat, curLon, stepLat, stepLon));
  const info = formatViManeuver(step);

  const distLabel = distToTurn >= 1000 ? `${(distToTurn / 1000).toFixed(1)} km` : `${distToTurn} m`;
  setTextSafe('turnArrowIcon', info.arrow);
  setTextSafe('turnDistText', `Sau ${distLabel}`);
  setTextSafe('turnInstructionText', info.text);

  const remKm = (distToDest / 1000).toFixed(1);
  const avgSpeedKmh = Math.max(dailyCurrentSpeed, 38);
  const remMins = Math.max(1, Math.round((distToDest / 1000) / avgSpeedKmh * 60));
  const arrivalDate = new Date(Date.now() + remMins * 60000);
  const etaStr = arrivalDate.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  setTextSafe('turnEtaStrip', `Còn ${remKm} km (~${remMins} phút) · Dự kiến đến ${etaStr}`);

  if (isInitial) {
    speakDailyVi(`Bắt đầu dẫn đường tới ${navState.destName}, quãng đường ${remKm} ki lô mét. ${info.text}.`, true);
  } else if (distToTurn <= 220 && navState.lastSpokenStepIdx !== nextStepIdx) {
    navState.lastSpokenStepIdx = nextStepIdx;
    speakDailyVi(`Sau ${distToTurn} mét, ${info.text}.`, true);
  }

  if (!isInitial && navState.routeCoords.length > 2 && Date.now() - navState.lastRerouteAt > 12000) {
    let minRouteDist = Infinity;
    for (let i = 0; i < navState.routeCoords.length; i += 2) {
      const pt = navState.routeCoords[i];
      const d = calcDistMetersSimple(curLat, curLon, pt[0], pt[1]);
      if (d < minRouteDist) minRouteDist = d;
    }
    if (minRouteDist > 85) {
      showToast('🔄 Đi chệch tuyến — Đang tự động tính lại đường...');
      calculateOsrmRoute(curLat, curLon, navState.destLat, navState.destLon, false);
    }
  }
}

function clearActiveNavigation() {
  navState.active = false;
  navState.steps = [];
  navState.routeCoords = [];
  routeGeoJsonData = null;
  document.getElementById('turnNavBanner').style.display = 'none';
  document.body.classList.remove('is-nav-routing');
  document.getElementById('destSearchResults').style.display = 'none';
  document.getElementById('destSearchInput').value = '';
  document.getElementById('clearDestBtn').style.display = 'none';

  if (navMap) {
    if (destMarker) { destMarker.remove(); destMarker = null; }
    if (navMap.getLayer('nav-route-line')) navMap.removeLayer('nav-route-line');
    if (navMap.getLayer('nav-route-casing')) navMap.removeLayer('nav-route-casing');
    if (navMap.getSource('nav-route-src')) navMap.removeSource('nav-route-src');
  }
  showToast('🛑 Đã kết thúc dẫn đường');
}

// ==========================================================================
// 3. DAY / NIGHT AUTO THEME & WINDSHIELD HUD MIRROR
// ==========================================================================
function resolveEffectiveDarkTheme(mode) {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  const hr = new Date().getHours();
  return (hr < 6 || hr >= 18);
}

function applyDailyThemeAndHud() {
  const cfg = RoadRadarEngine.getConfig();
  const isDark = resolveEffectiveDarkTheme(cfg.themeMode);
  document.body.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.body.classList.toggle('hud-mirror-on', !!cfg.hudMirror);

  const tIco = document.getElementById('themeCycleIco');
  const tLbl = document.getElementById('themeCycleLbl');
  if (tIco && tLbl) {
    const mapT = { auto: ['🌓', 'Auto'], light: ['☀️', 'Ngày'], dark: ['🌙', 'Đêm'] };
    const pair = mapT[cfg.themeMode] || ['🌓', 'Auto'];
    tIco.textContent = pair[0];
    tLbl.textContent = pair[1];
  }
  const hudBtn = document.getElementById('hudMirrorBtn');
  if (hudBtn) {
    hudBtn.classList.toggle('active', !!cfg.hudMirror);
  }

  updateMapLibreThemeStyle(isDark);
}

function cycleDailyTheme() {
  const order = ['auto', 'light', 'dark'];
  const cur = RoadRadarEngine.getConfig().themeMode || 'auto';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  RoadRadarEngine.setConfig({ themeMode: next });
  applyDailyThemeAndHud();
  const msg = { auto: '🌓 Chế độ Tự động (Ngày sáng / Đêm tối)', light: '☀️ Chế độ Ban ngày (Chống chói nắng)', dark: '🌙 Chế độ Ban đêm (Dịu mắt)' };
  showToast(msg[next]);
}

function toggleHudMirror() {
  const cur = !!RoadRadarEngine.getConfig().hudMirror;
  RoadRadarEngine.setConfig({ hudMirror: !cur });
  applyDailyThemeAndHud();
  showToast(!cur ? '🪞 Đã bật lật gương HUD chiếu kính lái ô tô' : '🪞 Đã tắt chế độ HUD');
}

// ==========================================================================
// 4. MAPLIBRE GL JS 3D / 2D PERSPECTIVE ENGINE (GOOGLE MAPS CAMERA MODES)
// ==========================================================================
function getMapLibreStyleUrl(isDark) {
  // OpenFreeMap Vector Styles (100% Free OpenStreetMap vector tiles, zero API key required!)
  return isDark
    ? 'https://tiles.openfreemap.org/styles/dark'
    : 'https://tiles.openfreemap.org/styles/liberty';
}

function initDailyMiniMap() {
  const box = document.getElementById('dailyMiniMapContainer');
  if (!box || typeof maplibregl === 'undefined') return;

  const isDark = resolveEffectiveDarkTheme(RoadRadarEngine.getConfig().themeMode);
  mapStyleDark = isDark;

  navMap = new maplibregl.Map({
    container: 'dailyMiniMapContainer',
    style: getMapLibreStyleUrl(isDark),
    center: currentVehicleLngLat,
    zoom: 16.8,
    pitch: 58,
    bearing: 0,
    attributionControl: false
  });

  // Navigation arrow marker (aligned to vehicle heading in MapLibre)
  const el = document.createElement('div');
  el.className = 'nav-puck-wrap';
  el.innerHTML = '<div class="nav-puck-arrow"></div>';

  vehicleMarker = new maplibregl.Marker({
    element: el,
    rotationAlignment: 'map',
    pitchAlignment: 'map'
  })
    .setLngLat(currentVehicleLngLat)
    .addTo(navMap);

  // Detect manual drag so camera doesn't fight user while inspecting map
  navMap.on('dragstart', () => {
    userFreePanning = true;
  });

  // Tap anywhere on map to set destination & start turn-by-turn navigation
  navMap.on('click', ev => {
    const { lng, lat } = ev.lngLat;
    selectSearchDestination(lat, lng, `Điểm chọn trên bản đồ (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  });

  navMap.on('style.load', () => {
    if (routeGeoJsonData) drawRouteOnMapLibre();
    refreshMiniMapMarkers();
  });

  refreshMiniMapMarkers();
}

function updateMapLibreThemeStyle(isDark) {
  if (!navMap || mapStyleDark === isDark) return;
  mapStyleDark = isDark;
  navMap.setStyle(getMapLibreStyleUrl(isDark));
}

function setMapCameraMode(mode, silent = false) {
  mapCameraMode = mode;
  userFreePanning = false;

  const meta = {
    '3d-follow': { ico: '🧭', lbl: '3D Xe' },
    '2d-follow': { ico: '⬆️', lbl: '2D Xoay' },
    '2d-north': { ico: '🗺️', lbl: '2D Bắc' }
  };
  const icoEl = document.getElementById('perspCycleIco');
  const lblEl = document.getElementById('perspCycleLbl');
  if (icoEl) icoEl.textContent = meta[mode].ico;
  if (lblEl) lblEl.textContent = meta[mode].lbl;

  syncMapCameraToVehicle(true);

  if (!silent) {
    const labels = {
      '3d-follow': '🧭 Góc nhìn 3D nghiêng theo mũi xe (Kiểu Google Maps)',
      '2d-follow': '⬆️ Góc nhìn 2D xoay theo hướng xe chạy',
      '2d-north': '🗺️ Góc nhìn 2D hướng Bắc tổng quan'
    };
    showToast(labels[mode]);
  }
}

function syncMapCameraToVehicle(force = false) {
  if (!navMap) return;
  if (vehicleMarker) {
    vehicleMarker.setLngLat(currentVehicleLngLat);
    vehicleMarker.setRotation(currentVehicleHeading || 0);
  }
  if (userFreePanning && !force) return;

  if (mapCameraMode === '3d-follow') {
    navMap.easeTo({
      center: currentVehicleLngLat,
      padding: { top: 145, bottom: 165, left: 0, right: 0 },
      zoom: 17,
      pitch: 58,
      bearing: currentVehicleHeading || 0,
      duration: 650
    });
  } else if (mapCameraMode === '2d-follow') {
    navMap.easeTo({
      center: currentVehicleLngLat,
      zoom: 16.2,
      pitch: 0,
      bearing: currentVehicleHeading || 0,
      duration: 650
    });
  } else {
    // '2d-north'
    if (force && navState.active && navState.routeCoords.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      navState.routeCoords.forEach(([lat, lon]) => bounds.extend([lon, lat]));
      navMap.fitBounds(bounds, { padding: 36, pitch: 0, bearing: 0, duration: 700 });
    } else {
      navMap.easeTo({
        center: currentVehicleLngLat,
        zoom: 15,
        pitch: 0,
        bearing: 0,
        duration: 650
      });
    }
  }
}

function recenterNavMap() {
  userFreePanning = false;
  syncMapCameraToVehicle(true);
  showToast('🎯 Đã khóa góc nhìn về vị trí xe');
}

function toggleExpandNavMap() {
  mapExpanded = !mapExpanded;
  if (card) card.classList.toggle('is-fullscreen', mapExpanded);
  if (hud) hud.style.display = mapExpanded ? 'flex' : 'none';
  if (btn) btn.textContent = mapExpanded ? 'Thu nhỏ' : '⛶ Toàn cảnh';
  if (navMap) {
    setTimeout(() => navMap.resize(), 120);
  }
}

function refreshMiniMapMarkers() {
  if (!navMap || typeof maplibregl === 'undefined') return;
  cameraMarkersList.forEach(m => m.remove());
  cameraMarkersList = [];

  const cams = RoadRadarEngine.getAllCamerasForMap();
  cams.forEach(c => {
    const dot = document.createElement('div');
    dot.className = 'cam-pin-dot' + (c.isUserPin ? ' is-user' : '');
    dot.title = c.name;

    const mk = new maplibregl.Marker({ element: dot })
      .setLngLat([c.lon, c.lat])
      .setPopup(new maplibregl.Popup({ offset: 12 }).setText(`📷 ${c.name}`))
      .addTo(navMap);

    cameraMarkersList.push(mk);
  });
}

// ==========================================================================
// 5. VEHICLE, ZONE, 1-TAP CAMERA PINNING, HISTORY & DECREE 168 FINES
// ==========================================================================
function selectDailyVehicle(vehId) {
  RoadRadarEngine.setConfig({ vehicle: vehId });
  const vp = RoadRadarEngine.getVehicleProfile();
  const st = RoadRadarEngine.getState();
  showToast(`${vp.icon} ${vp.name} · Tối đa ${st.maxSpeed} km/h`);
  speakDailyVi(`Chế độ ${vp.name}. Giới hạn tốc độ tối đa ${st.maxSpeed} ki lô mét trên giờ.`, true);
}

function toggleUrbanZone() {
  const cur = RoadRadarEngine.getConfig().isUrban;
  RoadRadarEngine.setConfig({ autoZone: false, isUrban: !cur });
  document.getElementById('autoZoneChk').checked = false;
  const st = RoadRadarEngine.getState();
  showToast(!cur ? `🏙️ Chỉnh tay: Khu đông dân cư (${st.maxSpeed} km/h)` : `🛣️ Chỉnh tay: Ngoài khu dân cư (${st.maxSpeed} km/h)`);
}

function toggleAutoZoneMode(checked) {
  RoadRadarEngine.setConfig({ autoZone: checked });
  showToast(checked ? '🤖 Bật tự động nhận diện vùng đô thị từ OSM' : '✋ Chuyển sang chọn vùng thủ công');
}

function toggleDailyVoice() {
  const cur = RoadRadarEngine.getConfig().voiceEnabled;
  RoadRadarEngine.setConfig({ voiceEnabled: !cur });
  if (!cur) speakDailyVi('Đã bật cảnh báo giọng nói.', true);
}

function updateCamAlertDist(val) {
  RoadRadarEngine.setConfig({ alertDistMeters: parseInt(val, 10) || 450 });
  showToast(`📡 Báo sớm camera trước ${val}m`);
}

function triggerInstantCameraSave() {
  const res = RoadRadarEngine.quickAddInstantCamera();
  if (!res.ok) {
    showToast('⚠️ ' + res.error);
    return;
  }
  refreshMiniMapMarkers();
  showToast(`📷 Đã lưu nhanh: ${res.pin.name}`);
  speakDailyVi('Đã lưu nhanh tọa độ camera phạt nguội.', true);
}

function selectPinType(type) {
  selectedPinType = type;
  ['camera', 'sign', 'urban_in', 'urban_out'].forEach(t => {
    document.getElementById(`ptype-${t}`)?.classList.toggle('active', t === type);
  });
  document.getElementById('pinSpeedRow').style.display = (type === 'camera' || type === 'sign') ? 'grid' : 'none';
}

function openSavePinSheet(defaultType = 'sign') {
  selectPinType(defaultType);
  const st = RoadRadarEngine.getState();
  const preview = document.getElementById('pinGpsPreview');
  if (st.currentCoords) {
    preview.textContent = `🛰️ Tọa độ GPS: ${st.currentCoords.lat.toFixed(5)}, ${st.currentCoords.lon.toFixed(5)} · ${st.roadName}`;
  } else {
    preview.textContent = '⚠️ Chưa có tín hiệu GPS thực (Hãy bấm "🧪 Chạy thử" để kiểm tra trước)';
  }
  document.getElementById('pinNameInput').value = '';
  document.getElementById('savePinBackdrop').classList.add('open');
}

function confirmSaveCustomPin() {
  const name = document.getElementById('pinNameInput').value;
  const limitMoto = document.getElementById('pinLimitMoto').value;
  const limitCar = document.getElementById('pinLimitCar').value;
  const res = RoadRadarEngine.addCustomPin({
    type: selectedPinType,
    name,
    limitMoto,
    limitCar
  });
  if (!res.ok) {
    showToast('⚠️ ' + res.error);
    return;
  }
  closeDailySheets();
  refreshMiniMapMarkers();
  showToast(`✅ Đã lưu: ${res.pin.name}`);
  speakDailyVi(`Đã lưu điểm cảnh báo ${res.pin.name}.`, true);
}

function openSavedPinsListSheet() {
  renderSavedPinsList();
  document.getElementById('savedPinsListBackdrop').classList.add('open');
}

function openTripHistorySheet() {
  renderTripHistoryList();
  document.getElementById('tripHistoryBackdrop').classList.add('open');
}

function openDecree168Sheet() {
  const vp = RoadRadarEngine.getVehicleProfile();
  const fines = RoadRadarEngine.getDecree168Fines(vp.id);
  setTextSafe('decree168Title', `⚖️ Mức phạt quá tốc độ — ${vp.name}`);
  const box = document.getElementById('decree168Container');
  box.innerHTML = fines.map(f => `
    <div class="fine-tier-card ${f.severity === 'danger' ? 'sev-danger' : ''}">
      <div style="font-size:0.83rem; font-weight:800;">${f.tier}</div>
      <div style="font-size:0.86rem; font-weight:900; color:#ef4444; margin-top:2px;">Phạt tiền: ${f.fine}</div>
      <div style="font-size:0.74rem; opacity:0.85; margin-top:2px;">🪪 ${f.points}</div>
    </div>
  `).join('');
  document.getElementById('decree168Backdrop').classList.add('open');
}

function closeDailySheets() {
  ['savePinBackdrop', 'savedPinsListBackdrop', 'tripHistoryBackdrop', 'decree168Backdrop'].forEach(id => {
    document.getElementById(id)?.classList.remove('open');
  });
}

function renderSavedPinsList() {
  const pins = RoadRadarEngine.getCustomPins();
  const box = document.getElementById('savedPinsContainer');
  if (!pins.length) {
    box.innerHTML = `<div style="text-align:center; padding:22px 10px; opacity:0.75; font-size:0.82rem;">Chưa có điểm nào được lưu.<br>Khi đang chạy xe gặp Camera phạt nguội, chỉ cần bấm <b>📷+ Lưu nhanh Cam</b> 1 chạm là lưu ngay tọa độ!</div>`;
    return;
  }
  const typeIcons = { camera: '📷', sign: '🛑', urban_in: '🏙️', urban_out: '🛣️' };
  box.innerHTML = pins.map(p => `
    <div class="saved-pin-item">
      <div style="min-width:0; flex:1;">
        <div style="font-size:0.82rem; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${typeIcons[p.type] || '📍'} ${escapeHtmlDaily(p.name)}</div>
        <div style="font-size:0.7rem; opacity:0.75;">
          ${(p.type === 'camera' || p.type === 'sign') ? `🛵 ${p.limitMoto} km/h · 🚗 ${p.limitCar} km/h · ` : ''}${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}
        </div>
      </div>
      <button type="button" class="btn btn-danger btn-xs" onclick="deleteSavedPin('${p.id}')">Xóa</button>
    </div>
  `).join('');
}

function deleteSavedPin(id) {
  RoadRadarEngine.removeCustomPin(id);
  renderSavedPinsList();
  refreshMiniMapMarkers();
  showToast('🗑️ Đã xóa điểm cảnh báo');
}

function exportCustomPinsFile() {
  const pins = RoadRadarEngine.getCustomPins();
  if (!pins.length) {
    showToast('⚠️ Danh sách đang trống, chưa có gì để xuất');
    return;
  }
  const blob = new Blob([JSON.stringify(pins, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PhuotNav-Camera-BienBao-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`📤 Đã xuất ${pins.length} điểm cảnh báo ra tệp JSON`);
}

function handleImportPinsFile(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const res = RoadRadarEngine.importCustomPinsJson(reader.result);
    if (res.ok) {
      renderSavedPinsList();
      refreshMiniMapMarkers();
      showToast(`📥 Đã nhập thành công ${res.count} điểm cảnh báo!`);
    } else {
      showToast('⚠️ ' + res.error);
    }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function saveAndResetCurrentTrip() {
  const sec = Math.floor((Date.now() - dailyStartTime) / 1000);
  const st = RoadRadarEngine.getState();
  const saved = RoadRadarEngine.recordCompletedTrip({
    distanceKm: dailyDistanceKm,
    durationSec: sec,
    maxSpeedKmh: dailyMaxSpeed,
    startRoad: dailyStartRoadName,
    endRoad: st.roadName
  });

  dailyStartTime = Date.now();
  dailyStartRoadName = '';
  dailyDistanceKm = 0;
  dailyMaxSpeed = 0;
  lastTrackPos = null;
  updateDailyTimerUI();
  setTextSafe('dailyDistVal', '0.0 km');
  setTextSafe('dailyMaxReachedVal', '0 km/h');

  if (saved) {
    renderTripHistoryList();
    showToast(`💾 Đã lưu nhật ký chuyến đi (${saved.distanceKm} km)`);
  } else {
    showToast('↺ Đã đặt lại đồng hồ chuyến đi');
  }
}

function renderTripHistoryList() {
  const list = RoadRadarEngine.getTripHistory();
  const box = document.getElementById('tripHistoryContainer');
  if (!box) return;
  if (!list.length) {
    box.innerHTML = `<div style="text-align:center; padding:22px 10px; opacity:0.75; font-size:0.82rem;">Chưa có chuyến đi nào được lưu.<br>Bấm <b>💾 Lưu chuyến hiện tại</b> sau mỗi lượt di chuyển để thống kê quãng đường.</div>`;
    return;
  }
  const vehIcon = { moto: '🛵', car: '🚗', truck: '🚛' };
  box.innerHTML = list.map(item => {
    const mins = Math.max(1, Math.round(item.durationSec / 60));
    return `
      <div class="saved-pin-item">
        <div style="min-width:0; flex:1;">
          <div style="font-size:0.81rem; font-weight:800;">${vehIcon[item.vehicle] || '🛵'} ${item.distanceKm} km · ${mins} phút (Đỉnh ${item.maxSpeedKmh} km/h)</div>
          <div style="font-size:0.71rem; opacity:0.75; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.routeSummary}</div>
          <div style="font-size:0.68rem; opacity:0.6;">🕒 ${item.dateStr}</div>
        </div>
      </div>
    `;
  }).join('');
}

function clearAllTripHistory() {
  RoadRadarEngine.clearTripHistory();
  renderTripHistoryList();
  showToast('🗑️ Đã xóa toàn bộ nhật ký hành trình');
}

async function toggleDailyWakeLock() {
  if (!('wakeLock' in navigator)) {
    showToast('⚠️ Trình duyệt không hỗ trợ giữ sáng màn hình');
    return;
  }
  try {
    if (dailyWakeLock) {
      await dailyWakeLock.release();
      dailyWakeLock = null;
      setTextSafe('dailyWakeBtn', '🔅 Sáng màn');
    } else {
      dailyWakeLock = await navigator.wakeLock.request('screen');
      setTextSafe('dailyWakeBtn', '🔆 Đang sáng');
      showToast('🔆 Đã bật giữ sáng màn hình');
    }
  } catch (e) {}
}

function toggleDailySim() {
  const running = RoadRadarEngine.toggleSimulation(pt => {
    dailyCurrentSpeed = pt.speedKmh;
    dailyDistanceKm += 0.35;
    if (!dailyStartRoadName) dailyStartRoadName = pt.roadName;
    if (dailyCurrentSpeed > dailyMaxSpeed) dailyMaxSpeed = dailyCurrentSpeed;
    setTextSafe('dailySpeedNum', dailyCurrentSpeed);

    setTextSafe('dailyDistVal', dailyDistanceKm.toFixed(1) + ' km');
    setTextSafe('dailyMaxReachedVal', dailyMaxSpeed + ' km/h');

    currentVehicleLngLat = [pt.lon, pt.lat];
    if (typeof pt.heading === 'number') currentVehicleHeading = pt.heading;
    syncMapCameraToVehicle(false);

    if (navState.active) {
      updateTurnByTurnProgress(pt.lat, pt.lon, false);
    }

    const st = RoadRadarEngine.getState();
    if (st.maxSpeed > 0 && dailyCurrentSpeed > st.maxSpeed) {
      speakDailyVi(`Cảnh báo vượt tốc độ! Bạn đang chạy ${dailyCurrentSpeed}, vượt giới hạn ${st.maxSpeed} của đoạn đường này.`, true);
    } else if (st.upcomingSpeedLimit) {
      speakDailyVi(`Phía trước ${st.upcomingSpeedLimit.distMeters} mét vào khu dân cư, tốc độ tối đa giảm còn ${st.upcomingSpeedLimit.maxSpeed} ki lô mét trên giờ.`, true);
    } else if (st.nearestCamera) {
      speakDailyVi(`Phía trước ${st.nearestCamera.distMeters} mét có ${st.nearestCamera.name}. Giới hạn ${st.nearestCamera.limit} ki lô mét trên giờ.`, true);
    }
  });
  const btn = document.getElementById('dailySimBtn');
  if (btn) btn.textContent = running ? '⏹️ Dừng' : '🧪 Chạy thử';
  showToast(running ? '🧪 Mô phỏng QL1A (Ngoài đô thị 70km/h ➔ Vào khu dân cư 60km/h)...' : '⏹️ Đã dừng mô phỏng');
}

function renderRadarUI(st, cfg) {
  ['moto', 'car', 'truck'].forEach(id => {
    document.getElementById(`veh-${id}`)?.classList.toggle('active', cfg.vehicle === id);
  });

  setTextSafe('savedPinsCountBadge', String(RoadRadarEngine.getCustomPins().length));

  const vBtn = document.getElementById('dailyVoiceBtn');
  if (vBtn) vBtn.classList.toggle('on', cfg.voiceEnabled);

  const vp = RoadRadarEngine.getVehicleProfile();
  const peekTag = document.getElementById('peekVehZoneTag');
  if (peekTag) {
    peekTag.textContent = `${vp.icon} ${vp.name} · ${cfg.isUrban ? '🏙️ KDC' : '🛣️ Ngoài ĐT'}`;
  }

  setTextSafe('zoneToggleBtn', (cfg.isUrban ? '🏙️ Khu dân cư' : '🛣️ Ngoài đô thị') + (cfg.autoZone ? ' · Auto' : ''));
  setTextSafe('roadStructureChip', '🛤️ ' + st.roadStructureLabel);
  setTextSafe('dailySpeedRuleHint', st.sourceLabel);
  SmartMarqueeEngine.refreshAll();

  const signMaxBox = document.getElementById('signMaxBox');
  const signMaxVal = document.getElementById('signMaxVal');
  if (signMaxVal) {
    if (st.maxSpeed === 0 && st.roadType === 'motorway') {
      signMaxVal.textContent = 'CẤM';
      if (signMaxBox) signMaxBox.classList.add('is-ban');
    } else {
      signMaxVal.textContent = st.maxSpeed || '--';
      if (signMaxBox) signMaxBox.classList.remove('is-ban');
    }
  }

  const signMinBox = document.getElementById('signMinBox');
  if (signMinBox) { if (st.minSpeed > 0) {
    signMinBox.style.display = 'flex';
    setTextSafe('signMinVal', st.minSpeed);
  } else {
    signMinBox.style.display = 'none';
  } }

  const isOverSpeed = (st.maxSpeed === 0 && st.roadType === 'motorway') || (st.maxSpeed > 0 && dailyCurrentSpeed > (st.maxSpeed || 999));
  const cluster = document.getElementById('speedClusterBox');
  if (cluster) {
    cluster.classList.remove('state-warn', 'state-danger');
    if (isOverSpeed) {
      cluster.classList.add('state-danger');
    } else if (st.maxSpeed > 0 && dailyCurrentSpeed >= st.maxSpeed - vp.warnBufferKmh && dailyCurrentSpeed > 20) {
      cluster.classList.add('state-warn');
    } else if (st.minSpeed > 0 && dailyCurrentSpeed > 10 && dailyCurrentSpeed < st.minSpeed) {
      cluster.classList.add('state-warn');
    }
  }

  // Expanded Sheet 3-card status
  const camCard = document.getElementById('cameraAlertCard');
  if (st.nearestCamera) {
    camCard?.classList.add('is-cam-active');
    setTextSafe('camTitle', `Cách ${st.nearestCamera.distMeters}m (${st.nearestCamera.limit} km/h)`);
    setTextSafe('camSub', st.nearestCamera.name);
  } else {
    camCard?.classList.remove('is-cam-active');
    setTextSafe('camTitle', 'An toàn');
    setTextSafe('camSub', `Không cam ${cfg.alertDistMeters}m`);
  }

  const upCard = document.getElementById('upcomingSpeedCard');
  if (st.upcomingSpeedLimit) {
    upCard?.classList.add('is-upcoming-active');
    setTextSafe('upSpeedTitle', `Còn ${st.upcomingSpeedLimit.maxSpeed} km/h (${st.upcomingSpeedLimit.distMeters}m)`);
    setTextSafe('upSpeedSub', st.upcomingSpeedLimit.roadName);
  } else {
    upCard?.classList.remove('is-upcoming-active');
    setTextSafe('upSpeedTitle', 'Giữ nguyên');
    setTextSafe('upSpeedSub', 'Không giảm tốc');
  }

  const hazCard = document.getElementById('roadHazardCard');
  if (st.nearestHazard) {
    hazCard?.classList.add('is-upcoming-active');
    setTextSafe('hazardTitle', `Cách ${st.nearestHazard.distMeters}m`);
    setTextSafe('hazardSub', st.nearestHazard.title);
  } else {
    hazCard?.classList.remove('is-upcoming-active');
    setTextSafe('hazardTitle', 'Thông thoáng');
    setTextSafe('hazardSub', 'Không cua gấp/tàu');
  }

  // Top Floating Dynamic Alert Card (Progressive Disclosure in Forward Line of Sight)
  const hda = document.getElementById('dynamicAlertCard');
  const hdaBadge = document.getElementById('hdaBadge');

  if (hda) {
    hda.classList.remove('is-safe', 'is-amber', 'is-danger');
    if (isOverSpeed) {
      hda.classList.add('is-danger');
      setTextSafe('hdaIcon', '🚨');
      setTextSafe('hdaTitle', `VƯỢT TỐC ĐỘ! ${dailyCurrentSpeed} / ${st.maxSpeed} KM/H`);
      setTextSafe('hdaSub', `Giảm ga ngay · ${st.roadName}`);
      if (hdaBadge) { hdaBadge.style.display = 'grid'; hdaBadge.textContent = st.maxSpeed || '!'; }
    } else if (st.nearestCamera) {
      hda.classList.add('is-danger');
      setTextSafe('hdaIcon', st.nearestCamera.isUserPin ? '📌' : '📷');
      setTextSafe('hdaTitle', `CAMERA PHẠT NGUỘI CÁCH ${st.nearestCamera.distMeters}M`);
      setTextSafe('hdaSub', st.nearestCamera.name);
      if (hdaBadge) { hdaBadge.style.display = 'grid'; hdaBadge.textContent = st.nearestCamera.limit; }
    } else if (st.upcomingSpeedLimit) {
      hda.classList.add('is-amber');
      setTextSafe('hdaIcon', '⚠️');
      setTextSafe('hdaTitle', `GIẢM TỐC CÒN ${st.upcomingSpeedLimit.maxSpeed} KM/H (${st.upcomingSpeedLimit.distMeters}M)`);
      setTextSafe('hdaSub', st.upcomingSpeedLimit.roadName);
      if (hdaBadge) { hdaBadge.style.display = 'grid'; hdaBadge.textContent = st.upcomingSpeedLimit.maxSpeed; }
    } else if (st.nearestHazard) {
      hda.classList.add('is-amber');
      const hIco = { railway: '🚂', school: '🏫', curve: '↩️' };
      setTextSafe('hdaIcon', hIco[st.nearestHazard.kind] || '⚠️');
      setTextSafe('hdaTitle', `CHÚ Ý PHÍA TRƯỚC ${st.nearestHazard.distMeters}M`);
      setTextSafe('hdaSub', st.nearestHazard.title);
      if (hdaBadge) { hdaBadge.style.display = 'grid'; hdaBadge.textContent = '!'; }
    } else {
      hda.classList.add('is-safe');
      setTextSafe('hdaIcon', '🛡️');
      setTextSafe('hdaTitle', `An toàn · Không camera trong ${cfg.alertDistMeters}m`);
      setTextSafe('hdaSub', `🛣️ ${st.roadName} · ${st.roadStructureLabel}`);
      if (hdaBadge) { hdaBadge.style.display = 'none'; }
    }
    const hasPriority = hda.classList.contains('is-danger') || hda.classList.contains('is-amber');
    document.body.classList.toggle('has-priority-alert', hasPriority);
  }
  SmartMarqueeEngine.refreshAll();
}

function updateDailyTimerUI() {
  const sec = Math.floor((Date.now() - dailyStartTime) / 1000);
  const h = String(Math.floor(sec / 3600)).padStart(2, '0');
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  setTextSafe('dailyElapsedVal', `${h}:${m}:${s}`);
}

function computeBearingDeg(lat1, lon1, lat2, lon2) {
  const toRad = d => d * Math.PI / 180;
  const toDeg = r => r * 180 / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
            Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function handleRealGpsPosition(pos) {
  if (RoadRadarEngine.getConfig().simActive) return;
  const lat = pos.coords.latitude;
  const lon = pos.coords.longitude;
  const now = Date.now();
  const acc = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : 999;

  // 1. Distance & Haversine fallback velocity (for mobile Safari/WebView/Android when coords.speed is null)
  let dMeters = 0;
  let computedHeading = null;
  if (lastTrackPos && lastGpsFixTime > 0) {
    dMeters = calcDistMetersSimple(lastTrackPos.lat, lastTrackPos.lon, lat, lon);
    const dtSec = (now - lastGpsFixTime) / 1000;
    // Filter out GPS jitter when stationary (require >= 3.5m movement and reasonable accuracy)
    if (dMeters >= 3.5 && dMeters < 1500 && dtSec >= 0.6 && acc <= 65) {
      dailyDistanceKm += dMeters / 1000;
      const rawInstKmh = (dMeters / dtSec) * 3.6;
      if (rawInstKmh <= 180) {
        smoothedFallbackSpeed = smoothedFallbackSpeed > 0
          ? (smoothedFallbackSpeed * 0.45 + rawInstKmh * 0.55)
          : rawInstKmh;
      }
      computedHeading = computeBearingDeg(lastTrackPos.lat, lastTrackPos.lon, lat, lon);
    } else if (dtSec > 4.5 && dMeters < 2.5) {
      smoothedFallbackSpeed = 0;
    }
  }

  // Prefer hardware Doppler speed if valid (> 0), otherwise use Haversine displacement speed
  let speedKmh = 0;
  if (typeof pos.coords.speed === 'number' && !isNaN(pos.coords.speed) && pos.coords.speed > 0.25) {
    speedKmh = Math.round(pos.coords.speed * 3.6);
    smoothedFallbackSpeed = speedKmh;
  } else {
    speedKmh = Math.round(smoothedFallbackSpeed);
  }

  const heading = (typeof pos.coords.heading === 'number' && !isNaN(pos.coords.heading) && pos.coords.heading >= 0)
    ? pos.coords.heading
    : computedHeading;

  lastTrackPos = { lat, lon };
  lastGpsFixTime = now;

  dailyCurrentSpeed = speedKmh;
  if (speedKmh > dailyMaxSpeed) dailyMaxSpeed = speedKmh;

  setTextSafe('dailySpeedNum', speedKmh);
  setTextSafe('dailyDistVal', dailyDistanceKm.toFixed(1) + ' km');
  setTextSafe('dailyMaxReachedVal', dailyMaxSpeed + ' km/h');

  currentVehicleLngLat = [lon, lat];
  if (typeof heading === 'number' && !isNaN(heading)) {
    currentVehicleHeading = heading;
  }
  syncMapCameraToVehicle(false);

  if (navState.active) {
    updateTurnByTurnProgress(lat, lon, false);
  }

  RoadRadarEngine.onGpsUpdate({ lat, lon, speedKmh, heading }, speakDailyVi).then(() => {
    if (!dailyStartRoadName) {
      const rn = RoadRadarEngine.getState().roadName;
      if (rn && !rn.includes('Đang')) dailyStartRoadName = rn;
    }
    refreshMiniMapMarkers();
  });
}

function startDailyGps() {
  if (!('geolocation' in navigator)) {
    setTextSafe('hdaSub', '⚠️ Thiết bị không hỗ trợ GPS');
    return;
  }
  if (dailyGeoWatchId !== null) {
    try { navigator.geolocation.clearWatch(dailyGeoWatchId); } catch (e) {}
  }
  // Immediate initial position fix + continuous high-accuracy stream (matching index.html)
  navigator.geolocation.getCurrentPosition(
    handleRealGpsPosition,
    () => {},
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
  );
  dailyGeoWatchId = navigator.geolocation.watchPosition(
    handleRealGpsPosition,
    err => {
      const msg = err && err.code === 1
        ? '⚠️ Bạn đã từ chối quyền Vị trí (GPS) — Hãy bật lại trong cài đặt trình duyệt'
        : '🛰️ Đang dò tín hiệu vệ tinh GPS ngoài trời...';
      setTextSafe('hdaSub', msg);
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
  );
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => SmartMarqueeEngine.init());
} else {
  SmartMarqueeEngine.init();
}

window.addEventListener('DOMContentLoaded', () => {
  SmartMarqueeEngine.init();
  RoadRadarEngine.setConfig({ simActive: false });
  const cfg = RoadRadarEngine.getConfig();
  const _az = document.getElementById('autoZoneChk'); if (_az) _az.checked = cfg.autoZone !== false;
  const _cd = document.getElementById('camDistSelect'); if (_cd) _cd.value = String(cfg.alertDistMeters || 450);

  applyDailyThemeAndHud();
  initDailyMiniMap();

  RoadRadarEngine.subscribe(renderRadarUI);
  renderRadarUI(RoadRadarEngine.getState(), cfg);
  startDailyGps();
  setInterval(() => {
    updateDailyTimerUI();
    if (!RoadRadarEngine.getConfig().simActive && lastGpsFixTime > 0 && Date.now() - lastGpsFixTime > 10000 && dailyCurrentSpeed > 0) {
      dailyCurrentSpeed = 0;
      smoothedFallbackSpeed = 0;
      setTextSafe('dailySpeedNum', '0');
      setTextSafe('hdaSub', '🛰️ Tín hiệu GPS gián đoạn (Hầm / Cầu vượt)...');
    }
  }, 1000);

  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden && dailyWakeLock && 'wakeLock' in navigator) {
      try {
        dailyWakeLock = await navigator.wakeLock.request('screen');
        setTextSafe('dailyWakeBtn', '🔆 Đang sáng');
      } catch (e) {}
    }
  });
});

window.addEventListener('beforeunload', () => {
  if (window.RoadRadarEngine && RoadRadarEngine.getConfig().simActive) {
    RoadRadarEngine.toggleSimulation();
  }
});
