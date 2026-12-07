// Browser-level deterrents only. No inline handlers, so CSP stays strict.
const copyAreas = /** @type {HTMLElement[]} */ (
  Array.from(document.querySelectorAll('[data-protect-copy="1"]'))
);
for (const area of copyAreas) {
  /** @param {Event} event */
  area.addEventListener('copy', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('cut', (event) => event.preventDefault());
  /** @param {Event} event */
  area.addEventListener('dragstart', (event) => event.preventDefault());
  /** @param {KeyboardEvent} event */
  area.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && ['c', 'C', 'x', 'X'].includes(event.key)) {
      event.preventDefault();
    }
  });
}

const screenshotAreas = /** @type {HTMLElement[]} */ (
  Array.from(document.querySelectorAll('[data-anti-screenshot="1"]'))
);

const protectedAreas = /** @type {HTMLElement[]} */ (
  Array.from(document.querySelectorAll('[data-protect-copy="1"]'))
);

// ── Visual Obstruction (Layer 1) — applies SVG displacement filter ──

/** Random seed for SVG turbulence to defeat repeated screenshot templates */
function _randSeed() {
  return Math.floor(Math.random() * 65536);
}

/** Apply noise/displacement filters to every protected element */
function applySnipProof() {
  const filterSvg = document.querySelector('#snip-jitter feTurbulence');
  if (filterSvg) filterSvg.setAttribute('seed', String(_randSeed()));
  const noiseSvg = document.querySelector('#snip-noise feTurbulence');
  if (noiseSvg) noiseSvg.setAttribute('seed', String(_randSeed()));

  for (const area of screenshotAreas) {
    area.classList.add('snip-proof');
    area.dataset.snipProof = '1';
  }
}

// ── Text Structure Destruction (Layer 2) — anti-copy slips only ──

/**
 * Walk text nodes inside `container` and wrap every non-whitespace character
 * in a <span> with a tiny random transform.  Whitespace runs stay compact.
 * Skips pre/code descendants so code blocks remain exact.
 */
function applyCharacterJitter(container) {
  const fragment = document.createDocumentFragment();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      // Skip whitespace-only nodes (they don't affect OCR)
      if (/^\s*$/.test(node.textContent)) return NodeFilter.FILTER_REJECT;
      // Skip nodes inside pre / code — users need exact text there
      if (node.parentElement?.closest('pre, code')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const toWrap = [];
  while (walker.nextNode()) toWrap.push(walker.currentNode);

  for (const node of toWrap) {
    const parent = node.parentElement;
    const frag = document.createDocumentFragment();
    const chars = [...node.textContent];

    // Compact trailing/leading whitespace so we don't explode DOM size
    let leadingTrimmed = 0;
    let trailingTrimmed = 0;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === '\n' || ch === '\r') continue; // preserve paragraph break as <br>

      if (/\s/.test(ch)) {
        // Accumulate whitespace; emit after last non-whitespace run
        let wsStart = i;
        while (i < chars.length && /\s/.test(chars[i])) i++;
        const wsEnd = i;
        // Check if this whitespace spans across character boundaries we care about
        // Just emit a single space for any whitespace run
        const span = document.createElement('span');
        span.className = 'jitter-char';
        span.style.display = 'inline-block';
        span.textContent = ' ';
        frag.appendChild(span);
        i--; // loop increments
        continue;
      }

      const ox = ((Math.random() * 1.6) - 0.8).toFixed(2);
      const oy = ((Math.random() * 1.6) - 0.8).toFixed(2);
      const rot = ((Math.random() * 1.2) - 0.6).toFixed(2);
      const scale = (97 + Math.random() * 6).toFixed(1);

      const span = document.createElement('span');
      span.className = 'jitter-char';
      span.style.display = 'inline-block';
      span.style.transform =
        `translate(${ox}px,${oy}px) rotate(${rot}deg)`;
      span.style.fontSize = `${scale}%`;
      span.textContent = ch;
      frag.appendChild(span);
    }

    parent.replaceChild(frag, node);
  }
}

// ── Key Interception (Layer 3) — anti-copy slips only ──

let _fullscreenEntered = false;
let _keyboardLocked = false;

/**
 * On first user interaction with a protected slip, attempt to enter fullscreen
 * then lock the PrintScreen key so it never reaches Windows.
 */
function installProtectedInterception(area) {
  /** @param {Event} event */
  function onFirstInteraction(event) {
    if (_fullscreenEntered) return;
    _fullscreenEntered = true;

    // Attempt fullscreen — most browsers require user gesture, which we have
    const el = area.closest(':scope') ?? document.documentElement;
    el.requestFullscreen?.().catch(() => {});

    // Once in (or despite failing) fullscreen, try keyboard lock
    if ('keyboard' in navigator) {
      navigator.keyboard.lock?.(['PrintScreen']).then(() => {
        _keyboardLocked = true;
        document.documentElement.dataset.keyboardLock = '1';
      }).catch(() => {});
    }

    // Remove one-time listeners
    area.removeEventListener('click', onFirstInteraction);
    area.removeEventListener('wheel', onFirstInteraction);
    area.removeEventListener('touchstart', onFirstInteraction);
  }

  area.addEventListener('click', onFirstInteraction);
  area.addEventListener('wheel', onFirstInteraction);
  area.addEventListener('touchstart', onFirstInteraction);
}

// ── Capture Shield (existing sticky lock) ──

/**
 * Focus loss only covers capture workflows that switch away from the page.
 * Snipping Tool can grab the pointer while the window keeps focus, so leaving
 * the document with the pointer is treated as a capture trigger too. The lock
 * is deliberately sticky: a reload, not a focus event, clears it.
 */
function lockForCapture() {
  if (document.documentElement.dataset.captureShield === '1') return;
  document.documentElement.dataset.captureShield = '1';
  for (const area of screenshotAreas) area.dataset.hiddenForCapture = '1';
  if (document.querySelector('.capture-shield')) return;

  const shield = document.createElement('div');
  shield.className = 'capture-shield';
  shield.setAttribute('role', 'status');
  const message = document.createElement('p');
  message.textContent = 'Content locked. Reload this page to see the slip.';
  shield.append(message);
  document.body.append(shield);
}

/** @param {KeyboardEvent} event */
function isCaptureShortcut(event) {
  return (
    event.key === 'PrintScreen' ||
    (event.shiftKey &&
      (event.ctrlKey || event.metaKey) &&
      ['s', 'S', '3', '4', '5'].includes(event.key))
  );
}

// ── Initialise ──

for (const area of screenshotAreas) {
  /** @param {Event} event */
  area.addEventListener('dragstart', (event) => event.preventDefault());
}

if (screenshotAreas.length > 0) {
  /** @param {Event} event */
  document.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** @param {KeyboardEvent} event */
document.addEventListener('keydown', (event) => {
  if (!isCaptureShortcut(event)) return;
  // If keyboard is locked in fullscreen, suppress the system action entirely
  if (_keyboardLocked) {
    lockForCapture();
    event.preventDefault();
    return;
  }
  lockForCapture();
  event.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) lockForCapture();
});
window.addEventListener('blur', lockForCapture);
window.addEventListener('beforeprint', lockForCapture);

// Screen snip overlays sit above the page and take over pointer input without
// necessarily blurring the window. A pointer that leaves the document (rather
// than moving into a child element) is a reliable sign of that workflow.
/** @param {PointerEvent | MouseEvent} event */
function lockOnPointerExit(event) {
  if (event.relatedTarget === null) lockForCapture();
}
document.addEventListener('pointerleave', lockOnPointerExit);
document.addEventListener('mouseleave', lockOnPointerExit);

// A page can also be captured from inside the browser (e.g. an injected or
// embedded screen-sharing client). Lock before handing the stream back.
const mediaDevices = globalThis.navigator?.mediaDevices;
if (mediaDevices && typeof mediaDevices.getDisplayMedia === 'function') {
  const captureDisplay = mediaDevices.getDisplayMedia.bind(mediaDevices);
  mediaDevices.getDisplayMedia = (/** @type {[DisplayMediaStreamOptions?]} */ ...args) => {
    lockForCapture();
    return captureDisplay(...args);
  };
}

// ── Apply protections immediately ──

// Layer 1 — visual obstruction on ALL slip pages
applySnipProof();

// Layer 2 — heavy text protection for anti-copy slips only
for (const area of protectedAreas) {
  applyCharacterJitter(area);
  installProtectedInterception(area);
}
