// Ada modu (NEX-024): ekranın üst ortasında saati gösteren küçük hap; fare üstünde durunca aşağı açılır.
//  - Oyun / tam ekran pencere varken tamamen gizlenir, büyütülmüş pencerede ince çizgiye iner.
//  - Pencere açık boyda durur; CSS şekli büyütür ve kapalıyken tıklamalar alttaki pencereye geçer.
'use strict';
const { readCover, isMovingWindow } = require('./foreground.cjs');

const SIZES = {
  slim: { w: 120, h: 6 },
  closed: { w: 196, h: 32 },
  open: { w: 790, h: 140 },
  large: { w: 790, h: 800 } // Ayarlar / uygulama ekleme pencereleri açıkken
};
const TICK_MS = 50;
const OPEN_DELAY_MS = 250;
const CLOSE_DELAY_MS = 350;
const SHRINK_DELAY_MS = 200; // Modalın kapanış hareketinden sonra kompakt boyuta dön.
const COVER_CHECK_MS = 400;

const contains = (r, p) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;

/** Adanın yaslandığı üst kenar: görev çubuğu üstteyse onun altı. */
function topEdge(bounds, workArea) {
  const bar = workArea.y - bounds.y;
  return bar > 0 && bar <= bounds.height / 4 ? workArea.y : bounds.y;
}

function shapeRect(size, bounds, top) {
  const width = Math.min(size.w, bounds.width);
  return { x: Math.round(bounds.x + (bounds.width - width) / 2), y: top, width, height: size.h };
}

function frameRect(large, bounds, top, workArea) {
  const frame = shapeRect(large ? SIZES.large : SIZES.open, workArea, top);
  const center = Math.round(bounds.x + (bounds.width - frame.width) / 2);
  frame.x = Math.max(workArea.x, Math.min(center, workArea.x + workArea.width - frame.width));
  frame.height = Math.min(frame.height, workArea.y + workArea.height - top);
  return frame;
}

/**
 * Saf durum adımı. s: { open, since, blocked, lastInside }; dönen yeni durum.
 * Kapandıktan sonra fare adadan ayrılmadan yeniden açılmaz (blocked).
 */
function step(s, { now, overClosed, overOpen, locked, movingWindow }) {
  if (s.open) {
    if (overOpen || locked) return { ...s, lastInside: now };
    if (now - s.lastInside >= CLOSE_DELAY_MS) return closedState();
    return s;
  }
  if (!overClosed || movingWindow) return { ...s, since: null, blocked: overClosed ? s.blocked : false };
  if (s.blocked) return s;
  if (s.since === null) return { ...s, since: now };
  if (now - s.since >= OPEN_DELAY_MS) return { open: true, since: null, blocked: false, lastInside: now };
  return s;
}

const closedState = () => ({ open: false, since: null, blocked: false, lastInside: 0 });

function createIsland({ screen, getWindow, getDisplay }) {
  let timer = null;
  let shrinkTimer = null;
  let state = closedState();
  let cover = 'none';
  let paused = false;
  let locked = false;
  let large = false;
  let modalOpen = false;
  let lastCoverCheck = -Infinity;

  const win = () => {
    const window = getWindow();
    return window && !window.isDestroyed() ? window : null;
  };

  function send(w) {
    const size = cover === 'maximized' ? SIZES.slim : SIZES.closed;
    w.webContents.send('island-state', { open: state.open, slim: cover === 'maximized', width: size.w, height: size.h });
  }

  function place(w) {
    const { bounds, workArea } = getDisplay();
    const next = frameRect(large, bounds, topEdge(bounds, workArea), workArea);
    const current = w.getBounds();
    if (current.x !== next.x || current.y !== next.y || current.width !== next.width || current.height !== next.height) {
      w.setBounds(next);
    }
  }

  function apply(w, next) {
    const changed = next.open !== state.open;
    state = next;
    if (!changed) return;
    w.setIgnoreMouseEvents(!state.open);
    if (!state.open && w.isFocused()) w.blur();
    send(w);
  }

  function readPresence(w, now) {
    lastCoverCheck = now;
    const b = process.platform === 'win32' ? screen.dipToScreenRect(null, getDisplay().bounds) : null;
    const next = b
      ? (readCover({ left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height }) ?? 'unavailable')
      : 'none';
    if (next === cover) return;
    cover = next;
    if (cover === 'fullscreen' || cover === 'unavailable') apply(w, closedState());
    send(w);
  }

  function tick() {
    const w = win();
    if (!w) return;
    if (paused) {
      if (w.isVisible()) w.hide();
      return;
    }
    const now = Date.now();
    if (now - lastCoverCheck >= COVER_CHECK_MS) readPresence(w, now);
    if (cover === 'fullscreen' || cover === 'unavailable') {
      if (w.isVisible()) w.hide();
      return;
    }

    if (!w.isAlwaysOnTop()) w.setAlwaysOnTop(true, 'pop-up-menu');
    if (!w.isVisible()) w.showInactive();

    const frame = w.getBounds();
    const point = screen.getCursorScreenPoint();
    const size = cover === 'maximized' ? SIZES.slim : SIZES.closed;
    const overClosed = !state.open && contains(shapeRect(size, frame, frame.y), point);
    apply(w, step(state, {
      now,
      overClosed,
      overOpen: state.open && contains(frame, point),
      locked,
      movingWindow: overClosed && isMovingWindow()
    }));
  }

  function open({ focus = false } = {}) {
    const w = win();
    if (!timer || !w) return;
    paused = false;
    lastCoverCheck = -Infinity;
    tick();
    if (cover === 'fullscreen' || cover === 'unavailable') return;
    apply(w, { ...closedState(), open: true, lastInside: Date.now() });
    if (focus) w.focus();
  }

  function refreshDisplay() {
    const w = win();
    if (!timer || !w) return;
    place(w);
    lastCoverCheck = -Infinity;
    tick();
  }

  function pause() {
    const w = win();
    if (!timer || !w) return;
    paused = true;
    apply(w, closedState());
    tick();
  }

  return {
    start() {
      const w = win();
      if (!w) return;
      if (timer) {
        refreshDisplay();
        return;
      }
      state = closedState();
      cover = 'none';
      w.setResizable(false);
      w.setIgnoreMouseEvents(true);
      send(w);
      timer = setInterval(tick, TICK_MS);
      refreshDisplay();
    },
    stop() {
      if (!timer) return;
      clearInterval(timer);
      clearTimeout(shrinkTimer);
      timer = null;
      shrinkTimer = null;
      large = false;
      modalOpen = false;
      locked = false;
      paused = false;
      const w = win();
      if (w) {
        w.setResizable(true);
        w.setIgnoreMouseEvents(false);
      }
    },
    refreshDisplay,
    open: () => open({ focus: true }),
    close() {
      const w = win();
      if (timer && w) apply(w, { ...closedState(), blocked: true });
    },
    toggle() {
      if (paused) open();
      else pause();
    },
    pause,
    setInteraction(nextLocked, nextLarge) {
      locked = nextLocked;
      if (nextLarge === modalOpen) return;
      modalOpen = nextLarge;
      clearTimeout(shrinkTimer);
      const w = win();
      if (!timer || !w) return;
      if (modalOpen) {
        large = true;
        place(w);
        if (!state.open && !paused) open();
      } else {
        shrinkTimer = setTimeout(() => {
          large = false;
          const current = win();
          if (current) place(current);
        }, SHRINK_DELAY_MS);
      }
    }
  };
}

module.exports = { createIsland, step, closedState, topEdge, shapeRect, frameRect, SIZES, OPEN_DELAY_MS, CLOSE_DELAY_MS };
