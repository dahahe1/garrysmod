import { connectPhoton } from "./photon.mjs";

export function playerName(value) {
  const clean = String(value || "").replace(/["\\;\r\n\x00-\x1f\x7f]/g, "").trim();
  let result = "";
  for (const character of clean) {
    if (new TextEncoder().encode(result + character).length > 31) break;
    result += character;
  }
  return result || "Player";
}

export function addonIds(value) {
  const ids = String(value || "").split(/[\s,]+/).filter(Boolean).map(part => {
    if (/^https?:/.test(part)) {
      const url = new URL(part);
      if (!["steamcommunity.com", "www.steamcommunity.com"].includes(url.hostname)) throw Error("Use Steam Workshop links or item IDs");
      part = url.searchParams.get("id");
    }
    if (!/^[1-9]\d{0,19}$/.test(part)) throw Error("Invalid Workshop item: " + part);
    return part;
  });
  if (ids.length > 32) throw Error("Use at most 32 Workshop items per game");
  return [...new Set(ids)];
}

export async function downloadAddons(ids, status = () => {}) {
  for (const id of ids) {
    let response = await fetch("/__gmod/workshop/download", { method: "POST",
      headers: { "Content-Type": "application/json", "X-Gmod-Workshop": "1" }, body: JSON.stringify({ id }) });
    let job = await response.json();
    if (!response.ok) throw Error(job.error || "Workshop download request failed");
    while (!["installed", "error"].includes(job.state)) {
      status("Workshop " + id + ": " + job.message + (job.bytes ? " · " + (job.bytes / 1048576).toFixed(1) + " MB" : ""));
      await new Promise(resolve => setTimeout(resolve, 1000));
      response = await fetch("/__gmod/workshop/status?id=" + id);
      job = await response.json();
      if (!response.ok) throw Error(job.error || "Workshop status unavailable");
    }
    if (job.state === "error") throw Error("Workshop " + id + ": " + job.message);
    status("Workshop " + id + ": " + job.message);
  }
}

export async function prepareSession(action, fields, status) {
  const name = playerName(fields.name), addons = addonIds(fields.addons);
  if (action === "solo") { await downloadAddons(addons, status); return { name, command: "" }; }
  const room = String(fields.room || "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,48}$/.test(room)) throw Error("Enter a room code using 3–48 letters, numbers or dashes");
  const map = String(fields.map || "gm_construct").trim();
  if (!/^[a-zA-Z0-9_/-]{1,96}$/.test(map) || map.includes("..")) throw Error("Invalid map name");
  const maxPlayers = Number(fields.maxPlayers || 8);
  if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 16) throw Error("Choose 2–16 players");
  const hostname = String(fields.hostname || room).replace(/["\\;\x00-\x1f\x7f]/g, "").slice(0, 63);
  const gamemode = String(fields.gamemode || "sandbox");
  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(gamemode)) throw Error("Invalid gamemode");
  const transport = await connectPhoton({ action, name, room, hostname, gamemode, map, maxPlayers, addons, region: fields.region, status });
  try {
    await downloadAddons(transport.addons, status);
    if (action === "join") await transport.waitForHost();
    const command = action === "host"
      ? ` -maxplayers ${maxPlayers} +maxplayers ${maxPlayers} +p2p_enabled 0 +sv_lan 1 +hostname "${hostname}" +gamemode ${gamemode} +map ${map}`
      : ` +sv_lan 1 +connect ${transport.hostAddress}:27015`;
    return { name, transport, command, action };
  } catch (error) { transport.close(); throw error; }
}

export function attachSession(module, session) {
  if (!session.transport) return;
  const transport = module.gmodNetTransport = session.transport;
  module._gmod_set_network_address(transport.address);
  const credential = module._malloc(transport.credential.length);
  if (!credential) throw Error("Could not allocate the room credential");
  try { module.HEAPU8.set(transport.credential, credential); module._gmod_set_photon_credential(transport.actor, credential); }
  finally { module._free(credential); }
  transport.setReceiver(frame => {
    const pointer = module._malloc(frame.length);
    if (!pointer) return;
    try { module.HEAPU8.set(frame, pointer); module._gmod_net_receive(pointer, frame.length); }
    finally { module._free(pointer); }
  });
  const panel = document.querySelector("#session-status");
  panel.querySelector(".session-room").textContent = "Room: " + transport.room;
  const refreshInfo = () => {
    const count = transport.client.room?.playerCount || 0;
    panel.querySelector(".session-info").textContent = `${session.action === "host" ? "Hosting" : "Connected"} · ${transport.region.toUpperCase()} · ${count} ${count === 1 ? "player" : "players"}`;
  };
  refreshInfo();
  transport.client.on("playerJoined", refreshInfo);
  transport.client.on("playerLeft", refreshInfo);
  transport.client.on("disconnected", () => { panel.querySelector(".session-info").textContent = "Disconnected"; });
  bindPausePanel(panel);
  panel.querySelector("button").onclick = async () => {
    const url = new URL(location.href);
    url.search = ""; url.searchParams.set("room", transport.room); url.searchParams.set("region", transport.region);
    try { await navigator.clipboard.writeText(url.href); panel.querySelector("button").textContent = "Copied"; }
    catch { window.prompt("Copy this invite link", url.href); }
  };
  addEventListener("pagehide", () => transport.close(), { once: true });
  window.gmodPhoton = transport;
}

export function bindPausePanel(panel) {
  const watched = new WeakSet();
  const update = () => {
    const menus = [...document.querySelectorAll("iframe")].filter(frame => frame.src.includes("/menu.html"));
    const paused = menus.some(frame => {
      try { return frame.style.display !== "none" && frame.contentWindow.gScope?.InGame === true; }
      catch { return false; }
    });
    const visible = paused && document.querySelector("#loading").hidden;
    if (panel.hidden === visible) panel.hidden = !visible;
  };
  const attach = () => {
    for (const frame of document.querySelectorAll("iframe")) {
      if (watched.has(frame)) continue;
      watched.add(frame);
      new MutationObserver(update).observe(frame, { attributes: true, attributeFilter: ["style", "hidden", "src"] });
      frame.addEventListener("load", update);
    }
    update();
  };
  const observer = new MutationObserver(attach);
  observer.observe(document.body, { childList: true });
  const loading = new MutationObserver(update);
  loading.observe(document.querySelector("#loading"), { attributes: true, attributeFilter: ["hidden", "class"] });
  addEventListener("pagehide", () => { observer.disconnect(); loading.disconnect(); }, { once: true });
  attach();
}
