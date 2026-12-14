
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
   PHUOTNAV AI ULTRA — HIGH-PERFORMANCE APPLICATION ENGINE (60FPS ANDROID/IOS)
   ========================================================================== */

const IS_COARSE_POINTER = window.matchMedia('(pointer: coarse)').matches;
const IS_ANDROID = /Android/i.test(navigator.userAgent || '');

function isLowEndOrMobileGpu() {
  const mode = getUi().perfMode || 'auto';
  if (mode === 'lite') return true;
  if (mode === 'ultra') return false;
  return IS_ANDROID || IS_COARSE_POINTER;
}

/* ==========================================================================
   LAZY SHEETJS LOADER (ONLY LOADS WHEN USER CLICKS IMPORT/EXPORT EXCEL)
   ========================================================================== */
let xlsxLoadPromise = null;
function ensureXlsxLoaded() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (xlsxLoadPromise) return xlsxLoadPromise;
  showToast('⏳ Đang tải bộ xử lý Excel...');
  xlsxLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js';
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => {
      xlsxLoadPromise = null;
      reject(new Error('Không tải được thư viện Excel'));
    };
    document.head.appendChild(s);
  });
  return xlsxLoadPromise;
}

/* ==========================================================================
   CUSTOM GLASS SELECT ENGINE
   ========================================================================== */
const CustomSelectEngine = (() => {
  let activePopover = null;
  let activeTrigger = null;
  let focusedIndex = -1;

  function closeActive() {
    if (activePopover) {
      activePopover.classList.remove('is-open');
      const popToRemove = activePopover;
      setTimeout(() => popToRemove.remove(), 220);
      activePopover = null;
    }
    if (activeTrigger) {
      activeTrigger.setAttribute('aria-expanded', 'false');
      activeTrigger = null;
    }
    focusedIndex = -1;
  }

  function sync(selectId, containerId, opts = {}) {
    const sel = document.getElementById(selectId);
    const host = document.getElementById(containerId);
    if (!sel || !host) return;

    const options = Array.from(sel.options);
    const selectedOpt = options.find(o => o.selected) || options[0];
    const labelText = selectedOpt ? selectedOpt.textContent : (opts.placeholder || 'Chọn...');

    host.innerHTML = `
      <button type="button" class="custom-select-trigger ripple-host" aria-haspopup="listbox" aria-expanded="false">
        <span class="cs-label">${esc(labelText)}</span>
        <svg class="cs-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </button>
    `;

    const trigger = host.querySelector('.custom-select-trigger');
    trigger.addEventListener('click', e => {
      e.stopPropagation();
      if (activeTrigger === trigger) {
        closeActive();
        return;
      }
      openPopover(sel, trigger, opts);
    });
  }

  function openPopover(sel, trigger, opts = {}) {
    closeActive();
    activeTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');

    const options = Array.from(sel.options);
    const showSearch = opts.searchable || options.length >= 6;

    const pop = document.createElement('div');
    pop.className = 'custom-select-popover';
    pop.setAttribute('role', 'listbox');
    pop.innerHTML = `
      ${showSearch ? `<div class="cs-search-box"><input type="text" class="cs-search-input" placeholder="Tìm nhanh..."></div>` : ''}
      <div class="cs-options-list"></div>
    `;
    document.body.appendChild(pop);
    activePopover = pop;

    const listEl = pop.querySelector('.cs-options-list');
    const renderItems = (filterKw = '') => {
      const kw = filterKw.toLowerCase().trim();
      const filtered = options.filter(o => !kw || o.textContent.toLowerCase().includes(kw));
      listEl.innerHTML = filtered.length ? filtered.map(o => `
        <button type="button" class="cs-option ${o.value === sel.value ? 'is-selected' : ''}" data-val="${esc(o.value)}" role="option" aria-selected="${o.value === sel.value}">
          <span class="cs-opt-text">${esc(o.textContent)}</span>
          <span class="cs-check">✓</span>
        </button>
      `).join('') : `<div style="padding:12px; text-align:center; font-size:0.8rem; color:var(--text-muted);">Không tìm thấy mục phù hợp</div>`;

      listEl.querySelectorAll('.cs-option').forEach(btn => {
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          const newVal = btn.dataset.val;
          sel.value = newVal;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          const lbl = trigger.querySelector('.cs-label');
          const chosen = options.find(o => o.value === newVal);
          if (lbl && chosen) lbl.textContent = chosen.textContent;
          closeActive();
        });
      });
    };

    renderItems('');

    const rect = trigger.getBoundingClientRect();
    const popWidth = Math.max(rect.width, opts.minWidth || 210);
    pop.style.width = Math.min(popWidth, window.innerWidth - 20) + 'px';

    const popRect = pop.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 14;
    const spaceAbove = rect.top - 14;
    const openUp = spaceBelow < popRect.height && spaceAbove > spaceBelow;

    if (openUp) {
      pop.classList.add('open-up');
      pop.style.top = Math.max(10, rect.top - popRect.height - 8) + 'px';
    } else {
      pop.style.top = Math.min(window.innerHeight - popRect.height - 10, rect.bottom + 8) + 'px';
    }

    let leftPos = rect.left;
    if (leftPos + popRect.width > window.innerWidth - 10) {
      leftPos = window.innerWidth - popRect.width - 10;
    }
    pop.style.left = Math.max(10, leftPos) + 'px';

    requestAnimationFrame(() => pop.classList.add('is-open'));

    const searchInp = pop.querySelector('.cs-search-input');
    if (searchInp) {
      searchInp.addEventListener('input', () => renderItems(searchInp.value));
      searchInp.addEventListener('click', e => e.stopPropagation());
      setTimeout(() => searchInp.focus(), 40);
    }
  }

  document.addEventListener('click', e => {
    if (activePopover && !activePopover.contains(e.target) && (!activeTrigger || !activeTrigger.contains(e.target))) {
      closeActive();
    }
  });

  document.addEventListener('keydown', e => {
    if (!activePopover) return;
    if (e.key === 'Escape') { e.preventDefault(); closeActive(); return; }
    const items = Array.from(activePopover.querySelectorAll('.cs-option'));
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusedIndex = (focusedIndex + 1) % items.length;
      items.forEach((el, i) => el.classList.toggle('is-focused', i === focusedIndex));
      items[focusedIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusedIndex = (focusedIndex - 1 + items.length) % items.length;
      items.forEach((el, i) => el.classList.toggle('is-focused', i === focusedIndex));
      items[focusedIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && focusedIndex >= 0 && items[focusedIndex]) {
      e.preventDefault();
      items[focusedIndex].click();
    }
  });

  window.addEventListener('scroll', () => { if (activePopover) closeActive(); }, { passive: true, capture: true });
  window.addEventListener('resize', () => { if (activePopover) closeActive(); }, { passive: true });

  return { sync, closeActive };
})();

function syncAllCustomSelects() {
  CustomSelectEngine.sync('tripSelect', 'tripSelectCustom', { minWidth: 250 });
  CustomSelectEngine.sync('statusFilter', 'statusFilterCustom', { minWidth: 165 });
  CustomSelectEngine.sync('expCatInput', 'expCatInputCustom', { minWidth: 215 });
  CustomSelectEngine.sync('recStatus', 'recStatusCustom', { minWidth: 180 });
  CustomSelectEngine.sync('uiVoice', 'uiVoiceCustom', { minWidth: 240, searchable: true });
}

/* ==========================================================================
   ADAPTIVE AMBIENT CANVAS ENGINE (DPR=1 + 30FPS ON ANDROID, 60FPS DESKTOP)
   ========================================================================== */
const AmbientEngine = (() => {
  const canvas = document.getElementById('ambientCanvas');
  const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
  let w = 0, h = 0, dpr = 1;
  let pointer = { x: -999, y: -999, active: false };
  let particles = [];
  let speedLines = [];
  let burstParticles = [];
  let tick = 0;
  let rafId = null;
  let lastFrameTime = 0;

  function resize() {
    const mobileGpu = isLowEndOrMobileGpu();
    dpr = mobileGpu ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initEntities();
  }

  function initEntities() {
    const mobileGpu = isLowEndOrMobileGpu();
    const maxCount = mobileGpu ? 16 : 36;
    const count = Math.min(maxCount, Math.max(12, Math.floor((w * h) / (mobileGpu ? 32000 : 24000))));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.5 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      alpha: 0.25 + Math.random() * 0.35
    }));
    const lineCount = mobileGpu ? 18 : 34;
    speedLines = Array.from({ length: lineCount }, () => ({
      angle: Math.random() * Math.PI * 2,
      dist: 40 + Math.random() * Math.max(w, h) * 0.6,
      len: 26 + Math.random() * 65,
      speed: 7 + Math.random() * 14,
      alpha: 0.14 + Math.random() * 0.32
    }));
  }

  function celebrate(cx = w * 0.5, cy = h * 0.45) {
    if (userPrefs.motion === 'reduced') return;
    const colors = ['#2dd4bf', '#f5a000', '#38bdf8', '#10b981', '#f43f5e', '#a855f7'];
    const burstCount = isLowEndOrMobileGpu() ? 32 : 55;
    for (let i = 0; i < burstCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 8;
      burstParticles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.2,
        size: 3 + Math.random() * 4,
        color: colors[i % colors.length],
        alpha: 1,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.25
      });
    }
  }

  window.addEventListener('resize', resize, { passive: true });
  if (!IS_COARSE_POINTER) {
    window.addEventListener('pointermove', e => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { pointer.active = false; }, { passive: true });
  }

  function getPalette() {
    const theme = document.body.getAttribute('data-theme');
    return { isDark: theme === 'dark', isRpg: theme === 'rpg' };
  }

  function drawAuroraConstellation(pal) {
    const t = tick * 0.01;
    const c1 = pal.isRpg ? 'rgba(245, 158, 11, 0.22)' : (pal.isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(11, 122, 117, 0.13)');
    const c2 = pal.isRpg ? 'rgba(239, 68, 68, 0.16)' : (pal.isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(14, 165, 233, 0.11)');

    const blobs = [
      { x: w * (0.25 + 0.18 * Math.sin(t)), y: h * (0.18 + 0.1 * Math.cos(t * 0.8)), r: Math.max(w, h) * 0.5, col: c1 },
      { x: w * (0.78 + 0.16 * Math.cos(t * 0.7)), y: h * (0.38 + 0.14 * Math.sin(t * 1.1)), r: Math.max(w, h) * 0.46, col: c2 }
    ];

    blobs.forEach(b => {
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, b.col);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });

    const linkDistSq = 110 * 110;
    const mouseRadius = 165;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;

      let pointerBoost = 0;
      if (pointer.active) {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < mouseRadius && d > 1) {
          pointerBoost = 1 - d / mouseRadius;
          p.x += (dx / d) * pointerBoost * 0.6;
          p.y += (dy / d) * pointerBoost * 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.strokeStyle = pal.isDark ? `rgba(245, 160, 0, ${pointerBoost * 0.4})` : `rgba(11, 122, 117, ${pointerBoost * 0.32})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }

      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dx = p.x - p2.x;
        const dy = p.y - p2.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < linkDistSq) {
          const op = (1 - Math.sqrt(dSq) / 110) * (pal.isDark ? 0.2 : 0.14);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = pal.isDark ? `rgba(45, 212, 191, ${op})` : `rgba(11, 122, 117, ${op})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + pointerBoost * 2, 0, Math.PI * 2);
      ctx.fillStyle = pointerBoost > 0.2
        ? '#f5a000'
        : (pal.isDark ? `rgba(226, 232, 240, ${p.alpha})` : `rgba(11, 122, 117, ${p.alpha * 0.85})`);
      ctx.fill();
    }
  }

  function drawRadar(pal) {
    const cx = w * 0.5, cy = h * 0.36;
    const maxR = Math.max(w, h) * 0.6;
    ctx.strokeStyle = pal.isDark ? 'rgba(45, 212, 191, 0.11)' : 'rgba(11, 122, 117, 0.09)';
    ctx.lineWidth = 1;

    for (let r = 80; r < maxR; r += 95) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const sweepAngle = (tick * 0.025) % (Math.PI * 2);
    if (ctx.createConicGradient) {
      const grad = ctx.createConicGradient(sweepAngle, cx, cy);
      grad.addColorStop(0, pal.isDark ? 'rgba(45, 212, 191, 0.2)' : 'rgba(11, 122, 117, 0.14)');
      grad.addColorStop(0.14, 'transparent');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGrid(pal) {
    const step = 36;
    ctx.strokeStyle = pal.isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y <= h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  function drawSpeedHorizon(pal) {
    const cx = w * 0.5, horizonY = h * 0.42;
    const speedFactor = liveSpeedNum > 0 ? Math.min(2.6, 0.9 + liveSpeedNum / 35) : 1.1;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, h - horizonY);
    ctx.clip();

    ctx.strokeStyle = pal.isDark ? 'rgba(45, 212, 191, 0.15)' : 'rgba(11, 122, 117, 0.11)';
    ctx.lineWidth = 1.2;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 24, horizonY);
      ctx.lineTo(cx + i * 165, h);
      ctx.stroke();
    }

    const offset = (tick * 2.6 * speedFactor) % 44;
    for (let y = horizonY + offset; y < h; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    speedLines.forEach(sl => {
      sl.dist += sl.speed * speedFactor;
      if (sl.dist > Math.max(w, h) * 0.72) {
        sl.dist = 35 + Math.random() * 45;
        sl.angle = Math.random() * Math.PI * 2;
      }
      const cos = Math.cos(sl.angle);
      const sin = Math.sin(sl.angle);
      ctx.beginPath();
      ctx.moveTo(cx + cos * sl.dist, horizonY + sin * sl.dist);
      ctx.lineTo(cx + cos * (sl.dist + sl.len * 0.5), horizonY + sin * (sl.dist + sl.len * 0.5));
      ctx.strokeStyle = pal.isDark ? `rgba(245, 160, 0, ${sl.alpha})` : `rgba(11, 122, 117, ${sl.alpha * 0.85})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }

  function drawBursts() {
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const b = burstParticles[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.25;
      b.vx *= 0.98;
      b.rot += b.vRot;
      b.alpha -= 0.018;
      if (b.alpha <= 0) {
        burstParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.globalAlpha = b.alpha;
      ctx.fillStyle = b.color;
      ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.65);
      ctx.restore();
    }
  }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    if (document.hidden || userPrefs.motion === 'reduced') return;

    // Throttle to ~30fps on Android/Mobile GPU for rock-solid UI scrolling & zero thermal throttling
    const targetInterval = isLowEndOrMobileGpu() ? 32 : 16;
    if (now - lastFrameTime < targetInterval) return;
    lastFrameTime = now;

    const bgMode = getUi().bg || 'aurora';
    if (bgMode === 'plain' && !burstParticles.length) return;

    ctx.clearRect(0, 0, w, h);
    if (bgMode !== 'plain') {
      tick++;
      const pal = getPalette();
      const hasActiveLeg = currentTab === 'now' && getTrip().steps.some(s => s.trangThai === 'đang đi');
      if (hasActiveLeg) drawSpeedHorizon(pal);
      else if (bgMode === 'radar') drawRadar(pal);
      else if (bgMode === 'grid') drawGrid(pal);
      else drawAuroraConstellation(pal);
    }
    if (burstParticles.length) drawBursts();
  }

  function start() {
    resize();
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  return { start, celebrate, resize };
})();

/* ==========================================================================
   INTERACTIVE PHYSICS (RIPPLE + DESKTOP-ONLY POINTER FX + SHEET DRAG)
   ========================================================================== */
function initInteractivePhysics() {
  const aura = document.getElementById('cursorAura');
  const stackTip = document.getElementById('stackTooltip');

  // 1. Lightweight Ripple Delegation
  document.addEventListener('pointerdown', e => {
    if (userPrefs.motion === 'reduced') return;
    const host = e.target.closest('.ripple-host, .btn, .dcard, .tile, .option-tile, .custom-select-trigger');
    if (!host) return;
    host.classList.add('ripple-host');
    const rect = host.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const wave = document.createElement('span');
    wave.className = 'ripple-wave';
    wave.style.width = wave.style.height = size + 'px';
    wave.style.left = (e.clientX - rect.left - size / 2) + 'px';
    wave.style.top = (e.clientY - rect.top - size / 2) + 'px';
    host.appendChild(wave);
    wave.addEventListener('animationend', () => wave.remove(), { once: true });
  }, { passive: true });

  // 2. Desktop Mouse Effects (Completely bypassed on touch phones like Oppo Reno / iPhone)
  if (!IS_COARSE_POINTER) {
    let moveQueued = false;
    let lastEv = null;

    document.addEventListener('pointermove', e => {
      if (userPrefs.motion === 'reduced' || e.pointerType !== 'mouse') return;
      lastEv = e;
      if (moveQueued) return;
      moveQueued = true;

      requestAnimationFrame(() => {
        moveQueued = false;
        const ev = lastEv;
        if (!ev) return;

        if (aura) {
          aura.classList.add('visible');
          aura.style.transform = `translate3d(${ev.clientX}px, ${ev.clientY}px, 0)`;
          aura.classList.toggle('is-magnetic', !!ev.target.closest('.btn, .sos-btn, .ai-voice-pill, .hx-go, .mag-btn'));
          aura.classList.toggle('is-card', !!ev.target.closest('.card, .dcard, .tile, .tr-card'));
        }

        const spot = ev.target.closest('.card, .dcard, .tile, .money, .tr-card, .gauge, .act, .option-tile, .ai-feat-row');
        if (spot) {
          if (!spot.classList.contains('spotlight-card')) spot.classList.add('spotlight-card');
          const sr = spot.getBoundingClientRect();
          spot.style.setProperty('--mx', (ev.clientX - sr.left) + 'px');
          spot.style.setProperty('--my', (ev.clientY - sr.top) + 'px');
        }

        const card = ev.target.closest('.tilt-card');
        if (card) {
          if (!card.querySelector('.glare-sheen')) {
            const glare = document.createElement('div');
            glare.className = 'glare-sheen';
            card.appendChild(glare);
          }
          const r = card.getBoundingClientRect();
          const px = ((ev.clientX - r.left) / r.width) * 100;
          const py = ((ev.clientY - r.top) / r.height) * 100;
          const nx = (ev.clientX - r.left) / r.width - 0.5;
          const ny = (ev.clientY - r.top) / r.height - 0.5;
          card.style.setProperty('--gx', px.toFixed(1) + '%');
          card.style.setProperty('--gy', py.toFixed(1) + '%');
          card.style.transform = `perspective(920px) rotateX(${(-ny * 4.5).toFixed(2)}deg) rotateY(${(nx * 5.2).toFixed(2)}deg)`;
        }

        const seg = ev.target.closest('.stack i[data-tip]');
        if (seg && stackTip) {
          stackTip.textContent = seg.dataset.tip;
          stackTip.style.left = ev.clientX + 'px';
          stackTip.style.top = ev.clientY + 'px';
          stackTip.classList.add('show');
        } else if (stackTip) {
          stackTip.classList.remove('show');
        }
      });
    }, { passive: true });

    document.addEventListener('pointerout', e => {
      const card = e.target.closest('.tilt-card');
      if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
      if (e.target.closest('.stack') && stackTip) stackTip.classList.remove('show');
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      if (aura) aura.classList.remove('visible');
    }, { passive: true });
  }

  // 3. Swipe Down Handle to Dismiss Bottom Sheets
  document.querySelectorAll('.bottom-sheet').forEach(sheet => {
    const handleZone = sheet.querySelector('.sheet-handle-zone');
    if (!handleZone) return;
    let startY = 0, deltaY = 0, dragging = false;

    handleZone.addEventListener('pointerdown', e => {
      startY = e.clientY;
      deltaY = 0;
      dragging = true;
      sheet.style.transition = 'none';
      handleZone.setPointerCapture(e.pointerId);
    });

    handleZone.addEventListener('pointermove', e => {
      if (!dragging) return;
      deltaY = Math.max(0, e.clientY - startY);
      sheet.style.transform = `translate3d(0, ${deltaY}px, 0)`;
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = 'transform 0.28s var(--spring-bounce)';
      if (deltaY > 110) {
        const backdrop = sheet.closest('.sheet-backdrop');
        sheet.style.transform = 'translate3d(0, 100%, 0)';
        setTimeout(() => {
          sheet.style.transform = '';
          sheet.style.transition = '';
          if (backdrop) closeSheet(backdrop.id);
        }, 200);
      } else {
        sheet.style.transform = '';
        setTimeout(() => { sheet.style.transition = ''; }, 280);
      }
    };
    handleZone.addEventListener('pointerup', endDrag);
    handleZone.addEventListener('pointercancel', endDrag);
  });
}

/* ==========================================================================
   APP STATE & CORE HELPERS
   ========================================================================== */
let appState = { activeTripId: 'trip_dalat_2026', sosContacts: [], activeAlarms: [], trips: {} };
let userPrefs = {
  theme: 'light', hand: 'right', scale: 'normal', motion: 'full',
  ui: { ...UI_DEF },
  ai: {
    voiceCopilot: true, dualWeather: true, passSafety: true, speedGuard: true,
    fatigueGuard: true, goldenHour: true, fuelRange: true, checkoutGuard: true,
    dwellWatchdog: true, nightThemeAuto: false
  }
};

let currentTab = 'dash';
let selectedDay = 'ALL';
let selectedCat = 'ALL';
let liveSpeedNum = 0;
let liveSpeedKmh = '0 km/h';
let currentCoords = null;
let lastWeatherCheckCoords = null;
let localWeather = { temp: null, code: 0, icon: '📍', label: 'Đang đo GPS...', severe: false, place: 'Vị trí của bạn' };
let destWeather = { temp: null, code: 0, icon: '🌤️', label: 'Đang cập nhật...', severe: false, place: 'Đà Lạt' };
let lastSpokenAlert = '';
let lastSpokenTime = 0;
let alarmStepObj = null;
let selectedAlarmOffsetMin = 0;
let wakeLockSentinel = null;
let geoWatchId = null;

function getUi() { return userPrefs.ui || (userPrefs.ui = { ...UI_DEF }); }
function savePrefs() { localStorage.setItem(KEY_PREFS, JSON.stringify(userPrefs)); }
function lum(hex) {
  const c = String(hex || '').replace('#', '');
  if (c.length !== 6) return 0.5;
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function T(str) { return String(str || '').split('=>')[0].trim(); }
function dmy(dayStr) {
  const p = String(dayStr || '').split('/');
  if (p.length >= 2) return `${p[1].padStart(2, '0')}/${p[0].padStart(2, '0')}`;
  return dayStr || '';
}
function daysUntil(dayStr) {
  const p = String(dayStr || '').split('/');
  if (p.length < 3) return 0;
  const target = new Date(+p[2], +p[0] - 1, +p[1]);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((target - now) / 86400000));
}

function switchTab(tabKey) {
  const order = ['dash', 'now', 'plan', 'more'];
  const oldIdx = order.indexOf(currentTab);
  const newIdx = order.indexOf(tabKey);
  if (newIdx < 0) return;

  currentTab = tabKey;
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.remove('active', 'enter-left', 'enter-right');
  });
  const targetView = document.getElementById(`view-${tabKey}`);
  if (targetView) {
    targetView.classList.add('active', newIdx >= oldIdx ? 'enter-right' : 'enter-left');
  }

  document.querySelectorAll('#mainTabBar .tab-item').forEach(btn => {
    const isAct = btn.id === `tab-${tabKey}`;
    btn.classList.toggle('active', isAct);
    if (isAct) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  const pill = document.getElementById('tabSlidingPill');
  if (pill) pill.style.transform = `translate3d(${newIdx * 100}%, 0, 0)`;

  renderThumbBar();
  if (tabKey === 'now') renderFocusTab();
  if (tabKey === 'plan') renderPlanTab();
  if (tabKey === 'dash') renderDashboardTab();
  if (tabKey === 'more') renderMoreTab();
}

function jumpToActiveInPlan() {
  const trip = getTrip();
  const active = trip.steps.find(s => s.trangThai === 'đang đi') || trip.steps.find(s => s.trangThai === 'chưa đi');
  selectedDay = 'ALL';
  selectedCat = 'ALL';
  switchTab('plan');
  if (active) {
    setTimeout(() => {
      const el = document.getElementById(`step_${active.id}`);
      if (el) {
        el.classList.add('open');
        const y = el.getBoundingClientRect().top + window.scrollY - 235;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }, 100);
  }
}

function startJourneyFlow() {
  const trip = getTrip();
  const active = trip.steps.find(s => s.trangThai === 'đang đi');
  if (active) { switchTab('now'); return; }
  const next = trip.steps.find(s => s.trangThai === 'chưa đi');
  if (!next) { showToast('🏆 Tất cả các chặng đã hoàn thành!'); return; }
  document.getElementById('promptBody').innerHTML = `
    <div class="address-box">
      <div style="font-weight:800; font-size:1rem; color:var(--accent);">${esc(next.diemDen)}</div>
      <div style="font-size:0.82rem; margin-top:4px;">📍 ${esc(next.diaChi || 'Theo lộ trình')}</div>
      <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">🕒 Dự kiến khởi hành: <b>${esc(T(next.timeDi) || 'Ngay bây giờ')}</b></div>
    </div>
  `;
  const pSheet = document.getElementById('promptSheet');
  if (pSheet) {
    const h3 = pSheet.querySelector('.sheet-header h3');
    if (h3) h3.textContent = '🚀 Xác nhận chặng tiếp theo';
    const fRow = pSheet.querySelector('.row-2.thumb-row');
    if (fRow) fRow.style.display = '';
    pSheet.setAttribute('data-step-id', next.id);
  }
  openSheet('promptSheet');
}

function confirmStart() {
  const id = document.getElementById('promptSheet').getAttribute('data-step-id');
  closeSheet('promptSheet');
  if (id) activateStepById(id);
}

function declineStart() { closeSheet('promptSheet'); }

function activateStepById(stepId) {
  const trip = getTrip();
  const target = trip.steps.find(s => s.id === stepId);
  if (!target) return;
  trip.steps.forEach(s => { if (s.trangThai === 'đang đi') s.trangThai = 'chưa đi'; });
  target.trangThai = 'đang đi';
  target.startedAt = Date.now();
  syncDestinationWeatherForStep(target);
  saveState();
  switchTab('now');
  renderAll();
  speakVietnamese(`Bắt đầu hành trình tới ${target.diemDen}. Chúc bạn lái xe an toàn!`, true);
  showToast(`🚀 Đang đi: ${target.diemDen}`);
}

async function toggleWakeLock() {
  if (!('wakeLock' in navigator)) {
    showToast('⚠️ Trình duyệt không hỗ trợ giữ sáng màn hình');
    return;
  }
  try {
    if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
      showToast('🔅 Đã tắt giữ sáng màn hình');
    } else {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
        if (currentTab === 'now') renderFocusTab();
      });
      showToast('🔆 Đã bật giữ sáng màn hình khi lái xe');
    }
    renderFocusTab();
  } catch (e) {
    showToast('⚠️ Không thể bật giữ sáng lúc này');
  }
}

/* ==========================================================================
   INIT APP & DATA MIGRATION
   ========================================================================== */
function loadMigratedJson(keys) {
  for (const k of keys) {
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) { }
  }
  return null;
}

function initApp() {
  const p = loadMigratedJson(LEGACY_PREFS_KEYS);
  if (p) {
    userPrefs = {
      ...userPrefs,
      ...p,
      ui: { ...UI_DEF, ...(p.ui || {}) },
      ai: { ...userPrefs.ai, ...(p.ai || {}) }
    };
    savePrefs();
  }

  const hr = new Date().getHours();
  if (userPrefs.ai.nightThemeAuto && (hr >= 19 || hr < 5) && userPrefs.theme === 'light') {
    userPrefs.theme = 'dark';
  }
  applyPrefs();

  const mergedTrips = {};
  let foundActiveTripId = null;
  let mergedSos = [];
  let mergedAlarms = [];

  [...LEGACY_STATE_KEYS].reverse().forEach(k => {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s && s.trips && typeof s.trips === 'object') {
        Object.entries(s.trips).forEach(([tid, tObj]) => {
          if (tObj && Array.isArray(tObj.steps)) mergedTrips[tid] = tObj;
        });
        if (s.activeTripId && mergedTrips[s.activeTripId]) foundActiveTripId = s.activeTripId;
        if (Array.isArray(s.sosContacts) && s.sosContacts.length) mergedSos = s.sosContacts;
        if (Array.isArray(s.activeAlarms) && s.activeAlarms.length) mergedAlarms = s.activeAlarms;
      }
    } catch (e) { }
  });

  if (Object.keys(mergedTrips).length > 0) {
    appState.trips = mergedTrips;
    appState.activeTripId = (foundActiveTripId && mergedTrips[foundActiveTripId])
      ? foundActiveTripId
      : Object.keys(mergedTrips)[0];
    appState.sosContacts = mergedSos;
    appState.activeAlarms = mergedAlarms;

    const defTrip = appState.trips['trip_dalat_2026'];
    if (defTrip && Array.isArray(defTrip.steps) && defTrip.steps.length === 6 && defTrip.steps[0]?.id === 'dl_1' && defTrip.steps.every(s => s.trangThai === 'chưa đi')) {
      defTrip.steps = JSON.parse(JSON.stringify(DEFAULT_DALAT_STEPS));
    }
    saveState();
  }

  if (!Array.isArray(appState.sosContacts)) appState.sosContacts = [];
  if (!Array.isArray(appState.activeAlarms)) appState.activeAlarms = [];

  if (Object.keys(appState.trips).length === 0) {
    appState = {
      activeTripId: 'trip_dalat_2026',
      sosContacts: [],
      activeAlarms: [],
      trips: {
        'trip_dalat_2026': {
          id: 'trip_dalat_2026',
          name: 'Plan detail in Đà Lạt (26/12 - 30/12)',
          groupSize: 2,
          expenses: [],
          packlist: JSON.parse(JSON.stringify(DEFAULT_PACKLIST)),
          steps: JSON.parse(JSON.stringify(DEFAULT_DALAT_STEPS))
        }
      }
    };
    saveState();
  }

  AmbientEngine.start();
  initInteractivePhysics();
  initIconClickAnimations();
  SmartMarqueeEngine.init();
  renderSosContacts();
  renderAll();
  if (window.RoadRadarEngine) {
    RoadRadarEngine.subscribe(() => {
      if (currentTab === 'now') updateCockpitRadarWidget();
    });
  }
  startLiveTelemetry();
  const initTrip = getTrip();
  const initStep = initTrip && initTrip.steps
    ? (initTrip.steps.find(s => s.trangThai === 'đang đi') || initTrip.steps.find(s => s.trangThai === 'chưa đi') || initTrip.steps[0])
    : null;
  if (initStep) {
    syncDestinationWeatherForStep(initStep);
  } else {
    fetchDestWeather(11.9404, 108.4583, 'Đà Lạt');
  }

  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden) {
      if (currentTab === 'now') updateLegTimer();
      checkInAppAlarms();
      if (wakeLockSentinel && 'wakeLock' in navigator) {
        try { wakeLockSentinel = await navigator.wakeLock.request('screen'); } catch (e) {}
      }
    }
  });

  setInterval(() => {
    if (document.hidden) return;
    if (currentTab === 'now') updateLegTimer();
    checkInAppAlarms();
  }, 1000);
}

function initIconClickAnimations() {
  document.addEventListener('click', e => {
    if (userPrefs.motion === 'reduced') return;
    const container = e.target.closest('button, .btn, .hx-go, .tile, .tr-card, .act, .tab-item, .hud-chip, .day-chip, .cat-pill, .segnav button, .sos-btn, .ai-voice-pill, .option-tile');
    if (!container) return;
    const iconEl = container.querySelector('.tile-ico, .tr-ico, .tab-ico, em, svg, .ai-eq-bars');
    if (iconEl) {
      iconEl.classList.remove('icon-clicked-anim');
      void iconEl.offsetWidth;
      iconEl.classList.add('icon-clicked-anim');
      iconEl.addEventListener('animationend', () => iconEl.classList.remove('icon-clicked-anim'), { once: true });
    }
  }, { passive: true });
}

function saveState() {
  try {
    localStorage.setItem(KEY_STATE, JSON.stringify(appState));
  } catch (e) {
    if (Array.isArray(appState.activeAlarms) && appState.activeAlarms.length > 25) {
      appState.activeAlarms = appState.activeAlarms.slice(-25);
    }
    try { localStorage.setItem(KEY_STATE, JSON.stringify(appState)); } catch (_) {}
  }
}
function getTrip() {
  const t = appState.trips[appState.activeTripId] || Object.values(appState.trips)[0];
  if (!t.expenses) t.expenses = [];
  if (!t.packlist) t.packlist = JSON.parse(JSON.stringify(DEFAULT_PACKLIST));
  if (!t.groupSize) t.groupSize = 2;
  return t;
}

/* ==========================================================================
   VOICE TTS COPILOT
   ========================================================================== */
let ttsWatchdogTimer = null;
function speakVietnamese(text, force = false) {
  if (!userPrefs.ai.voiceCopilot && !force) return;
  if (!('speechSynthesis' in window)) return;
  const now = Date.now();
  if (!force && text === lastSpokenAlert && now - lastSpokenTime < 45000) return;

  try {
    const u = getUi();
    clearTimeout(ttsWatchdogTimer);
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'vi-VN';
    utter.rate = u.rate || 1.02;
    utter.pitch = u.pitch || 1.0;
    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find(v => v.voiceURI === u.voice) || voices.find(v => v.lang.includes('vi'));
    if (viVoice) utter.voice = viVoice;
    utter.onend = utter.onerror = () => clearTimeout(ttsWatchdogTimer);
    ttsWatchdogTimer = setTimeout(() => {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }, 9000);
    window.speechSynthesis.speak(utter);
    lastSpokenAlert = text;
    lastSpokenTime = now;
  } catch (e) { }
}

function toggleVoiceAI() {
  userPrefs.ai.voiceCopilot = !userPrefs.ai.voiceCopilot;
  savePrefs();
  applyPrefs();
  if (userPrefs.ai.voiceCopilot) {
    speakVietnamese('Đã bật trợ lý giọng nói Phượt Nav A I.', true);
    showToast('🔊 Đã bật giọng đọc AI');
  } else {
    window.speechSynthesis?.cancel();
    showToast('🔇 Đã tắt giọng đọc AI');
  }
  renderMoreTab();
}

function testVoiceAnnouncement() {
  const msg = buildWeatherTransitionAlert() || 'Trợ lý A I Phượt Nav đang hoạt động. Chúc bạn thượng lộ bình an!';
  speakVietnamese(msg, true);
  showToast('🔊 Đang đọc thử cảnh báo AI...');
}

/* ==========================================================================
   DUAL WEATHER RADAR
   ========================================================================== */
function weatherCodeToVi(code) {
  if (code >= 95) return { icon: '⛈️', label: 'Dông bão', severe: true };
  if (code >= 61) return { icon: '🌧️', label: 'Có mưa', severe: true };
  if (code >= 51) return { icon: '🌦️', label: 'Mưa phùn', severe: true };
  if (code >= 45) return { icon: '🌫️', label: 'Sương mù', severe: true };
  if (code >= 2) return { icon: '⛅', label: 'Nhiều mây', severe: false };
  return { icon: '☀️', label: 'Trời quang', severe: false };
}

async function fetchLocalWeather(lat, lon) {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
    const data = await res.json();
    if (data && data.current) {
      const temp = Math.round(data.current.temperature_2m);
      const code = data.current.weather_code;
      const info = weatherCodeToVi(code);
      localWeather = { temp, code, icon: info.icon, label: info.label, severe: info.severe, place: 'Vị trí GPS của bạn' };
      evaluateWeatherTransition(true);
      if (currentTab === 'now') renderFocusTab();
    }
  } catch (e) { }
}

async function fetchDestWeather(lat, lon, placeName) {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
    const data = await res.json();
    if (data && data.current) {
      const temp = Math.round(data.current.temperature_2m);
      const code = data.current.weather_code;
      const info = weatherCodeToVi(code);
      destWeather = { temp, code, icon: info.icon, label: info.label, severe: info.severe, place: placeName };
      evaluateWeatherTransition(false);
      if (currentTab === 'now') renderFocusTab();
    }
  } catch (e) { }
}

const DEST_GEO_CACHE_KEY = 'phuotnav_dest_geo_cache_v1';
let lastSyncedStepSignature = '';

function extractCoordsFromStep(step) {
  if (!step) return null;
  if (typeof step.lat === 'number' && typeof step.lon === 'number') {
    return { lat: step.lat, lon: step.lon };
  }
  const link = (step.mapLink || '').trim();
  if (link) {
    const mAt = link.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (mAt) return { lat: parseFloat(mAt[1]), lon: parseFloat(mAt[2]) };
    const mQ = link.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (mQ) return { lat: parseFloat(mQ[1]), lon: parseFloat(mQ[2]) };
  }
  return null;
}

async function syncDestinationWeatherForStep(step) {
  if (!step) return;
  const sig = `${step.id || ''}|${step.diemDen || ''}|${step.diaChi || ''}|${step.mapLink || ''}`;
  lastSyncedStepSignature = sig;

  const shortPlace = (step.diemDen || 'Điểm đến').trim();
  destWeather.place = shortPlace;

  // 1. Direct coordinates from step or mapLink
  const direct = extractCoordsFromStep(step);
  if (direct) {
    fetchDestWeather(direct.lat, direct.lon, shortPlace);
    return;
  }

  // 2. Fast keyword match for common Vietnam stops (always preserving step.diemDen label)
  const fullTxt = `${step.diemDen || ''} ${step.diaChi || ''}`.toLowerCase();
  if (fullTxt.includes('đà lạt') || fullTxt.includes('xuân trường') || fullTxt.includes('cầu đất') || fullTxt.includes('lâm viên')) {
    fetchDestWeather(11.9404, 108.4583, shortPlace);
    return;
  } else if (fullTxt.includes('bảo lộc') || fullTxt.includes('bảo lâm')) {
    fetchDestWeather(11.5480, 107.8077, shortPlace);
    return;
  } else if (fullTxt.includes('đạ tẻh')) {
    fetchDestWeather(11.5645, 107.5262, shortPlace);
    return;
  } else if (fullTxt.includes('la ngà') || fullTxt.includes('đồng nai')) {
    fetchDestWeather(11.1636, 107.2564, shortPlace);
    return;
  } else if (fullTxt.includes('ninh sơn') || fullTxt.includes('ninh thuận') || fullTxt.includes('cà ná') || fullTxt.includes('phước dinh')) {
    fetchDestWeather(11.5643, 108.9886, shortPlace);
    return;
  } else if (fullTxt.includes('mũi né') || fullTxt.includes('bàu trắng') || fullTxt.includes('hòa thắng') || fullTxt.includes('hàm kiệm')) {
    fetchDestWeather(10.9332, 108.2872, shortPlace);
    return;
  } else if (fullTxt.includes('hồ chí minh') || fullTxt.includes('tân đông hiệp') || fullTxt.includes('dĩ an')) {
    fetchDestWeather(10.8967, 106.7568, shortPlace);
    return;
  } else if (fullTxt.includes('tiền giang') || fullTxt.includes('mỹ tho') || fullTxt.includes('tân hương') || fullTxt.includes('châu thành') || fullTxt.includes('đồng tháp')) {
    fetchDestWeather(10.4608, 106.3507, shortPlace);
    return;
  } else if (fullTxt.includes('cần thơ')) {
    fetchDestWeather(10.0452, 105.7469, shortPlace);
    return;
  } else if (fullTxt.includes('vũng tàu') || fullTxt.includes('bà rịa')) {
    fetchDestWeather(10.3460, 107.0843, shortPlace);
    return;
  } else if (fullTxt.includes('nha trang') || fullTxt.includes('khánh hòa')) {
    fetchDestWeather(12.2388, 109.1967, shortPlace);
    return;
  }

  // 3. Cached or live OpenStreetMap Geocoding (Photon -> Nominatim) with 7s timeout
  const query = `${step.diemDen || ''} ${step.diaChi || ''}`.trim();
  if (!query) return;

  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(DEST_GEO_CACHE_KEY) || '{}'); } catch (e) {}
  if (cache[query]) {
    fetchDestWeather(cache[query].lat, cache[query].lon, shortPlace);
    return;
  }

  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 7000);
    const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1`, { signal: ctrl.signal });
    clearTimeout(tid);
    if (res.ok) {
      const data = await res.json();
      if (data && data.features && data.features.length > 0) {
        const [lon, lat] = data.features[0].geometry.coordinates;
        cache[query] = { lat, lon };
        try { localStorage.setItem(DEST_GEO_CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
        if (lastSyncedStepSignature === sig) {
          fetchDestWeather(lat, lon, shortPlace);
        }
        return;
      }
    }
  } catch (e) {}

  try {
    const ctrl2 = new AbortController();
    const tid2 = setTimeout(() => ctrl2.abort(), 7000);
    const res2 = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=vn&limit=1&q=${encodeURIComponent(query)}`, { signal: ctrl2.signal });
    clearTimeout(tid2);
    if (res2.ok) {
      const arr = await res2.json();
      if (arr && arr.length > 0) {
        const lat = parseFloat(arr[0].lat);
        const lon = parseFloat(arr[0].lon);
        cache[query] = { lat, lon };
        try { localStorage.setItem(DEST_GEO_CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
        if (lastSyncedStepSignature === sig) {
          fetchDestWeather(lat, lon, shortPlace);
        }
      }
    }
  } catch (e) {}
}

function buildWeatherTransitionAlert() {
  if (localWeather.temp === null || destWeather.temp === null) return '';
  const diff = destWeather.temp - localWeather.temp;
  const alerts = [];
  if (diff <= -5) {
    alerts.push(`Cảnh báo thời tiết: Khu vực sắp tới tại ${destWeather.place} giảm mạnh còn ${destWeather.temp} độ C, lạnh hơn vị trí hiện tại ${Math.abs(diff)} độ. Hãy mặc thêm áo ấm!`);
  } else if (diff >= 6) {
    alerts.push(`Lưu ý thời tiết: Sắp tiến vào vùng nắng nóng ${destWeather.place} khoảng ${destWeather.temp} độ C, cao hơn hiện tại ${diff} độ. Nhớ uống đủ nước!`);
  }
  if (destWeather.severe) {
    alerts.push(`Cảnh báo thời tiết xấu phía trước tại ${destWeather.place}: ${destWeather.label}. Hãy giảm tốc độ và bật đèn sương mù!`);
  }
  return alerts.join(' ');
}

let lastSpokenWeatherSig = '';
function evaluateWeatherTransition(shouldSpeak) {
  if (!userPrefs.ai.dualWeather) return;
  const alertMsg = buildWeatherTransitionAlert();
  if (!alertMsg) return;
  const sig = `${destWeather.place}|${alertMsg}`;
  if (shouldSpeak || (currentTab === 'now' && sig !== lastSpokenWeatherSig)) {
    lastSpokenWeatherSig = sig;
    speakVietnamese(alertMsg, false);
  }
}

/* ==========================================================================
   NATIVE ALARM ENGINE (ANDROID & IOS)
   ========================================================================== */
function alarmDateKey(step, shift) {
  const p = (step.day || '').split('/');
  const d = new Date(+p[2], +p[0] - 1, +p[1] + (shift || 0));
  return isNaN(d) ? '' : d.toDateString();
}

function openAlarmSheet(stepId) {
  const step = getTrip().steps.find(s => s.id === stepId);
  if (!step) return;
  alarmStepObj = step;
  selectedAlarmOffsetMin = 0;
  document.getElementById('customAlarmOffset').value = 0;
  document.querySelectorAll('#alarmOffsetTiles .option-tile').forEach(el => {
    el.classList.toggle('selected', Number(el.dataset.min) === 0);
  });

  const rawTime = (step.timeDi || '06:00').split('=>')[0].trim();
  document.getElementById('alarmTargetInfo').innerHTML = `
    <div style="font-weight:800; color:var(--accent);">${esc(step.diemDen)}</div>
    <div style="font-size:0.8rem; margin-top:3px;">📅 Ngày: <b>${esc(step.day)}</b> • 🕒 Giờ lịch trình: <b>${esc(rawTime)}</b></div>
  `;
  updateAlarmPreview();
  openSheet('alarmSheet');
}

function selectAlarmOffset(min) {
  selectedAlarmOffsetMin = min;
  document.getElementById('customAlarmOffset').value = min;
  document.querySelectorAll('#alarmOffsetTiles .option-tile').forEach(el => {
    el.classList.toggle('selected', Number(el.dataset.min) === min);
  });
  updateAlarmPreview();
}

function computeAlarmTime(step, offsetMin) {
  const rawTime = (step.timeDi || '06:00').split('=>')[0].trim();
  const m = rawTime.match(/(\d{1,2}):(\d{2})/);
  let h = m ? parseInt(m[1], 10) : 6;
  let min = m ? parseInt(m[2], 10) : 0;

  let totalMin = h * 60 + min - offsetMin;
  let dayShift = 0;
  while (totalMin < 0) { totalMin += 1440; dayShift -= 1; }
  const outH = Math.floor(totalMin / 60) % 24;
  const outM = totalMin % 60;
  return { hour: outH, minute: outM, dayShift, formatted: `${String(outH).padStart(2, '0')}:${String(outM).padStart(2, '0')}` };
}

function updateAlarmPreview() {
  if (!alarmStepObj) return;
  const offset = Math.max(0, parseInt(document.getElementById('customAlarmOffset').value, 10) || 0);
  selectedAlarmOffsetMin = offset;
  const res = computeAlarmTime(alarmStepObj, offset);
  document.getElementById('alarmPreviewBox').innerHTML = `
    🔔 Báo thức sẽ reo lúc: <span style="font-family:var(--font-mono); font-size:1.15rem;">${res.formatted}</span>
    ${offset > 0 ? `(Sớm hơn ${offset} phút)` : '(Đúng giờ khởi hành)'}
    ${res.dayShift < 0 ? '<br><span style="font-size:0.75rem; color:var(--warning);">⚠️ Rơi vào đêm hôm trước</span>' : ''}
  `;
}

function executeNativeAlarm() {
  if (!alarmStepObj) return;
  const offset = Math.max(0, parseInt(document.getElementById('customAlarmOffset').value, 10) || 0);
  const res = computeAlarmTime(alarmStepObj, offset);
  const label = `PhuotNav: ${alarmStepObj.diemDen}`;
  const stepSnapshot = alarmStepObj;

  appState.activeAlarms.push({
    id: 'alm_' + Date.now(),
    stepId: stepSnapshot.id,
    timeStr: res.formatted,
    dateStr: alarmDateKey(stepSnapshot, res.dayShift),
    title: stepSnapshot.diemDen,
    triggered: false
  });
  saveState();

  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);

  if (isAndroid) {
    const intentUrl = `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${res.hour};i.android.intent.extra.alarm.MINUTES=${res.minute};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent(label)};B.android.intent.extra.alarm.SKIP_UI=false;end`;
    const a = document.createElement('a');
    a.href = intentUrl;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Fallback: Nếu trình duyệt/ColorOS chặn Intent SET_ALARM sau 900ms, tự động tải lịch nhắc .ics 1 chạm
    setTimeout(() => {
      if (!document.hidden) {
        downloadIosAlarmIcs(stepSnapshot, res.hour, res.minute, res.dayShift, label);
        showToast(`⏰ Đã lưu báo thức ${res.formatted} (Mở tệp .ics vừa tải để đồng bộ Lịch/Chuông)`);
      }
    }, 900);
  } else {
    downloadIosAlarmIcs(stepSnapshot, res.hour, res.minute, res.dayShift, label);
    showToast(`⏰ Đã tạo nhắc báo thức ${res.formatted}!`);
  }

  speakVietnamese(`Đã đặt báo thức lúc ${res.hour} giờ ${res.minute} phút cho chặng ${stepSnapshot.diemDen}.`, true);
  closeSheet('alarmSheet');
  renderPlanTab();
}

function downloadIosAlarmIcs(step, hour, minute, dayShift, title) {
  const parts = (step.day || '12/26/2026').split('/');
  const dt = new Date(parseInt(parts[2] || 2026, 10), parseInt(parts[0] || 12, 10) - 1, parseInt(parts[1] || 26, 10) + dayShift, hour, minute, 0);
  const pad = n => String(n).padStart(2, '0');
  const fmtIcs = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const startStr = fmtIcs(dt);
  const endStr = fmtIcs(new Date(dt.getTime() + 15 * 60000));

  const icsContent = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PhuotNav AI Ultra//VI', 'BEGIN:VEVENT',
    `UID:${Date.now()}@phuotnav.app`, `DTSTAMP:${startStr}`, `DTSTART:${startStr}`, `DTEND:${endStr}`,
    `SUMMARY:${title}`, `DESCRIPTION:Khoi hanh di ${step.diemDen} - ${step.diaChi || ''}`,
    'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:AUDIO', 'DESCRIPTION:Bao thuc lich trinh PhuotNav',
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `BaoThuc_${pad(hour)}h${pad(minute)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function checkInAppAlarms() {
  if (!appState.activeAlarms || !appState.activeAlarms.length) return;
  const now = new Date();
  const curHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  appState.activeAlarms.forEach(a => {
    if (!a.triggered && a.timeStr === curHM && (!a.dateStr || a.dateStr === new Date().toDateString())) {
      a.triggered = true;
      saveState();
      playAlarmChime();
      speakVietnamese(`Báo thức lịch trình! Đã đến ${a.timeStr}, chuẩn bị khởi hành đi ${a.title}.`, true);
      showToast(`⏰ BÁO THỨC ${a.timeStr}: ${a.title}`);
    }
  });
}

function playAlarmChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.35);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.36);
    });
  } catch (e) { }
}

/* ==========================================================================
   CONTEXTUAL AI INSIGHTS & LIVE TELEMETRY
   ========================================================================== */
function generateStepAIInsights(step, allSteps) {
  const insights = [];
  const txt = `${step.diemDen} ${step.diaChi} ${step.mucDich} ${step.note || ''}`.toLowerCase();
  const tStart = (step.timeDi || '').split('=>')[0].trim();
  const hour = parseInt((tStart.split(':')[0] || '12'), 10);

  if (userPrefs.ai.passSafety) {
    if (txt.includes('bảo lâm') || txt.includes('bảo lộc') || txt.includes('đạ tẻh')) {
      insights.push('⛰️ <b>AI Địa hình:</b> Cung đường leo đèo lên cao nguyên, nhiều khúc cua tay áo & sương mù. Giữ đều ga, không lấn làn.');
    } else if (txt.includes('ngoạn mục') || txt.includes('ninh sơn')) {
      insights.push('⛰️ <b>AI Đổ đèo Ngoạn Mục:</b> Dốc dài liên tục! Bắt buộc chạy số thấp (số 2-3) để hãm động cơ, tuyệt đối không rà phanh liên tục tránh cháy bố thắng.');
    } else if (txt.includes('bàu trắng') || txt.includes('ven biển') || txt.includes('hòa thắng')) {
      insights.push('💨 <b>AI Gió ngang & Nắng gắt:</b> Cung đường ven biển trống trải có gió tạt ngang mạnh, giảm tốc dưới 60 km/h và bổ sung nước điện giải.');
    }
  }

  if (userPrefs.ai.fatigueGuard) {
    if (hour >= 0 && hour <= 4) {
      insights.push('🌙 <b>AI Chạy đêm khuya:</b> Khung giờ 0h-4h sáng tầm nhìn hạn chế & dễ buồn ngủ. Bật đèn chiếu xa hợp lý và dừng nghỉ ngay nếu mỏi mắt.');
    } else if ((step.timeDiChuyen || '').includes('2 tiếng')) {
      insights.push('😴 <b>AI Cảnh báo Mệt mỏi:</b> Chặng đường dài trên 2 tiếng liên tục. Nên dừng vươn vai 5 phút giữa chặng để giữ tỉnh táo.');
    }
  }

  if (userPrefs.ai.goldenHour) {
    if (txt.includes('săn mây') || txt.includes('cầu đất') || txt.includes('tua bin')) {
      insights.push('☁️ <b>AI Săn Mây:</b> Khung giờ vàng biển mây đẹp nhất là 05:15 – 06:15. Nhiệt độ đỉnh đồi chỉ khoảng 12-14°C.');
    } else if (txt.includes('hoàng hôn') || txt.includes('sương nguyệt ánh') || txt.includes('dốc mơ')) {
      insights.push('🌅 <b>AI Giờ Vàng Chụp Ảnh:</b> Ánh nắng xiên đẹp nhất từ 16:30 – 17:25, nên đến trước 15 phút để chọn góc.');
    }
  }

  if (userPrefs.ai.checkoutGuard && (txt.includes('dọn đồ') || txt.includes('về quê') || txt.includes('thuê đồ'))) {
    insights.push('🔑 <b>AI Chống Quên Đồ:</b> Đừng quên kiểm tra ổ cắm sạc tường, giấy tờ xe, trả chìa khóa phòng & đối chiếu bill đồ thuê.');
  }

  if (userPrefs.ai.fuelRange) {
    const idx = allSteps.indexOf(step);
    const nextFuelIdx = allSteps.findIndex((s, i) => i >= idx && detectCategory(s).key === 'fuel');
    if (nextFuelIdx > idx + 4) {
      insights.push(`⛽ <b>AI Nhiên Liệu:</b> Còn tới ${nextFuelIdx - idx} chặng nữa mới gặp trạm xăng tiếp theo. Đảm bảo bình xăng trên 50%.`);
    }
  }

  if (!insights.length) {
    insights.push('✅ <b>AI Trạng thái tuyến:</b> Điều kiện di chuyển thuận lợi. Duy trì tốc độ an toàn 45–55 km/h.');
  }
  return insights;
}

let lastAppGpsPos = null;
let lastAppGpsTime = 0;
let appSmoothedFallbackSpeed = 0;

function handleAppGpsPosition(pos) {
  if (window.RoadRadarEngine && RoadRadarEngine.getConfig().simActive) return;
  const lat = pos.coords.latitude;
  const lon = pos.coords.longitude;
  const now = Date.now();
  const acc = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : 999;

  let dKm = 0;
  if (lastAppGpsPos && lastAppGpsTime > 0) {
    dKm = calcDistanceKm(lastAppGpsPos.lat, lastAppGpsPos.lon, lat, lon);
    const dMeters = dKm * 1000;
    const dtSec = (now - lastAppGpsTime) / 1000;
    if (dMeters >= 3.5 && dMeters < 1500 && dtSec >= 0.6 && acc <= 65) {
      const rawInstKmh = (dMeters / dtSec) * 3.6;
      if (rawInstKmh <= 180) {
        appSmoothedFallbackSpeed = appSmoothedFallbackSpeed > 0
          ? (appSmoothedFallbackSpeed * 0.45 + rawInstKmh * 0.55)
          : rawInstKmh;
      }
    } else if (dtSec > 4.5 && dMeters < 2.5) {
      appSmoothedFallbackSpeed = 0;
    }
  }

  if (pos.coords && typeof pos.coords.speed === 'number' && !isNaN(pos.coords.speed) && pos.coords.speed > 0.25) {
    liveSpeedNum = Math.round(pos.coords.speed * 3.6);
    appSmoothedFallbackSpeed = liveSpeedNum;
  } else {
    liveSpeedNum = Math.round(appSmoothedFallbackSpeed);
  }
  liveSpeedKmh = liveSpeedNum + ' km/h';

  currentCoords = { lat, lon };
  lastAppGpsPos = { lat, lon };
  lastAppGpsTime = now;

  // Overspeed, camera & hazard TTS is handled cleanly by RoadRadarEngine.onGpsUpdate below (respecting userPrefs.ai.speedGuard)

  const spEl = document.getElementById('hudSpeedVal');
  if (spEl) spEl.textContent = liveSpeedKmh;
  const arcEl = document.getElementById('hudSpeedArc');
  if (arcEl) {
    const pct = Math.min(1, liveSpeedNum / 100);
    arcEl.setAttribute('stroke-dashoffset', String(110 - 110 * pct));
  }
  const needleEl = document.getElementById('hudSpeedNeedle');
  if (needleEl) {
    const deg = -90 + Math.min(180, (liveSpeedNum / 100) * 180);
    needleEl.style.transform = `rotate(${deg}deg)`;
  }

  if (window.RoadRadarEngine) {
    const radarSpeak = (userPrefs.ai.speedGuard || userPrefs.ai.voiceCopilot) ? speakVietnamese : null;
    RoadRadarEngine.onGpsUpdate({
      lat,
      lon,
      speedKmh: liveSpeedNum,
      heading: pos.coords.heading
    }, radarSpeak);
  }
  updateCockpitRadarWidget();

  if (!lastWeatherCheckCoords || calcDistanceKm(lastWeatherCheckCoords.lat, lastWeatherCheckCoords.lon, currentCoords.lat, currentCoords.lon) > 3) {
    lastWeatherCheckCoords = { ...currentCoords };
    fetchLocalWeather(currentCoords.lat, currentCoords.lon);
  }
}

function startLiveTelemetry() {
  if (!('geolocation' in navigator)) return;
  try {
    if (geoWatchId !== null) {
      try { navigator.geolocation.clearWatch(geoWatchId); } catch (e) {}
    }
    navigator.geolocation.getCurrentPosition(
      handleAppGpsPosition,
      () => {},
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
    geoWatchId = navigator.geolocation.watchPosition(
      handleAppGpsPosition,
      () => { localWeather.label = 'Chưa bật GPS'; },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
  } catch (e) { }
}

function calcDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function updateLegTimer() {
  const active = getTrip().steps.find(s => s.trangThai === 'đang đi');
  const el = document.getElementById('hudTimerVal');
  if (!active || !el) return;
  const start = active.startedAt || Date.now();
  const diffSec = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const m = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  el.textContent = `${m}:${s}`;

  if (userPrefs.ai.dwellWatchdog && diffSec === 7200) {
    speakVietnamese(`Nhắc nhở lịch trình: Bạn đã ở chặng ${active.diemDen} hơn 2 tiếng. Đừng quên xác nhận đã đến để cập nhật tiến độ nhé.`, false);
  }
}

function detectCategory(step) {
  const txt = `${step.diemDen} ${step.mucDich}`.toLowerCase();
  if (txt.includes('xăng') || txt.includes('petrolimex')) return { key: 'fuel', icon: '⛽', label: 'Đổ xăng' };
  if (txt.includes('ăn') || txt.includes('ramen') || txt.includes('lẩu') || txt.includes('bánh') || txt.includes('cơm') || txt.includes('gà') || txt.includes('quán') || txt.includes('buffet') || txt.includes('cafe') || txt.includes('cà phê')) return { key: 'food', icon: '🍜', label: 'Ăn & Cafe' };
  if (txt.includes('nhà nghỉ') || txt.includes('ngủ') || txt.includes('check in nhà')) return { key: 'stay', icon: '🏨', label: 'Lưu trú' };
  return { key: 'spot', icon: '📸', label: 'Check-in / Điểm dừng' };
}

/* ==========================================================================
   SOS CONTACTS & BULK SMS GPS
   ========================================================================== */
function renderSosContacts() {
  const listEl = document.getElementById('sosContactsList');
  if (!listEl) return;
  if (!appState.sosContacts.length) {
    listEl.innerHTML = `<div style="font-size:0.78rem; color:var(--text-muted); padding:6px 0;">Chưa có SĐT nào. Hãy thêm số người đi cùng hoặc người thân bên dưới.</div>`;
    return;
  }
  listEl.innerHTML = appState.sosContacts.map(c => `
    <div class="sos-contact-row">
      <div style="min-width:0; flex:1;">
        <div style="font-weight:800; font-size:0.84rem;">${esc(c.name)}</div>
        <div style="font-family:var(--font-mono); font-size:0.78rem; color:var(--text-muted);">${esc(c.phone)}</div>
      </div>
      <a href="tel:${esc(c.phone)}" class="btn btn-success btn-xs">📞 Gọi</a>
      <button type="button" onclick="removeSosContact('${c.id}')" style="border:none; background:none; color:var(--danger); font-weight:800; padding:4px 6px; cursor:pointer;">✕</button>
    </div>
  `).join('');
}

function addSosContact() {
  const name = document.getElementById('sosNewName').value.trim() || 'Người thân';
  const phone = document.getElementById('sosNewPhone').value.replace(/\s+/g, '').trim();
  if (!phone || phone.length < 8) { showToast('⚠️ Vui lòng nhập SĐT hợp lệ'); return; }
  appState.sosContacts.push({ id: 'sos_' + Date.now(), name, phone });
  document.getElementById('sosNewName').value = '';
  document.getElementById('sosNewPhone').value = '';
  saveState(); renderSosContacts(); showToast(`✅ Đã thêm ${name}`);
}

function removeSosContact(id) {
  appState.sosContacts = appState.sosContacts.filter(c => c.id !== id);
  saveState(); renderSosContacts();
}

function sendBulkSmsGps() {
  const stEl = document.getElementById('gpsStatusText');
  if (!appState.sosContacts.length) { showToast('⚠️ Bạn chưa thêm SĐT nhận SMS nào!'); return; }
  const phones = appState.sosContacts.map(c => c.phone).join(',');
  const trip = getTrip();
  const active = trip.steps.find(s => s.trangThai === 'đang đi') || trip.steps.find(s => s.trangThai === 'chưa đi');
  const stepContext = active ? ` (Chang: ${active.diemDen})` : '';

  const triggerSmsApp = (mapUrl) => {
    const msg = `[KHAN CAP] Xe toi dang gap su co tai vi tri nay${stepContext}: ${mapUrl}`;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const sep = isIOS ? '&' : '?';
    stEl.textContent = `Đang mở ứng dụng Tin nhắn cho ${appState.sosContacts.length} số...`;
    window.location.href = `sms:${phones}${sep}body=${encodeURIComponent(msg)}`;
  };

  if (!navigator.geolocation) { triggerSmsApp(active ? getMapUrl(active) : 'Khong lay duoc GPS'); return; }
  stEl.textContent = '🛰️ Đang khóa tọa độ vệ tinh GPS...';
  navigator.geolocation.getCurrentPosition(
    pos => triggerSmsApp(`https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`),
    () => triggerSmsApp(active ? `${active.diemDen} - ${active.diaChi}` : 'Chua bat quyen GPS'),
    { enableHighAccuracy: true, timeout: 6000 }
  );
}

function copyGpsLocation() {
  const stEl = document.getElementById('gpsStatusText');
  if (!navigator.geolocation) { stEl.textContent = 'Thiết bị không hỗ trợ định vị GPS.'; return; }
  stEl.textContent = 'Đang lấy tọa độ vệ tinh...';
  navigator.geolocation.getCurrentPosition(pos => {
    const link = `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`;
    navigator.clipboard?.writeText(link);
    stEl.textContent = `Đã copy link vị trí: ${link}`;
    showToast('📍 Đã copy tọa độ GPS!');
  }, () => { stEl.textContent = 'Vui lòng bật quyền Vị trí (Location) cho trình duyệt.'; });
}

/* ==========================================================================
   PERSONALIZATION & PERFORMANCE MODE
   ========================================================================== */
function updatePref(key, val) {
  userPrefs[key] = val;
  savePrefs();
  applyPrefs(); renderAll(); showToast('Đã cập nhật giao diện');
}
function toggleScale() { getUi().fontSize = null; updatePref('scale', userPrefs.scale === 'normal' ? 'large' : 'normal'); }
function toggleMotion() { updatePref('motion', userPrefs.motion === 'full' ? 'reduced' : 'full'); }

function applyUi() {
  const u = getUi(), b = document.body, st = b.style;
  let th = userPrefs.theme;
  if (th === 'system') th = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (th === 'amoled') { b.setAttribute('data-theme', 'dark'); b.setAttribute('data-amoled', ''); }
  else { b.setAttribute('data-theme', th); b.removeAttribute('data-amoled'); }
  ['radius', 'density', 'card', 'bg', 'dock'].forEach(k => b.setAttribute('data-u-' + k, u[k]));
  b.setAttribute('data-u-labels', u.labels ? 'on' : 'off');
  u.contrast ? b.setAttribute('data-contrast', 'high') : b.removeAttribute('data-contrast');

  b.classList.toggle('perf-lite', (u.perfMode || 'auto') === 'lite');

  ['--accent', '--accent-2', '--accent-soft', '--on-accent', '--ui-lite', '--ui-acc'].forEach(p => st.removeProperty(p));
  if (u.accent === 'auto') b.setAttribute('data-u-accent', 'auto');
  else {
    const c = u.accent, dark = b.getAttribute('data-theme') === 'dark';
    const a = dark ? `color-mix(in srgb, ${c} 74%, white)` : c;
    st.setProperty('--accent', a); st.setProperty('--accent-2', a);
    st.setProperty('--accent-soft', `color-mix(in srgb, ${c} ${dark ? 22 : 14}%, transparent)`);
    st.setProperty('--on-accent', (dark ? lum(c) * .78 + .22 : lum(c)) > .55 ? '#0b1218' : '#fff');
    st.setProperty('--ui-lite', `color-mix(in srgb, ${c} 62%, white)`); st.setProperty('--ui-acc', c);
    b.setAttribute('data-u-accent', 'custom');
  }
  FONTS[u.font] ? st.setProperty('--font-main', FONTS[u.font]) : st.removeProperty('--font-main');
  document.documentElement.style.fontSize = (u.fontSize || (userPrefs.scale === 'large' ? 17.5 : 15.5)) + 'px';
}

function applyPrefs() {
  document.body.setAttribute('data-theme', userPrefs.theme);
  document.body.setAttribute('data-motion', userPrefs.motion);
  document.body.setAttribute('data-hand', userPrefs.hand);
  document.body.setAttribute('data-scale', userPrefs.scale);
  applyUi();

  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = { light: '#eceff3', dark: '#070b12', rpg: '#140e0c', amoled: '#000000' }[userPrefs.theme] || '#070b12';

  const vBtn = document.getElementById('voiceToggleBtn');
  const vLbl = document.getElementById('voiceBtnLabel');
  if (vBtn && vLbl) {
    vBtn.classList.toggle('on', userPrefs.ai.voiceCopilot);
    vLbl.textContent = userPrefs.ai.voiceCopilot ? 'AI Đọc' : 'Tắt Đọc';
  }

  ['light', 'dark', 'rpg'].forEach(t => document.getElementById(`pref-theme-${t}`)?.classList.toggle('selected', userPrefs.theme === t));
  ['right', 'left'].forEach(h => document.getElementById(`pref-hand-${h}`)?.classList.toggle('selected', userPrefs.hand === h));
  document.getElementById('pref-scale-toggle')?.classList.toggle('selected', userPrefs.scale === 'large');
  document.getElementById('lblScale').textContent = userPrefs.scale === 'large' ? 'Chữ: Cỡ lớn' : 'Chữ: Tiêu chuẩn';
  document.getElementById('pref-motion-toggle')?.classList.toggle('selected', userPrefs.motion === 'full');
  document.getElementById('lblMotion').textContent = userPrefs.motion === 'full' ? 'Hoạt ảnh: Bật' : 'Hoạt ảnh: Tắt';
  renderUiPanel();
}

function setUi(k, v, live) {
  const u = getUi();
  u[k] = ['fontSize', 'rate', 'pitch'].includes(k) ? +v : v;
  savePrefs(); applyUi();
  if (k === 'perfMode') AmbientEngine.resize();
  const lab = document.getElementById('uiv_' + k);
  if (lab) lab.textContent = k === 'fontSize' ? u[k] + 'px' : (+u[k]).toFixed(2) + '×';
  if (!live) renderUiPanel();
}

function applyPreset(k) {
  const p = PRESETS[k]; if (!p) return;
  userPrefs.theme = p.theme; userPrefs.ui = { ...UI_DEF, ...p.ui };
  savePrefs(); applyPrefs(); renderAll(); showToast('Đã áp dụng bộ giao diện ' + p.name);
}
function resetUi() { userPrefs.ui = { ...UI_DEF }; userPrefs.theme = 'light'; savePrefs(); applyPrefs(); renderAll(); showToast('Đã đặt lại giao diện mặc định'); }

function renderUiPanel() {
  const host = document.getElementById('uiPanel'); if (!host) return;
  const u = getUi(), fs = u.fontSize || (userPrefs.scale === 'large' ? 17.5 : 15.5);
  const vs = ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter(v => v.lang.toLowerCase().includes('vi'));
  const custom = u.accent !== 'auto' && !ACCENTS.includes(u.accent);
  const seg = (k, opts) => `<div class="ui-seg">${opts.map(([v, l]) => `<button class="${(u[k] || 'auto') === v ? 'on' : ''}" onclick="setUi('${k}','${v}')">${l}</button>`).join('')}</div>`;
  const sw = (k, t, d) => `<div class="ui-sw"><div>${t}<small>${d}</small></div><div class="switch-toggle ${u[k] ? 'on' : ''}" onclick="setUi('${k}',${!u[k]})"></div></div>`;
  const rng = (k, t, min, max, step, val, fmt) => `<div class="ui-r"><span style="min-width:76px">${t}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" oninput="setUi('${k}',this.value,true)"><b id="uiv_${k}">${fmt}</b></div>`;

  host.innerHTML = `
    <div class="ui-g"><h4>⚡ Chế độ tối ưu GPU thiết bị</h4>${seg('perfMode', [['auto', '🤖 Tự động (Khuyên dùng)'], ['lite', '🚀 Siêu mượt (Tắt blur)'], ['ultra', '💎 Đồ họa tối đa']])}</div>
    <div class="ui-g"><h4>Bộ giao diện dựng sẵn</h4><div class="ui-seg">${Object.entries(PRESETS).map(([k, p]) => `<button onclick="applyPreset('${k}')">${p.name}</button>`).join('')}</div></div>
    <div class="ui-g"><h4>Chủ đề nâng cao</h4><div class="ui-seg">
      <button class="${userPrefs.theme === 'system' ? 'on' : ''}" onclick="updatePref('theme','system')">🖥️ Theo hệ thống</button>
      <button class="${userPrefs.theme === 'amoled' ? 'on' : ''}" onclick="updatePref('theme','amoled')">⚫ AMOLED đen</button></div></div>
    <div class="ui-g"><h4>Màu nhấn</h4><div class="sws">
      <button class="sw sw-auto ${u.accent === 'auto' ? 'on' : ''}" title="Mặc định" aria-label="Màu mặc định" onclick="setUi('accent','auto')"></button>
      ${ACCENTS.map(c => `<button class="sw ${u.accent === c ? 'on' : ''}" style="background:${c}" aria-label="Màu ${c}" onclick="setUi('accent','${c}')"></button>`).join('')}
      <label class="sw ${custom ? 'on' : ''}" style="background:${custom ? u.accent : 'var(--bg-subtle)'};display:grid;place-items:center;font-size:.9rem" title="Chọn màu riêng">＋<input type="color" value="${custom ? u.accent : '#0b7a75'}" style="opacity:0;position:absolute;width:0;height:0" oninput="setUi('accent',this.value,true)" onchange="renderUiPanel()"></label>
    </div></div>
    <div class="ui-g"><h4>Hiệu ứng nền tương tác</h4>${seg('bg', [['aurora', '🌌 Cực quang'], ['radar', '📡 Radar địa hình'], ['grid', '🌐 Lưới tọa độ'], ['plain', '🔋 Trơn tiết kiệm']])}</div>
    <div class="ui-g"><h4>Độ bo góc</h4>${seg('radius', [['sharp', 'Vuông vức'], ['std', 'Chuẩn'], ['round', 'Bo tròn']])}</div>
    <div class="ui-g"><h4>Mật độ hiển thị</h4>${seg('density', [['compact', 'Gọn'], ['std', 'Vừa'], ['spacious', 'Thoáng']])}</div>
    <div class="ui-g"><h4>Kiểu thẻ</h4>${seg('card', [['flat', 'Phẳng'], ['shadow', 'Nổi'], ['glass', 'Kính mờ']])}</div>
    <div class="ui-g"><h4>Thanh điều hướng</h4>${seg('dock', [['float', 'Nổi'], ['flat', 'Liền cạnh']])}
      ${sw('labels', 'Hiện chữ dưới icon', 'Tắt để thanh tab gọn hơn')}</div>
    <div class="ui-g"><h4>Chữ</h4>${seg('font', [['def', 'Mặc định'], ['sys', 'Hệ thống'], ['serif', 'Có chân']])}
      <div style="margin-top:10px">${rng('fontSize', 'Cỡ chữ', 13, 21, 0.5, fs, fs + 'px')}</div>
      ${sw('contrast', 'Tương phản cao', 'Viền và chữ đậm hơn, dễ đọc dưới nắng gắt')}</div>
    <div class="ui-g"><h4>Giọng đọc AI</h4>
      ${rng('rate', 'Tốc độ', 0.7, 1.5, 0.05, u.rate, (+u.rate).toFixed(2) + '×')}
      ${rng('pitch', 'Cao độ', 0.8, 1.3, 0.05, u.pitch, (+u.pitch).toFixed(2) + '×')}
      ${vs.length ? `<select id="uiVoice" class="sr-only-select" onchange="setUi('voice',this.value,true)"><option value="">Giọng tiếng Việt mặc định</option>${vs.map(v => `<option value="${esc(v.voiceURI)}" ${u.voice === v.voiceURI ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select><div id="uiVoiceCustom" class="cselect-wrap is-block" style="margin-top:6px;"></div>` : ''}
      <button class="btn btn-subtle btn-sm" style="width:100%;margin-top:8px" onclick="testVoiceAnnouncement()">🔊 Nghe thử</button></div>
    <div class="ui-g">${sw('haptic', 'Rung khi chạm', 'Phản hồi xúc giác nhẹ trên điện thoại')}</div>
    <button class="btn btn-danger btn-sm" style="width:100%;margin-top:16px" onclick="resetUi()">↺ Đặt lại toàn bộ giao diện</button>`;

  if (vs.length) CustomSelectEngine.sync('uiVoice', 'uiVoiceCustom', { minWidth: 240, searchable: true });
}

/* ==========================================================================
   TRIP FLOW ACTIONS
   ========================================================================== */
function skipCurrentStep() {
  const trip = getTrip();
  const activeIdx = trip.steps.findIndex(s => s.trangThai === 'đang đi');
  if (activeIdx < 0) return;
  trip.steps[activeIdx].trangThai = 'chưa đi';
  const next = trip.steps.slice(activeIdx + 1).find(s => s.trangThai === 'chưa đi');
  if (next) activateStepById(next.id);
  else { saveState(); renderAll(); showToast('Đã tạm dừng chặng hiện tại'); }
}

function openArriveSheet(stepId) {
  const step = getTrip().steps.find(s => s.id === stepId);
  if (!step) return;
  document.getElementById('arriveTitle').textContent = step.diemDen;
  document.getElementById('arriveCostInput').value = step.thucTe || '';
  document.getElementById('arriveNoteInput').value = step.note || '';
  document.getElementById('arriveSheet').setAttribute('data-id', stepId);
  openSheet('arriveSheet');
}

function confirmArrive() {
  const trip = getTrip();
  const id = document.getElementById('arriveSheet').getAttribute('data-id');
  const step = trip.steps.find(s => s.id === id);
  if (step) {
    const val = parseFloat(document.getElementById('arriveCostInput').value);
    if (!isNaN(val) && val > 0) {
      step.thucTe = val;
      trip.expenses = trip.expenses.filter(x => x.stepId !== step.id);
      trip.expenses.unshift({
        id: 'exp_' + Date.now(), stepId: step.id,
        title: step.diemDen,
        cat: (step.mucDich || '').toLowerCase().includes('xăng') ? 'diChuyen' : 'anUong',
        amount: val,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      });
    }
    step.note = document.getElementById('arriveNoteInput').value.trim();
    step.trangThai = 'đã đi';

    const autoNext = document.getElementById('autoNextCheck').checked;
    if (autoNext) {
      const next = trip.steps.find(s => s.trangThai === 'chưa đi');
      if (next) {
        next.trangThai = 'đang đi';
        next.startedAt = Date.now();
        syncDestinationWeatherForStep(next);
        speakVietnamese(`Đã đến ${step.diemDen}. Chặng tiếp theo là ${next.diemDen}.`, true);
        showToast(`✅ Đã đến! Tiếp theo: ${next.diemDen}`);
        AmbientEngine.celebrate();
      } else {
        speakVietnamese('Chúc mừng bạn đã hoàn thành toàn bộ hành trình an toàn!', true);
        showToast('🏆 Chúc mừng! Đã hoàn thành chặng cuối cùng!');
        AmbientEngine.celebrate();
      }
    } else {
      speakVietnamese(`Đã xác nhận đến ${step.diemDen}.`, true);
      showToast(`✅ Đã đến "${step.diemDen}"!`);
      AmbientEngine.celebrate();
    }

    saveState(); closeSheet('arriveSheet'); renderAll();
  }
}

function shiftRemainingSchedule(minutes) {
  const trip = getTrip();
  const activeIdx = trip.steps.findIndex(s => s.trangThai === 'đang đi');
  if (activeIdx < 0) return;
  const targetDay = trip.steps[activeIdx].day;

  const addMin = (str) => {
    if (!str) return str;
    return str.replace(/(\d{1,2}):(\d{2})/, (_, h, m) => {
      let total = (parseInt(h, 10) * 60 + parseInt(m, 10) + minutes) % 1440;
      if (total < 0) total += 1440;
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    });
  };

  let count = 0;
  for (let i = activeIdx; i < trip.steps.length; i++) {
    if (trip.steps[i].day === targetDay && trip.steps[i].trangThai !== 'đã đi') {
      trip.steps[i].timeDi = addMin(trip.steps[i].timeDi);
      trip.steps[i].timeDen = addMin(trip.steps[i].timeDen);
      count++;
    }
  }
  saveState(); renderAll();
  speakVietnamese(`Đã tự động dời lịch trình hôm nay thêm ${minutes} phút.`, true);
  showToast(`⏱️ Đã dời +${minutes} phút cho ${count} chặng trong ngày`);
}

function moveStepOrder(id, dir) {
  const steps = getTrip().steps;
  const idx = steps.findIndex(s => s.id === id);
  const swapIdx = idx + dir;
  if (idx < 0 || swapIdx < 0 || swapIdx >= steps.length) return;
  [steps[idx], steps[swapIdx]] = [steps[swapIdx], steps[idx]];
  saveState(); renderAll();
  showToast(dir < 0 ? '⬆️ Đã đẩy chặng lên trước' : '⬇️ Đã lùi chặng xuống sau');
}

function getMapUrl(step) {
  if (step.mapLink && step.mapLink.trim().startsWith('http')) return step.mapLink.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((step.diemDen + ' ' + (step.diaChi || '')).trim())}`;
}

function shareStepLocation(stepId) {
  const s = getTrip().steps.find(x => x.id === stepId);
  if (!s) return;
  const text = `📍 Điểm đến: ${s.diemDen}\n🏠 Địa chỉ: ${s.diaChi}\n🗺️ Map: ${getMapUrl(s)}`;
  if (navigator.share) navigator.share({ title: s.diemDen, text }).catch(() => { });
  else { navigator.clipboard?.writeText(text); showToast('📋 Đã copy thông tin & link Map!'); }
}

/* ==========================================================================
   RENDER ALL VIEWS
   ========================================================================== */
function renderAll() {
  const sel = document.getElementById('tripSelect');
  sel.innerHTML = Object.values(appState.trips).map(t =>
    `<option value="${t.id}" ${t.id === appState.activeTripId ? 'selected' : ''}>${esc(t.name)}</option>`
  ).join('');

  renderDashboardTab();
  renderFocusTab();
  renderPlanTab();
  renderMoreTab();
  renderThumbBar();
  syncAllCustomSelects();
}

function restoreFullDefaultTrip() {
  const id = 'trip_dalat_2026';
  appState.trips[id] = {
    id,
    name: 'Plan detail in Đà Lạt - Ninh Thuận - Mũi Né (26/12 - 30/12)',
    groupSize: 2,
    expenses: [],
    packlist: JSON.parse(JSON.stringify(DEFAULT_PACKLIST)),
    steps: JSON.parse(JSON.stringify(DEFAULT_DALAT_STEPS))
  };
  appState.activeTripId = id;
  selectedDay = 'ALL';
  selectedCat = 'ALL';
  saveState();
  renderAll();
  showToast(`✅ Đã khôi phục đầy đủ lịch trình gốc ${DEFAULT_DALAT_STEPS.length} chặng!`);
}

/* -------------------- TAB 1: DASHBOARD -------------------- */
function renderDashboardTab() {
  const trip = getTrip(), steps = trip.steps, total = steps.length;
  const done = steps.filter(s => s.trangThai === 'đã đi').length;
  const remaining = Math.max(0, total - done);
  const active = steps.find(s => s.trangThai === 'đang đi');
  const next = active || steps.find(s => s.trangThai === 'chưa đi');
  const pct = total ? Math.round(done / total * 100) : 0;
  const days = [...new Set(steps.map(s => s.day).filter(Boolean))];
  const du = days.length ? daysUntil(days[0]) : 0;

  let numVal = 0, suffix = '', lbl = '';
  if (!total) { numVal = 0; lbl = 'chặng — hãy thêm điểm dừng'; }
  else if (!next) { numVal = 100; suffix = '%'; lbl = 'Hoàn thành xuất sắc'; }
  else if (!active && done === 0 && du > 0) { numVal = du; lbl = 'ngày nữa xuất phát'; }
  else { numVal = pct; suffix = '%'; lbl = `hoàn thành (${done}/${total})`; }

  // Financial aggregation (actual expenses + planned step estimates)
  const spent = getTotalSpent(trip), per = Math.round(spent / (trip.groupSize || 1));
  const estTotal = steps.reduce((sum, s) => sum + (parseFloat(s.duKien) || 0), 0);
  const by = {}; (trip.expenses || []).forEach(e => by[e.cat] = (by[e.cat] || 0) + (+e.amount || 0));
  const known = Object.values(by).reduce((a, b) => a + b, 0);
  if (spent - known > 0) by.khac = spent - known;
  const keys = Object.keys(by).filter(k => by[k] > 0);
  const cnt = k => steps.filter(s => detectCategory(s).key === k).length;

  // Packlist readiness
  const packList = Array.isArray(trip.packlist) ? trip.packlist : [];
  const packDone = packList.filter(p => p.done).length;
  const packPct = packList.length ? Math.round((packDone / packList.length) * 100) : 0;

  // Radar & NĐ 168 snapshot
  const radarSnap = getCockpitRadarSnapshot();
  const customPinsCount = (window.RoadRadarEngine && typeof RoadRadarEngine.getCustomPins === 'function')
    ? RoadRadarEngine.getCustomPins().length : 0;
  const dailyTrips = (window.RoadRadarEngine && typeof RoadRadarEngine.getTripHistory === 'function')
    ? RoadRadarEngine.getTripHistory() : [];
  const totalLoggedKm = dailyTrips.reduce((acc, t) => acc + (parseFloat(t.distanceKm) || 0), 0);

  // Weather snapshot
  const curWxStr = localWeather.temp !== null ? `${localWeather.icon || '📍'} ${localWeather.temp}°C` : '🛰️ Đo GPS';
  const dstWxStr = destWeather.temp !== null ? `${destWeather.icon || '🌤️'} ${destWeather.temp}°C` : '--°C';
  const wxSubStr = destWeather.temp !== null
    ? `${esc(destWeather.place)}: ${esc(destWeather.label)}`
    : 'Đang đồng bộ điểm đến';

  // SOS & Alarms
  const sosCount = Array.isArray(appState.sosContacts) ? appState.sosContacts.length : 0;
  const pendingAlarms = Array.isArray(appState.activeAlarms)
    ? appState.activeAlarms.filter(a => !a.triggered).length : 0;

  const host = document.getElementById('dashboardContent');
  host.innerHTML = `
    <!-- 1. COMPACT MISSION CONTROL HERO (ZERO DEAD SPACE) -->
    <div class="hx is-compact stagger-in" style="--stagger-i:0">
      <div class="hx-status-strip">
        <span class="hx-live-pill"><i></i> TRUNG TÂM ĐIỀU PHỐI</span>
        <div class="hx-quick-links">
          <button type="button" onclick="openEditSheet()">+ Thêm chặng</button>
          <button type="button" onclick="switchTab('plan')">📅 Lịch trình</button>
        </div>
      </div>
      <div class="hx-trip">
        <span class="auto-marquee" style="flex:1; min-width:0;"><span class="am-track">${esc(trip.name)}</span></span>
        <span class="hx-day-pill">${days.length} ngày</span>
      </div>

      <div class="hx-compact-row">
        <div class="hx-big">
          <div class="hx-num" id="dashHeroCounter">${numVal}${suffix}</div>
          <div class="hx-lbl">${lbl}</div>
        </div>
        <div class="hx-mini-stats">
          <div><b>${done}</b><span>Đã qua</span></div>
          <div><b>${remaining}</b><span>Còn lại</span></div>
          <div><b>${trip.groupSize || 1}</b><span>Thành viên</span></div>
        </div>
      </div>

      ${next ? `
        <div class="hx-sub">
          <span style="flex-shrink:0;">${detectCategory(next).icon}</span>
          <span class="auto-marquee" style="flex:1; min-width:0;"><span class="am-track"><b>${active ? 'Đang đi' : 'Kế tiếp'}:</b> ${esc(next.diemDen)}${T(next.timeDi) ? ' · ' + esc(T(next.timeDi)) : ''}${next.mucDich ? ' (' + esc(next.mucDich) + ')' : ''}</span></span>
        </div>
      ` : ''}

      <div class="hx-track"><i style="width:${pct}%"></i></div>

      <div class="hx-btn-row">
        ${next ? `<button class="hx-go btn-shimmer ripple-host" onclick="${active ? "switchTab('now')" : 'startJourneyFlow()'}">${active ? '🧭 Mở buồng lái' : '🚀 Bắt đầu đi'}</button>` : ''}
        <a href="daily.html" class="hx-go-radar ripple-host">🛡️ Radar 3D</a>
      </div>
    </div>

    <!-- 2. LIVE SYSTEM & SAFETY TELEMETRY GRID (4 CARDS) -->
    <div class="sec-t stagger-in" style="--stagger-i:1">Tổng hợp hệ thống <small>chạm để mở nhanh</small></div>
    <div class="dash-kpi-grid stagger-in" style="--stagger-i:2">
      <button type="button" class="dk-card spotlight-card ripple-host" onclick="openCockpitRadarSheet()">
        <div class="dk-head"><span>🛡️ Radar & NĐ168</span><span class="dk-tag">${radarSnap.vehicleIcon} ${radarSnap.maxSpeed || 50}</span></div>
        <div class="dk-val">${radarSnap.vehicleName} · ${customPinsCount} cam</div>
        <div class="dk-sub auto-marquee"><span class="am-track">${esc(radarSnap.roadName)}</span></div>
      </button>

      <button type="button" class="dk-card spotlight-card ripple-host" onclick="switchTab('now')">
        <div class="dk-head"><span>🌦️ Thời tiết 2 đầu</span><span class="dk-tag is-wx">${curWxStr} ➔ ${dstWxStr}</span></div>
        <div class="dk-val">${destWeather.temp !== null ? `${destWeather.icon || '☀️'} ${destWeather.temp}°C Đích` : 'Đang đo GPS'}</div>
        <div class="dk-sub auto-marquee"><span class="am-track">${wxSubStr}</span></div>
      </button>

      <button type="button" class="dk-card spotlight-card ripple-host" onclick="switchTab('more')">
        <div class="dk-head"><span>🎒 Hành lý chuẩn bị</span><span class="dk-tag ${packPct === 100 ? 'is-ok' : ''}">${packPct}%</span></div>
        <div class="dk-val">${packDone}/${packList.length} vật dụng</div>
        <div class="dk-bar"><i style="width:${packPct}%"></i></div>
      </button>

      <button type="button" class="dk-card spotlight-card ripple-host" onclick="openSheet('sosSheet')">
        <div class="dk-head"><span>🆘 An toàn & Nhật ký</span><span class="dk-tag is-sos">${sosCount} SOS</span></div>
        <div class="dk-val">⏰ ${pendingAlarms} báo thức · ${totalLoggedKm.toFixed(1)} km</div>
        <div class="dk-sub auto-marquee"><span class="am-track">${sosCount ? `${sosCount} liên hệ khẩn cấp sẵn sàng` : 'Chạm để thêm SĐT khẩn cấp SOS'}</span></div>
      </button>
    </div>

    <!-- 3. LỘ TRÌNH THEO TỪNG NGÀY -->
    <div class="sec-t stagger-in" style="--stagger-i:3">Lộ trình theo ngày <small>${days.length} ngày · chạm lọc</small></div>
    <div class="hs stagger-in" style="--stagger-i:4">${days.map((d, i) => {
    const ds = steps.filter(s => s.day === d), dd = ds.filter(s => s.trangThai === 'đã đi').length;
    const dayPct = ds.length ? Math.round(dd / ds.length * 100) : 0;
    return `<button class="dcard spotlight-card ripple-host" onclick="selectedDay='${d}';switchTab('plan')">
        <div class="dn">Ngày ${i + 1} · ${dayPct}%</div><div class="dd">${dmy(d)}</div>
        <div class="dm">${dd}/${ds.length} chặng · ~${esc(T(ds[ds.length - 1].timeDen)) || '--'}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${dayPct}%"></div></div></button>`;
  }).join('') || '<p style="color:var(--text-muted)">Chưa có dữ liệu ngày.</p>'}</div>

    <!-- 4. PHÂN BỔ ĐIỂM DỪNG -->
    <div class="sec-t stagger-in" style="--stagger-i:5">Danh mục điểm dừng <small>${total} điểm</small></div>
    <div class="tiles4 stagger-in" style="--stagger-i:6">
      ${[['fuel', '⛽', 'Xăng'], ['food', '🍜', 'Ăn uống'], ['spot', '📸', 'Check-in'], ['stay', '🏨', 'Lưu trú']].map(([k, i, l]) =>
    `<button class="tile spotlight-card ripple-host" onclick="selectedCat='${k}';selectedDay='ALL';switchTab('plan')"><span class="tile-ico">${i}</span><b>${cnt(k)}</b><span>${l}</span></button>`).join('')}
    </div>

    <!-- 5. TÀI CHÍNH & CHIA TIỀN NHÓM -->
    <div class="sec-t stagger-in" style="--stagger-i:7">Tài chính & Chia nhóm <small>${trip.groupSize} người</small></div>
    <div class="money spotlight-card ripple-host stagger-in" style="--stagger-i:8" onclick="switchTab('more')">
      <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
        <div class="money-n" id="dashMoneyCounter">${fmtMoney(spent)}</div>
        ${estTotal > 0 ? `<span style="font-size:0.74rem; font-weight:700; color:var(--text-muted);">Dự kiến: ${fmtMoney(estTotal)}</span>` : ''}
      </div>
      <div style="font-size:.8rem;color:var(--text-muted);font-weight:600;margin-top:2px;">≈ ${fmtMoney(per)} / người (${trip.expenses.length} khoản chi)</div>
      ${keys.length ? `<div class="stack">${keys.map(k => `<i data-tip="${CAT_LBL[k] || 'Khác'}: ${fmtMoney(by[k])} (${Math.round(by[k] / spent * 100)}%)" style="width:${by[k] / spent * 100}%;background:${CAT_COL[k] || CAT_COL.khac};color:${CAT_COL[k] || CAT_COL.khac}"></i>`).join('')}</div>
      <div class="legend">${keys.map(k => `<span><b style="background:${CAT_COL[k] || CAT_COL.khac}"></b>${CAT_LBL[k] || 'Khác'} ${fmtMoney(by[k])}</span>`).join('')}</div>`
      : '<div style="margin-top:8px;font-size:.78rem;color:var(--text-muted)">Chưa phát sinh khoản chi thực tế. Chạm để ghi chi tiêu hoặc quản lý quỹ nhóm.</div>'}
    </div>
  `;

  animateCounter(document.getElementById('dashHeroCounter'), numVal, suffix, false);
  if (spent > 0) animateCounter(document.getElementById('dashMoneyCounter'), spent, '', true);
  requestAnimationFrame(() => SmartMarqueeEngine.refreshAll(host));
}

/* -------------------- TAB 2: CO-PILOT AI COCKPIT -------------------- */
function renderWeatherRadarHtml() {
  if (!userPrefs.ai.dualWeather) return '';
  const alertMsg = buildWeatherTransitionAlert();
  const localTempStr = localWeather.temp !== null ? `${localWeather.icon || '📍'} ${localWeather.temp}°C` : '🛰️ Đang đo...';
  const destTempStr = destWeather.temp !== null ? `${destWeather.icon || '🌤️'} ${destWeather.temp}°C` : '--°C';

  return `
    <div class="weather-radar-box">
      <div class="wr-grid">
        <div class="wr-col">
          <div class="wr-lbl">📍 Vị trí hiện tại (GPS)</div>
          <div class="wr-main">${localTempStr}</div>
          <div class="wr-sub">${esc(localWeather.label)}</div>
        </div>
        <div class="wr-arrow">➔</div>
        <div class="wr-col" style="text-align:right;">
          <div class="wr-lbl">🏁 Đích đến (${esc(destWeather.place)})</div>
          <div class="wr-main">${destTempStr}</div>
          <div class="wr-sub">${esc(destWeather.label)}</div>
        </div>
      </div>
      ${alertMsg ? `
        <div class="wr-alert">
          <span style="flex:1;">⚠️ ${esc(alertMsg)}</span>
          <button class="btn btn-warning btn-xs ripple-host" data-say="${esc(alertMsg)}" onclick="speakVietnamese(this.dataset.say, true)">🔊 Đọc</button>
        </div>
      ` : ''}
    </div>
  `;
}

let cockpitTickerIndex = 0;
let cockpitTickerTimer = null;

function buildCockpitInfoSlides(step, fuelShort, aiTips, weatherAlert) {
  const slides = [];
  if (weatherAlert) {
    slides.push({ icon: '🌦️', tag: 'Thời tiết', cls: 'is-wx', text: esc(weatherAlert) });
  }
  if (step.note) {
    slides.push({ icon: '📝', tag: 'Ghi chú', cls: 'is-note', text: esc(step.note) });
  }
  slides.push({ icon: '⛽', tag: 'Xăng', cls: 'is-fuel', text: esc(fuelShort) });
  aiTips.forEach(tipHtml => {
    const plain = tipHtml.replace(/<[^>]+>/g, '').replace(/^[^:]+:\s*/, '').trim();
    slides.push({ icon: '🤖', tag: 'AI', cls: 'is-ai', text: esc(plain) });
  });
  slides.push({ icon: '📍', tag: 'Địa chỉ', cls: 'is-addr', text: esc(step.diaChi || 'Theo lộ trình') });
  return slides;
}

function stepCockpitTicker(delta) {
  const trip = getTrip();
  const active = trip.steps.find(s => s.trangThai === 'đang đi');
  if (!active) return;
  const idx = trip.steps.indexOf(active);
  const aiTips = generateStepAIInsights(active, trip.steps);
  const nextFuelIdx = trip.steps.findIndex((s, i) => i >= idx && detectCategory(s).key === 'fuel');
  const fuelShort = nextFuelIdx === idx
    ? 'Đang di chuyển tới trạm xăng'
    : (nextFuelIdx > idx ? `Còn ${nextFuelIdx - idx} chặng tới trạm xăng` : 'Đủ xăng theo lộ trình');
  const slides = buildCockpitInfoSlides(active, fuelShort, aiTips, buildWeatherTransitionAlert());
  cockpitTickerIndex = (cockpitTickerIndex + delta + slides.length) % slides.length;

  const box = document.getElementById('cockpitInfoTicker');
  if (!box) return;
  const s = slides[cockpitTickerIndex];
  const badgeEl = box.querySelector('.cit-badge');
  const textEl = document.getElementById('citText');
  const cntEl = document.getElementById('citCounter');
  if (badgeEl) {
    badgeEl.className = `cit-badge ${s.cls}`;
    badgeEl.textContent = `${s.icon} ${s.tag}`;
  }
  if (textEl) textEl.innerHTML = s.text;
  if (cntEl) cntEl.textContent = `${cockpitTickerIndex + 1}/${slides.length}`;
  SmartMarqueeEngine.refreshAll(box);
}

function startCockpitTickerTimer() {
  if (cockpitTickerTimer) clearInterval(cockpitTickerTimer);
  cockpitTickerTimer = setInterval(() => {
    if (document.hidden || currentTab !== 'now' || cockpitDrawerOpen) return;
    stepCockpitTicker(1);
  }, 5500);
}

let cockpitDrawerOpen = false;
function toggleCockpitDrawer() {
  cockpitDrawerOpen = !cockpitDrawerOpen;
  const el = document.getElementById('cockpitDrawer');
  if (el) el.classList.toggle('open', cockpitDrawerOpen);
}


/* ==========================================================================
   COCKPIT EARLY-WARNING RADAR INTEGRATION (SYNCED WITH ROADRADARENGINE)
   ========================================================================== */
function getCockpitRadarSnapshot() {
  if (!window.RoadRadarEngine) {
    return {
      maxSpeed: 50,
      roadType: 'residential',
      roadName: 'Đang dò OpenStreetMap...',
      roadStructureLabel: 'Đường bộ',
      nearestCamera: null,
      upcomingSpeedLimit: null,
      nearestHazard: null,
      vehicleIcon: '🏍️',
      vehicleName: 'Xe máy',
      isUrban: true,
      alertDistMeters: 450,
      isOverSpeed: false,
      isWarnSpeed: false
    };
  }
  const st = RoadRadarEngine.getState();
  const cfg = RoadRadarEngine.getConfig();
  const vp = RoadRadarEngine.getVehicleProfile();
  const isOverSpeed = (st.maxSpeed === 0 && st.roadType === 'motorway') ||
    (st.maxSpeed > 0 && liveSpeedNum > st.maxSpeed);
  const isWarnSpeed = !isOverSpeed && st.maxSpeed > 0 &&
    liveSpeedNum >= (st.maxSpeed - vp.warnBufferKmh) && liveSpeedNum > 20;

  return {
    maxSpeed: st.maxSpeed,
    roadType: st.roadType,
    roadName: st.roadName || 'Đang dò OpenStreetMap...',
    roadStructureLabel: st.roadStructureLabel || 'Đường bộ',
    nearestCamera: st.nearestCamera,
    upcomingSpeedLimit: st.upcomingSpeedLimit,
    nearestHazard: st.nearestHazard,
    vehicleIcon: vp.icon,
    vehicleName: vp.name,
    isUrban: cfg.isUrban !== false,
    alertDistMeters: cfg.alertDistMeters || 450,
    isOverSpeed,
    isWarnSpeed
  };
}

function renderCockpitRadarStripHtml() {
  const r = getCockpitRadarSnapshot();
  let cls = '';
  let icon = '🛡️';
  let title = `An toàn · Không camera trong ${r.alertDistMeters}m`;
  let sub = `🛣️ ${esc(r.roadName)} · ${r.isUrban ? 'Khu dân cư' : 'Ngoài ĐT'}`;

  if (r.isOverSpeed) {
    cls = 'is-danger';
    icon = '🚨';
    title = r.maxSpeed === 0
      ? 'ĐƯỜNG CẤM XE MÁY! CHUYỂN LÀN NGAY'
      : `VƯỢT TỐC ĐỘ! ${liveSpeedNum} / ${r.maxSpeed} KM/H`;
    sub = `Giảm ga ngay · ${esc(r.roadName)}`;
  } else if (r.nearestCamera) {
    cls = 'is-danger';
    icon = r.nearestCamera.isUserPin ? '📌' : '📷';
    title = `Camera phạt nguội cách ${r.nearestCamera.distMeters}m · Max ${r.nearestCamera.limit} km/h`;
    sub = esc(r.nearestCamera.name);
  } else if (r.upcomingSpeedLimit) {
    cls = 'is-amber';
    icon = '⚠️';
    title = `Giảm tốc còn ${r.upcomingSpeedLimit.maxSpeed} km/h (${r.upcomingSpeedLimit.distMeters}m)`;
    sub = esc(r.upcomingSpeedLimit.roadName);
  } else if (r.nearestHazard) {
    cls = 'is-amber';
    const hMap = { railway: '🚂', school: '🏫', curve: '↩️' };
    icon = hMap[r.nearestHazard.kind] || '⚠️';
    title = `Chú ý phía trước ${r.nearestHazard.distMeters}m`;
    sub = esc(r.nearestHazard.title);
  }

  return `
    <div id="cockpitRadarStrip" class="cockpit-radar-strip ${cls}">
      <span id="crsIcon" class="crs-icon">${icon}</span>
      <div class="crs-main" style="cursor:pointer;">
        <div class="crs-title auto-marquee"><span id="crsTitle" class="am-track">${title}</span></div>
        <div class="crs-sub auto-marquee"><span id="crsSub" class="am-track">${sub}</span></div>
      </div>
      <div class="crs-actions">
        <button type="button" id="crsVehBtn" class="crs-pill-btn" title="Chuyển nhanh loại xe">${r.vehicleIcon} ${r.vehicleName}</button>
        <button type="button" id="crsLookupBtn" class="crs-pill-btn" title="Tra cứu phạt NĐ168 & Radar">⚖️</button>
      </div>
    </div>
  `;
}

function updateCockpitRadarWidget() {
  const r = getCockpitRadarSnapshot();

  // 1. Update mini traffic sign & speedometer highlight
  const gaugeEl = document.getElementById('hudSpeedGaugeBox');
  if (gaugeEl) {
    gaugeEl.classList.toggle('is-overspeed', r.isOverSpeed);
    gaugeEl.classList.toggle('is-warn', r.isWarnSpeed);
  }
  const signEl = document.getElementById('hudMiniLimitSign');
  if (signEl) {
    if (r.maxSpeed === 0 && r.roadType === 'motorway') {
      signEl.textContent = 'CẤM';
      signEl.classList.add('is-ban');
    } else {
      signEl.textContent = r.maxSpeed || '--';
      signEl.classList.remove('is-ban');
    }
  }

  // 2. Update single-line progressive disclosure alert strip
  const strip = document.getElementById('cockpitRadarStrip');
  if (!strip) return;
  strip.classList.remove('is-amber', 'is-danger');

  const icoEl = document.getElementById('crsIcon');
  const titleEl = document.getElementById('crsTitle');
  const subEl = document.getElementById('crsSub');
  const vehBtn = document.getElementById('crsVehBtn');
  if (vehBtn) vehBtn.textContent = `${r.vehicleIcon} ${r.vehicleName}`;

  if (r.isOverSpeed) {
    strip.classList.add('is-danger');
    if (icoEl) icoEl.textContent = '🚨';
    if (titleEl) {
      titleEl.textContent = r.maxSpeed === 0
        ? 'ĐƯỜNG CẤM XE MÁY! CHUYỂN LÀN NGAY'
        : `VƯỢT TỐC ĐỘ! ${liveSpeedNum} / ${r.maxSpeed} KM/H`;
    }
    if (subEl) subEl.textContent = `Giảm ga ngay · ${r.roadName}`;
  } else if (r.nearestCamera) {
    strip.classList.add('is-danger');
    if (icoEl) icoEl.textContent = r.nearestCamera.isUserPin ? '📌' : '📷';
    if (titleEl) titleEl.textContent = `Camera phạt nguội cách ${r.nearestCamera.distMeters}m · Max ${r.nearestCamera.limit} km/h`;
    if (subEl) subEl.textContent = r.nearestCamera.name;
  } else if (r.upcomingSpeedLimit) {
    strip.classList.add('is-amber');
    if (icoEl) icoEl.textContent = '⚠️';
    if (titleEl) titleEl.textContent = `Giảm tốc còn ${r.upcomingSpeedLimit.maxSpeed} km/h (${r.upcomingSpeedLimit.distMeters}m)`;
    if (subEl) subEl.textContent = r.upcomingSpeedLimit.roadName;
  } else if (r.nearestHazard) {
    strip.classList.add('is-amber');
    const hMap = { railway: '🚂', school: '🏫', curve: '↩️' };
    if (icoEl) icoEl.textContent = hMap[r.nearestHazard.kind] || '⚠️';
    if (titleEl) titleEl.textContent = `Chú ý phía trước ${r.nearestHazard.distMeters}m`;
    if (subEl) subEl.textContent = r.nearestHazard.title;
  } else {
    if (icoEl) icoEl.textContent = '🛡️';
    if (titleEl) titleEl.textContent = `An toàn · Không camera trong ${r.alertDistMeters}m`;
    if (subEl) subEl.textContent = `🛣️ ${r.roadName} · ${r.isUrban ? 'Khu dân cư' : 'Ngoài ĐT'}`;
  SmartMarqueeEngine.refreshAll(strip);
  }

  SmartMarqueeEngine.refreshAll();
}

function cycleCockpitVehicle() {
  const eng = window.RoadRadarEngine || (typeof RoadRadarEngine !== 'undefined' ? RoadRadarEngine : null);
  if (!eng) {
    showToast('⚠️ Đang khởi tạo bộ máy Radar...');
    return;
  }
  const order = ['moto', 'car', 'truck'];
  const cur = eng.getConfig().vehicle || 'moto';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  eng.setConfig({ vehicle: next });
  const vp = eng.getVehicleProfile();
  updateCockpitRadarWidget();
  showToast(`${vp.icon} Đã chuyển quy chuẩn: ${vp.name}`);
}

function toggleCockpitUrbanZone() {
  const eng = window.RoadRadarEngine || (typeof RoadRadarEngine !== 'undefined' ? RoadRadarEngine : null);
  if (!eng) return;
  const cur = eng.getConfig().isUrban !== false;
  eng.setConfig({ isUrban: !cur, autoZone: false });
  updateCockpitRadarWidget();
  openCockpitRadarSheet();
}

function openCockpitRadarSheet() {
  const eng = window.RoadRadarEngine || (typeof RoadRadarEngine !== 'undefined' ? RoadRadarEngine : null);
  if (!eng) {
    showToast('⚠️ Đang tải dữ liệu Radar & NĐ 168...');
    return;
  }
  const st = eng.getState();
  const cfg = eng.getConfig();
  const vp = eng.getVehicleProfile();
  const fines = typeof eng.getDecree168Fines === 'function'
    ? eng.getDecree168Fines(vp.id)
    : [];
  const pins = eng.getCustomPins();

  const sheet = document.getElementById('promptSheet');
  const bodyEl = document.getElementById('promptBody');
  if (!sheet || !bodyEl) return;

  const titleEl = sheet.querySelector('.sheet-header h3');
  if (titleEl) titleEl.textContent = '🛡️ Radar Cảnh Báo & NĐ 168';

  const footerRow = sheet.querySelector('.row-2.thumb-row');
  if (footerRow) footerRow.style.display = 'none';

  bodyEl.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div style="padding:10px 12px; border-radius:14px; background:rgba(45,212,191,0.1); border:1px solid rgba(45,212,191,0.3);">
        <div style="font-size:0.75rem; color:var(--text-muted); font-weight:700;">Tuyến đường hiện tại (OSM)</div>
        <div style="font-size:0.92rem; font-weight:800; margin-top:2px;">🛣️ ${esc(st.roadName)} · ${esc(st.roadStructureLabel)}</div>
        <div style="font-size:0.75rem; color:var(--accent); font-weight:700; margin-top:3px;">${vp.icon} ${vp.name} · Giới hạn: <b>${st.maxSpeed ? st.maxSpeed + ' km/h' : 'Cấm lưu thông'}</b> (${esc(st.sourceLabel)})</div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button type="button" class="btn btn-subtle btn-sm" onclick="cycleCockpitVehicle(); openCockpitRadarSheet();">🔄 Đổi xe (${vp.name})</button>
        <button type="button" class="btn btn-subtle btn-sm" onclick="toggleCockpitUrbanZone()">${cfg.isUrban ? '🏙️ Đang: Khu dân cư' : '🛣️ Đang: Ngoài ĐT'}</button>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
        <b style="font-size:0.82rem;">⚖️ Mức phạt quá tốc độ NĐ 168 (${vp.name})</b>
        <span style="font-size:0.72rem; color:var(--text-muted);">📌 ${pins.length} cam đã lưu</span>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px; max-height:210px; overflow-y:auto;">
        ${fines.map(f => `
          <div style="padding:8px 10px; border-radius:12px; background:${f.severity === 'danger' ? 'rgba(239,68,68,0.14)' : 'rgba(255,255,255,0.04)'}; border:1px solid ${f.severity === 'danger' ? 'rgba(239,68,68,0.45)' : 'var(--border)'};">
            <div style="font-size:0.78rem; font-weight:800;">${esc(f.tier)}</div>
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">Phạt tiền: <b style="color:#ef4444;">${esc(f.fine)}</b> · ${esc(f.points)}</div>
          </div>
        `).join('')}
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:2px;">
        <button type="button" class="btn btn-primary btn-sm" onclick="quickSaveCameraFromCockpit(); closeSheet('promptSheet');">📍 Ghim Camera tại đây</button>
        <a href="daily.html" class="btn btn-map btn-sm" style="text-align:center; text-decoration:none;">🛡️ Mở Radar 3D</a>
      </div>
    </div>
  `;
  openSheet('promptSheet');
}

function renderFocusTab() {
  const trip = getTrip();
  const active = trip.steps.find(s => s.trangThai === 'đang đi');
  const next = trip.steps.find(s => s.trangThai === 'chưa đi');
  const targetForWeather = active || next || trip.steps[0];
  if (targetForWeather) {
    const sig = `${targetForWeather.id || ''}|${targetForWeather.diemDen || ''}|${targetForWeather.diaChi || ''}|${targetForWeather.mapLink || ''}`;
    if (sig !== lastSyncedStepSignature) {
      syncDestinationWeatherForStep(targetForWeather);
    }
  }
  const hero = document.getElementById('focusHeroArea');
  const upNextEl = document.getElementById('upNextArea');
  if (!hero) return;

  const speedArcDash = 110 - 110 * Math.min(1, (liveSpeedNum || 0) / 100);
  const speedNeedleDeg = -90 + Math.min(180, ((liveSpeedNum || 0) / 100) * 180);

  if (active) {
    const idx = trip.steps.indexOf(active);
    const daySteps = trip.steps.filter(s => s.day === active.day);
    const aiTips = generateStepAIInsights(active, trip.steps);
    const nextFuelIdx = trip.steps.findIndex((s, i) => i >= idx && detectCategory(s).key === 'fuel');
    const fuelShort = nextFuelIdx === idx
      ? 'Đang di chuyển tới trạm xăng'
      : (nextFuelIdx > idx ? `Còn ${nextFuelIdx - idx} chặng tới trạm xăng` : 'Đủ xăng theo lộ trình');
    const fuelFull = nextFuelIdx === idx
      ? '⛽ Đang di chuyển tới trạm đổ xăng!'
      : (nextFuelIdx > idx ? `⛽ Còn ${nextFuelIdx - idx} chặng tới trạm xăng (${esc(trip.steps[nextFuelIdx].diemDen)})` : '⛽ Không có trạm xăng thêm trong danh sách');

    const weatherAlert = buildWeatherTransitionAlert();
    const wxClickAction = weatherAlert
      ? `speakVietnamese(${JSON.stringify(weatherAlert)}, true)`
      : 'toggleCockpitDrawer()';
    const originWxText = localWeather.temp !== null
      ? `📍 ${localWeather.icon || '🌤️'} ${localWeather.temp}°C ${esc(localWeather.label)}`
      : `📍 🛰️ ${esc(localWeather.label || 'Đang đo GPS')}`;
    const diffBadge = (localWeather.temp !== null && destWeather.temp !== null && (destWeather.temp - localWeather.temp) !== 0)
      ? ` (${destWeather.temp - localWeather.temp > 0 ? '+' : ''}${destWeather.temp - localWeather.temp}°C)`
      : '';
    const destWxText = destWeather.temp !== null
      ? `🏁 ${destWeather.icon || '🌤️'} ${destWeather.temp}°C ${esc(destWeather.label)}${diffBadge}`
      : '🏁 --°C';

    const originWxChip = userPrefs.ai.dualWeather
      ? `<button type="button" class="dest-wx-chip is-origin" onclick="${wxClickAction}" title="Thời tiết tại vị trí hiện tại">${originWxText}</button>`
      : '';
    const destWxChip = userPrefs.ai.dualWeather
      ? `<button type="button" class="dest-wx-chip ${weatherAlert ? 'is-warn' : ''}" onclick="${wxClickAction}" title="Thời tiết tại điểm đến">${destWxText}</button>`
      : '';

    const infoSlides = buildCockpitInfoSlides(active, fuelShort, aiTips, weatherAlert);
    const curSlideIdx = cockpitTickerIndex % infoSlides.length;
    const curSlide = infoSlides[curSlideIdx];

    hero.innerHTML = `
      <div class="cockpit-shell is-live tilt-card spotlight-card">
        <div class="glare-sheen"></div>
        <div class="cockpit-hud">
          <!-- HÀNG 1: TIẾN ĐỘ & 4 NÚT ICON GỌN TRÊN CÙNG 1 DÒNG DUY NHẤT -->
          <div class="hud-top-bar">
            <span class="live-tag"><span class="blink-dot"></span> ${idx + 1}/${trip.steps.length} · ${esc(dmy(active.day))}</span>
            <div class="hud-pills">
              <button class="hud-chip is-ico ${wakeLockSentinel ? 'on' : ''}" onclick="toggleWakeLock()" title="${wakeLockSentinel ? 'Đang giữ sáng màn hình' : 'Bật giữ sáng màn hình'}">${wakeLockSentinel ? '🔆' : '🔅'}</button>
              <button class="hud-chip is-ico" onclick="openAlarmSheet('${active.id}')" title="Đặt báo thức chặng">⏰</button>
              <button class="hud-chip is-ico" onclick="speakCurrentStepBrief()" title="Đọc tóm tắt AI">🔊</button>
              <button class="hud-chip is-ico" onclick="quickSaveCameraFromCockpit()" title="Ghim Camera phạt nguội">📷+</button>
            </div>
          </div>

          <div class="seg" aria-label="Tiến độ trong ngày">${daySteps.map(s => `<i class="${s.trangThai === 'đã đi' ? 'd' : s.id === active.id ? 'a' : ''}"></i>`).join('')}</div>

          <!-- HÀNG 2: THỜI TIẾT ĐIỂM ĐI + ĐIỂM ĐẾN 1 DÒNG TRƯỢT + MỤC TIÊU 1 DÒNG TRƯỢT & THỜI TIẾT ĐÍCH -->
          <div class="route-vector-box">
            <div class="rv-top-split">
              <div class="rv-from-line auto-marquee"><span class="am-track">Từ: <b>${esc(active.diemDi || 'Vị trí hiện tại')}</b></span></div>
              ${originWxChip}
            </div>
            <div class="rv-dest-row">
              <span class="rv-dest-sonar"></span>
              <div class="dest auto-marquee" title="${esc(active.diemDen)}"><span class="am-track">${esc(active.diemDen)}</span></div>
            </div>
            <div class="rv-bottom-split">
              <div class="rv-purpose-full auto-marquee"><span class="am-track">🎯 ${esc(active.mucDich || 'Di chuyển')}</span></div>
              ${destWxChip}
            </div>
          </div>

          <!-- HÀNG 3: ĐỒNG HỒ TỐC ĐỘ + BIỂN BÁO ĐỘNG / THỜI GIAN -->
          <div class="gauges">
            <div id="hudSpeedGaugeBox" class="gauge is-speed-gauge ${getCockpitRadarSnapshot().isOverSpeed ? 'is-overspeed' : (getCockpitRadarSnapshot().isWarnSpeed ? 'is-warn' : '')}">
              <button type="button" id="hudMiniLimitSign" class="mini-vn-sign ${getCockpitRadarSnapshot().maxSpeed === 0 && getCockpitRadarSnapshot().roadType === 'motorway' ? 'is-ban' : ''}" title="Giới hạn tốc độ hiện tại">${getCockpitRadarSnapshot().maxSpeed === 0 && getCockpitRadarSnapshot().roadType === 'motorway' ? 'CẤM' : (getCockpitRadarSnapshot().maxSpeed || '--')}</button>
              <svg class="gauge-arc" viewBox="0 0 80 44" aria-hidden="true">
                <path d="M 8 38 A 32 32 0 0 1 72 38" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6" stroke-linecap="round"/>
                <path id="hudSpeedArc" d="M 8 38 A 32 32 0 0 1 72 38" fill="none" stroke="#2dd4bf" stroke-width="6" stroke-linecap="round" stroke-dasharray="110" stroke-dashoffset="${speedArcDash}"/>
                <g id="hudSpeedNeedle" style="transform: rotate(${speedNeedleDeg}deg);">
                  <line x1="40" y1="38" x2="40" y2="12" stroke="#f5a000" stroke-width="2.4" stroke-linecap="round"/>
                  <circle cx="40" cy="38" r="3.5" fill="#f5a000"/>
                </g>
              </svg>
              <b id="hudSpeedVal">${esc(liveSpeedKmh || '0 km/h')}</b>
              <span>Tốc độ GPS</span>
            </div>
            <div class="gauge" style="display:flex; flex-direction:column; justify-content:center;">
              <b id="hudTimerVal" style="color:var(--signal);">00:00</b>
              <span>Đã chạy</span>
            </div>
            <div class="gauge" style="display:flex; flex-direction:column; justify-content:center;">
              <b>${esc(T(active.timeDen)) || '--:--'}</b>
              <span>Dự kiến đến</span>
            </div>
          </div>

          <!-- HÀNG 4: CỤM NÚT ĐIỀU KHIỂN NẰM TRỌN TRONG KHUNG MÀN HÌNH ĐẦU -->
          <div class="cockpit-primary-actions">
            <a href="${getMapUrl(active)}" target="_blank" rel="noopener" class="btn btn-map btn-shimmer ripple-host">🧭 Dẫn đường</a>
            <button class="btn btn-success ripple-host" onclick="openArriveSheet('${active.id}')">✓ Đã đến nơi</button>
          </div>

          <div class="acts">
            <button class="act ripple-host" onclick="shiftRemainingSchedule(15)"><em>⏱</em>+15p</button>
            <button class="act ripple-host" onclick="shiftRemainingSchedule(30)"><em>⏱</em>+30p</button>
            <button class="act ripple-host" onclick="openEditSheet('${active.id}')"><em>✏️</em>Sửa</button>
            <button class="act ripple-host" onclick="skipCurrentStep()"><em>⏭</em>Bỏ qua</button>
          </div>

          <!-- HÀNG 5: THANH CẢNH BÁO SỚM RADAR -->
          ${renderCockpitRadarStripHtml()}

          <!-- HÀNG 6: Ô THÔNG TIN XOAY VÒNG DUY NHẤT (GHI CHÚ · NHIÊN LIỆU · AI · ĐỊA CHỈ) -->
          <div class="cockpit-info-ticker" id="cockpitInfoTicker" data-count="${infoSlides.length}">
            <button type="button" class="cit-nav-btn" onclick="stepCockpitTicker(-1)" title="Mục trước">‹</button>
            <div class="cit-body" onclick="toggleCockpitDrawer()" role="button" tabindex="0" title="Chạm để xem tất cả thông tin cùng lúc">
              <span class="cit-badge ${curSlide.cls}">${curSlide.icon} ${curSlide.tag}</span>
              <span class="cit-text auto-marquee"><span id="citText" class="am-track">${curSlide.text}</span></span>
            </div>
            <button type="button" class="cit-count-btn" onclick="stepCockpitTicker(1)" title="Chuyển mục tiếp theo">
              <span id="citCounter">${curSlideIdx + 1}/${infoSlides.length}</span> ›
            </button>
          </div>

          <!-- NGĂN XEM TẤT CẢ (MỞ KHI CHẠM VÀO Ô THÔNG TIN XOAY VÒNG) -->
          <div class="cockpit-drawer ${cockpitDrawerOpen ? 'open' : ''}" id="cockpitDrawer">
            <div class="cockpit-drawer-body">
              <div class="ai-copilot-banner">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                  <span class="ai-badge">🤖 AI CO-PILOT PHÂN TÍCH CHẶNG</span>
                  <button class="btn btn-subtle btn-xs ripple-host" onclick="speakCurrentStepBrief()">🔊 Đọc tất cả</button>
                </div>
                ${aiTips.map(t => `<div style="font-size:0.78rem; line-height:1.4; margin-top:4px;">${t}</div>`).join('')}
              </div>
              <div class="address-box"><b>📍 Địa chỉ:</b> ${esc(active.diaChi || 'Chưa cập nhật')}</div>
              ${active.note ? `<div class="note-box"><b>📝 Ghi chú:</b> ${esc(active.note)}</div>` : ''}
              <div class="fuel-banner">${fuelFull}</div>
              ${weatherAlert ? `<div class="wr-alert" style="margin-bottom:8px;"><span>⚠️ ${esc(weatherAlert)}</span></div>` : ''}
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                <button class="btn btn-subtle btn-sm ripple-host" onclick="shareStepLocation('${active.id}')">📤 Chia sẻ tọa độ</button>
                <button class="btn btn-subtle btn-sm ripple-host" onclick="toggleCockpitDrawer()">▲ Thu gọn</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    updateLegTimer();
    startCockpitTickerTimer();
    requestAnimationFrame(() => SmartMarqueeEngine.refreshAll(hero));
  } else if (next) {
    const idx = trip.steps.indexOf(next);
    const aiTips = generateStepAIInsights(next, trip.steps);

    hero.innerHTML = `
      <div class="cockpit-shell tilt-card spotlight-card">
        <div class="glare-sheen"></div>
        <div class="cockpit-hud">
          <div class="hud-top-bar" style="margin-bottom:8px;">
            <span class="live-tag" style="background:rgba(45,212,191,0.2); color:var(--accent); border:1px solid rgba(45,212,191,0.4);">SẴN SÀNG · ${idx + 1}/${trip.steps.length}</span>
            <div class="hud-pills">
              <button class="hud-chip" onclick="openAlarmSheet('${next.id}')">⏰ Báo thức</button>
              <button class="hud-chip" onclick="jumpToActiveInPlan()">☰ Lịch trình</button>
            </div>
          </div>
          <div class="from" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Từ: <b>${esc(next.diemDi || 'Vị trí hiện tại')}</b></div>
          <div class="dest">${esc(next.diemDen)}</div>
          <div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:9px;">🕒 <b>${esc(next.timeDi || 'Linh hoạt')}</b> · 🎯 ${esc(next.mucDich || 'Di chuyển')}</div>

          <!-- RADAR CẢNH BÁO SỚM & CHIP THỜI TIẾT 2 ĐẦU TUYẾN -->
          ${userPrefs.ai.dualWeather ? `
            <div style="margin-bottom:7px;">
              <span class="dest-wx-chip ${buildWeatherTransitionAlert() ? 'is-warn' : ''}" style="display:inline-flex; max-width:100%;">
                📍 ${localWeather.temp !== null ? `${localWeather.icon || '📍'} ${localWeather.temp}°C (${esc(localWeather.label)})` : '🛰️ Đang đo GPS'} ➔ 🏁 ${destWeather.temp !== null ? `${destWeather.icon || '🌤️'} ${destWeather.temp}°C (${esc(destWeather.label)})` : '--°C'}
              </span>
            </div>
          ` : ''}
          ${renderCockpitRadarStripHtml()}

          <!-- NÚT HÀNH ĐỘNG CHÍNH NẰM NGAY TRÊN CÙNG -->
          <div class="cockpit-primary-actions">
            <button class="btn btn-primary btn-shimmer ripple-host" onclick="startJourneyFlow()">🚀 Bắt đầu hành trình</button>
            <a href="${getMapUrl(next)}" target="_blank" rel="noopener" class="btn btn-map ripple-host">🗺️ Mở Maps</a>
          </div>

          ${next.note ? `<div class="cockpit-quick-badges"><span class="cq-pill is-note">📝 ${esc(next.note)}</span></div>` : ''}

          <div class="cockpit-drawer ${cockpitDrawerOpen ? 'open' : ''}" id="cockpitDrawer">
            <button type="button" class="cockpit-drawer-toggle" onclick="toggleCockpitDrawer()">
              <span>🤖 Phân tích AI Co-Pilot (${aiTips.length}) & Địa chỉ chi tiết</span>
              <span class="drawer-chev">▾</span>
            </button>
            <div class="cockpit-drawer-body">
              <div class="ai-copilot-banner">
                <span class="ai-badge">🤖 AI CO-PILOT CHUẨN BỊ LỘ TRÌNH</span>
                ${aiTips.map(t => `<div style="font-size:0.79rem; line-height:1.42; margin-top:4px;">${t}</div>`).join('')}
              </div>
              <div class="address-box"><b>📍 Địa chỉ:</b> ${esc(next.diaChi || 'Chưa cập nhật')}</div>
              ${next.note ? `<div class="note-box"><b>📝 Ghi chú:</b> ${esc(next.note)}</div>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  } else {
    hero.innerHTML = `<div class="card" style="text-align:center; padding:30px 16px;"><h3>🏆 Hoàn thành xuất sắc!</h3><p style="color:var(--text-muted); margin-top:6px;">Bạn đã đi qua tất cả điểm dừng trong kế hoạch.</p></div>`;
  }

  const upcoming = trip.steps.filter(s => s.trangThai === 'chưa đi' && (!next || s.id !== next.id || active)).slice(0, 4);
  if (upNextEl) {
    upNextEl.innerHTML = upcoming.length ? `
      <div class="card" style="margin-top:12px;">
        <div class="card-title" style="margin-bottom:6px;">⏭️ Các chặng tiếp theo</div>
        ${upcoming.map(u => {
      const cat = detectCategory(u);
      return `
            <div class="queue-item">
              <div style="min-width:0; flex:1;">
                <div style="font-weight:800; font-size:0.92rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cat.icon} ${esc(u.diemDen)}</div>
                <div style="font-size:0.76rem; color:var(--text-muted);">🕒 ${esc(u.timeDi || 'Linh hoạt')} • ${esc(u.mucDich || '')}</div>
              </div>
              <button class="btn btn-subtle btn-xs ripple-host" onclick="openAlarmSheet('${u.id}')">⏰</button>
              <button class="btn btn-subtle btn-xs ripple-host" onclick="activateStepById('${u.id}')">Đi ngay</button>
            </div>
          `;
    }).join('')}
      </div>
    ` : '';
  }
}

function speakCurrentStepBrief() {
  const trip = getTrip();
  const step = trip.steps.find(s => s.trangThai === 'đang đi') || trip.steps.find(s => s.trangThai === 'chưa đi');
  if (!step) return;
  const tips = generateStepAIInsights(step, trip.steps).map(t => t.replace(/<[^>]+>/g, '')).join(' ');
  const wAlert = buildWeatherTransitionAlert();
  speakVietnamese(`Chặng tiếp theo: ${step.diemDen}. Địa chỉ: ${step.diaChi}. ${tips} ${wAlert}`, true);
}

/* -------------------- TAB 3: TIMELINE LỊCH TRÌNH (DEBOUNCED SEARCH) -------------------- */
let searchDebounceTimer = null;
function debouncedRenderPlanTab() {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(renderPlanTab, 160);
}

function renderPlanTab() {
  const trip = getTrip();
  const days = [...new Set(trip.steps.map(s => s.day).filter(Boolean))];
  if (selectedDay !== 'ALL' && !days.includes(selectedDay)) selectedDay = 'ALL';

  document.getElementById('dayChips').innerHTML =
    `<button class="day-chip ${selectedDay === 'ALL' ? 'active' : ''}" onclick="selectedDay='ALL';renderPlanTab()">Tất cả (${trip.steps.length})</button>` +
    days.map((d, i) => `<button class="day-chip ${selectedDay === d ? 'active' : ''}" onclick="selectedDay='${d}';renderPlanTab()">Ngày ${i + 1} (${dmy(d)})</button>`).join('');

  const cats = [
    { key: 'ALL', label: 'Tất cả' },
    { key: 'fuel', label: '⛽ Đổ xăng' },
    { key: 'food', label: '🍜 Ăn uống' },
    { key: 'stay', label: '🏨 Lưu trú' },
    { key: 'spot', label: '📸 Check-in' }
  ];
  document.getElementById('catFilterBar').innerHTML = cats.map(c =>
    `<button class="cat-pill ${selectedCat === c.key ? 'active' : ''}" onclick="selectedCat='${c.key}';renderPlanTab()">${c.label}</button>`
  ).join('');

  const kw = (document.getElementById('searchInput').value || '').toLowerCase().trim();
  const st = document.getElementById('statusFilter').value;

  const filtered = trip.steps.filter(s => {
    if (selectedDay !== 'ALL' && s.day !== selectedDay) return false;
    if (selectedCat !== 'ALL' && detectCategory(s).key !== selectedCat) return false;
    if (st !== 'all' && s.trangThai !== st) return false;
    if (kw && !`${s.diemDen} ${s.diemDi} ${s.diaChi} ${s.mucDich} ${s.note || ''}`.toLowerCase().includes(kw)) return false;
    return true;
  });

  const container = document.getElementById('timelineContainer');
  if (!filtered.length) {
    container.innerHTML = `<div class="card" style="text-align:center; padding:28px; color:var(--text-muted);">Không tìm thấy chặng nào phù hợp bộ lọc.</div>`;
    return;
  }

  const grp = {};
  filtered.forEach(s => { const k = s.day || 'Khác'; (grp[k] = grp[k] || []).push(s); });

  let cardIndex = 0;
  container.innerHTML = Object.keys(grp).map(d => {
    const di = days.indexOf(d);
    return `
    <div class="dh">
      <b>${di >= 0 ? `Ngày ${di + 1} · ${dmy(d)}` : esc(d)}</b>
      <span>${grp[d].filter(x => x.trangThai === 'đã đi').length}/${grp[d].length} chặng</span>
    </div>
    ${grp[d].map(s => {
      const cat = detectCategory(s);
      const cls = s.trangThai === 'đang đi' ? 'is-active' : (s.trangThai === 'đã đi' ? 'is-done' : '');
      const dotColor = s.trangThai === 'đang đi' ? 'var(--signal)' : (s.trangThai === 'đã đi' ? 'var(--success)' : 'var(--text-muted)');
      const hasAlarm = (appState.activeAlarms || []).find(a => a.stepId === s.id);
      const staggerClass = cardIndex < 10 ? `stagger-in` : '';
      const staggerStyle = cardIndex < 10 ? `style="--stagger-i:${cardIndex++}"` : '';

      return `
        <div class="tr ${cls} ${staggerClass}" ${staggerStyle} id="step_${s.id}">
          <div class="tr-time"><b>${esc(T(s.timeDi)) || '--:--'}</b><span>${esc(T(s.timeDen))}</span></div>
          <div class="tr-rail"><i></i></div>
          <div class="tr-card" onclick="toggleTimelineCard('${s.id}', event)">
            <div class="tr-head">
              <div class="tr-ico">${cat.icon}</div>
              <div class="tr-main">
                <div class="tr-title">${esc(s.diemDen)}</div>
                <div class="tr-sub">${esc(s.mucDich || 'Di chuyển')}${s.timeDiChuyen ? ' · 🛵 ' + esc(s.timeDiChuyen) : ''}${hasAlarm ? ' · ⏰ ' + hasAlarm.timeStr : ''}</div>
              </div>
              <span class="dot-st" style="background:${dotColor}" title="${esc(s.trangThai)}"></span>
              <span class="tr-chev">▾</span>
            </div>
            <div class="tr-more" onclick="event.stopPropagation()">
              ${s.diemDi ? `<div style="margin-bottom:4px;"><b>🚩 Từ:</b> ${esc(s.diemDi)}</div>` : ''}
              <div style="margin-bottom:4px;"><b>📍 Địa chỉ:</b> ${esc(s.diaChi || 'Chưa cập nhật')}</div>
              ${s.note ? `<div style="color:var(--purple); font-weight:700; margin-bottom:4px;">📝 ${esc(s.note)}</div>` : ''}
              ${s.thucTe > 0 ? `<div style="color:var(--success); font-weight:700; margin-bottom:4px;">💵 Đã chi: ${fmtMoney(s.thucTe)}</div>` : ''}
              <div class="tr-acts">
                <a href="${getMapUrl(s)}" target="_blank" rel="noopener" class="btn btn-map btn-xs">🗺️ Dẫn đường</a>
                <button class="btn btn-subtle btn-xs" onclick="openAlarmSheet('${s.id}')">⏰ Báo thức</button>
                ${s.trangThai !== 'đang đi' ? `<button class="btn btn-primary btn-xs" onclick="activateStepById('${s.id}')">🚀 Đi chặng này</button>` : `<button class="btn btn-success btn-xs" onclick="openArriveSheet('${s.id}')">✓ Đã đến</button>`}
                <button class="btn btn-subtle btn-xs" onclick="openEditSheet('${s.id}')">✏️ Sửa</button>
                <button class="btn btn-subtle btn-xs" onclick="moveStepOrder('${s.id}', -1)" title="Đẩy lên">⬆️</button>
                <button class="btn btn-subtle btn-xs" onclick="moveStepOrder('${s.id}', 1)" title="Lùi xuống">⬇️</button>
                <button class="btn btn-danger btn-xs" onclick="deleteStep('${s.id}')">🗑️ Xóa</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('')}
  `;
  }).join('');
}

function toggleTimelineCard(id, event) {
  if (event && event.target.closest('a, button')) return;
  document.getElementById(`step_${id}`)?.classList.toggle('open');
}

/* -------------------- TAB 4: AI CONTROL CENTER, EXPENSE, PACKLIST -------------------- */
function renderMoreTab() {
  const trip = getTrip();

  const aiPanel = document.getElementById('aiControlPanel');
  if (aiPanel) {
    aiPanel.innerHTML = AI_MODULES_META.map(m => {
      const isOn = !!userPrefs.ai[m.key];
      return `
        <div class="ai-feat-row">
          <div style="min-width:0; flex:1;">
            <div style="font-weight:800; font-size:0.86rem;">${m.icon} ${m.name}</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${m.desc}</div>
          </div>
          <div class="switch-toggle ${isOn ? 'on' : ''}" onclick="toggleAiModule('${m.key}')"></div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('groupSizeInput').value = trip.groupSize || 2;
  const totalSpent = getTotalSpent(trip);
  const perPerson = Math.round(totalSpent / (trip.groupSize || 1));
  document.getElementById('expTotalText').textContent = fmtMoney(totalSpent);
  document.getElementById('expPerPersonText').textContent = fmtMoney(perPerson);

  const expList = document.getElementById('expenseListArea');
  if (!trip.expenses.length) {
    expList.innerHTML = `<div style="font-size:0.8rem; color:var(--text-muted); text-align:center; padding:8px;">Chưa có khoản chi nào được ghi.</div>`;
  } else {
    expList.innerHTML = trip.expenses.map(e => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px dashed var(--border);">
        <div style="min-width:0; flex:1;">
          <div style="font-weight:700; font-size:0.86rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(e.title)}</div>
          <div style="font-size:0.74rem; color:var(--text-muted);">${e.time || ''}</div>
        </div>
        <div style="font-family:var(--font-mono); font-weight:800; color:var(--success); margin:0 8px;">${fmtMoney(e.amount)}</div>
        <button onclick="deleteExpense('${e.id}')" style="border:none; background:none; color:var(--danger); font-weight:800; padding:4px; cursor:pointer;">✕</button>
      </div>
    `).join('');
  }

  const donePk = trip.packlist.filter(p => p.done).length;
  document.getElementById('packProgressBadge').textContent = `${donePk}/${trip.packlist.length}`;
  document.getElementById('checklistArea').innerHTML = trip.packlist.map(p => `
    <label class="check-item ${p.done ? 'checked' : ''}">
      <input type="checkbox" ${p.done ? 'checked' : ''} onchange="togglePackItem('${p.id}')">
      <span style="flex:1; font-size:0.88rem; font-weight:600;">${esc(p.text)}</span>
      <button type="button" onclick="deletePackItem('${p.id}')" style="border:none; background:none; color:var(--text-muted); padding:4px; cursor:pointer;">✕</button>
    </label>
  `).join('');
}

function toggleAiModule(key) {
  userPrefs.ai[key] = !userPrefs.ai[key];
  savePrefs();
  applyPrefs();
  renderAll();
  showToast(userPrefs.ai[key] ? '✅ Đã bật tính năng AI' : '⏸️ Đã tắt tính năng AI');
}

function updateGroupSize(val) {
  const n = Math.max(1, parseInt(val, 10) || 1);
  getTrip().groupSize = n; saveState(); renderAll();
}

function addQuickExpense() {
  const note = document.getElementById('expNoteInput').value.trim();
  const amt = parseFloat(document.getElementById('expAmtInput').value);
  const cat = document.getElementById('expCatInput').value;
  if (!note || isNaN(amt) || amt <= 0) { showToast('⚠️ Nhập tên khoản chi và số tiền'); return; }
  getTrip().expenses.unshift({
    id: 'exp_' + Date.now(), title: note, cat, amount: amt,
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  });
  document.getElementById('expNoteInput').value = '';
  document.getElementById('expAmtInput').value = '';
  saveState(); renderAll(); showToast(`💸 Đã ghi chi ${fmtMoney(amt)}`);
}

function deleteExpense(id) {
  const trip = getTrip();
  trip.expenses = trip.expenses.filter(x => x.id !== id);
  saveState(); renderAll();
}

function togglePackItem(id) {
  const item = getTrip().packlist.find(x => x.id === id);
  if (item) { item.done = !item.done; saveState(); renderMoreTab(); }
}

function addPackItem() {
  const inp = document.getElementById('newPackInput');
  const txt = inp.value.trim();
  if (!txt) return;
  getTrip().packlist.push({ id: 'pk_' + Date.now(), text: txt, done: false });
  inp.value = ''; saveState(); renderMoreTab();
}

function deletePackItem(id) {
  const trip = getTrip();
  trip.packlist = trip.packlist.filter(x => x.id !== id);
  saveState(); renderMoreTab();
}

/* -------------------- THUMB ACTION BAR -------------------- */
function renderThumbBar() {
  const bar = document.getElementById('thumbActionBar');
  const trip = getTrip();
  const active = trip.steps.find(s => s.trangThai === 'đang đi');

  if (currentTab === 'now') {
    if (active) {
      // Cockpit HUD already has large Maps & Arrive buttons — hide duplicate bottom bar to maximize screen space!
      bar.style.display = 'none';
      document.body.classList.add('no-thumb-bar');
      return;
    } else {
      bar.style.display = 'flex';
      document.body.classList.remove('no-thumb-bar');
      bar.innerHTML = `
        <button class="btn btn-primary btn-shimmer ripple-host" style="flex:1;" onclick="startJourneyFlow()">🚀 Bắt đầu hành trình</button>
        <button class="btn btn-subtle ripple-host" onclick="openEditSheet(null)">＋ Thêm điểm</button>
      `;
    }
  } else if (currentTab === 'dash') {
    bar.style.display = 'flex';
    document.body.classList.remove('no-thumb-bar');
    bar.innerHTML = `
      <button class="btn btn-primary btn-shimmer ripple-host" style="flex:1;" onclick="startJourneyFlow()">🚀 Bắt đầu hành trình</button>
      <button class="btn btn-subtle ripple-host" onclick="switchTab('now')">🧭 Co-Pilot</button>
    `;
  } else if (currentTab === 'plan') {
    bar.style.display = 'flex';
    document.body.classList.remove('no-thumb-bar');
    bar.innerHTML = `
      <button class="btn btn-primary ripple-host" style="flex:1;" onclick="openEditSheet(null)">＋ Thêm chặng mới</button>
      <button class="btn btn-subtle ripple-host" onclick="jumpToActiveInPlan()">🎯 Chặng hiện tại</button>
    `;
  } else {
    bar.style.display = 'flex';
    document.body.classList.remove('no-thumb-bar');
    bar.innerHTML = `
      <button class="btn btn-primary ripple-host" style="flex:1;" onclick="exportToExcel()">📤 Xuất Excel (.xlsx)</button>
      <button class="btn btn-subtle ripple-host" onclick="switchTab('now')">🧭 Hành trình</button>
    `;
  }
}

/* ==========================================================================
   CRUD CHẶNG & LAZY EXCEL IMPORT/EXPORT
   ========================================================================== */
function openEditSheet(id) {
  const form = document.getElementById('recordForm'); form.reset();
  if (id) {
    const s = getTrip().steps.find(x => x.id === id);
    if (!s) return;
    document.getElementById('editSheetTitle').textContent = 'Chỉnh sửa chặng';
    document.getElementById('recId').value = s.id;
    document.getElementById('recDay').value = s.day || '';
    document.getElementById('recStatus').value = s.trangThai || 'chưa đi';
    document.getElementById('recDiemDen').value = s.diemDen || '';
    document.getElementById('recDiemDi').value = s.diemDi || '';
    document.getElementById('recDiaChi').value = s.diaChi || '';
    document.getElementById('recMapLink').value = s.mapLink || '';
    document.getElementById('recTimeDi').value = s.timeDi || '';
    document.getElementById('recTimeDen').value = s.timeDen || '';
    document.getElementById('recTimeDiChuyen').value = s.timeDiChuyen || '';
    document.getElementById('recTimeLuuTru').value = s.timeLuuTru || '';
    document.getElementById('recMucDich').value = s.mucDich || '';
    document.getElementById('recNote').value = s.note || '';
    document.getElementById('recCpAnUong').value = s.cpAnUong || 0;
    document.getElementById('recCpVuiChoi').value = s.cpVuiChoi || 0;
    document.getElementById('recCpLuuTru').value = s.cpLuuTru || 0;
    document.getElementById('recCpDiChuyen').value = s.cpDiChuyen || 0;
    document.getElementById('recThucTe').value = s.thucTe || 0;
  } else {
    document.getElementById('editSheetTitle').textContent = 'Thêm chặng mới';
    document.getElementById('recId').value = '';
    const days = [...new Set(getTrip().steps.map(x => x.day).filter(Boolean))];
    document.getElementById('recDay').value = selectedDay !== 'ALL' ? selectedDay : (days[0] || '12/26/2026');
  }
  CustomSelectEngine.sync('recStatus', 'recStatusCustom', { minWidth: 180 });
  openSheet('editSheet');
}

function saveRecord(e) {
  e.preventDefault();
  const trip = getTrip();
  const id = document.getElementById('recId').value;
  const obj = {
    id: id || 'step_' + Date.now(),
    day: document.getElementById('recDay').value.trim(),
    trangThai: document.getElementById('recStatus').value,
    diemDen: document.getElementById('recDiemDen').value.trim(),
    diemDi: document.getElementById('recDiemDi').value.trim(),
    diaChi: document.getElementById('recDiaChi').value.trim(),
    mapLink: document.getElementById('recMapLink').value.trim(),
    timeDi: document.getElementById('recTimeDi').value.trim(),
    timeDen: document.getElementById('recTimeDen').value.trim(),
    timeDiChuyen: document.getElementById('recTimeDiChuyen').value.trim(),
    timeLuuTru: document.getElementById('recTimeLuuTru').value.trim(),
    mucDich: document.getElementById('recMucDich').value.trim(),
    note: document.getElementById('recNote').value.trim(),
    cpAnUong: parseFloat(document.getElementById('recCpAnUong').value) || 0,
    cpVuiChoi: parseFloat(document.getElementById('recCpVuiChoi').value) || 0,
    cpLuuTru: parseFloat(document.getElementById('recCpLuuTru').value) || 0,
    cpDiChuyen: parseFloat(document.getElementById('recCpDiChuyen').value) || 0,
    thucTe: parseFloat(document.getElementById('recThucTe').value) || 0
  };
  if (obj.trangThai === 'đang đi') {
    trip.steps.forEach(x => { if (x.id !== obj.id && x.trangThai === 'đang đi') x.trangThai = 'chưa đi'; });
    obj.startedAt = Date.now();
  }
  if (id) {
    const idx = trip.steps.findIndex(x => x.id === id);
    if (idx >= 0) trip.steps[idx] = obj;
  } else trip.steps.push(obj);
  lastSyncedStepSignature = ''; saveState(); closeSheet('editSheet'); renderAll(); showToast('💾 Đã lưu chặng thành công');
}

function deleteStep(id) {
  const trip = getTrip();
  trip.steps = trip.steps.filter(x => x.id !== id);
  saveState(); renderAll(); showToast('🗑️ Đã xóa chặng');
}

function switchTrip(id) { appState.activeTripId = id; selectedDay = 'ALL'; saveState(); renderAll(); }
function createNewTrip(clone) {
  const name = document.getElementById('newTripName').value.trim();
  if (!name) { showToast('Nhập tên lịch trình mới'); return; }
  const id = 'trip_' + Date.now();
  appState.trips[id] = {
    id, name, groupSize: 2, expenses: [],
    packlist: JSON.parse(JSON.stringify(DEFAULT_PACKLIST)),
    steps: clone ? JSON.parse(JSON.stringify(getTrip().steps)) : []
  };
  appState.activeTripId = id; document.getElementById('newTripName').value = '';
  saveState(); renderAll(); showToast(`✨ Đã tạo: ${name}`);
}
function deleteCurrentTrip() {
  const keys = Object.keys(appState.trips);
  if (keys.length <= 1) { showToast('Cần giữ lại ít nhất 1 lịch trình'); return; }
  delete appState.trips[appState.activeTripId];
  appState.activeTripId = Object.keys(appState.trips)[0];
  saveState(); renderAll(); showToast('Đã xóa lịch trình');
}

async function handleExcelUpload(e) {
  const file = e.target.files[0]; if (!file) return;
  try {
    const XLSX = await ensureXlsxLoaded();
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array', cellDates: false });
        const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes('plan')) || wb.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: false, defval: '' });
        let hIdx = -1, col = {};
        for (let i = 0; i < Math.min(rows.length, 20); i++) {
          const r = rows[i].map(c => String(c).toLowerCase().trim());
          if (r.includes('điểm đến') || r.includes('diem den')) {
            hIdx = i;
            r.forEach((t, idx) => {
              if (t === 'day' || t === 'ngày') col.day = idx;
              else if (t === 'time đi') col.timeDi = idx;
              else if (t === 'time đến') col.timeDen = idx;
              else if (t === 'time di chuyển') col.timeDiChuyen = idx;
              else if (t === 'time lưu trú') col.timeLuuTru = idx;
              else if (t === 'điểm đi') col.diemDi = idx;
              else if (t === 'điểm đến') col.diemDen = idx;
              else if (t === 'địa chỉ') col.diaChi = idx;
              else if (t.includes('map')) col.mapLink = idx;
              else if (t === 'mục đích') col.mucDich = idx;
              else if (t.includes('ghi chú') || t === 'note') col.note = idx;
              else if (t.includes('ăn uống')) col.cpAnUong = idx;
              else if (t.includes('vui chơi')) col.cpVuiChoi = idx;
              else if (t.includes('lưu trú') && t.includes('chi phí')) col.cpLuuTru = idx;
              else if (t.includes('di chuyển') && t.includes('chi phí')) col.cpDiChuyen = idx;
              else if (t.includes('thực tế')) col.thucTe = idx;
              else if (t.includes('trạng thái')) col.trangThai = idx;
            });
            break;
          }
        }
        if (hIdx === -1) { showToast('❌ Không tìm thấy cột "Điểm đến"'); return; }
        const steps = [];
        for (let i = hIdx + 1; i < rows.length; i++) {
          const r = rows[i]; const dd = String(r[col.diemDen] || '').trim();
          if (!dd || dd.toLowerCase().startsWith('tổng')) continue;
          const st = String(r[col.trangThai] || 'chưa đi').toLowerCase().trim();
          steps.push({
            id: 'xl_' + Date.now() + '_' + i,
            day: String(r[col.day] || '').trim(),
            timeDi: String(r[col.timeDi] || '').trim(),
            timeDen: String(r[col.timeDen] || '').trim(),
            timeDiChuyen: String(r[col.timeDiChuyen] || '').trim(),
            timeLuuTru: String(r[col.timeLuuTru] || '').trim(),
            diemDi: String(r[col.diemDi] || '').trim(),
            diemDen: dd,
            diaChi: String(r[col.diaChi] || '').trim(),
            mapLink: String(r[col.mapLink] || '').trim(),
            mucDich: String(r[col.mucDich] || '').trim(),
            note: String(r[col.note] || '').trim(),
            cpAnUong: parseNum(r[col.cpAnUong]),
            cpVuiChoi: parseNum(r[col.cpVuiChoi]),
            cpLuuTru: parseNum(r[col.cpLuuTru]),
            cpDiChuyen: parseNum(r[col.cpDiChuyen]),
            thucTe: parseNum(r[col.thucTe]),
            trangThai: ['đã đi', 'đang đi', 'chưa đi'].includes(st) ? st : 'chưa đi'
          });
        }
        const newId = 'trip_' + Date.now();
        appState.trips[newId] = {
          id: newId, name: file.name.replace(/\.(xlsx|xls)$/i, ''), groupSize: 2,
          expenses: [], packlist: JSON.parse(JSON.stringify(DEFAULT_PACKLIST)), steps
        };
        appState.activeTripId = newId; saveState(); renderAll(); showToast(`✅ Đã nhập ${steps.length} chặng từ Excel!`);
      } catch (err) { showToast('❌ Lỗi đọc file Excel'); }
    };
    reader.readAsArrayBuffer(file);
  } catch (err) {
    showToast('❌ Không thể tải bộ xử lý Excel (kiểm tra mạng)');
  }
  e.target.value = '';
}

async function exportToExcel() {
  const trip = getTrip();
  const header = ['Day', 'Time đi', 'Time đến', 'Time di chuyển', 'Time lưu trú', 'Điểm đi', 'Điểm đến', 'Địa chỉ', 'Link google map', 'Mục đích', 'Ghi chú', 'Chi phí ăn uống', 'Chi phí vui chơi', 'Chi phí lưu trú', 'Chi phí di chuyển', 'Chi phí thực tế', 'Trạng thái'];
  const rows = trip.steps.map(s => [s.day, s.timeDi, s.timeDen, s.timeDiChuyen, s.timeLuuTru, s.diemDi, s.diemDen, s.diaChi, s.mapLink, s.mucDich, s.note || '', s.cpAnUong || 0, s.cpVuiChoi || 0, s.cpLuuTru || 0, s.cpDiChuyen || 0, s.thucTe || 0, s.trangThai]);
  const safeName = trip.name.replace(/[^a-zA-Z0-9\u00C0-\u1EF9 ]/g, '_');
  try {
    const XLSX = await ensureXlsxLoaded();
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Plan detail');
    XLSX.writeFile(wb, `${safeName}.xlsx`);
    showToast('📤 Đã xuất file Excel!');
  } catch (err) {
    const csv = '\uFEFF' + [header, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('📴 Đang ngoại tuyến: Đã xuất dự phòng file CSV!');
  }
}

async function downloadTemplateExcel() {
  try {
    const XLSX = await ensureXlsxLoaded();
    const header = ['Day', 'Time đi', 'Time đến', 'Time di chuyển', 'Time lưu trú', 'Điểm đi', 'Điểm đến', 'Địa chỉ', 'Link google map', 'Mục đích', 'Ghi chú', 'Chi phí ăn uống', 'Chi phí vui chơi', 'Chi phí lưu trú', 'Chi phí di chuyển', 'Chi phí thực tế', 'Trạng thái'];
    const sample = ['12/26/2026', '06:00 => 12/26/2026', '07:30 => 12/26/2026', '1 tiếng 30 phút', '30 phút', 'Nhà', 'Quán Phở Sáng', '123 Đường Trần Phú, Đà Lạt', 'https://maps.google.com', 'Ăn sáng', 'Quán đông nên đi sớm', 60000, 0, 0, 0, 60000, 'chưa đi'];
    const ws = XLSX.utils.aoa_to_sheet([header, sample]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Plan detail');
    XLSX.writeFile(wb, 'Mau_Lich_Trinh_PhuotNav_Ultra.xlsx');
  } catch (err) {
    showToast('❌ Không thể tải file mẫu (kiểm tra mạng)');
  }
}

function getTotalSpent(trip) {
  const stepSum = (trip.steps || []).reduce((acc, s) => acc + (Number(s.thucTe) || 0), 0);
  const unlinkedExpSum = (trip.expenses || []).filter(e => !e.stepId).reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  return stepSum + unlinkedExpSum;
}

function backupJson() {
  const b = new Blob([JSON.stringify({ state: appState, prefs: userPrefs }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'PhuotNav-backup.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  showToast('⬇️ Đã tải file sao lưu JSON');
}

function restoreJson(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result), st = d.state || d;
      if (!st || !st.trips || !Object.keys(st.trips).length) throw 0;
      appState = st;
      if (d.prefs) { userPrefs = { ...userPrefs, ...d.prefs, ui: { ...UI_DEF, ...(d.prefs.ui || {}) } }; savePrefs(); }
      saveState(); applyPrefs(); renderAll(); showToast('⬆️ Đã khôi phục dữ liệu!');
    } catch { showToast('❌ File JSON không hợp lệ'); }
  };
  r.readAsText(f); e.target.value = '';
}

function parseNum(v) { const n = parseFloat(String(v || '0').replace(/[^0-9.-]/g, '')); return isNaN(n) ? 0 : n; }
function fmtMoney(n) { return Math.round(n).toLocaleString('vi-VN') + 'đ'; }
function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/* ==========================================================================
   SMOOTH NUMBER COUNTER, BOTTOM SHEET & TOAST CONTROLLER
   ========================================================================== */
function animateCounter(el, targetVal, suffix = '', isCurrency = false) {
  if (!el) return;
  if (userPrefs.motion === 'reduced' || isNaN(targetVal)) {
    el.textContent = isCurrency ? fmtMoney(targetVal) : `${targetVal}${suffix}`;
    return;
  }
  const duration = 520;
  const startTime = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const ease = 1 - Math.pow(1 - t, 3);
    const cur = Math.round(targetVal * ease);
    el.textContent = isCurrency ? fmtMoney(cur) : `${cur}${suffix}`;
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function openSheet(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const sheet = el.querySelector('.bottom-sheet');
  if (sheet) { sheet.style.transform = ''; sheet.style.transition = ''; }
  el.classList.add('open');
}
function closeSheet(id) {
  document.getElementById(id)?.classList.remove('open');
}

document.querySelectorAll('.sheet-backdrop').forEach(bd => {
  bd.addEventListener('click', e => { if (e.target === bd) closeSheet(bd.id); });
});

document.addEventListener('pointerdown', e => {
  if (getUi().haptic && navigator.vibrate && e.target.closest('button,a,.dcard,.tile,.tr-card,.switch-toggle,.option-tile,.money')) {
    navigator.vibrate(8);
  }
}, { passive: true });

document.getElementById('moreSegNav')?.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('#moreSegNav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('#view-more > .card').forEach(c => c.classList.toggle('hid', c.dataset.sec !== b.dataset.k));
  if (b.dataset.k === 'look') renderUiPanel();
});

let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  const txt = document.getElementById('toastText');
  if (!t || !txt) return;
  txt.textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ==========================================================================
   DESKTOP DRAG-TO-SCROLL FOR HORIZONTAL SCROLLER TRACKS
   ========================================================================== */
(function enableDragToScroll() {
  if (IS_COARSE_POINTER) return;
  const sel = '.hs, .day-scroll, .cat-scroll, .segnav';
  let box = null, startX = 0, startScroll = 0, moved = false;

  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const target = e.target.closest(sel);
    if (!target) return;
    box = target;
    startX = e.clientX;
    startScroll = box.scrollLeft;
    moved = false;
  });

  document.addEventListener('pointermove', e => {
    if (!box) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 5) {
      moved = true;
      box.classList.add('dragging');
    }
    if (moved) {
      box.scrollLeft = startScroll - dx;
    }
  });

  function endDrag() {
    if (!box) return;
    const activeBox = box;
    box = null;
    activeBox.classList.remove('dragging');
    if (moved) {
      const blockClick = ev => { ev.stopPropagation(); ev.preventDefault(); };
      activeBox.addEventListener('click', blockClick, { capture: true, once: true });
      setTimeout(() => activeBox.removeEventListener('click', blockClick, { capture: true }), 50);
    }
  }

  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
})();

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
    if (currentTab === 'more') renderUiPanel();
  };
}

window.cycleCockpitVehicle = cycleCockpitVehicle;
window.toggleCockpitUrbanZone = toggleCockpitUrbanZone;
window.openCockpitRadarSheet = openCockpitRadarSheet;
window.quickSaveCameraFromCockpit = quickSaveCameraFromCockpit;

// Delegated fallback listener so cockpit radar buttons work even if inline handlers are blocked or re-rendered mid-tap
document.addEventListener('click', e => {
  const vehBtn = e.target.closest('#crsVehBtn');
  if (vehBtn) {
    e.preventDefault();
    e.stopPropagation();
    cycleCockpitVehicle();
    return;
  }
  const sheetTrigger = e.target.closest('#hudMiniLimitSign, #crsLookupBtn, .crs-main');
  if (sheetTrigger) {
    e.preventDefault();
    e.stopPropagation();
    openCockpitRadarSheet();
  }
});

window.addEventListener('DOMContentLoaded', initApp);


function quickSaveCameraFromCockpit() {
  if (!window.RoadRadarEngine) return;
  const res = RoadRadarEngine.addCustomPin({
    type: 'camera',
    limitMoto: 50,
    limitCar: 60
  });
  if (res.ok) {
    showToast(`📍 Đã lưu camera tại: ${res.pin.name}`);
    speakVietnamese('Đã lưu điểm camera phạt nguội tại vị trí hiện tại.', true);
  } else {
    showToast('⚠️ ' + res.error);
  }
}
