// Runs the game's threads on the page's own thread, so the page needs no
// cross-origin isolation (no COOP/COEP headers, no SharedArrayBuffer for
// workers). Load it before boot.mjs.
//
// Each pthread still gets its own copy of the Emscripten glue and its own
// instance of the module, all sharing one memory, exactly as in workers. The
// Worker objects are stand-ins whose messages stay on this thread, and each
// thread's code runs as a JSPI coroutine: patch_wasm.js turns every futex
// wait into a call that suspends the coroutine until the futex word changes
// or the wait times out. The scheduler below resumes them.
(() => {
  "use strict";
  const NativeWorker = window.Worker;
  const now = () => performance.timeOrigin + performance.now();

  // Message delivery: one browser task per message, as between workers.
  const tasks = [];
  const channel = new MessageChannel();
  channel.port1.onmessage = () => { const task = tasks.shift(); if (task) task(); };
  const later = (task) => { tasks.push(task); channel.port2.postMessage(0); };

  const coop = (window.gmodCoop = {
    module: null,
    memory: null,
    index: null,
    base: document.baseURI,
    threads: 0,
    later,
  });

  // ---- scheduler -------------------------------------------------------
  const parked = new Set();
  let tickQueued = false, timer = 0, heap = null;
  const words = () => (heap && heap.buffer === coop.memory.buffer ? heap : (heap = new Int32Array(coop.memory.buffer)));
  function tick() {
    tickQueued = false;
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!parked.size) return;
    const h = words(), at = now();
    const ready = [];
    let soonest = Infinity;
    for (const w of parked) {
      if (w.addr === 0 || Atomics.load(h, w.addr >>> 2) !== w.val || at >= w.end) ready.push(w);
      else if (w.end < soonest) soonest = w.end;
    }
    // Each resumes in turn and runs until it waits again.
    for (const w of ready) { parked.delete(w); w.resume(); }
    if (ready.length) queueTick();
    // Nothing can run: a deadline, or a change made by the page (input,
    // network, a finished download), is what wakes a thread now.
    else timer = setTimeout(tick, Math.max(0, Math.min(4, soonest - at)));
  }
  function queueTick() {
    if (tickQueued) return;
    tickQueued = true;
    later(tick);
  }

  // One per wasm instance (one per thread).
  function threadContext() {
    const t = { exports: null, table: null };
    t.wait = new WebAssembly.Suspending(() => new Promise((resume) => {
      const e = t.exports;
      parked.add({ addr: e.__cw_addr.value >>> 0, val: e.__cw_val.value | 0, end: e.__cw_end.value, resume });
      queueTick();
    }));
    // Every guest thread body runs through this import. Its JS frame would
    // stop the guest from suspending, so the body gets a coroutine of its own
    // and the calling thread waits for it.
    t.guarded = new WebAssembly.Suspending((body, argument) =>
      WebAssembly.promising(t.table.get(body))(argument).catch((error) => {
        if (!(error instanceof WebAssembly.Exception)) console.error("guest thread stopped: " + (error.stack || error));
        throw error;
      }));
    return t;
  }

  // ---- the installed game's files --------------------------------------
  const dataUrl = (path) => new URL("data/" + path.split("/").map(encodeURIComponent).join("/"), coop.base).href;
  const decoder = new TextDecoder();
  const cString = (pointer) => {
    const bytes = new Uint8Array(coop.memory.buffer);
    let end = pointer >>> 0;
    while (bytes[end]) end++;
    return decoder.decode(bytes.slice(pointer >>> 0, end));
  };
  async function fetchRange(path, first, last, out) {
    const name = cString(path);
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(dataUrl(name), { headers: { Range: `bytes=${first}-${last}` } });
        if (response.status !== 206 && response.status !== 200) return -response.status;
        let data = new Uint8Array(await response.arrayBuffer());
        // A server without Range support sends the whole file.
        if (response.status === 200) data = data.subarray(first, last + 1);
        new Uint8Array(coop.memory.buffer).set(data, out >>> 0);
        return data.length;
      } catch (error) {
        if (attempt >= 3) { console.error("GMod: could not read " + name + ": " + error); return -1; }
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  // ---- instantiation (Module.instantiateWasm in the glue) --------------
  coop.instantiate = (imports, done, isThread) => {
    const t = threadContext();
    const env = imports.env;
    env.emscripten_check_blocking_allowed = t.wait;
    env.run_guarded = t.guarded;
    env.js_fetch_range = new WebAssembly.Suspending(fetchRange);
    env.js_fetch_index = (size) => {
      const data = coop.index;
      if (!data) return 0;
      const block = t.exports.malloc(data.length + 1) >>> 0;
      const bytes = new Uint8Array(coop.memory.buffer);
      bytes.set(data, block);
      bytes[block + data.length] = 0;
      new Uint32Array(coop.memory.buffer)[size >>> 2] = data.length;
      return block;
    };
    coop.memory = env.memory;
    (async () => {
      if (!isThread) {
        const [module, index] = await Promise.all([
          WebAssembly.compileStreaming(fetch(new URL("gmod-launcher.wasm", coop.base))),
          fetch(new URL("__gmod/fs/index", coop.base)).then((r) => (r.ok ? r.arrayBuffer() : null)),
        ]);
        coop.module = module;
        coop.index = index && new Uint8Array(index);
      }
      const instance = await WebAssembly.instantiate(coop.module, imports);
      t.exports = instance.exports;
      t.table = instance.exports.__indirect_function_table;
      done(instance, coop.module);
    })().catch((error) => { console.error("GMod: could not start the game code", error); throw error; });
  };

  // ---- stand-in workers ------------------------------------------------
  class Port extends EventTarget {
    set onmessage(handler) {
      this._onmessage = handler;
      if (!this._listening) { this._listening = true; this.addEventListener("message", (e) => this._onmessage?.(e)); }
    }
    get onmessage() { return this._onmessage; }
  }
  // What a pthread's glue sees as `self`.
  class Scope extends Port {
    constructor(worker) { super(); this.name = "em-pthread"; this.worker = worker; this.fonts = document.fonts; }
    postMessage(data) { later(() => this.worker.dispatchEvent(new MessageEvent("message", { data }))); }
    close() {}
  }
  class ThreadWorker extends Port {
    constructor(url, options) {
      if (!options || options.name !== "em-pthread") return new NativeWorker(url, options);
      super();
      this.scope = new Scope(this);
      this.pending = [];
      coop.threads++;
      import(String(url)).then(({ default: factory }) => {
        factory({ coopScope: this.scope });
        const pending = this.pending;
        this.pending = null;
        for (const data of pending) this.deliver(data);
      });
    }
    deliver(data) { later(() => this.scope.dispatchEvent(new MessageEvent("message", { data }))); }
    postMessage(data) { if (this.pending) this.pending.push(data); else this.deliver(data); }
    set onerror(handler) { this._onerror = handler; }
    get onerror() { return this._onerror; }
    terminate() {}
  }
  window.Worker = ThreadWorker;

  // The runtime reads some small files with synchronous binary requests,
  // which a document may make only as text: read them as x-user-defined text.
  const NativeRequest = window.XMLHttpRequest;
  class Request extends NativeRequest {
    open(method, url, async = true, ...rest) {
      this.sync = async === false;
      this.binary = false;
      return super.open(method, url, async, ...rest);
    }
    set responseType(type) {
      if (this.sync && type === "arraybuffer") {
        this.binary = true;
        this.overrideMimeType("text/plain; charset=x-user-defined");
      } else super.responseType = type;
    }
    get responseType() { return this.binary ? "arraybuffer" : super.responseType; }
    get response() {
      if (!this.binary) return super.response;
      const text = this.responseText, bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      return bytes.buffer;
    }
  }
  window.XMLHttpRequest = Request;
})();
