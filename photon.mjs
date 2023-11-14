// Photon transports the original Source datagrams; Source still owns gameplay.
export const PHOTON_APP_ID = "33944299-6428-40e7-904e-a431e81e3789";
const VERSION = "gmod-source-1";
const PACKET = 71;
const REQUEST_CREDENTIAL = 72, CREDENTIAL = 73;
export const actorAddress = actor => {
  if (!Number.isInteger(actor) || actor < 1 || actor > 65534) throw Error("Invalid room player number");
  return (10 | 77 << 8 | (actor >> 8) << 16 | (actor & 255) << 24) >>> 0;
};
export const addressActor = address => (address & 65535) === (10 | 77 << 8)
  ? ((address >>> 16 & 255) << 8 | address >>> 24) : 0;
export const addressText = address => [0, 8, 16, 24].map(shift => address >>> shift & 255).join(".");

export async function connectPhoton({ action, room, region = "us", name, hostname = room, gamemode = "sandbox", map = "gm_construct", maxPlayers = 8, addons = [], status = () => {} }) {
  const { createRealtimeClient } = await import("./vendor/photon/index.js");
  const client = await createRealtimeClient({ appId: PHOTON_APP_ID, appVersion: VERSION,
    protocol: "wss", regionSelection: "select", disconnectTimeoutMs: 20000 });
  let disposed = false, receive = null;
  const bindings = new Map(), pending = [];
  const stats = { sent: 0, received: 0, dropped: 0, state: "connecting", ports: [] };
  const close = () => { if (!disposed) { disposed = true; stats.state = "closed"; client.dispose(); } };
  try {
    status("Connecting to Photon…");
    // Explicit region keeps invite codes usable across different locations.
    const regions = client.availableRegions();
    const connecting = client.connect({ username: name });
    connecting.catch(() => {}); // A failed name-server handshake can reject both operations.
    const available = await regions;
    if (!available.some(item => item.code === region)) throw Error("Photon region unavailable: " + region);
    await client.selectRegion(region);
    await connecting;
    status(action === "host" ? "Creating room…" : "Joining room…");
    const joined = action === "host" ? await client.createRoom(room, { maxPlayers,
      isVisible: true, isOpen: true, playerTtlMs: 0, emptyRoomTtlMs: 0,
      customProperties: { transport: VERSION, map, gamemode, name: hostname, addons: JSON.stringify(addons), host: 1 },
      lobbyProperties: ["map", "host", "name", "gamemode", "transport", "ready"] }) : await client.joinRoom(room);
    const properties = joined.customProperties;
    if (properties.transport !== VERSION) throw Error("This room uses a different game build");
    const actor = client.localPlayer.number;
    const host = Number(properties.host);
    actorAddress(actor); actorAddress(host);
    if (!joined.getPlayer(host)) throw Error("The game host has left this room");
    // Host-issued nonces are delivered only to their Photon actor. These are
    // private room credentials, not Steam tickets and not accepted by public servers.
    const credentials = new Map();
    let credential;
    if (actor === host) { credential = crypto.getRandomValues(new Uint8Array(32)); credentials.set(actor, credential); }
    client.onEvent(REQUEST_CREDENTIAL, ({ senderNumber }) => {
      if (actor !== host || !client.room?.getPlayer(senderNumber)) return;
      if (!credentials.has(senderNumber)) credentials.set(senderNumber, crypto.getRandomValues(new Uint8Array(32)));
      client.sendEvent(CREDENTIAL, credentials.get(senderNumber), { targetPlayers: [senderNumber] });
    });
    if (actor !== host) {
      credential = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { stop(); reject(Error("The host did not issue a room credential")); }, 15000);
        const stop = client.onEvent(CREDENTIAL, ({ senderNumber, data }) => {
          if (senderNumber === host && data instanceof Uint8Array && data.length === 32) {
            clearTimeout(timer); stop(); resolve(data.slice());
          }
        }, { asBytes: true });
        client.sendEvent(REQUEST_CREDENTIAL, new Uint8Array([1]), { targetPlayers: [host] });
      });
    }
    const requested = JSON.parse(String(properties.addons || "[]"));
    if (!Array.isArray(requested) || requested.length > 32 || requested.some(id => !/^\d{1,20}$/.test(id)))
      throw Error("The host supplied an invalid addon list");
    const deliver = (sender, data, local = false) => {
      if (!(data instanceof Uint8Array) || data.length < 4 || data.length > 65511 ||
          !client.room?.getPlayer(sender) || (!local && sender === actor) || (actor !== host && sender !== host)) {
        stats.dropped++; return;
      }
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const source = view.getUint16(0), destination = view.getUint16(2);
      const socket = [...bindings].find(([, port]) => port === destination)?.[0];
      if (socket === undefined || !receive) {
        if (pending.length < 64) pending.push([sender, data.slice()]); else stats.dropped++;
        return;
      }
      const frame = new Uint8Array(data.length + 6), out = new DataView(frame.buffer);
      out.setUint32(0, socket, true); out.setUint32(4, actorAddress(sender), true);
      out.setUint16(8, source); frame.set(data.subarray(4), 10);
      receive(frame); stats.received++;
    };
    const drain = () => { const buffered = pending.splice(0); for (const [sender, data] of buffered) deliver(sender, data); };
    client.onEvent(PACKET, ({ senderNumber, data }) => deliver(senderNumber, data), { asBytes: true });
    client.on("playerLeft", ({ playerNumber }) => {
      credentials.delete(playerNumber);
      if (playerNumber === host) { status("The host left. Return to the loader to join another game."); close(); }
    });
    client.on("disconnected", ({ cause }) => { stats.state = "disconnected"; status("Photon disconnected: " + cause); });
    stats.state = "joined";
    status("Room " + joined.name + " · " + region);
    return { client, actor, host, room: joined.name, region, map: String(properties.map), addons: requested,
      address: actorAddress(actor), hostAddress: addressText(actorAddress(host)), stats, close, credential,
      validateCredential(number, bytes) {
        const expected = credentials.get(number);
        if (actor !== host || !client.room?.getPlayer(number) || !expected || bytes.length !== 32) return false;
        let difference = 0;
        for (let i = 0; i < 32; i++) difference |= expected[i] ^ bytes[i];
        return difference === 0;
      },
      markReady() { if (actor === host && !disposed) client.room?.setProperties({ ready: true }); },
      async waitForHost() {
        if (actor === host || client.room?.customProperties.ready) return;
        status("Waiting for the host to finish loading the map…");
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { cleanup(); reject(Error("The host did not finish loading. Try joining again.")); }, 300000);
          const changed = client.on("roomPropertiesChanged", () => { if (client.room?.customProperties.ready) { cleanup(); resolve(); } });
          const disconnected = client.on("disconnected", () => { cleanup(); reject(Error("The host disconnected while loading")); });
          const cleanup = () => { clearTimeout(timer); changed(); disconnected(); };
        });
      },
      setReceiver(callback) { receive = callback; drain(); },
      send(frame) {
        if (disposed || frame.length < 11) return;
        const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
        const socket = view.getUint32(1, true), port = view.getUint16(9);
        if (frame[0] === 3) { bindings.set(socket, port); stats.ports = [...bindings.values()]; drain(); return; }
        if (frame[0] === 2) { bindings.delete(socket); stats.ports = [...bindings.values()]; return; }
        if (frame[0] !== 1) return;
        const target = addressActor(view.getUint32(5, true));
        if (!target || !client.room?.getPlayer(target) || (actor !== host && target !== host)) { stats.dropped++; return; }
        const sourcePort = bindings.get(socket);
        if (!sourcePort || !port || frame.length > 65518) { stats.dropped++; return; }
        const packet = new Uint8Array(frame.length - 7), header = new DataView(packet.buffer);
        header.setUint16(0, sourcePort); header.setUint16(2, port); packet.set(frame.subarray(11), 4);
        if (target === actor) { deliver(actor, packet, true); return; }
        if (client.sendEvent(PACKET, packet, { reliable: false, targetPlayers: [target] })) stats.sent++;
        else stats.dropped++;
      }
    };
  } catch (error) { close(); throw error; }
}
