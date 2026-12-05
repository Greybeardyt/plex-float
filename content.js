(() => {
  if (globalThis.__plexFloatUI) return;
  globalThis.__plexFloatUI = true;
  const controller = globalThis.__plexFloat;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4h7v7M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LABEL_RE = /^(more|volume|mute|shuffle|repeat|settings|playback settings|play queue|queue|stop|subtitles|audio)/i;
  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const SPEED_KEY = 'plexFloatPlaybackRate';
  let bar, button, speedButton, speedMenu, toastTimer, hideTimer, scheduled = false;
  let currentSpeed = 1;
  let hookedVideo = null;
  let hookedHandler = null;
  let outsideMenuCloser = null;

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
  function formatSpeed(rate) {
    const n = Number(rate);
    if (!Number.isFinite(n)) return '1×';
    return `${parseFloat(n.toFixed(2))}×`;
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
    closeSpeedMenu();
    button.disabled = true;
    try {
      const result = await controller.toggle();
      if (!result.ok) toast(result.error);
      state();
    } catch (e) { toast('Float failed: ' + (e && e.message || e)); }
    finally { if (button) button.disabled = false; }
  }

  async function loadSpeed() {
    try {
      const data = await chrome.storage.local.get(SPEED_KEY);
      const n = Number(data[SPEED_KEY]);
      if (SPEEDS.includes(n)) currentSpeed = n;
    } catch {}
  }
  function saveSpeed(rate) {
    currentSpeed = rate;
    try { chrome.storage.local.set({ [SPEED_KEY]: rate }); } catch {}
    updateSpeedButton();
    applyRate(hookedVideo || (controller.video && controller.video()));
  }
  function updateSpeedButton() {
    if (!speedButton) return;
    const label = formatSpeed(currentSpeed);
    speedButton.textContent = label;
    speedButton.title = `Playback speed (${label})`;
    speedButton.setAttribute('aria-label', `Playback speed, currently ${label}. Click to change.`);
    speedButton.setAttribute('aria-haspopup', 'menu');
    speedButton.setAttribute('aria-expanded', String(!!(speedMenu && speedMenu.isConnected)));
    speedButton.classList.toggle('plex-float-speed-custom', currentSpeed !== 1);
  }
  function applyRate(video) {
    if (!video) return;
    try {
      if (video.preservesPitch !== true) video.preservesPitch = true;
      if (Math.abs(video.playbackRate - currentSpeed) > 0.001)
        video.playbackRate = currentSpeed;
    } catch {}
  }
  function unhookVideo() {
    if (hookedVideo && hookedHandler) {
      for (const type of ['ratechange', 'loadedmetadata', 'play', 'seeked'])
        hookedVideo.removeEventListener(type, hookedHandler);
    }
    hookedVideo = null;
    hookedHandler = null;
  }
  function hookCurrentVideo() {
    const video = controller.video && controller.video();
    if (video === hookedVideo) {
      if (video) applyRate(video);
      return;
    }
    unhookVideo();
    if (!video) return;
    const target = video;
    hookedVideo = target;
    hookedHandler = () => { if (hookedVideo === target) applyRate(target); };
    for (const type of ['ratechange', 'loadedmetadata', 'play', 'seeked'])
      target.addEventListener(type, hookedHandler);
    applyRate(target);
  }
  function closeSpeedMenu() {
    if (outsideMenuCloser) {
      document.removeEventListener('pointerdown', outsideMenuCloser, true);
      window.removeEventListener('resize', closeSpeedMenu);
      outsideMenuCloser = null;
    }
    if (speedMenu) { speedMenu.remove(); speedMenu = null; }
    updateSpeedButton();
  }
  function positionSpeedMenu() {
    if (!speedMenu || !speedButton) return;
    const rect = speedButton.getBoundingClientRect();
    const menuWidth = Math.max(speedMenu.offsetWidth, 72);
    let left = rect.left;
    left = Math.min(Math.max(8, left), innerWidth - menuWidth - 8);
    speedMenu.style.left = `${Math.round(left)}px`;
    if (rect.top > innerHeight * 0.5) {
      speedMenu.style.top = 'auto';
      speedMenu.style.bottom = `${Math.round(innerHeight - rect.top + 4)}px`;
    } else {
      speedMenu.style.bottom = 'auto';
      speedMenu.style.top = `${Math.round(rect.bottom + 4)}px`;
    }
  }
  function openSpeedMenu() {
    closeSpeedMenu();
    speedMenu = document.createElement('div');
    speedMenu.id = 'plex-float-speed-menu';
    speedMenu.setAttribute('role', 'menu');
    for (const rate of SPEEDS) {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('aria-checked', String(rate === currentSpeed));
      item.textContent = formatSpeed(rate);
      if (rate === currentSpeed) item.classList.add('plex-float-speed-current');
      item.addEventListener('click', event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        saveSpeed(rate);
        closeSpeedMenu();
      });
      item.addEventListener('mousedown', event => event.stopPropagation());
      speedMenu.append(item);
    }
    document.body.append(speedMenu);
    positionSpeedMenu();
    updateSpeedButton();
    reveal();
    outsideMenuCloser = event => {
      const target = event.target;
      if (target && target.closest && target.closest('#plex-float-speed-menu, #plex-float-speed')) return;
      closeSpeedMenu();
    };
    document.addEventListener('pointerdown', outsideMenuCloser, true);
    window.addEventListener('resize', closeSpeedMenu);
  }
  function onSpeedClick(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (speedMenu && speedMenu.isConnected) closeSpeedMenu();
    else openSpeedMenu();
  }

  // Find the row of icon buttons at the bottom-right of the Plex player.
  function findAnchor() {
    return null;
    const group = document.querySelector('[class*="PlayerControls-buttonGroupRight"]');
    if (group && group.firstElementChild) return group.firstElementChild;
    const candidates = [...document.querySelectorAll('button')].filter(b => {
      if (b.id === 'plex-float-button' || b.id === 'plex-float-speed' || b.closest('#plex-float-bar, #plex-float-speed-menu')) return false;
      const label = b.getAttribute('aria-label') || b.title || '';
      if (!LABEL_RE.test(label.trim())) return false;
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.top > innerHeight * 0.7 && r.left > innerWidth * 0.5;
    });
    if (!candidates.length) return null;
    candidates.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    return candidates[0];
  }
  function makeBar(anchor) {
    const wrap = document.createElement('div');
    wrap.id = 'plex-float-bar';
    wrap.className = anchor ? 'plex-float-inline' : 'plex-float-fixed';

    const speed = document.createElement('button');
    speed.type = 'button';
    speed.id = 'plex-float-speed';
    if (anchor) speed.className = anchor.className;
    speed.addEventListener('click', onSpeedClick);
    speed.addEventListener('mousedown', e => e.stopPropagation());

    const el = document.createElement('button');
    el.type = 'button';
    el.id = 'plex-float-button';
    el.innerHTML = ICON;
    el.addEventListener('click', onClick);
    el.addEventListener('mousedown', e => e.stopPropagation());
    if (anchor) el.className = anchor.className;

    wrap.append(speed, el);
    bar = wrap;
    button = el;
    speedButton = speed;
    updateSpeedButton();
    return wrap;
  }
  function reveal() {
    if (!bar || !bar.classList.contains('plex-float-fixed')) return;
    bar.classList.add('plex-float-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!bar) return;
      if (bar.matches(':hover') || (speedMenu && speedMenu.isConnected)) return;
      bar.classList.remove('plex-float-visible');
    }, 3000);
  }
  function reconcile() {
    const active = controller.supported() || !!document.pictureInPictureElement;
    if (!active) {
      closeSpeedMenu();
      unhookVideo();
      if (bar) { bar.remove(); bar = null; button = null; speedButton = null; }
      return;
    }
    const anchor = findAnchor();
    const wantInline = !!anchor;
    const isInline = bar && bar.classList.contains('plex-float-inline');
    if (!bar || !bar.isConnected || isInline !== wantInline) {
      if (bar) bar.remove();
      bar = makeBar(anchor);
      if (anchor) anchor.parentElement.insertBefore(bar, anchor);
      else document.body.append(bar);
    } else if (anchor && bar.nextElementSibling !== anchor && bar.parentElement === anchor.parentElement) {
      anchor.parentElement.insertBefore(bar, anchor);
    } else if (anchor && bar.parentElement !== anchor.parentElement) {
      anchor.parentElement.insertBefore(bar, anchor);
    }
    const popped = !!document.pictureInPictureElement;
    const label = popped ? 'Return video to tab (Alt+Shift+P)' : 'Float video (Alt+Shift+P)';
    if (button && button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(popped));
    }
    hookCurrentVideo();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; reconcile(); });
  }
  // Capture at the window so Plex's own handlers never see (or eat) clicks on our controls.
  const hit = e => e.target && e.target.closest && e.target.closest('#plex-float-bar, #plex-float-speed-menu');
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup'])
    window.addEventListener(type, e => { if (hit(e)) e.stopImmediatePropagation(); }, true);
  document.addEventListener('enterpictureinpicture', state, true);
  document.addEventListener('leavepictureinpicture', state, true);
  document.addEventListener('mousemove', () => { reconcile(); reveal(); }, true);
  document.addEventListener('keydown', reveal, true);
  const onMediaEvent = event => { if (event.target && event.target.tagName === 'VIDEO') schedule(); };
  for (const type of ['loadedmetadata', 'loadeddata', 'play', 'ratechange', 'seeked'])
    document.addEventListener(type, onMediaEvent, true);
  setInterval(hookCurrentVideo, 1000);
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'FLOAT_ERROR') toast(message.error);
  });
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[SPEED_KEY]) return;
      const n = Number(changes[SPEED_KEY].newValue);
      if (!SPEEDS.includes(n) || n === currentSpeed) return;
      currentSpeed = n;
      updateSpeedButton();
      applyRate(hookedVideo || (controller.video && controller.video()));
    });
  } catch {}
  loadSpeed().then(() => {
    updateSpeedButton();
    hookCurrentVideo();
  });
  state();
})();
