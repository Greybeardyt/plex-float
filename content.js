(() => {
  if (globalThis.__plexFloatUI) return;
  globalThis.__plexFloatUI = true;
  const controller = globalThis.__plexFloat;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4h7v7M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const LABEL_RE = /^(more|volume|mute|shuffle|repeat|settings|playback settings|play queue|queue|stop|subtitles|audio)/i;
  let button, toastTimer, hideTimer, scheduled = false;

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
    button.disabled = true;
    try {
      const result = await controller.toggle();
      if (!result.ok) toast(result.error);
      state();
    } catch (e) { toast('Float failed: ' + (e && e.message || e)); }
    finally { if (button) button.disabled = false; }
  }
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
    button.classList.add('plex-float-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!button.matches(':hover')) button.classList.remove('plex-float-visible');
    }, 3000);
  }
  function reconcile() {
    const active = controller.supported() || !!document.pictureInPictureElement;
    if (!active) { if (button) { button.remove(); button = null; } return; }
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
    const popped = !!document.pictureInPictureElement;
    const label = popped ? 'Return video to tab (Alt+Shift+P)' : 'Float video (Alt+Shift+P)';
    if (button.title !== label) {
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(popped));
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; reconcile(); });
  }
  // Capture at the window so Plex's own handlers never see (or eat) clicks on our button.
  const hit = e => e.target && e.target.closest && e.target.closest('#plex-float-button');
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup'])
    window.addEventListener(type, e => { if (hit(e)) e.stopImmediatePropagation(); }, true);
  document.addEventListener('enterpictureinpicture', state, true);
  document.addEventListener('leavepictureinpicture', state, true);
  document.addEventListener('mousemove', () => { reconcile(); reveal(); }, true);
  document.addEventListener('keydown', reveal, true);
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'FLOAT_ERROR') toast(message.error);
  });
  state();
})();



