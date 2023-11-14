import createLauncher from "./gmod-launcher.mjs";
import { attachInput } from "./input.mjs";
import { createFramePresenter } from "./presentation.mjs";
import { prepareSession, attachSession, playerName } from "./session.mjs";
import { takeMenuLaunch, installMenuSession, enableRequiredAddons } from "./menu-session.mjs";

const canvas = document.querySelector("#screen");
const loading = document.querySelector("#loading");
const stage = document.querySelector("#stage");
const logView = document.querySelector("#log");
const query = new URLSearchParams(location.search);
const menuLaunch = takeMenuLaunch();
const lines = (window.gmodLog = []);
let frames = (window.gmodFrames = 0);
const frameTimes = (window.gmodFrameTimes = []);
let synchronizeNativeFocus = () => {};

const progress = document.querySelector("#progress");
const cancel = document.querySelector("#cancel");
const serverInfo = document.querySelector("#server-info");
let menuLua = () => false;

// What covers the canvas, in the order of the original game's start-up:
//   download  the port's own files arriving; the account choice is here
//   engine    the engine starting: plain blue until the game draws its first frame
//   splash    nothing: the game draws its Facepunch splash and green bar
//   menu      nothing: the game and its menu
//   level     a map loading: the game's loading screen and progress dialog
//   reveal    the same, until the game has drawn the loaded world
let phase = "download";
let revealAfterFrame = 0, revealTimer = 0;
let details = null;      // server name, map and gamemode of the level being loaded
const covers = { download: "download", engine: "engine", level: "level", reveal: "level" };

function showDetails() {
  serverInfo.hidden = !details || !(phase === "level" || phase === "reveal");
  if (serverInfo.hidden) return;
  document.querySelector("#server-name").textContent = details.name;
  document.querySelector("#server-map").textContent = details.map;
  document.querySelector("#server-gamemode").textContent = details.gamemode;
  if (details.image) document.querySelector("#server-image").src = details.image;
}

function setPhase(next) {
  phase = next;
  clearTimeout(revealTimer);
  loading.className = covers[phase] || "";
  loading.hidden = !covers[phase];
  cancel.hidden = phase !== "level";
  if (phase === "menu") details = null;
  showDetails();
}

const loadingLabels = new Map();

async function loadStatusText() {
  const response = await asset("data/sourceengine/resource/gameui_english.txt");
  const text = new TextDecoder("utf-16le").decode(await response.arrayBuffer());
  for (const [, key, value] of text.matchAll(/"(LoadingProgress_[^"]+)"\s+"([^"]+)"/gi))
    loadingLabels.set("#" + key.toLowerCase(), value);
}

const downloadText = document.querySelector("#download-text");
const downloadBar = document.querySelector("#download-bar");
function setDownload(label, fraction) {
  const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  downloadText.textContent = label;
  downloadBar.firstElementChild.style.width = percent + "%";
  downloadBar.setAttribute("aria-valuenow", String(percent));
  window.gmodLoadStatus = { text: label, percent, phase };
  dispatchEvent(new CustomEvent("gmod-loading", { detail: window.gmodLoadStatus }));
}

// Only the player's name belongs to the shell. Hosting, joining and addons
// are chosen through the installed game's own menu controllers.
async function chooseAccount() {
  let savedName = "Player";
  try { savedName = localStorage.getItem("gmod.username") || savedName; } catch {}
  const name = playerName(menuLaunch?.name || savedName);
  if (menuLaunch && ["host", "join"].includes(menuLaunch.action)) {
    setDownload("Starting multiplayer...", 1);
    try {
      const session = await prepareSession(menuLaunch.action, { ...menuLaunch.fields, name }, text => setDownload(text, 1));
      enableRequiredAddons(session.transport.addons);
      return { mode: 3, name, session };
    } catch (error) {
      menuLaunch.route = menuLaunch.action === "host" ? "/newgame/" : "/servers/";
      menuLaunch.action = "menu";
      menuLaunch.error = error.message || String(error);
      return { mode: 0, name, session: { command: "" } };
    }
  }
  if (menuLaunch || query.get("play") === "offline" || query.has("audio-check") || query.has("graphics-check"))
    return { mode: 0, name, session: { command: "" } };
  const panel = document.querySelector("#start");
  const input = panel.querySelector("#username");
  input.value = savedName;
  document.querySelector("#download-progress").hidden = true;
  panel.hidden = false;
  return new Promise(resolve => {
    const play = () => {
      const name = playerName(input.value);
      try { localStorage.setItem("gmod.username", name); } catch {}
      panel.hidden = true;
      resolve({ mode: 0, name, session: { command: "" } });
    };
    panel.querySelector("#play-offline").onclick = play;
    input.addEventListener("keydown", event => { if (event.key === "Enter") play(); });
  });
}
// The signed-in player's own Steam picture, for the scoreboard and other
// avatar panels. The game asks Steam for three sizes of raw pixels.
async function loadAvatar(module, id) {
  const response = await fetch("__gmod/steam/avatar?id=" + id, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) return;
  const picture = await createImageBitmap(await response.blob());
  for (const side of [32, 64, 184]) {
    const surface = new OffscreenCanvas(side, side).getContext("2d");
    surface.drawImage(picture, 0, 0, side, side);
    const pixels = surface.getImageData(0, 0, side, side).data;
    const pointer = module._malloc(pixels.length);
    if (!pointer) return;
    module.HEAPU8.set(pixels, pointer);
    module._gmod_set_avatar(side, pointer);
    module._free(pointer);
  }
}

function setProgress(label, fraction) {
  if (label) stage.textContent = label;
  fraction = Math.max(0, Math.min(1, fraction));
  const percent = Math.round(fraction * 100);
  // The native bar fills in whole 8-pixel blocks with 4-pixel gaps.
  const blocks = Math.floor((progress.clientWidth - 8 + 4) / 12);
  const filled = Math.round(fraction * blocks);
  progress.firstElementChild.style.width = Math.max(0, filled * 12 - 4) + "px";
  progress.setAttribute("aria-valuenow", String(percent));
  window.gmodLoadStatus = { text: stage.textContent, percent, phase };
  dispatchEvent(new CustomEvent("gmod-loading", { detail: window.gmodLoadStatus }));
}

function levelProgress(event, fraction, label) {
  if (event === 0) {
    setPhase("level");
    setProgress("Loading...", 0);
  } else if (event === 1 && phase === "level") {
    // Source sometimes supplies a localization key in place of display text.
    const message = loadingLabels.get(label.toLowerCase()) ||
      label.replace(/^#\w+?_/, "").replace(/([a-z])([A-Z])/g, "$1 $2");
    setProgress(message, fraction);
  } else if (event === 2 && phase === "level") {
    // The canvas still holds the last frame from before the load. Keep the
    // loading screen up until the game has presented the loaded scene; the
    // timer covers a load that ends without any new frame.
    setPhase("reveal");
    setProgress("", 1);
    revealAfterFrame = frames + 2;
    revealTimer = setTimeout(() => setPhase("menu"), 8000);
  }
}

// Server name, map and gamemode, as the menu's Lua gives them to the game's loading page.
// The page can report them shortly before or after the native load begins.
function loadingDetails(reported) {
  if (!reported) return;
  details = reported;
  showDetails();
}

cancel.addEventListener("click", () => {
  // The same command as the native dialog's Cancel button.
  menuLua("RunConsoleCommand( 'disconnect' )");
  canvas.focus();
});

// Stands in for the Steam overlay's browser. Browsers allow a new tab shortly
// after a click; when one is refused, offer the link instead.
const openPage = document.querySelector("#open-page");
openPage.querySelector("button").addEventListener("click", () => { openPage.hidden = true; });
openPage.querySelector("a").addEventListener("click", () => { openPage.hidden = true; });
function showPage(address) {
  let url;
  try { url = new URL(address); } catch { return; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  const opened = window.open(url.href, "_blank");
  if (opened) { opened.opener = null; return; }
  const link = openPage.querySelector("a");
  link.href = url.href;
  link.textContent = url.href;
  openPage.hidden = false;
}

function log(line) {
  lines.push(line);
  if (lines.length > 20000) lines.splice(0, 5000);

  if (!logView.hidden) {
    logView.textContent += line + "\n";
    logView.scrollTop = logView.scrollHeight;
  }
}

function toggleLog() {
  logView.hidden = !logView.hidden;
  if (!logView.hidden) {
    logView.textContent = lines.slice(-600).join("\n") + "\n";
    logView.scrollTop = logView.scrollHeight;
  }
}
if (query.has("log")) toggleLog();

// Workers hand finished frames to the page as bitmaps. The listener is added
// before the loader installs its own handler so those messages stop here.
const presenter = createFramePresenter(canvas, {
  onFrame(now) {
    window.gmodFrames = ++frames;
    frameTimes.push(now);
    if (frameTimes.length > 3600) frameTimes.splice(0, 600);
    if (frames === 1) synchronizeNativeFocus();
    // The engine's first frame is its own blue screen with the "Loading..."
    // plaque, and the Facepunch splash follows. Until it arrives the page shows
    // the same blue with no plaque of its own.
    if (phase === "engine") setPhase("splash");
    if (phase === "reveal" && frames >= revealAfterFrame) {
      setPhase("menu");
      window.gmodPhoton?.markReady?.();
    }
  },
  onDiscard() { window.gmodDiscardedFrames = (window.gmodDiscardedFrames || 0) + 1; }
});
addEventListener("pagehide", event => { if (!event.persisted) presenter.dispose(); });
const NativeWorker = window.Worker;
window.Worker = class extends NativeWorker {
  constructor(...args) {
    super(...args);
    this.addEventListener("message", event => {
      if (event.data?.gmodGpuDump) {
        event.stopImmediatePropagation();
        (window.gmodGpuTraces ||= []).push(event.data.gmodGpuDump);
        return;
      }
      const frame = event.data && event.data.gmodFrame;
      if (!frame) return;
      event.stopImmediatePropagation();
      presenter.submit(frame, event.data.gmodFramePending);
    });
  }
};

function fit() {
  const scale = Math.min(innerWidth / canvas.width, innerHeight / canvas.height);
  canvas.style.width = Math.floor(canvas.width * scale) + "px";
  canvas.style.height = Math.floor(canvas.height * scale) + "px";
  // Lay the loading screen over the canvas at the game's own resolution.
  const box = canvas.getBoundingClientRect();
  loading.style.setProperty("--x", box.left + "px");
  loading.style.setProperty("--y", box.top + "px");
  loading.style.setProperty("--w", canvas.width + "px");
  loading.style.setProperty("--h", canvas.height + "px");
  loading.style.setProperty("--s", String(box.width / canvas.width));
}
addEventListener("resize", fit);
fit();


async function asset(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response;
}

async function start() {
  loadStatusText().catch(() => {}); // Older installations can use the readable key names.
  log("Downloading the game code");
  const [module, meta, imports] = await Promise.all([
    createLauncher({ print: log, printErr: log }),
    asset("image.json").then(r => r.json()),
    asset("imports.bin").then(r => r.arrayBuffer())
  ]);
  // Diagnostics exercise the runtime without claiming that a map has loaded.
  window.gmodAudioStatus = () => module.gmodAudioState;
  module.gmodLevelProgress = levelProgress;
  module.gmodLoadingDetails = loadingDetails;
  module.gmodOpenPage = showPage;
  menuLua = code => module.gmodMenuLua?.(code) || false;
  module.gmodMenuReady = () => {
    if (phase === "engine" || phase === "splash") setPhase("menu");
  };
  if (query.has("audio-check") || query.has("graphics-check")) setPhase("menu");
  if (query.has("audio-check")) {
    log("Running audio diagnostics (not the game)");
    if (module._gmod_check_audio()) throw new Error("Could not start audio check");
    return;
  }
  if (query.has("graphics-check")) {
    log("Running renderer diagnostics (not the game)");
    if (module._gmod_check_graphics()) throw new Error("Could not start graphics check");
    return;
  }
  if (module.gmodDiagnosticOnly) throw new Error("Diagnostic runtime: use ?graphics-check or ?audio-check. Gameplay requires the full game build.");
  // The page starts as the original game. Clicking the menu's logo swaps in one
  // of the packaged logo pairs (html.js) until the next reload.
  module.gmodLogos = meta.logos ? ["bog", "corbin"] : [];
  module.gmodResize = (width, height) => {
    window.gmodResizeEvents = (window.gmodResizeEvents || 0) + 1;
    window.gmodLastResize = { width, height, frame: frames };
    // Assigning either attribute clears the presented bitmap, even when its
    // value is unchanged. Native window-position updates can repeat a size.
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    fit();
  };
  module.onGuestExit = code => log(`The game closed (${code}).`);
  attachInput(module, canvas, toggleLog);
  synchronizeNativeFocus = module.gmodSyncFocus;

  const width = Number(query.get("w")) || Math.max(800, Math.min(1600, innerWidth));
  const height = Number(query.get("h")) || Math.max(600, Math.min(900, innerHeight));
  module.gmodResize(width, height);
  module._gmod_set_display(width, height);

  if (module._gmod_init()) throw new Error("The runtime did not start");
  const withBytes = (data, action) => {
    const pointer = module._malloc(data.byteLength);
    if (!pointer) throw new Error("Out of memory while loading the game");
    try {
      module.HEAPU8.set(new Uint8Array(data), pointer);
      return action(pointer);
    } finally {
      module._free(pointer);
    }
  };
  const text = value => new TextEncoder().encode(value + "\0");
  const rendering = meta.runtime?.threadedGpu ? "+gmod_mcore_test 1 +mat_queue_mode 2 " : "+mat_queue_mode 0 ";
  let command = `gmod.exe -game garrysmod -windowed -noborder -w ${width} -h ${height} ` +
    "-novid -nojoy -insecure -nocrashdialog -nominidumps " + rendering + "+snd_surround_speakers 0 +hud_fastswitch 0 " +
    "+mat_picmip 0 +mat_filtertextures 1 +mat_filterlightmaps 1 +mat_trilinear 1 " +
    (query.has("nosound") ? "-nosound " : "") +
    (query.get("args") || "");
  withBytes(text(command.trim()), pointer => module._gmod_set_command_line(pointer));

  if (query.has("trace")) withBytes(text("@trace"), pointer => module._gmod_set_debug(pointer));
  if (query.has("files")) withBytes(text("@files"), pointer => module._gmod_set_debug(pointer));
  if (query.has("gpu-debug")) withBytes(text("@gpu"), pointer => module._gmod_set_debug(pointer));
  if (query.get("break")) withBytes(text(query.get("break")), pointer => module._gmod_set_debug(pointer));

  log("Loading the original modules");
  setDownload("Loading", 0.1);
  let downloaded = 0;
  const images = await Promise.all(meta.modules.map(async entry => ({
    entry, bytes: await asset(entry.image).then(r => r.arrayBuffer()).then(bytes => {
      downloaded++;
      setDownload("Loading", 0.1 + 0.9 * downloaded / meta.modules.length);
      if (downloaded % 8 === 0 || downloaded === meta.modules.length)
        log(`Downloaded ${downloaded}/${meta.modules.length} original modules`);
      return bytes;
    })
  })));
  log("Mapping the original modules");
  for (const { entry, bytes } of images) {
    const result = withBytes(bytes, image => withBytes(text(entry.name), name => withBytes(text(entry.guest_path),
      path => module._gmod_map(image, bytes.byteLength, entry.base, entry.entry, entry.tls, entry.main_export, name, path))));
    if (result) throw new Error(`Could not map ${entry.name} (${result})`);
  }
  setDownload("Loading", 1);
  const player = await chooseAccount();
  const session = player.session || { command: "" };
  const identity = session.transport ? String(session.transport.actor) : player.id || "";
  withBytes(text(identity), id => withBytes(text(player.name || "Player"),
    name => module._gmod_set_steam(player.mode, id, name)));
  attachSession(module, session);
  installMenuSession(module, player, menuLaunch);
  command += ` +name "${playerName(player.name)}"` + session.command;
  withBytes(text(command.trim()), pointer => module._gmod_set_command_line(pointer));
  // The game starts without the picture if Steam does not answer.
  if (player.mode === 1) await loadAvatar(module, player.id).catch(() => {});
  setPhase("engine");
  const result = withBytes(imports, pointer => module._gmod_start(pointer, meta.imports));
  if (result) throw new Error(`Could not start the game (${result})`);
}

start().catch(error => {
  log(error.message || String(error));
  setPhase("download");
  document.querySelector("#start").hidden = true;
  document.querySelector("#download-progress").hidden = false;
  downloadText.textContent = error.message || String(error);
  loading.classList.add("failed");
});
