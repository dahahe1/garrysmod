import { PHOTON_APP_ID } from "./photon.mjs";
import { addonIds, downloadAddons, playerName } from "./session.mjs";

const PLAN = "gmod.menuLaunch";
const DISABLED = "gmod.disabledAddons";
const REMOVED = "gmod.removedAddons";
function removedIds() { try { return new Set(JSON.parse(localStorage.getItem(REMOVED)) || []); } catch { return new Set(); } }
export function takeMenuLaunch() {
  try { const plan = JSON.parse(sessionStorage.getItem(PLAN)); sessionStorage.removeItem(PLAN); return plan; }
  catch { return null; }
}
function disabledIds() {
  try { return new Set(JSON.parse(localStorage.getItem(DISABLED)) || []); }
  catch { return new Set(); }
}
function saveDisabled(ids) {
  const list = [...ids];
  localStorage.setItem(DISABLED, JSON.stringify(list));
  document.cookie = "gmod_disabled_addons=" + encodeURIComponent(JSON.stringify(list)) + "; Path=/; SameSite=Strict; Max-Age=31536000";
}
export function enableRequiredAddons(ids) {
  const disabled = disabledIds();
  for (const id of ids) disabled.delete(id);
  saveDisabled(disabled);
}

export function installMenuSession(module, player, launch) {
  let lobby = null, lobbyRegion = "", lobbyPending = null;
  const listeners = new Set();
  const notify = () => { for (const listener of listeners) listener(); };
  const api = async path => {
    const response = await fetch(path);
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "The request failed");
    return data;
  };
  const closeLobby = () => { if (lobby) lobby.dispose(); lobby = null; lobbyRegion = ""; };
  const ensureLobby = async region => {
    if (lobby?.isConnected && lobbyRegion === region) return lobby;
    if (lobbyPending) await lobbyPending;
    if (lobby?.isConnected && lobbyRegion === region) return lobby;
    closeLobby();
    lobbyPending = (async () => {
      const { createRealtimeClient } = await import("./vendor/photon/index.js");
      const client = await createRealtimeClient({ appId: PHOTON_APP_ID, appVersion: "gmod-source-1", protocol: "wss", regionSelection: "select" });
      lobby = client; lobbyRegion = region;
      try {
        const regions = client.availableRegions();
        const connected = client.connect({ username: player.name });
        connected.catch(() => {});
        const available = await regions;
        if (!available.some(item => item.code === region)) throw Error("Region unavailable: " + region);
        await client.selectRegion(region); await connected;
        if (!client.isInLobby) await client.joinLobby();
        client.on("roomListUpdated", notify);
        return client;
      } catch (error) { client.dispose(); if (lobby === client) closeLobby(); throw error; }
    })();
    try { return await lobbyPending; } finally { lobbyPending = null; }
  };
  const queueLaunch = plan => {
    sessionStorage.setItem(PLAN, JSON.stringify({ ...plan, name: playerName(player.name) }));
    // Starting a fresh engine also refreshes mounted archives and its cached
    // local player identity. The shell does not ask for settings again.
    location.reload();
  };
  const port = window.gmodPort = {
    name: player.name,
    initialMessage: launch?.error || "",
    initialRoute: launch?.route || (new URLSearchParams(location.search).has("room") ? "/servers/" : null),
    invite: Object.fromEntries(new URLSearchParams(location.search)),
    async installed() {
      const { items } = await api("/__gmod/workshop/items");
      const disabled = disabledIds();
      const removed = removedIds();
      return items.map(item => ({ ...item, enabled: !disabled.has(item.id), removed: removed.has(item.id) }));
    },
    catalog(fields) { return api("/__gmod/workshop/browse?" + new URLSearchParams(fields)); },
    details(id) { return api("/__gmod/workshop/details?id=" + encodeURIComponent(id)); },
    async download(value, status) {
      const ids = addonIds(value);
      await downloadAddons(ids, status);
      enableRequiredAddons(ids);
      const removed = removedIds(); for (const id of ids) removed.delete(id);
      localStorage.setItem(REMOVED, JSON.stringify([...removed]));
      return this.installed();
    },
    setAddonEnabled(id, enabled) {
      const ids = addonIds(String(id)), disabled = disabledIds();
      for (const number of ids) enabled ? disabled.delete(number) : disabled.add(number);
      saveDisabled(disabled);
    },
    removeAddon(id) {
      this.setAddonEnabled(id, false);
      const removed = removedIds(); removed.add(String(id));
      localStorage.setItem(REMOVED, JSON.stringify([...removed]));
    },
    applyAddons() { queueLaunch({ action: "menu", route: "/addons/" }); },
    async host(fields) {
      const items = await this.installed();
      const ids = items.filter(item => item.enabled && !item.removed).map(item => item.id);
      queueLaunch({ action: "host", fields: { ...fields, name: player.name,
        addons: ids.join(","), room: "GM-" + crypto.randomUUID().slice(0, 8).toUpperCase() } });
    },
    join(room, region) { queueLaunch({ action: "join", fields: { room, region, name: player.name } }); },
    async rooms(region = "us") {
      const client = await ensureLobby(region);
      // Lobby updates follow the connect response on a later pump tick.
      if (!client.cachedRoomList.length) await new Promise(resolve => setTimeout(resolve, 350));
      return client.cachedRoomList.filter(room => room.isOpen && room.customProperties.transport === "gmod-source-1")
        .map(room => ({ code: room.name, name: room.customProperties.name || room.name,
          map: room.customProperties.map || "gm_construct", gamemode: room.customProperties.gamemode || "sandbox",
          players: room.playerCount, maxPlayers: room.maxPlayers, region }));
    },
    watchRooms(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    closeLobby,
    gameReady(win) {
      if (this.initialRoute) {
        win.location.hash = "#" + this.initialRoute;
        this.initialRoute = null;
      }
    }
  };
  addEventListener("pagehide", closeLobby, { once: true });
  return port;
}
