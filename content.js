(() => {
  if (globalThis.__plexFloatUI) return;
  globalThis.__plexFloatUI = true;
  const controller = globalThis.__plexFloat;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4h7v7M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LABEL_RE = /^(more|volume|mute|shuffle|repeat|settings|playback settings|play queue|queue|stop|subtitles|audio)/i;
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const SPEED_KEY = 'plexFloatPlaybackRate';
  // Everything this script puts on the page. Mutations inside these are ours and are never reacted to.
  const OURS = '#plex-float-button, #plex-float-speed, #plex-float-speed-menu, #plex-float-toast';
  const RECONCILE_MIN_MS = 250;   // reconcile runs at most this often
  let button, speedBtn, menu, outsideClose, toastTimer, hideTimer, lastReveal = 0, lastMouse = -1e9;
  let speed = 1;                  // chosen playback speed. 1 = we never touch playbackRate.
  let stopped = false;            // set by the circuit breaker; leaves the plain 1.0.0 Float button only

  function toast(text) {
    let el = document.getElementById('plex-float-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'plex-float-toast';
      el.setAttribute('role', 'status');
      document.body.append(el);
    }
    el.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 5500);
  }
  function state() {
    const popped = !!document.pictureInPictureElement;
    try { chrome.runtime.sendMessage({ type: 'FLOAT_PIP_STATE', popped }).catch(() => {}); } catch {}
    reconcile();
  }
  async function onClick(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!button) return;
    closeMenu();
    button.disabled = true;
    try {
      const result = await controller.toggle();
      if (!result.ok) toast(result.error);
      state();
    } catch (e) { toast('Float failed: ' + (e && e.message || e)); }
    finally { if (button) button.disabled = false; }
  }

  // ---- playback speed -------------------------------------------------------------------------
  // Safety rules: at speed 1 nothing here ever touches a video. We only write playbackRate on
  // play / loadeddata / canplay (after a short delay, so Plex's own reset has already run), when
  // Plex changes the rate away from ours, and when the user picks a speed. Writes are rate-limited,
  // and if Plex keeps fighting us we give up instead of ping-ponging.
  const fmt = n => `${parseFloat(Number(n).toFixed(2))}×`;
  const sets = [], overs = [];
  let rateDisabled = false;
  const pending = new WeakMap();
  const prune = (arr, now, span) => { while (arr.length && now - arr[0] > span) arr.shift(); };
  function setRate(video, force) {
    if (!video || video.tagName !== 'VIDEO') return;
    if (!force && (speed === 1 || rateDisabled || stopped)) return;
    if (Math.abs(video.playbackRate - speed) < 0.001) return;
    const now = performance.now();
    if (force) { sets.length = 0; overs.length = 0; rateDisabled = false; }
    else {
      prune(sets, now, 1000);
      if (sets.length >= 3) {            // more than 3 writes/second: Plex is fighting us
        prune(overs, now, 10000); overs.push(now);
        if (overs.length >= 3) rateDisabled = true;   // give up until the user picks a speed again
        return;
      }
    }
    sets.push(now);
    try {
      if (speed !== 1 && video.preservesPitch === false) video.preservesPitch = true;
      video.playbackRate = speed;
    } catch {}
  }
  function applyLater(video) {
    if (speed === 1 || rateDisabled || stopped || pending.has(video)) return;
    pending.set(video, setTimeout(() => { pending.delete(video); setRate(video, false); }, 120));
  }
  function currentVideo() { return controller.video && controller.video(); }
  function choose(rate) {
    speed = rate;
    try { chrome.storage.local.set({ [SPEED_KEY]: rate }); } catch {}
    refreshSpeedUI();
    setRate(currentVideo(), true);
  }
  function refreshSpeedUI() {
    if (!speedBtn) return;
    const label = fmt(speed);
    if (speedBtn.textContent !== label) speedBtn.textContent = label;
    const title = `Playback speed: ${label}`;
    if (speedBtn.title !== title) { speedBtn.title = title; speedBtn.setAttribute('aria-label', title); }
    speedBtn.classList.toggle('plex-float-speed-on', speed !== 1);
  }
  function closeMenu() {
    if (outsideClose) { document.removeEventListener('pointerdown', outsideClose, true); outsideClose = null; }
    if (menu) { menu.remove(); menu = null; }
    if (speedBtn) speedBtn.setAttribute('aria-expanded', 'false');
  }
  function openMenu() {
    closeMenu();
    if (!speedBtn) return;
    menu = document.createElement('div');
    menu.id = 'plex-float-speed-menu';
    menu.setAttribute('role', 'menu');
    for (const rate of SPEEDS) {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('aria-checked', String(rate === speed));
      if (rate === speed) item.className = 'plex-float-speed-current';
      item.textContent = fmt(rate);
      item.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); choose(rate); closeMenu(); });
      menu.append(item);
    }
    document.body.append(menu);
    const r = speedBtn.getBoundingClientRect();
    menu.style.right = Math.max(8, Math.round(innerWidth - r.right)) + 'px';
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    speedBtn.setAttribute('aria-expanded', 'true');
    outsideClose = e => { if (!(e.target && e.target.closest && e.target.closest('#plex-float-speed-menu, #plex-float-speed'))) closeMenu(); };
    document.addEventListener('pointerdown', outsideClose, true);
    reveal();
  }
  function onSpeedClick(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (menu) closeMenu(); else openMenu();
  }
  function makeSpeed(anchor) {
    const el = document.createElement('button');
    el.type = 'button';
    el.id = 'plex-float-speed';
    el.setAttribute('aria-haspopup', 'menu');
    el.setAttribute('aria-expanded', 'false');
    el.addEventListener('click', onSpeedClick);
    el.addEventListener('mousedown', e => e.stopPropagation());
    if (anchor) el.className = anchor.className + ' plex-float-inline';
    else el.className = 'plex-float-fixed';
    return el;
  }
  function ensureSpeed(anchor) {
    if (stopped || !button) return;
    const wantInline = !!anchor;
    const isInline = speedBtn && speedBtn.classList.contains('plex-float-inline');
    if (!speedBtn || !speedBtn.isConnected || isInline !== wantInline) {
      if (speedBtn) speedBtn.remove();
      speedBtn = makeSpeed(anchor);
      button.parentElement.insertBefore(speedBtn, button);
    } else if (button.previousElementSibling !== speedBtn && button.parentElement) {
      button.parentElement.insertBefore(speedBtn, button);
    }
    refreshSpeedUI();
  }

  // ---- 1.0.0 launch button ---------------------------------------------------------------------
  // Find the row of icon buttons at the bottom-right of the Plex player.
  function findAnchor() {
    return null;
    const group = document.querySelector('[class*="PlayerControls-buttonGroupRight"]');
    if (group && group.firstElementChild) return group.firstElementChild;
    const candidates = [...document.querySelectorAll('button')].filter(b => {
      if (b.id === 'plex-float-button') return false;
      const label = b.getAttribute('aria-label') || b.title || '';
      if (!LABEL_RE.test(label.trim())) return false;
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.top > innerHeight * 0.7 && r.left > innerWidth * 0.5;
    });
    if (!candidates.length) return null;
    candidates.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    return candidates[0];
  }
  function makeButton(anchor) {
    const el = document.createElement('button');
    el.type = 'button';
    el.id = 'plex-float-button';
    el.innerHTML = ICON;
    el.addEventListener('click', onClick);
    el.addEventListener('mousedown', e => e.stopPropagation());
    if (anchor) el.className = anchor.className + ' plex-float-inline';
    else el.className = 'plex-float-fixed';
    return el;
  }
  function reveal() {
    if (!button || !button.classList.contains('plex-float-fixed')) return;
    if (!button.classList.contains('plex-float-visible')) button.classList.add('plex-float-visible');
    if (speedBtn && !speedBtn.classList.contains('plex-float-visible')) speedBtn.classList.add('plex-float-visible');
    // Re-arm the hide timer at most 5 times a second, not on every mouse event.
    const now = performance.now();
    if (hideTimer && now - lastReveal < 200) return;
    lastReveal = now;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      hideTimer = 0;
      if (!button) return;
      if (button.matches(':hover') || (speedBtn && speedBtn.matches(':hover')) || menu) return;
      button.classList.remove('plex-float-visible');
      if (speedBtn) speedBtn.classList.remove('plex-float-visible');
    }, 3000);
  }
  function reconcile() {
    const active = controller.supported() || !!document.pictureInPictureElement;
    if (!active) {
      closeMenu();
      if (button) { button.remove(); button = null; }
      if (speedBtn) { speedBtn.remove(); speedBtn = null; }
      return;
    }
    const anchor = findAnchor();
    const wantInline = !!anchor;
    const isInline = button && button.classList.contains('plex-float-inline');
    if (!button || !button.isConnected || isInline !== wantInline) {
      if (button) button.remove();
      button = makeButton(anchor);
      if (anchor) anchor.parentElement.insertBefore(button, anchor);
      else document.body.append(button);
    } else if (anchor && button.nextElementSibling !== anchor && button.parentElement === anchor.parentElement) {
      anchor.parentElement.insertBefore(button, anchor);
    } else if (anchor && button.parentElement !== anchor.parentElement) {
      anchor.parentElement.insertBefore(button, anchor);
    }
    ensureSpeed(anchor);
    const popped = !!document.pictureInPictureElement;
    const label = popped ? 'Return video to tab (Alt+Shift+P)' : 'Float video (Alt+Shift+P)';
    if (button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(popped));
    }
    // 1.0.0 revealed a freshly created button on the same mouse event; keep that when the mouse is active.
    if (performance.now() - lastMouse < 3000) reveal();
  }

  // ---- scheduling: throttled, and blind to our own DOM changes ---------------------------------
  let timer = 0, lastRun = 0;
  const runs = [];
  function guarded() {
    const now = performance.now();
    prune(runs, now, 2000);
    runs.push(now);
    if (runs.length > 12) { trip(); return; }   // can't happen at 1 run / 250 ms; belt and braces
    reconcile();
  }
  function schedule() {
    if (timer || stopped) return;
    const wait = Math.max(0, lastRun + RECONCILE_MIN_MS - performance.now());
    timer = setTimeout(() => { timer = 0; lastRun = performance.now(); guarded(); }, wait);
  }
  function trip() {
    // Circuit breaker: something is making us loop. Fall back to the plain 1.0.0 Float button.
    stopped = true;
    try { mo.disconnect(); } catch {}
    closeMenu();
    if (speedBtn) { speedBtn.remove(); speedBtn = null; }
    try { console.warn('[Plex Float] speed control disabled: runaway updates detected.'); } catch {}
  }
  const ours = n => {
    const el = n && (n.nodeType === 1 ? n : n.parentElement);
    return !!(el && el.closest && el.closest(OURS));
  };
  const relevant = rec => {
    if (ours(rec.target)) return false;
    const count = rec.addedNodes.length + rec.removedNodes.length;
    if (!count) return true;
    for (const n of rec.addedNodes) if (!ours(n)) return true;
    for (const n of rec.removedNodes) if (!ours(n)) return true;
    return false;
  };
  const mo = new MutationObserver(records => { for (const r of records) if (relevant(r)) { schedule(); return; } });

  // Capture at the window so Plex's own handlers never see (or eat) clicks on our buttons.
  const hit = e => e.target && e.target.closest && e.target.closest('#plex-float-button, #plex-float-speed, #plex-float-speed-menu');
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup'])
    window.addEventListener(type, e => { if (hit(e)) e.stopImmediatePropagation(); }, true);
  document.addEventListener('enterpictureinpicture', state, true);
  document.addEventListener('leavepictureinpicture', state, true);
  // Mouse movement only reveals the buttons. It never runs reconcile (except to create the
  // buttons if they are missing, which is throttled like everything else).
  document.addEventListener('mousemove', () => { lastMouse = performance.now(); if (!button || !button.isConnected) schedule(); reveal(); }, true);
  document.addEventListener('keydown', reveal, true);
  // Media events don't bubble, so listen in the capture phase on the document.
  for (const type of ['loadedmetadata', 'emptied'])
    document.addEventListener(type, e => { if (e.target && e.target.tagName === 'VIDEO') schedule(); }, true);
  for (const type of ['play', 'loadeddata', 'canplay'])
    document.addEventListener(type, e => {
      if (!e.target || e.target.tagName !== 'VIDEO') return;
      applyLater(e.target);
      schedule();
    }, true);
  document.addEventListener('ratechange', e => {
    if (speed === 1 || rateDisabled || stopped) return;          // default behaviour: do nothing
    const v = e.target;
    if (v && v.tagName === 'VIDEO' && Math.abs(v.playbackRate - speed) >= 0.001) applyLater(v);
  }, true);
  mo.observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'FLOAT_ERROR') toast(message.error);
  });
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[SPEED_KEY]) return;
      const n = Number(changes[SPEED_KEY].newValue);
      if (!SPEEDS.includes(n) || n === speed) return;
      speed = n;
      refreshSpeedUI();
      setRate(currentVideo(), true);
    });
    chrome.storage.local.get(SPEED_KEY).then(data => {
      const n = Number(data && data[SPEED_KEY]);
      if (SPEEDS.includes(n) && n !== 1 && n !== speed) {
        speed = n;
        refreshSpeedUI();
        const v = currentVideo();
        if (v) applyLater(v);
      }
    }).catch(() => {});
  } catch {}
  state();
})();
