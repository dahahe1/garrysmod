const keys = {
  Backspace: 8, Tab: 9, Enter: 13, NumpadEnter: 13, ShiftLeft: 0xa0, ShiftRight: 0xa1, ControlLeft: 0xa2,
  ControlRight: 0xa3, AltLeft: 0xa4, AltRight: 0xa5, Pause: 0x13, CapsLock: 0x14, Escape: 0x1b, Space: 0x20,
  PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24, ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27,
  ArrowDown: 0x28, PrintScreen: 0x2c, Insert: 0x2d, Delete: 0x2e, MetaLeft: 0x5b, MetaRight: 0x5c,
  ContextMenu: 0x5d, NumpadMultiply: 0x6a, NumpadAdd: 0x6b, NumpadSubtract: 0x6d, NumpadDecimal: 0x6e,
  NumpadDivide: 0x6f, NumLock: 0x90, ScrollLock: 0x91, Semicolon: 0xba, Equal: 0xbb, Comma: 0xbc,
  Minus: 0xbd, Period: 0xbe, Slash: 0xbf, Backquote: 0xc0, BracketLeft: 0xdb, Backslash: 0xdc,
  BracketRight: 0xdd, Quote: 0xde
};
const extended = new Set(["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown", "Insert", "Delete", "Home", "End",
  "PageUp", "PageDown", "NumpadEnter", "ControlRight", "AltRight", "NumpadDivide", "MetaLeft", "MetaRight"]);

// Source derives its physical button code from WM_KEYDOWN's scan-code bits.
// Virtual-key/character codes alone suffice for text but leave gameplay unbound.
const scans = {
  Escape: 0x01, Minus: 0x0c, Equal: 0x0d, Backspace: 0x0e, Tab: 0x0f,
  BracketLeft: 0x1a, BracketRight: 0x1b, Enter: 0x1c, NumpadEnter: 0x1c,
  ControlLeft: 0x1d, ControlRight: 0x1d, Semicolon: 0x27, Quote: 0x28, Backquote: 0x29,
  ShiftLeft: 0x2a, Backslash: 0x2b, Comma: 0x33, Period: 0x34, Slash: 0x35,
  NumpadDivide: 0x35, ShiftRight: 0x36, NumpadMultiply: 0x37, AltLeft: 0x38,
  AltRight: 0x38, Space: 0x39, CapsLock: 0x3a, NumLock: 0x45, ScrollLock: 0x46,
  Numpad7: 0x47, Home: 0x47, Numpad8: 0x48, ArrowUp: 0x48, Numpad9: 0x49, PageUp: 0x49,
  NumpadSubtract: 0x4a, Numpad4: 0x4b, ArrowLeft: 0x4b, Numpad5: 0x4c,
  Numpad6: 0x4d, ArrowRight: 0x4d, NumpadAdd: 0x4e, Numpad1: 0x4f, End: 0x4f,
  Numpad2: 0x50, ArrowDown: 0x50, Numpad3: 0x51, PageDown: 0x51, Numpad0: 0x52,
  Insert: 0x52, NumpadDecimal: 0x53, Delete: 0x53, IntlBackslash: 0x56,
  F11: 0x57, F12: 0x58, MetaLeft: 0x5b, MetaRight: 0x5c, ContextMenu: 0x5d,
  PrintScreen: 0x37, Pause: 0x45
};
for (const [start, row, prefix] of [[0x02, "1234567890", "Digit"],
  [0x10, "QWERTYUIOP", "Key"], [0x1e, "ASDFGHJKL", "Key"], [0x2c, "ZXCVBNM", "Key"]])
  [...row].forEach((key, i) => scans[prefix + key] = start + i);
for (let i = 1; i <= 10; ++i) scans["F" + i] = 0x3a + i;

function virtualKey(code) {
  if (code in keys) return keys[code];
  if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (/^Digit\d$/.test(code)) return code.charCodeAt(5);
  if (/^Numpad\d$/.test(code)) return 0x60 + Number(code[6]);
  const fn = /^F(\d{1,2})$/.exec(code);
  return fn ? 0x6f + Number(fn[1]) : 0;
}

export function attachInput(module, canvas, toggleLog = () => {}) {
  let wantLock = false;
  let focused = true;
  let lastX = 0, lastY = 0;
  const heldKeys = new Map(), heldButtons = new Set();
  const send = (kind, a = 0, b = 0, c = 0, d = 0) => module._gmod_input(kind, a | 0, b | 0, c | 0, d | 0);
  function releaseInputs() {
    for (const [key, code] of heldKeys) send(5, key, scans[code] || 0, extended.has(code) ? 1 : 0);
    heldKeys.clear();
    for (const button of heldButtons) send(2, button, lastX, lastY);
    heldButtons.clear();
  }
  function syncFocus(force = false) {
    // An iframe belongs to the same game window. Moving focus into its menu
    // must not deactivate Source or trigger its device-loss path.
    const active = !document.hidden && document.hasFocus();
    if (active === focused && !force) return;
    if (!active) releaseInputs();
    focused = active;
    send(7, active ? 1 : 0);
  }
  // Native input hooks can attach after the initial browser focus event.
  // Resend the real document state when handing control back to native UI.
  module.gmodSyncFocus = () => syncFocus(true);
  const point = event => {
    const box = canvas.getBoundingClientRect();
    lastX = (event.clientX - box.left) * canvas.width / box.width;
    lastY = (event.clientY - box.top) * canvas.height / box.height;
    return [lastX, lastY];
  };
  module.gmodForwardPointer = (clientX, clientY) => {
    const [x,y]=point({clientX,clientY});
    send(0,x,y,0,0);
  };
  module.gmodSetCursor = (css, hidden) => {
    canvas.style.cursor = css;
    wantLock = Boolean(hidden);
    if (!wantLock && document.pointerLockElement === canvas) document.exitPointerLock();
  };
  canvas.addEventListener("mousemove", event => {
    const [x, y] = point(event);
    send(0, x, y, event.movementX, event.movementY);
  });
  canvas.addEventListener("mousedown", event => {
    canvas.focus();
    syncFocus(true);
    if (wantLock && document.pointerLockElement !== canvas) canvas.requestPointerLock();
    const [x, y] = point(event);
    send(1, event.button, x, y);
    heldButtons.add(event.button);
    event.preventDefault();
  });
  addEventListener("mouseup", event => {
    const [x, y] = point(event);
    send(2, event.button, x, y);
    heldButtons.delete(event.button);
  });
  canvas.addEventListener("wheel", event => {
    send(3, event.deltaY < 0 ? 120 : -120);
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  canvas.addEventListener("keydown", event => {
    if (event.code === "F2") return toggleLog();
    const key = virtualKey(event.code);
    if (!key) return;
    heldKeys.set(key, event.code);
    send(4, key, scans[event.code] || 0, extended.has(event.code) ? 1 : 0, event.repeat ? 1 : 0);
    if (!event.ctrlKey && !event.metaKey) {
      if (event.key.length === 1) send(6, event.key.codePointAt(0));
      else if (event.key === "Enter") send(6, 13);
      else if (event.key === "Backspace") send(6, 8);
      else if (event.key === "Tab") send(6, 9);
      else if (event.key === "Escape") send(6, 27);
    }
    if (event.code !== "F11" && event.code !== "F12") event.preventDefault();
  });
  canvas.addEventListener("keyup", event => {
    const key = virtualKey(event.code);
    if (key) send(5, key, scans[event.code] || 0, extended.has(event.code) ? 1 : 0);
    heldKeys.delete(key);
    event.preventDefault();
  });
  // Defer blur until document.activeElement reflects an iframe focus change.
  addEventListener("blur", () => setTimeout(syncFocus, 0));
  addEventListener("focus", () => syncFocus());
  canvas.addEventListener("blur", releaseInputs);
  canvas.addEventListener("focus", () => syncFocus(true));
  document.addEventListener("visibilitychange", () => syncFocus());
  document.addEventListener("pointerlockchange", () => send(8, document.pointerLockElement === canvas ? 1 : 0));
}

