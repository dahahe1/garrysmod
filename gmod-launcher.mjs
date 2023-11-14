// This code implements the `-sMODULARIZE` settings by taking the generated
// JS program code (INNER_JS_CODE) and wrapping it in a factory function.

// When targetting node and ES6 we use `await import ..` in the generated code
// so the outer function needs to be marked as async.
async function Module(moduleArg = {}) {
  var moduleRtn;

// include: shell.js
// include: minimum_runtime_check.js
// end include: minimum_runtime_check.js
// The Module object: Our interface to the outside world. We import
// and export values on it. There are various ways Module can be used:
// 1. Not defined. We create it here
// 2. A function parameter, function(moduleArg) => Promise<Module>
// 3. pre-run appended it, var Module = {}; ..generated code..
// 4. External script tag defines var Module.
// We need to check if Module already exists (e.g. case 3 above).
// Substitution will be replaced with actual code on later stage of the build,
// this way Closure Compiler will not mangle it (e.g. case 4. above).
// Note that if you want to run closure, and also to use Module
// after the generated code, you will need to define   var Module = {};
// before the code. Then that object will be used in the code, and you
// can continue to use Module afterwards as well.
var Module = moduleArg;
var coopScope = moduleArg.coopScope;
var self = coopScope || globalThis.self;
var postMessage = coopScope ? (data, transfer) => coopScope.postMessage(data, transfer) : globalThis.postMessage;
var document = coopScope ? undefined : globalThis.document;
if (globalThis.gmodCoop) Module.instantiateWasm = (imports, done) => globalThis.gmodCoop.instantiate(imports, done, !!coopScope);

// Determine the runtime environment we are in. You can customize this by
// setting the ENVIRONMENT setting at compile time (see settings.js).
// Attempt to auto-detect the environment
var ENVIRONMENT_IS_WEB = !!globalThis.window;

var ENVIRONMENT_IS_WORKER = !!globalThis.WorkerGlobalScope;

// N.b. Electron.js environment is simultaneously a NODE-environment, but
// also a web environment.
var ENVIRONMENT_IS_NODE = globalThis.process?.versions?.node && globalThis.process?.type != "renderer";

var ENVIRONMENT_IS_SHELL = !ENVIRONMENT_IS_WEB && !ENVIRONMENT_IS_NODE && !ENVIRONMENT_IS_WORKER;

// Three configurations we can be running in:
// 1) We could be the application main() thread running in the main JS UI thread. (ENVIRONMENT_IS_WORKER == false and ENVIRONMENT_IS_PTHREAD == false)
// 2) We could be the application main() running directly in a worker. (ENVIRONMENT_IS_WORKER == true, ENVIRONMENT_IS_PTHREAD == false)
// 3) We could be an application pthread running in a worker. (ENVIRONMENT_IS_WORKER == true and ENVIRONMENT_IS_PTHREAD == true)
// The way we signal to a worker that it is hosting a pthread is to construct
// it with a specific name.
var ENVIRONMENT_IS_PTHREAD = !!coopScope || (ENVIRONMENT_IS_WORKER && self.name?.startsWith("em-pthread"));

// --pre-jses are emitted after the Module integration code, so that they can
// refer to Module (if they choose; they can also define Module)
// include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/webgl.js
// Browser GPU backend for the upstream D3D9 frontend. Runs in the guest's
// rendering worker; only completed ImageBitmaps are posted to the page.
Module.gmodGL = (() => {
  let gl, canvas, width = 1, height = 1, back, framebuffer, current = [], depth = 0;
  const textures = new Map, depths = new Map, shaders = new Map, programs = new Map;
  const geometry = new Map;
  let next = 1, vertexBuffer, indexBuffer, vao, nativeVao, nativeVertex = false;
  const nativeBuffers = [], nativeLayouts = [], nativeEnabled = [], vertexFormats = new Int32Array(16), floatFormats = new Int32Array(16);
  let strictChecks = false, attachmentKey = null, presentedFrames = 0;
  const pendingFrames = typeof SharedArrayBuffer === "function" ? new Int32Array(new SharedArrayBuffer(4)) : null;
  let pointFiltering = false;
  const validFramebuffers = new Set;
  const samplers = [];
  const boundTextures = new Array(20), samplerConfig = [];
  const samplerBias = new Float32Array(16), samplerSrgb = new Int32Array(20);
  let activeUnit = 0, wrapModes;
  const renderState = new Map, capabilities = new Map;
  let activeProgram = null, vertexSlots = 0;
  // Shadow actual GL state, including changes made by clears and blits.
  // Cache entries allocate only when a value changes, rather than on every draw.
  function setState(method, a, b, c, d, key = method) {
    const old = renderState.get(key);
    if (old && Object.is(old[0], a) && Object.is(old[1], b) && Object.is(old[2], c) && Object.is(old[3], d)) return;
    gl[method](a, b, c, d);
    renderState.set(key, [ a, b, c, d ]);
  }
  function enable(cap, on) {
    if (capabilities.get(cap) === on) return;
    if (on) gl.enable(cap); else gl.disable(cap);
    capabilities.set(cap, on);
  }
  function useProgram(prog) {
    if (activeProgram !== prog) {
      gl.useProgram(prog);
      activeProgram = prog;
    }
  }
  function uniform(obj, method, location, a, b) {
    if (location === null) return;
    const old = obj.values.get(location);
    if (old && Object.is(old[0], a) && Object.is(old[1], b)) return;
    gl[method](location, a, b);
    obj.values.set(location, [ a, b ]);
  }
  function uniformArray(obj, method, location, values) {
    if (location === null) return;
    let old = obj.values.get(location);
    if (old && old.length === values.length && old.every((value, i) => Object.is(value, values[i]))) return;
    gl[method](location, values);
    if (!old || old.length !== values.length) {
      old = new values.constructor(values.length);
      obj.values.set(location, old);
    }
    old.set(values);
  }
  function dirtyTextureBindings() {
    boundTextures.fill(undefined);
  }
  function samplerParameter(index, key, parameter, value) {
    const cache = samplerConfig[index];
    if (cache[key] !== value) {
      gl.samplerParameteri(samplers[index], parameter, value);
      cache[key] = value;
    }
  }
  let heapBytes, heapShorts, heapWords, heapFloats;
  const u = (p, i = 0) => heapWords[(p >>> 2) + i];
  const f = (p, i = 0) => heapFloats[(p >>> 2) + i];
  const target = t => t.volume ? gl.TEXTURE_3D : t.cube ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D;
  function fatal(s) {
    throw new Error("WebGL: " + s);
  }
  function checkError(where) {
    const error = gl.getError();
    if (error) fatal(where + " error 0x" + error.toString(16));
  }
  function invalidateFramebuffers() {
    attachmentKey = null;
    validFramebuffers.clear();
  }
  const encodeSrgb = x => x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - .055;
  function create(w, h, levels, format, cube, compressed, volume = 0) {
    const texture = gl.createTexture(), t = {
      texture,
      w,
      h,
      levels,
      format,
      cube,
      compressed,
      volume
    };
    gl.bindTexture(target(t), texture);
    dirtyTextureBindings();
    const formats = {
      1: [ gl.R16F, gl.RED, gl.HALF_FLOAT ],
      2: [ gl.RG16F, gl.RG, gl.HALF_FLOAT ],
      3: [ gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT ],
      4: [ gl.R32F, gl.RED, gl.FLOAT ],
      5: [ gl.RG32F, gl.RG, gl.FLOAT ],
      6: [ gl.RGBA32F, gl.RGBA, gl.FLOAT ]
    };
    t.storage = formats[format] || [ gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE ];
    for (let face = 0; face < (cube ? 6 : 1); face++) for (let level = 0; level < levels; level++) {
      const tw = Math.max(1, w >> level), th = Math.max(1, h >> level);
      const dest = cube ? gl.TEXTURE_CUBE_MAP_POSITIVE_X + face : gl.TEXTURE_2D;
      if (volume) gl.texImage3D(gl.TEXTURE_3D, level, t.storage[0], tw, th, Math.max(1, volume >> level), 0, t.storage[1], t.storage[2], null); else if (compressed) gl.compressedTexImage2D(dest, level, compressed, tw, th, 0, new Uint8Array(Math.ceil(tw / 4) * Math.ceil(th / 4) * (compressed === 33777 ? 8 : 16))); else gl.texImage2D(dest, level, t.storage[0], tw, th, 0, t.storage[1], t.storage[2], null);
    }
    gl.texParameteri(target(t), gl.TEXTURE_MAX_LEVEL, levels - 1);
    gl.texParameteri(target(t), gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(target(t), gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(target(t), gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target(t), gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const error = gl.getError();
    if (error) fatal(`texture allocation ${w}x${h} format=${format} compression=${compressed}: 0x${error.toString(16)}`);
    return t;
  }
  function bind() {
    const [targetWidth, targetHeight] = size();
    const depthBuffer = depths.get(depth);
    const attachment = depthBuffer ? sizedDepth(depthBuffer, targetWidth, targetHeight) : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    // Storage is immutable after allocation. A complete attachment combination
    // stays complete until a resource is destroyed or the backbuffer is reset.
    const key = current.map(item => `${item.id}:${item.level}`).join(",") + `/${depth}/${targetWidth}x${targetHeight}`;
    if (key !== attachmentKey) {
      const buffers = [];
      for (let i = 0; i < 4; i++) {
        const item = current[i], t = item && (item.id ? textures.get(item.id) : i === 0 ? back : null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t?.texture || null, item?.level || 0);
        buffers.push(t ? gl.COLOR_ATTACHMENT0 + i : gl.NONE);
      }
      gl.drawBuffers(buffers);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, attachment?.buffer || null);
      attachmentKey = key;
    }
    if (!strictChecks && validFramebuffers.has(key)) return;
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      const details = current.map((item, index) => {
        const texture = item.id ? textures.get(item.id) : index === 0 ? back : null;
        return texture ? `${item.id}:${texture.w}x${texture.h} format=${texture.format} compression=${texture.compressed} level=${item.level}` : "none";
      });
      let storage = "none";
      if (attachment) {
        const previous = gl.getParameter(gl.RENDERBUFFER_BINDING);
        gl.bindRenderbuffer(gl.RENDERBUFFER, attachment.buffer);
        storage = [ gl.RENDERBUFFER_WIDTH, gl.RENDERBUFFER_HEIGHT, gl.RENDERBUFFER_INTERNAL_FORMAT, gl.RENDERBUFFER_SAMPLES ].map(param => gl.getRenderbufferParameter(gl.RENDERBUFFER, param)).join("/");
        gl.bindRenderbuffer(gl.RENDERBUFFER, previous);
      }
      fatal(`incomplete render target 0x${status.toString(16)} colors=[${details.join(", ")}] depth=${depth}:${depthBuffer?.w}x${depthBuffer?.h} storage=${storage} colorValid=${gl.isTexture(back?.texture)} contextLost=${gl.isContextLost()} error=0x${gl.getError().toString(16)}`);
    }
    validFramebuffers.add(key);
  }
  function size() {
    const id = current[0]?.id, t = id ? textures.get(id) : back;
    if (!t) fatal("render target " + (id || "backbuffer") + " is not registered");
    return [ Math.max(1, t.w >> (current[0]?.level || 0)), Math.max(1, t.h >> (current[0]?.level || 0)) ];
  }
  function makeDepth(w, h) {
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
    const error = gl.getError();
    if (error) fatal(`depth allocation ${w}x${h}: 0x${error.toString(16)}`);
    return {
      buffer,
      w,
      h
    };
  }
  function copyDepth(from, to) {
    const read = gl.createFramebuffer(), draw = gl.createFramebuffer();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
    gl.framebufferRenderbuffer(gl.READ_FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, from.buffer);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, to.buffer);
    gl.drawBuffers([ gl.NONE ]);
    const w = Math.min(from.w, to.w), h = Math.min(from.h, to.h);
    const scissor = gl.isEnabled(gl.SCISSOR_TEST);
    enable(gl.SCISSOR_TEST, false);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT, gl.NEAREST);
    if (scissor) enable(gl.SCISSOR_TEST, true);
    gl.deleteFramebuffer(read);
    gl.deleteFramebuffer(draw);
  }
  function sizedDepth(depth, w, h) {
    const current = depth.active;
    if (current.w === w && current.h === h) return current;
    // D3D9 can use a larger depth surface with a smaller color target.
    // Keep the full surface canonical and copy the affected rectangle when
    // moving between its WebGL attachments of different sizes.
    if (current !== depth.original) copyDepth(current, depth.original);
    if (w === depth.w && h === depth.h) return depth.active = depth.original;
    const key = `${w}x${h}`;
    let variant = depth.variants.get(key);
    if (!variant) {
      variant = makeDepth(w, h);
      depth.variants.set(key, variant);
    }
    copyDepth(depth.original, variant);
    return depth.active = variant;
  }
  function source(text, vertex, inputs) {
    // Bytecode and HLSL translators name the same semantic differently.
    // WebGL matches the names, even when the D3D semantic locations agree.
    text = text.replace(/\br_var(\d+)\b/g, "r_v$1");
    // ES 3.00 matches varyings by name. Locations on interstage variables
    // require a later GLSL version, so retain locations only for COLORn.
    text = text.replace(/layout\(location = \d+\) (centroid )?(in|out) vec4 (r_[^;]+);/g, (all, q, io, name) => !vertex && io === "out" && /^r_c\d+$/.test(name) ? all : (q || "") + io + " vec4 " + name + ";");
    text = text.replace(/layout\(std140, R_FLOAT_BINDING\)/g, "layout(std140)").replace(/layout\(std140, R_INT_BINDING\)/g, "layout(std140)").replace(/layout\(R_SAMPLER_BINDING\(\d+\)\) /g, "").replace(/\br_float_regs\b/g, vertex ? "vs_float_regs" : "ps_float_regs").replace(/\br_int_regs\b/g, vertex ? "vs_int_regs" : "ps_int_regs").replace(/\bc\b/g, vertex ? "vs_c" : "ps_c").replace(/\br_i\b/g, vertex ? "vs_i" : "ps_i").replace(/\br_b\b/g, vertex ? "vs_b" : "ps_b").replace(/\br_s(\d+)\b/g, (_, n) => (vertex ? "vs_s" : "ps_s") + n);
    let pre = "#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp samplerCube;\nprecision highp sampler3D;\n";
    const stage = vertex ? "vs" : "ps", samplerDeclarations = [];
    text = text.replace(/uniform (sampler2D|samplerCube|sampler3D) ((?:vs|ps)_s(\d+));/g, (_, type, name, index) => {
      samplerDeclarations.push({
        type,
        name,
        index: Number(index)
      });
      return "";
    });
    text = text.replace(/\btexture(Lod|Grad)?\(\s*(?:vs|ps)_s(\d+)\s*,/g, (_, kind, index) => `r_sample${kind || ""}${index}(`);
    pre += `uniform int ${stage}_srgb[${vertex ? 4 : 16}];\n`;
    pre += "vec4 r_decode(vec4 value,int enabled){if(enabled!=0)value.rgb=mix(value.rgb/12.92,pow((value.rgb+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),value.rgb));return value;}\n";
    for (const {type, name, index} of samplerDeclarations) {
      const coord = type === "sampler2D" ? "vec2" : "vec3", flag = `${stage}_srgb[${index}]`;
      pre += `uniform ${type} ${name};\n`;
      pre += `vec4 r_sample${index}(${coord} uv){return r_decode(texture(${name},uv),${flag});}\n`;
      if (!vertex) pre += `vec4 r_sample${index}(${coord} uv,float bias){return r_decode(texture(${name},uv,bias),${flag});}\n`;
      pre += `vec4 r_sampleLod${index}(${coord} uv,float lod){return r_decode(textureLod(${name},uv,lod),${flag});}\n`;
      pre += `vec4 r_sampleGrad${index}(${coord} uv,${coord} dx,${coord} dy){return r_decode(textureGrad(${name},uv,dx,dy),${flag});}\n`;
    }
    if (vertex) {
      for (let i = 0; i < inputs; i++) pre += `layout(location=${i}) in vec4 a${i};\n`;
      if (nativeVertex) pre += "uniform int vertex_formats[16];\n";
      pre += "uniform vec2 pixel_size;\nvec4 r_fetch(int slot) {\n";
      for (let i = 0; i < inputs; i++) pre += `if(slot==${i})return ${nativeVertex ? `vertex_formats[${i}]==4?a${i}.bgra:a${i}` : `a${i}`};\n`;
      pre += "return vec4(0.0,0.0,0.0,1.0);}\nvec4 r_position(vec4 p){return vec4(p.x+p.w*pixel_size.x,-p.y+p.w*pixel_size.y,2.0*p.z-p.w,p.w);}\n";
    } else {
      pre += "uniform ivec2 alpha_test;\nuniform vec4 sampler_bias[4];\n#define R_BIAS(n) sampler_bias[(n)/4][(n)%4]\nvec2 r_vpos(){return gl_FragCoord.xy-0.5;}\nfloat r_vface(){return gl_FrontFacing?1.0:-1.0;}\n";
      pre += "uniform bool srgb_write;\nvec3 r_encode(vec3 value){value=clamp(value,0.0,1.0);return mix(value*12.92,1.055*pow(value,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),value));}\n";
      pre += "void r_color0(inout vec4 col){int a=int(round(clamp(col.a,0.0,1.0)*255.0)),r=alpha_test.y,t=alpha_test.x;bool ok=t==0||t==8||(t==2&&a<r)||(t==3&&a==r)||(t==4&&a<=r)||(t==5&&a>r)||(t==6&&a!=r)||(t==7&&a>=r);if(!ok)discard;if(srgb_write)col.rgb=r_encode(col.rgb);}\n";
    }
    return pre + text;
  }
  function program(v, p) {
    const key = v + ":" + p;
    if (programs.has(key)) return programs.get(key);
    const vs = shaders.get(v), ps = shaders.get(p);
    if (!vs || !ps) fatal("draw with missing shader");
    const prog = gl.createProgram();
    gl.attachShader(prog, vs.shader);
    gl.attachShader(prog, ps.shader);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) fatal("shader link: " + gl.getProgramInfoLog(prog));
    const obj = {
      prog,
      vs,
      ps,
      blocks: [],
      values: new Map
    };
    [ "vs_float_regs", "vs_int_regs", "ps_float_regs", "ps_int_regs" ].forEach((name, i) => {
      const index = gl.getUniformBlockIndex(prog, name);
      if (index !== gl.INVALID_INDEX) {
        gl.uniformBlockBinding(prog, index, i);
        const bytes = gl.getActiveUniformBlockParameter(prog, index, gl.UNIFORM_BLOCK_DATA_SIZE);
        obj.blocks.push({
          binding: i,
          buffer: gl.createBuffer(),
          bytes,
          copy: new Uint32Array(bytes / 4),
          valid: false
        });
      }
    });
    obj.pixel = gl.getUniformLocation(prog, "pixel_size");
    obj.alpha = gl.getUniformLocation(prog, "alpha_test");
    obj.bias = gl.getUniformLocation(prog, "sampler_bias[0]");
    obj.srgbWrite = gl.getUniformLocation(prog, "srgb_write");
    obj.psSrgb = gl.getUniformLocation(prog, "ps_srgb[0]");
    obj.vsSrgb = gl.getUniformLocation(prog, "vs_srgb[0]");
    obj.vertexFormats = nativeVertex ? gl.getUniformLocation(prog, "vertex_formats[0]") : null;
    useProgram(prog);
    for (let i = 0; i < 16; i++) gl.uniform1i(gl.getUniformLocation(prog, "ps_s" + i), i);
    for (let i = 0; i < 4; i++) gl.uniform1i(gl.getUniformLocation(prog, "vs_s" + i), 16 + i);
    programs.set(key, obj);
    return obj;
  }
  const compare = [ gl => gl.ALWAYS, gl => gl.NEVER, gl => gl.LESS, gl => gl.EQUAL, gl => gl.LEQUAL, gl => gl.GREATER, gl => gl.NOTEQUAL, gl => gl.GEQUAL, gl => gl.ALWAYS ];
  function state(p) {
    const rs = n => u(p, n);
    enable(gl.DITHER, !!rs(26));
    enable(gl.DEPTH_TEST, rs(7) !== 0);
    setState("depthMask", !!rs(14));
    setState("depthFunc", compare[rs(23)]?.(gl) || gl.ALWAYS);
    // r_position flips clip Y so framebuffer rows match D3D texture rows.
    // That reflection also reverses winding before WebGL's face test.
    enable(gl.CULL_FACE, rs(22) !== 1);
    setState("frontFace", gl.CCW);
    setState("cullFace", rs(22) === 2 ? gl.FRONT : gl.BACK);
    const factors = [ 0, gl.ZERO, gl.ONE, gl.SRC_COLOR, gl.ONE_MINUS_SRC_COLOR, gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.DST_ALPHA, gl.ONE_MINUS_DST_ALPHA, gl.DST_COLOR, gl.ONE_MINUS_DST_COLOR, gl.SRC_ALPHA_SATURATE, gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR ];
    enable(gl.BLEND, rs(27) !== 0);
    const ops = [ gl.FUNC_ADD, gl.FUNC_ADD, gl.FUNC_SUBTRACT, gl.FUNC_REVERSE_SUBTRACT, gl.MIN, gl.MAX ];
    setState("blendFuncSeparate", factors[rs(19)], factors[rs(20)], factors[rs(206) ? rs(207) : rs(19)], factors[rs(206) ? rs(208) : rs(20)]);
    setState("blendEquationSeparate", ops[rs(171)], ops[rs(206) ? rs(209) : rs(171)]);
    const bc = rs(193);
    setState("blendColor", ((bc >>> 16) & 255) / 255, ((bc >>> 8) & 255) / 255, (bc & 255) / 255, (bc >>> 24) / 255);
    const mask = rs(168);
    setState("colorMask", !!(mask & 1), !!(mask & 2), !!(mask & 4), !!(mask & 8));
    enable(gl.STENCIL_TEST, !!rs(52));
    setState("stencilMask", rs(59));
    const so = [ gl.KEEP, gl.KEEP, gl.ZERO, gl.REPLACE, gl.INCR, gl.DECR, gl.INVERT, gl.INCR_WRAP, gl.DECR_WRAP ];
    setState("stencilFuncSeparate", gl.FRONT, compare[rs(56)]?.(gl) || gl.ALWAYS, rs(57), rs(58), "stencilFuncSeparateFRONT");
    setState("stencilOpSeparate", gl.FRONT, so[rs(53)], so[rs(54)], so[rs(55)], "stencilOpSeparateFRONT");
    setState("stencilFuncSeparate", gl.BACK, compare[rs(185) ? rs(189) : rs(56)]?.(gl) || gl.ALWAYS, rs(57), rs(58), "stencilFuncSeparateBACK");
    setState("stencilOpSeparate", gl.BACK, so[rs(185) ? rs(186) : rs(53)], so[rs(185) ? rs(187) : rs(54)], so[rs(185) ? rs(188) : rs(55)], "stencilOpSeparateBACK");
    enable(gl.POLYGON_OFFSET_FILL, !!rs(175) || !!rs(195));
    setState("polygonOffset", f(p, 175), f(p, 195) * 16777216);
  }
  function stretch(src, sr, dst, dr, linear, flip = false) {
    const rf = gl.createFramebuffer(), df = gl.createFramebuffer();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, src.texture, src.level || 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst ? df : null);
    if (dst) gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst.texture, dst.level || 0);
    enable(gl.SCISSOR_TEST, false);
    gl.blitFramebuffer(...sr, ...(flip ? [ dr[0], dr[3], dr[2], dr[1] ] : dr), gl.COLOR_BUFFER_BIT, linear ? gl.LINEAR : gl.NEAREST);
    gl.deleteFramebuffer(rf);
    gl.deleteFramebuffer(df);
    bind();
  }
  return (op, p) => {
    // Refresh once per synchronous command. Every referenced allocation already
    // exists on entry; shared-memory growth keeps its old range accessible.
    // Avoid Emscripten's growable-heap check for every individual state word.
    heapBytes = (growMemViews(), HEAPU8);
    heapShorts = (growMemViews(), HEAPU16);
    heapWords = (growMemViews(), HEAPU32);
    heapFloats = (growMemViews(), HEAPF32);
    switch (op) {
     case 0:
      {
        strictChecks = !!u(p) || !!Module.gmodGpuDebug;
        if (gl) return 1;
        canvas = new OffscreenCanvas(1, 1);
        gl = canvas.getContext("webgl2", {
          alpha: false,
          antialias: false,
          preserveDrawingBuffer: true
        });
        if (!gl) fatal("WebGL2 unavailable");
        gl.getExtension("EXT_color_buffer_float");
        gl.getExtension("OES_texture_float_linear");
        Module.gmodS3TC = !!gl.getExtension("WEBGL_compressed_texture_s3tc");
        framebuffer = gl.createFramebuffer();
        vertexBuffer = gl.createBuffer();
        indexBuffer = gl.createBuffer();
        vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        wrapModes = [ gl.REPEAT, gl.REPEAT, gl.MIRRORED_REPEAT, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE ];
        for (let i = 0; i < 20; i++) {
          samplers.push(gl.createSampler());
          gl.bindSampler(i, samplers[i]);
          samplerConfig.push({
            s: null,
            t: null,
            r: null,
            mag: null,
            min: null
          });
        }
        out("WebGL2: " + gl.getParameter(gl.RENDERER));
        return 1;
      }

     case 1:
      {
        width = u(p);
        height = u(p, 1);
        canvas.width = width;
        canvas.height = height;
        presentedFrames = 0;
        invalidateFramebuffers();
        if (back) gl.deleteTexture(back.texture);
        back = create(width, height, 1, 0, false, 0);
        current = [ {
          id: 0,
          level: 0
        } ];
        depth = 0;
        bind();
        return 0;
      }

     case 2:
      {
        const id = next++;
        textures.set(id, create(u(p), u(p, 1), u(p, 2), u(p, 3), !!u(p, 4), u(p, 5)));
        return id;
      }

     case 3:
      {
        const t = textures.get(u(p));
        if (t) gl.deleteTexture(t.texture);
        textures.delete(u(p));
        invalidateFramebuffers();
        dirtyTextureBindings();
        return 0;
      }

     case 4:
      {
        const t = textures.get(u(p)), level = u(p, 1), face = u(p, 2), x = u(p, 3), y = u(p, 4), w = u(p, 5), h = u(p, 6), data = u(p, 7), bytes = u(p, 8);
        gl.bindTexture(target(t), t.texture);
        dirtyTextureBindings();
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const dest = t.cube ? gl.TEXTURE_CUBE_MAP_POSITIVE_X + face : gl.TEXTURE_2D;
        if (t.compressed) gl.compressedTexSubImage2D(dest, level, x, y, w, h, t.compressed, heapBytes.subarray(data, data + bytes)); else {
          const kind = t.storage[2];
          const view = kind === gl.FLOAT ? heapFloats.subarray(data >>> 2, (data + bytes) >>> 2) : kind === gl.HALF_FLOAT ? heapShorts.subarray(data >>> 1, (data + bytes) >>> 1) : heapBytes.subarray(data, data + bytes);
          gl.texSubImage2D(dest, level, x, y, w, h, t.storage[1], kind, view);
        }
        return 0;
      }

     case 5:
      {
        const id = next++, w = u(p), h = u(p, 1), original = makeDepth(w, h);
        depths.set(id, {
          original,
          active: original,
          variants: new Map,
          w,
          h
        });
        return id;
      }

     case 6:
      {
        const id = u(p), surface = depths.get(id);
        if (surface) {
          gl.deleteRenderbuffer(surface.original.buffer);
          for (const variant of surface.variants.values()) gl.deleteRenderbuffer(variant.buffer);
          depths.delete(id);
        }
        invalidateFramebuffers();
        return 0;
      }

     case 7:
      {
        current = [];
        for (let i = 0; i < 4; i++) current.push({
          id: u(p, i * 2),
          level: u(p, i * 2 + 1)
        });
        depth = u(p, 8);
        bind();
        return 0;
      }

     case 8:
      {
        const flags = u(p), color = u(p, 1);
        setState("colorMask", true, true, true, true);
        setState("depthMask", true);
        setState("stencilMask", 255);
        const encode = u(p, 6) ? encodeSrgb : x => x;
        setState("clearColor", encode(((color >>> 16) & 255) / 255), encode(((color >>> 8) & 255) / 255), encode((color & 255) / 255), (color >>> 24) / 255);
        setState("clearDepth", f(p, 2));
        setState("clearStencil", u(p, 3));
        const count = u(p, 4), rect = u(p, 5), bits = (flags & 1 ? gl.COLOR_BUFFER_BIT : 0) | (flags & 2 ? gl.DEPTH_BUFFER_BIT : 0) | (flags & 4 ? gl.STENCIL_BUFFER_BIT : 0);
        const clear = () => {
          if (u(p, 6) && (flags & 1)) {
            gl.clear(bits & ~gl.COLOR_BUFFER_BIT);
            for (let i = 0; i < 4; i++) {
              const item = current[i], t = item && (item.id ? textures.get(item.id) : i === 0 ? back : null);
              if (!t) continue;
              const convert = i === 0 ? encodeSrgb : x => x;
              gl.clearBufferfv(gl.COLOR, i, new Float32Array([ convert(((color >>> 16) & 255) / 255), convert(((color >>> 8) & 255) / 255), convert((color & 255) / 255), (color >>> 24) / 255 ]));
            }
          } else gl.clear(bits);
        };
        if (count) {
          enable(gl.SCISSOR_TEST, true);
          for (let i = 0; i < count; i++) {
            const r = rect + i * 16;
            setState("scissor", u(r), u(r, 1), u(r, 2) - u(r), u(r, 3) - u(r, 1));
            clear();
          }
        } else {
          enable(gl.SCISSOR_TEST, false);
          clear();
        }
        return 0;
      }

     case 9:
      {
        stretch(back, [ 0, 0, width, height ], null, [ 0, 0, width, height ], false, true);
        // getError synchronizes Chrome's GPU process. Check the first frame
        // and periodically afterward; strict diagnostics check every frame/draw.
        if (strictChecks || presentedFrames % 120 === 0) checkError("frame");
        ++presentedFrames;
        // Bound messages even while the page is busy or its compositor sleeps.
        // Skipping transport avoids blocking native callbacks on a page paint.
        if (pendingFrames && Atomics.load(pendingFrames, 0) >= 2) return 0;
        const bitmap = canvas.transferToImageBitmap();
        if (pendingFrames) Atomics.add(pendingFrames, 0, 1);
        try {
          postMessage({
            gmodFrame: bitmap,
            gmodFramePending: pendingFrames?.buffer
          }, [ bitmap ]);
        } catch (error) {
          bitmap.close();
          if (pendingFrames) Atomics.sub(pendingFrames, 0, 1);
          throw error;
        }
        return 0;
      }

     case 10:
      {
        const id = next++, vertex = !!u(p), inputs = u(p, 2), text = source(UTF8ToString(u(p, 1)), vertex, inputs);
        const shader = gl.createShader(vertex ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          err(text);
          fatal("shader compile: " + gl.getShaderInfoLog(shader));
        }
        shaders.set(id, {
          shader,
          vertex,
          inputs
        });
        return id;
      }

     case 11:
      {
        const id = u(p);
        if (shaders.has(id)) gl.deleteShader(shaders.get(id).shader);
        shaders.delete(id);
        for (const [key, obj] of programs) if (key.split(":").map(Number).includes(id)) {
          gl.deleteProgram(obj.prog);
          obj.blocks.forEach(b => gl.deleteBuffer(b.buffer));
          programs.delete(key);
        }
        return 0;
      }

     case 12:
     case 18:
     case 20:
      {
        const native = op === 18;
        if (native && !nativeVertex) fatal("native vertices were not enabled before shader creation");
        const obj = program(u(p), u(p, 1)), count = u(p, 3), data = u(p, 4), slots = u(p, 5), rs = u(p, 10), vp = u(p, 11), sc = u(p, 12);
        useProgram(obj.prog);
        const indices = u(p, 15), vertexCount = u(p, 17) || count;
        if (native) {
          if (!nativeVao) nativeVao = gl.createVertexArray();
          setState("bindVertexArray", nativeVao);
          let uploaded = 0;
          for (let i = 0; i < 16; i++) {
            const input = data + i * 24, type = i < slots ? u(input, 4) : 17;
            vertexFormats[i] = type === 4 ? 4 : 0;
            if (type === 17) {
              if (nativeEnabled[i]) gl.disableVertexAttribArray(i);
              nativeEnabled[i] = false;
              continue;
            }
            const stream = u(input, 5), address = u(input), bytes = u(input, 1), stride = u(input, 2), offset = u(input, 3);
            if (stream >= 16) fatal("native vertex stream " + stream);
            const buffer = nativeBuffers[stream] || (nativeBuffers[stream] = gl.createBuffer());
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            if (!(uploaded & (1 << stream))) {
              gl.bufferData(gl.ARRAY_BUFFER, heapBytes.subarray(address, address + bytes), gl.STREAM_DRAW);
              uploaded |= 1 << stream;
            }
            let components = 4, kind = gl.UNSIGNED_BYTE, normalized = false;
            if (type <= 3) {
              components = type + 1;
              kind = gl.FLOAT;
            } else if (type === 4 || type === 8) normalized = true; else if (type === 6 || type === 7 || type === 9 || type === 10) {
              components = type === 6 || type === 9 ? 2 : 4;
              kind = gl.SHORT;
              normalized = type >= 9;
            } else if (type === 11 || type === 12) {
              components = type === 11 ? 2 : 4;
              kind = gl.UNSIGNED_SHORT;
              normalized = true;
            } else if (type === 15 || type === 16) {
              components = type === 15 ? 2 : 4;
              kind = gl.HALF_FLOAT;
            } else if (type !== 5) fatal("unsupported native vertex type " + type);
            const old = nativeLayouts[i];
            if (!old || old.stream !== stream || old.stride !== stride || old.offset !== offset || old.type !== type) {
              gl.vertexAttribPointer(i, components, kind, normalized, stride, offset);
              nativeLayouts[i] = {
                stream,
                stride,
                offset,
                type
              };
            }
            if (!nativeEnabled[i]) gl.enableVertexAttribArray(i);
            nativeEnabled[i] = true;
          }
        } else if (op === 20) {
          const id = u(p, 18);
          let cached = geometry.get(id);
          if (!id) fatal("missing geometry identity");
          if (!cached) {
            if (!data || !slots || slots > 16) fatal("missing cached geometry data");
            cached = {
              vao: gl.createVertexArray(),
              buffer: gl.createBuffer(),
              slots,
              vertices: vertexCount
            };
            setState("bindVertexArray", cached.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, cached.buffer);
            gl.bufferData(gl.ARRAY_BUFFER, heapBytes.subarray(data, data + vertexCount * slots * 16), gl.STATIC_DRAW);
            for (let i = 0; i < slots; i++) {
              gl.enableVertexAttribArray(i);
              gl.vertexAttribPointer(i, 4, gl.FLOAT, false, slots * 16, i * 16);
            }
            geometry.set(id, cached);
          } else {
            if (cached.slots !== slots || cached.vertices !== vertexCount) fatal("cached geometry layout changed");
            setState("bindVertexArray", cached.vao);
          }
        } else {
          setState("bindVertexArray", vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, heapBytes.subarray(data, data + vertexCount * slots * 16), gl.STREAM_DRAW);
          if (vertexSlots !== slots) {
            for (let i = 0; i < Math.max(vertexSlots, slots); i++) {
              if (i < slots) {
                if (i >= vertexSlots) gl.enableVertexAttribArray(i);
                gl.vertexAttribPointer(i, 4, gl.FLOAT, false, slots * 16, i * 16);
              } else gl.disableVertexAttribArray(i);
            }
            vertexSlots = slots;
          }
        }
        uniformArray(obj, "uniform1iv", obj.vertexFormats, native ? vertexFormats : floatFormats);
        for (const block of obj.blocks) {
          const {binding, buffer, bytes, copy} = block, address = u(p, 6 + binding), offset = address >>> 2;
          let changed = !block.valid;
          if (!changed) for (let i = 0; i < copy.length; i++) if (copy[i] !== heapWords[offset + i]) {
            changed = true;
            break;
          }
          if (changed) {
            gl.bindBuffer(gl.UNIFORM_BUFFER, buffer);
            gl.bufferData(gl.UNIFORM_BUFFER, heapBytes.subarray(address, address + bytes), gl.STREAM_DRAW);
            copy.set(heapWords.subarray(offset, offset + copy.length));
            block.valid = true;
          }
          setState("bindBufferBase", gl.UNIFORM_BUFFER, binding, buffer, undefined, "uniformBuffer" + binding);
        }
        state(rs);
        setState("viewport", u(vp), u(vp, 1), u(vp, 2), u(vp, 3));
        setState("depthRange", f(vp, 4), f(vp, 5));
        if (u(rs, 174)) {
          enable(gl.SCISSOR_TEST, true);
          setState("scissor", u(sc), u(sc, 1), u(sc, 2) - u(sc), u(sc, 3) - u(sc, 1));
        } else enable(gl.SCISSOR_TEST, false);
        uniform(obj, "uniform2f", obj.pixel, 1 / u(vp, 2), 1 / u(vp, 3));
        uniform(obj, "uniform2i", obj.alpha, u(rs, 15) ? u(rs, 25) : 0, u(rs, 24));
        const tex = u(p, 13), ss = u(p, 14), bias = samplerBias, srgb = samplerSrgb;
        for (let i = 0; i < 20; i++) {
          const t = textures.get(u(tex, i)), s = ss + i * 56;
          srgb[i] = t && !t.format && u(s, 11) ? 1 : 0;
          if (boundTextures[i] !== (t || null)) {
            if (activeUnit !== i) {
              gl.activeTexture(gl.TEXTURE0 + i);
              activeUnit = i;
            }
            if (t) gl.bindTexture(target(t), t.texture); else {
              gl.bindTexture(gl.TEXTURE_2D, null);
              gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
              gl.bindTexture(gl.TEXTURE_3D, null);
            }
            boundTextures[i] = t || null;
          }
          if (t) {
            samplerParameter(i, "s", gl.TEXTURE_WRAP_S, wrapModes[u(s, 1)]);
            samplerParameter(i, "t", gl.TEXTURE_WRAP_T, wrapModes[u(s, 2)]);
            samplerParameter(i, "r", gl.TEXTURE_WRAP_R, wrapModes[u(s, 3)]);
            const min = u(s, 6) !== 1, mag = u(s, 5) !== 1, mip = u(s, 7);
            samplerParameter(i, "mag", gl.TEXTURE_MAG_FILTER, pointFiltering ? gl.NEAREST : mag ? gl.LINEAR : gl.NEAREST);
            samplerParameter(i, "min", gl.TEXTURE_MIN_FILTER, pointFiltering ? gl.NEAREST : mip === 0 ? (min ? gl.LINEAR : gl.NEAREST) : mip === 1 ? (min ? gl.LINEAR_MIPMAP_NEAREST : gl.NEAREST_MIPMAP_NEAREST) : (min ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST_MIPMAP_LINEAR));
          }
          if (i < 16) bias[i] = f(s, 8);
        }
        uniformArray(obj, "uniform4fv", obj.bias, bias);
        uniformArray(obj, "uniform1iv", obj.psSrgb, srgb.subarray(0, 16));
        uniformArray(obj, "uniform1iv", obj.vsSrgb, srgb.subarray(16));
        const colorTarget = current[0]?.id ? textures.get(current[0].id) : back;
        uniform(obj, "uniform1i", obj.srgbWrite, u(rs, 194) && !colorTarget?.format ? 1 : 0);
        const modes = [ 0, gl.POINTS, gl.LINES, gl.LINE_STRIP, gl.TRIANGLES, gl.TRIANGLE_STRIP, gl.TRIANGLE_FAN ];
        if (indices) {
          const bytes = u(p, 16);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, heapBytes.subarray(indices, indices + count * bytes), gl.STREAM_DRAW);
          gl.drawElements(modes[u(p, 2)], count, bytes === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0);
        } else gl.drawArrays(modes[u(p, 2)], 0, count);
        if (strictChecks) checkError("draw");
        return 0;
      }

     case 13:
      {
        const src = u(p) ? textures.get(u(p)) : back, dst = u(p, 6) ? textures.get(u(p, 6)) : back;
        stretch({
          ...src,
          level: u(p, 1)
        }, [ u(p, 2), u(p, 3), u(p, 4), u(p, 5) ], {
          ...dst,
          level: u(p, 7)
        }, [ u(p, 8), u(p, 9), u(p, 10), u(p, 11) ], !!u(p, 12));
        return 0;
      }

     case 14:
      {
        gl.readPixels(u(p), u(p, 1), u(p, 2), u(p, 3), gl.RGBA, gl.UNSIGNED_BYTE, heapBytes.subarray(u(p, 4), u(p, 4) + u(p, 2) * u(p, 3) * 4));
        return 0;
      }

     case 15:
      return Module.gmodS3TC ? 1 : 0;

     case 16:
      {
        const id = next++;
        textures.set(id, create(u(p), u(p, 1), u(p, 2), u(p, 3), false, 0, u(p, 4)));
        return id;
      }

     case 17:
      {
        const texture = textures.get(u(p)), level = u(p, 1), start = u(p, 5), end = start + u(p, 6);
        const [, format, kind] = texture.storage;
        const data = kind === gl.FLOAT ? heapFloats.subarray(start >>> 2, end >>> 2) : kind === gl.HALF_FLOAT ? heapShorts.subarray(start >>> 1, end >>> 1) : heapBytes.subarray(start, end);
        gl.bindTexture(gl.TEXTURE_3D, texture.texture);
        dirtyTextureBindings();
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texSubImage3D(gl.TEXTURE_3D, level, 0, 0, 0, u(p, 2), u(p, 3), u(p, 4), format, kind, data);
        const error = gl.getError();
        if (error) fatal("volume upload 0x" + error.toString(16));
        return 0;
      }

     case 19:
      {
        if (shaders.size) fatal("native vertex mode must be selected before shader creation");
        nativeVertex = !!u(p);
        return 0;
      }

     case 21:
      {
        const id = u(p), cached = geometry.get(id);
        if (cached) {
          gl.deleteVertexArray(cached.vao);
          gl.deleteBuffer(cached.buffer);
          geometry.delete(id);
          renderState.delete("bindVertexArray");
        }
        return 0;
      }

     case 22:
      pointFiltering = !!u(p);
      return 0;

     default:
      fatal("unknown operation " + op);
    }
  };
})();

// end include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/webgl.js
// include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/fonts.js
// Real browser font measurement and glyph rasterization for Win32 GDI calls.
// The game continues to perform its own layout and build its own font atlases.
Module.gmodFont = (() => {
  const canvas = new OffscreenCanvas(1, 1);
  const ctx = canvas.getContext("2d", {
    willReadFrequently: true
  });
  const decoder = new TextDecoder("windows-1252");
  const loaded = new Map;
  const ranges = new Map;
  const u = (p, i = 0) => (growMemViews(), HEAPU32)[(p >>> 2) + i >>> 0], s = (p, i = 0) => (growMemViews(), 
  HEAP32)[(p >>> 2) + i >>> 0];
  function text(p, n, wide) {
    if (!wide) return decoder.decode((growMemViews(), HEAPU8).subarray(p >>> 0, p + n >>> 0));
    let str = "";
    for (let i = 0; i < n; i++) str += String.fromCharCode((growMemViews(), HEAPU16)[(p >>> 1) + i >>> 0]);
    return str;
  }
  function setup(p) {
    const family = UTF8ToString(u(p)), height = s(p, 1), weight = u(p, 2), italic = u(p, 3);
    let size = Math.max(1, Math.abs(height) || 12);
    const font = n => `${italic ? "italic " : ""}${weight || 400} ${n}px ${JSON.stringify(family || "Tahoma")}`;
    ctx.font = font(size);
    ctx.textBaseline = "alphabetic";
    ctx.fontKerning = "none";
    if (height > 0) {
      const m = ctx.measureText("Mg");
      size *= height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
      ctx.font = font(size);
    }
    return size;
  }
  function metrics(ch) {
    const m = ctx.measureText(ch), a = -Math.ceil(m.actualBoundingBoxLeft), right = Math.ceil(m.actualBoundingBoxRight);
    return {
      m,
      a,
      b: Math.max(0, right - a),
      c: Math.round(m.width) - right,
      advance: Math.round(m.width),
      ascent: Math.ceil(m.actualBoundingBoxAscent),
      descent: Math.ceil(m.actualBoundingBoxDescent)
    };
  }
  return (op, p) => {
    if (op === 0) {
      const bytes = (growMemViews(), HEAPU8).slice(u(p), u(p) + u(p, 1)), view = new DataView(bytes.buffer);
      let family = "", weight = 400, italic = false;
      try {
        const tables = view.getUint16(4);
        let base = 0;
        for (let i = 0; i < tables; i++) {
          const t = 12 + i * 16, tag = view.getUint32(t), offset = view.getUint32(t + 8);
          if (tag === 1851878757) base = offset;
          if (tag === 1330851634) {
            weight = view.getUint16(offset + 4);
            if (view.getUint32(t + 12) >= 64) italic = !!(view.getUint16(offset + 62) & 1);
          }
        }
        if (!base) return 0;
        const count = view.getUint16(base + 2), strings = base + view.getUint16(base + 4);
        for (let i = 0; i < count; i++) {
          const r = base + 6 + i * 12, platform = view.getUint16(r), id = view.getUint16(r + 6);
          if ((id !== 1 && id !== 16) || platform !== 3) continue;
          const length = view.getUint16(r + 8), offset = strings + view.getUint16(r + 10);
          let candidate = "";
          for (let j = 0; j < length; j += 2) candidate += String.fromCharCode(view.getUint16(offset + j));
          if (!family || id === 16) family = candidate;
          if (id === 16 && view.getUint16(r + 4) === 1033) break;
        }
        if (!family) return 0;
        const face = new FontFace(family, bytes.buffer, {
          weight: String(weight),
          style: italic ? "italic" : "normal"
        });
        if (face.status !== "loaded") return 0;
        self.fonts.add(face);
        loaded.set(u(p, 2), face);
        return 1;
      } catch (error) {
        err("Font load: " + error);
        return 0;
      }
    }
    if (op === 6) {
      const font = loaded.get(u(p));
      if (font) {
        self.fonts.delete(font);
        loaded.delete(u(p));
        return 1;
      }
      return 0;
    }
    if (op === 7) {
      const family = UTF8ToString(u(p)), bold = u(p, 2) >= 700 ? 1 : 0;
      const key = family + ":" + bold;
      if (!ranges.has(key)) {
        const request = new XMLHttpRequest;
        request.open("GET", "__gmod/font/ranges/" + ({"tahoma":"tahoma","arial":"arial","verdana":"verdana","times new roman":"times","courier new":"cour","trebuchet ms":"trebuc","segoe ui":"segoeui","marlett":"marlett","impact":"impact"}[family.toLowerCase()] || "tahoma") + "-" + bold + ".bin", false);
        request.responseType = "arraybuffer";
        try {
          request.send();
        } catch {
          return 0;
        }
        if (request.status !== 200) return 0;
        ranges.set(key, new Uint8Array(request.response));
      }
      const data = ranges.get(key), destination = u(p, 4);
      if (destination) (growMemViews(), HEAPU8).set(data, destination >>> 0);
      return data.length;
    }
    const size = setup(p), out = u(p, 4);
    if (op === 1) {
      const m = ctx.measureText("Mg"), ascent = Math.ceil(m.fontBoundingBoxAscent), descent = Math.ceil(m.fontBoundingBoxDescent);
      const fields = [ ascent + descent, ascent, descent, Math.max(0, ascent + descent - Math.round(size)), 0, Math.round(ctx.measureText("abcdefghijklmnopqrstuvwxyz").width / 26), Math.ceil(ctx.measureText("W").width) ];
      for (let i = 0; i < fields.length; i++) (growMemViews(), HEAP32)[(out >>> 2) + i >>> 0] = fields[i];
      return 1;
    }
    if (op === 2) {
      const first = u(p, 5), last = u(p, 6), wide = u(p, 7);
      for (let ch = first; ch <= last; ch++) {
        const value = wide ? String.fromCharCode(ch) : decoder.decode(new Uint8Array([ ch ]));
        const m = metrics(value);
        (growMemViews(), HEAP32)[(out >>> 2) + (ch - first) * 3 >>> 0] = m.a;
        (growMemViews(), HEAPU32)[(out >>> 2) + (ch - first) * 3 + 1 >>> 0] = m.b;
        (growMemViews(), HEAP32)[(out >>> 2) + (ch - first) * 3 + 2 >>> 0] = m.c;
      }
      return 1;
    }
    if (op === 3) {
      const str = text(u(p, 5), u(p, 6), u(p, 7));
      let width = 0;
      for (const ch of str) width += Math.round(ctx.measureText(ch).width);
      const m = ctx.measureText(str || "Mg");
      (growMemViews(), HEAP32)[out >>> 2 >>> 0] = width;
      (growMemViews(), HEAP32)[(out >>> 2) + 1 >>> 0] = Math.ceil(m.fontBoundingBoxAscent) + Math.ceil(m.fontBoundingBoxDescent);
      return 1;
    }
    if (op === 4) {
      const code = u(p, 5), wide = u(p, 6), format = u(p, 7), capacity = u(p, 8), buffer = u(p, 9);
      const ch = wide ? String.fromCharCode(code) : decoder.decode(new Uint8Array([ code ]));
      const m = metrics(ch), w = m.b, h = m.ascent + m.descent;
      (growMemViews(), HEAPU32)[out >>> 2 >>> 0] = w;
      (growMemViews(), HEAPU32)[(out >>> 2) + 1 >>> 0] = h;
      (growMemViews(), HEAP32)[(out >>> 2) + 2 >>> 0] = m.a;
      (growMemViews(), HEAP32)[(out >>> 2) + 3 >>> 0] = m.ascent;
      (growMemViews(), HEAP16)[(out + 16) >>> 1 >>> 0] = m.advance;
      (growMemViews(), HEAP16)[(out + 18) >>> 1 >>> 0] = 0;
      if (format === 0) return 0;
      const pitch = format === 1 ? ((Math.ceil(w / 8) + 3) & ~3) : ((w + 3) & ~3), bytes = pitch * h;
      if (!buffer || !capacity) return bytes;
      if (capacity < bytes) return -1;
      if (!w || !h) return 0;
      canvas.width = w;
      canvas.height = h;
      setup(p);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "white";
      ctx.fillText(ch, -m.a, m.ascent);
      const image = ctx.getImageData(0, 0, w, h).data;
      (growMemViews(), HEAPU8).fill(0, buffer, buffer + bytes);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const alpha = image[(y * w + x) * 4 + 3];
        if (format === 1) {
          if (alpha >= 128) (growMemViews(), HEAPU8)[buffer + y * pitch + (x >>> 3) >>> 0] |= 128 >> (x & 7);
        } else {
          const max = format === 4 ? 4 : format === 5 ? 16 : 64;
          (growMemViews(), HEAPU8)[buffer + y * pitch + x >>> 0] = Math.round(alpha * max / 255);
        }
      }
      return bytes;
    }
    if (op === 5) {
      const width = u(p, 5), height = u(p, 6), topDown = u(p, 7);
      let x = s(p, 8), y = s(p, 9);
      const str = text(u(p, 10), u(p, 11), u(p, 12));
      const color = u(p, 13), background = u(p, 14), opaque = u(p, 15) === 2;
      const align = u(p, 16), options = u(p, 17), rect = u(p, 18), spacing = u(p, 19);
      const css = value => `rgb(${value & 255},${value >> 8 & 255},${value >> 16 & 255})`;
      canvas.width = width;
      canvas.height = height;
      setup(p);
      const image = ctx.createImageData(width, height);
      for (let row = 0; row < height; row++) {
        const source = out + (topDown ? row : height - 1 - row) * width * 4;
        for (let col = 0; col < width; col++) {
          const dst = (row * width + col) * 4, src = source + col * 4;
          image.data[dst] = (growMemViews(), HEAPU8)[src + 2 >>> 0];
          image.data[dst + 1] = (growMemViews(), HEAPU8)[src + 1 >>> 0];
          image.data[dst + 2] = (growMemViews(), HEAPU8)[src >>> 0];
          image.data[dst + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
      const measured = ctx.measureText(str);
      const advance = spacing ? Array.from(str).reduce((total, _, i) => total + s(spacing, i), 0) : measured.width;
      if ((align & 6) === 6) x -= advance / 2; else if (align & 2) x -= advance;
      if ((align & 24) === 0) y += measured.fontBoundingBoxAscent; else if ((align & 24) === 8) y -= measured.fontBoundingBoxDescent;
      if (rect && (options & 4)) {
        ctx.beginPath();
        ctx.rect(s(rect), s(rect, 1), s(rect, 2) - s(rect), s(rect, 3) - s(rect, 1));
        ctx.clip();
      }
      ctx.fillStyle = css(background);
      if (rect && (options & 2)) ctx.fillRect(s(rect), s(rect, 1), s(rect, 2) - s(rect), s(rect, 3) - s(rect, 1)); else if (opaque) ctx.fillRect(x, y - measured.fontBoundingBoxAscent, advance, measured.fontBoundingBoxAscent + measured.fontBoundingBoxDescent);
      ctx.fillStyle = css(color);
      if (spacing) {
        let index = 0;
        for (const char of str) {
          ctx.fillText(char, x, y);
          x += s(spacing, index++);
        }
      } else ctx.fillText(str, x, y);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      for (let row = 0; row < height; row++) {
        const destination = out + (topDown ? row : height - 1 - row) * width * 4;
        for (let col = 0; col < width; col++) {
          const src = (row * width + col) * 4, dst = destination + col * 4;
          (growMemViews(), HEAPU8)[dst >>> 0] = pixels[src + 2];
          (growMemViews(), HEAPU8)[dst + 1 >>> 0] = pixels[src + 1];
          (growMemViews(), HEAPU8)[dst + 2 >>> 0] = pixels[src];
        }
      }
      return 1;
    }
    return 0;
  };
})();

// end include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/fonts.js
// include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/html.js
// Page side of html.cpp: each IHtmlClient of the game is an <iframe> laid
// over the game canvas. Only the page's own thread has a document.
if (typeof document !== "undefined") (() => {
  const frames = new Map;
  const attachTag = "<script>parent.gmodHtmlAttach&&parent.gmodHtmlAttach(window)</" + "script>";
  const screen = () => document.querySelector("#screen");
  function interactiveAt(doc, x, y) {
    const hit = doc.elementFromPoint(x, y);
    if (!hit || hit === doc.body || hit === doc.documentElement) return false;
    if (hit.closest('a,button,input,select,textarea,label,[contenteditable="true"],[role="button"],[ng-click],[data-ng-click],[onclick],[ng-mousedown],[ng-mouseup]')) return true;
    if (doc.defaultView.getComputedStyle(hit).cursor === "pointer") return true;
    for (let element = hit; element && element !== doc.body; element = element.parentElement) {
      const style = doc.defaultView.getComputedStyle(element);
      if ((/auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight) || (/auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth)) return true;
    }
    return false;
  }
  function send(id, kind, a = "", b = "") {
    const put = text => {
      const bytes = (new TextEncoder).encode(String(text) + "\0");
      const pointer = _malloc(bytes.length);
      (growMemViews(), HEAPU8).set(bytes, pointer >>> 0);
      return pointer;
    };
    const pa = put(a), pb = put(b);
    _gmod_html_event(id, kind, pa, pb);
    _free(pa);
    _free(pb);
  }
  const toLocal = url => {
    if (!url.startsWith("asset://")) return url;
    return "__gmod/asset/" + url.slice(8);
  };
  // The menu shows the original logo. A click on it swaps the logo for one of
  // the packaged ones: a random one first, then the other. The tab icon stays.
  // Nothing remembers the choice, so a reload shows the original again.
  let brand = "";
  const isLogo = image => /\/gamemodes\/[^/]+\/logo\.png$/i.test(image.src) || "gmodLogo" in image.dataset;
  function dressLogo(image) {
    image.dataset.gmodLogo = "";
    if (Module.gmodLogos?.length) image.style.cursor = "pointer";
    // also keeps the click in the page
    const wanted = brand && new URL("logos/" + brand + "-sandbox.png", location.href).href;
    if (wanted && image.src !== wanted) image.src = wanted;
  }
  function nextLogo(image) {
    const names = Module.gmodLogos || [];
    if (!names.length) return;
    const at = names.indexOf(brand);
    brand = names[at < 0 ? crypto.getRandomValues(new Uint8Array(1))[0] % names.length : (at + 1) % names.length];
    dressLogo(image);
  }
  function layout() {
    const canvas = screen();
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    const scale = box.width / canvas.width;
    for (const frame of frames.values()) {
      const element = frame.element;
      element.style.left = box.left + "px";
      element.style.top = box.top + "px";
      element.style.width = (frame.width || canvas.width) + "px";
      element.style.height = (frame.height || canvas.height) + "px";
      element.style.transform = "scale(" + scale + ")";
      element.style.display = frame.shown && frame.loaded ? "block" : "none";
      // The page draws the game's default loading screen itself (index.html),
      // with the progress box the native dialog would show on top of it. This
      // frame still runs so the menu's Lua can fill in the server details.
      element.style.visibility = isLoadingPage(frame) ? "hidden" : "";
      if (frame.shown && frame.loaded && !frame.reportedMenu && /\/menu\.html$/i.test(frame.address) && element.contentDocument?.readyState === "complete") {
        frame.reportedMenu = true;
        Module.gmodMenuReady?.();
      }
    }
  }
  addEventListener("resize", layout);
  const isLoadingPage = frame => /^asset:\/\/garrysmod\/html\/loading\.html/i.test(frame.address);
  // Runs Lua in the menu state the way the menu's own buttons do.
  Module.gmodMenuLua = code => {
    for (const frame of frames.values()) {
      if (!frame.loaded || !/\/menu\.html$/i.test(frame.address)) continue;
      frame.element.contentWindow.console.log("RUNLUA:" + code);
      return true;
    }
    return false;
  };
  function define(frame, win, object, name) {
    try {
      const holder = win[object] || (win[object] = {});
      holder[name] = (...parameters) => {
        const callback = typeof parameters.at(-1) === "function" ? parameters.pop() : null;
        const request = callback ? ++frame.request : 0;
        if (callback) frame.callbacks.set(request, callback);
        let json;
        try {
          json = JSON.stringify(parameters, (key, value) => value === undefined ? null : value);
        } catch {
          json = "[]";
        }
        send(frame.id, 5, object + "\n" + name + "\n" + request, json);
      };
    } catch (error) {
      console.warn("gmod html: could not define", object, name, error);
    }
  }
  // An image the asset server does not have may be one the game wrote while
  // running: a save or dupe thumbnail, a preview it downloaded. Those exist
  // only on the game's in-memory drive, so show them from there.
  function writtenImage(image, attempt = 0) {
    if (image.dataset.gmodWritten === image.src) return;
    let path;
    try {
      path = decodeURIComponent(new URL(image.src).pathname);
    } catch {
      return;
    }
    const [, host, name] = /^\/__gmod\/asset\/([^/]+)\/(.+)$/.exec(path) || [];
    if (!name || name.includes("{{")) return;
    const file = host.toLowerCase() === "mapimage" ? "maps/thumb/" + name + ".png" : host.toLowerCase() === "garrysmod" ? name : "";
    if (!file) return;
    const bytes = (new TextEncoder).encode("C:\\GarrysMod\\garrysmod\\" + file.replaceAll("/", "\\") + "\0");
    const text = _malloc(bytes.length + 4);
    if (!text) return;
    (growMemViews(), HEAPU8).set(bytes, text + 4 >>> 0);
    const data = _gmod_written_file(text + 4, text);
    const size = (growMemViews(), HEAPU32)[text >>> 2];
    _free(text);
    if (!data) {
      // The drive was in use; the picture may also still be on its way.
      if (size && attempt < 20) setTimeout(() => writtenImage(image, attempt + 1), 100);
      return;
    }
    const url = URL.createObjectURL(new Blob([ (growMemViews(), HEAPU8).slice(data, data + size) ]));
    _free(data);
    image.dataset.gmodWritten = url;
    image.addEventListener("load", () => URL.revokeObjectURL(url), {
      once: true
    });
    image.addEventListener("error", () => URL.revokeObjectURL(url), {
      once: true
    });
    image.src = url;
  }
  function describe(item) {
    if (typeof item === "string") return item;
    try {
      return JSON.stringify(item);
    } catch {
      return String(item);
    }
  }
  // Runs inside a frame before the page's own scripts (injected by the asset route).
  const attached = new WeakSet;
  window.gmodHtmlAttach = win => {
    // The menu's templates carry the same tag and jQuery runs it again each
    // time it inserts one. Attach to a window once, or every listener below
    // (keys, console, clicks) fires several times over.
    if (attached.has(win)) return;
    attached.add(win);
    for (const name of [ "pointerdown", "keydown" ]) win.addEventListener(name, () => Module.gmodAudioUnlock && Module.gmodAudioUnlock(), {
      capture: true
    });
    const element = win.frameElement, frame = element && frames.get(Number(element.dataset.gmod));
    if (!frame) return;
    // The installed menu uses this marker to select its engine code paths.
    // Without it the shipped developer fixtures replace real game data.
    if (!win.navigator.userAgent.includes("Valve Source Client")) {
      Object.defineProperty(win.navigator, "userAgent", {
        value: win.navigator.userAgent + " Valve Source Client",
        configurable: true
      });
    }
    frame.loaded = true;
    for (const [object, name] of frame.functions) define(frame, win, object, name);
    for (const level of [ "log", "info", "warn", "error", "debug" ]) {
      const original = win.console[level].bind(win.console);
      win.console[level] = (...items) => {
        original(...items);
        send(frame.id, 4, items.map(describe).join(" "), "");
      };
    }
    if (isLoadingPage(frame)) win.addEventListener("DOMContentLoaded", () => {
      const doc = win.document, info = doc.querySelector(".server_info");
      if (!info) return;
      const text = id => doc.querySelector(id)?.textContent || "";
      const report = () => Module.gmodLoadingDetails?.(info.classList.contains("visible") ? {
        name: text("#serverName"),
        map: text("#serverMap"),
        gamemode: text("#serverGamemode"),
        image: doc.querySelector("#mapimg")?.getAttribute("src") || ""
      } : null);
      new win.MutationObserver(report).observe(info, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true
      });
      report();
    });
    // The keyboard belongs to the game unless the player is typing in one of
    // the page's own fields. Without this the console key, Escape and anything
    // typed into a native panel are lost while the menu frame holds focus.
    const typing = event => Boolean(event.target.closest?.('input,textarea,select,[contenteditable="true"]'));
    const toGame = event => new KeyboardEvent(event.type, {
      code: event.code,
      key: event.key,
      repeat: event.repeat,
      bubbles: true,
      cancelable: true,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      metaKey: event.metaKey
    });
    win.addEventListener("keydown", event => {
      // Browser shortcuts (reload, developer tools, full screen) stay with the browser.
      if (typing(event) || event.ctrlKey || event.metaKey || /^F(5|11|12)$/.test(event.code)) return;
      event.preventDefault();
      screen().focus();
      screen().dispatchEvent(toGame(event));
    }, true);
    win.addEventListener("keyup", event => {
      if (!typing(event)) screen().dispatchEvent(toGame(event));
    }, true);
    win.addEventListener("error", event => {
      if (event.target === win) send(frame.id, 4, "JS error: " + event.message + " (" + event.filename + ":" + event.lineno + ")", ""); else if (event.target instanceof win.HTMLImageElement) writtenImage(event.target);
    }, true);
    // Angular draws the logo again whenever the main page returns.
    // (An image's load event reaches the document but never the window.)
    win.document.addEventListener("load", event => {
      if (event.target instanceof win.HTMLImageElement && isLogo(event.target)) dressLogo(event.target);
    }, true);
    win.addEventListener("click", event => {
      if (event.target instanceof win.HTMLImageElement && isLogo(event.target)) nextLogo(event.target);
    }, true);
    win.addEventListener("DOMContentLoaded", () => {
      send(frame.id, 1, frame.address);
      layout();
    });
    win.addEventListener("load", () => {
      send(frame.id, 2, frame.address);
      layout();
    });
    // Clicks on the page's empty background belong to the game underneath.
    win.addEventListener("mousemove", event => {
      if (!interactiveAt(win.document, event.clientX, event.clientY)) {
        element.style.pointerEvents = "none";
        // VGUI caches mouse position separately from button events. Preserve
        // the first movement as the transparent iframe hands input through.
        const box = element.getBoundingClientRect();
        Module.gmodForwardPointer?.(box.left + event.clientX * box.width / element.offsetWidth, box.top + event.clientY * box.height / element.offsetHeight);
      }
    }, true);
    win.open = url => {
      Module.gmodOpenPage?.(String(url));
      return null;
    };
  };
  addEventListener("mousemove", event => {
    for (const frame of frames.values()) {
      const element = frame.element;
      if (element.style.display === "none" || element.style.pointerEvents !== "none") continue;
      const box = element.getBoundingClientRect(), doc = element.contentDocument;
      if (!doc || !box.width) continue;
      const x = (event.clientX - box.left) * element.offsetWidth / box.width;
      const y = (event.clientY - box.top) * element.offsetHeight / box.height;
      if (interactiveAt(doc, x, y)) element.style.pointerEvents = "auto";
    }
  }, true);
  Module.gmodHtml = (operation, id, a, b, x, y) => {
    if (operation === 0) {
      const element = document.createElement("iframe");
      element.dataset.gmod = id;
      element.style.cssText = "position:fixed;border:0;background:transparent;transform-origin:0 0;display:none;z-index:2;color-scheme:normal";
      element.setAttribute("allowtransparency", "true");
      document.body.appendChild(element);
      frames.set(id, {
        id,
        element,
        functions: [],
        callbacks: new Map,
        request: 0,
        width: 0,
        height: 0,
        shown: false,
        loaded: false,
        address: ""
      });
      return;
    }
    const frame = frames.get(id);
    if (!frame) return;
    const element = frame.element;
    switch (operation) {
     case 1:
      element.remove();
      frames.delete(id);
      layout();
      break;

     case 2:
      frame.width = x;
      frame.height = y;
      layout();
      break;

     case 3:
      frame.address = a;
      frame.loaded = false;
      frame.callbacks.clear();
      send(id, 0, a);
      if (a.startsWith("asset://")) {
        const url = new URL(toLocal(a), document.baseURI).href;
        fetch(url).then(response => response.text()).then(html => {
          if (frame.address !== a || !frames.has(id)) return;
          const bridge = document.querySelector('script[src*="jsd-bridge.js"]');
          const head = '<base href="' + url + '">' + (bridge ? '<script src="' + bridge.src + '"></' + 'script>' : "");
          element.srcdoc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, tag => tag + head) : head + html;
        }, error => send(id, 4, "could not load " + a + ": " + error, ""));
      } else {
        // Pages outside the game cannot be framed here; the menu stays usable without them.
        element.srcdoc = attachTag + "<body style='background:transparent'></body>";
        if (Module.print) Module.print("html: external page not framed: " + a);
      }
      break;

     case 4:
      frame.address = "about:blank";
      frame.loaded = false;
      element.srcdoc = attachTag + a;
      break;

     case 5:
      try {
        element.contentWindow.eval(a);
      } catch (error) {
        send(id, 4, "JS error: " + error, "");
      }
      break;

     case 6:
      frame.functions.push([ a, b ]);
      if (frame.loaded && element.contentWindow) define(frame, element.contentWindow, a, b);
      break;

     case 7:
      frame.shown = Boolean(x);
      layout();
      if (!frame.shown && document.activeElement === element) screen().focus();
      break;

     case 8:
      if (x && frame.shown && frame.loaded) element.contentWindow.focus(); else if (!x && document.activeElement === element) screen().focus();
      Module.gmodSyncFocus?.();
      break;

     case 9:
      try {
        if (a === "refresh") element.contentWindow.location.reload(); else if (a === "back") element.contentWindow.history.back(); else element.contentWindow.history.forward();
      } catch {}
      break;

     case 10:
      {
        const callback = frame.callbacks.get(x);
        frame.callbacks.delete(x);
        if (callback) {
          try {
            callback(JSON.parse(a));
          } catch (error) {
            send(id, 4, "JS callback error: " + error, "");
          }
        }
        break;
      }
    }
  };
})();

// end include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/html.js
// include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/audio.js
// Page-side sink. The Wasm mixer never waits for browser autoplay permission.
if (typeof document !== "undefined") (() => {
  let context, node, pending, ring;
  const state = (status, extra = {}) => {
    Module.gmodAudioState = {
      ...Module.gmodAudioState,
      status,
      ...extra,
      maxPeak: Math.max(Module.gmodAudioState?.maxPeak || 0, extra.peak || 0)
    };
    if (ring) Atomics.store(new Uint32Array((growMemViews(), HEAPU8).buffer, ring.address, 5), 2, status === "running" ? 1 : 0);
  };
  async function connect() {
    if (!ring || node) return;
    if (pending) return pending;
    pending = (async () => {
      context ||= new AudioContext({
        latencyHint: "interactive"
      });
      context.addEventListener("statechange", () => state(context.state));
      state(context.state, {
        sampleRate: context.sampleRate
      });
      await context.audioWorklet.addModule("./audio-worklet.js");
      node = new AudioWorkletNode(context, "gmod-output", {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [ 2 ],
        processorOptions: {
          rate: ring.rate
        }
      });
      let sent = 0, played = 0;
      node.port.onmessage = event => {
        played = event.data.consumed;
        state(context.state, event.data);
      };
      // Keep about 120 ms queued in the worklet; the mixer refills the ring.
      const target = ring.rate * 0.12;
      setInterval(() => {
        const control = new Uint32Array(wasmMemory.buffer, ring.address, 5);
        const read = Atomics.load(control, 0), write = Atomics.load(control, 1);
        const count = Math.min((write - read) >>> 0, Math.max(0, Math.floor(target - (sent - played))));
        if (count <= 0) return;
        const samples = new Float32Array(wasmMemory.buffer, ring.address + 20, ring.frames * 2);
        const chunk = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          const k = ((read + i) % ring.frames) * 2;
          chunk[i * 2] = samples[k];
          chunk[i * 2 + 1] = samples[k + 1];
        }
        Atomics.store(control, 0, (read + count) >>> 0);
        sent += count;
        node.port.postMessage(chunk, [ chunk.buffer ]);
      }, 10);
      node.onprocessorerror = () => state("error", {
        error: "Audio processor stopped"
      });
      node.connect(context.destination);
      state(context.state);
    })().catch(error => {
      state("error", {
        error: String(error)
      });
      console.error("GMod audio:", error);
    }).finally(() => {
      pending = null;
    });
    return pending;
  }
  Module.gmodAudioStart = (address, frames, rate) => {
    ring = {
      address,
      frames,
      rate
    };
    void connect();
  };
  Module.gmodAudioUnlock = () => {
    // This runs directly on a trusted click/key event, including menu iframes.
    context ||= new AudioContext({
      latencyHint: "interactive"
    });
    void context.resume().catch(error => state("error", {
      error: String(error)
    }));
    void connect();
  };
  for (const name of [ "pointerdown", "keydown" ]) document.addEventListener(name, Module.gmodAudioUnlock, {
    capture: true
  });
  state("idle");
})();

// end include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/audio.js
// include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/network.js
// Page side of network.cpp: the one WebSocket that carries the game's UDP to
// the asset server's relay. It opens when the game first sends a datagram and
// reopens on the next one if the connection drops.
if (typeof document !== "undefined") (() => {
  const MaxWaiting = 64;
  // datagrams kept while the socket is still connecting
  let socket = null;
  let waiting = [];
  let relayMissing = false;
  function open() {
    const scheme = location.protocol === "https:" ? "wss://" : "ws://";
    const opened = new WebSocket(scheme + location.host + "/__gmod/net");
    opened.binaryType = "arraybuffer";
    opened.onopen = () => {
      opened.wasOpen = true;
      for (const frame of waiting) opened.send(frame);
      waiting = [];
    };
    opened.onmessage = event => {
      const data = new Uint8Array(event.data);
      const pointer = _malloc(data.length);
      if (!pointer) return;
      (growMemViews(), HEAPU8).set(data, pointer >>> 0);
      _gmod_net_receive(pointer, data.length);
      _free(pointer);
    };
    opened.onclose = () => {
      if (!opened.wasOpen) relayMissing = true;
      if (socket === opened) socket = null;
    };
    return opened;
  }
  // Takes ownership of the frame network.cpp allocated.
  Module.gmodNetSend = (pointer, size) => {
    const frame = (growMemViews(), HEAPU8).slice(pointer, pointer + size);
    _free(pointer);
    if (Module.gmodNetTransport) {
      Module.gmodNetTransport.send(frame);
      return;
    }
    if (frame[0] === 3 || relayMissing) return;
    // Socket binding metadata is only needed by Photon.
    if (!socket) socket = open();
    if (socket.readyState === WebSocket.OPEN) socket.send(frame); else if (waiting.length < MaxWaiting) waiting.push(frame);
  };
})();

// end include: E:/Downloads/BCMOD/bcmod/port/garrysmod/wasm-runtime/network.js
var arguments_ = [];

var thisProgram = "./this.program";

var quit_ = (status, toThrow) => {
  throw toThrow;
};

var _scriptName = import.meta.url;

// `/` should be present at the end if `scriptDirectory` is not empty
var scriptDirectory = "";

function locateFile(path) {
  if (Module["locateFile"]) {
    return Module["locateFile"](path, scriptDirectory);
  }
  return scriptDirectory + path;
}

// Hooks that are implemented differently in different runtime environments.
var readAsync, readBinary;

// Note that this includes Node.js workers when relevant (pthreads is enabled).
// Node.js workers are detected as a combination of ENVIRONMENT_IS_WORKER and
// ENVIRONMENT_IS_NODE.
if (ENVIRONMENT_IS_WEB || ENVIRONMENT_IS_WORKER) {
  try {
    scriptDirectory = new URL(".", _scriptName).href;
  } catch {}
  {
    // include: web_or_worker_shell_read.js
    if (ENVIRONMENT_IS_WORKER) {
      readBinary = url => {
        var xhr = new XMLHttpRequest;
        xhr.open("GET", url, false);
        xhr.responseType = "arraybuffer";
        xhr.send(null);
        return new Uint8Array(/** @type{!ArrayBuffer} */ (xhr.response));
      };
    }
    readAsync = async url => {
      var response = await fetch(url, {
        credentials: "same-origin"
      });
      if (response.ok) {
        return response.arrayBuffer();
      }
      throw new Error(response.status + " : " + response.url);
    };
  }
} else {}

var out = console.log.bind(console);

var err = console.error.bind(console);

// end include: shell.js
// include: preamble.js
// === Preamble library stuff ===
// Documentation for the public APIs defined in this file must be updated in:
//    site/source/docs/api_reference/preamble.js.rst
// A prebuilt local version of the documentation is available at:
//    site/build/text/docs/api_reference/preamble.js.txt
// You can also build docs locally as HTML or other formats in site/
// An online HTML version (which may be of a different version of Emscripten)
//    is up at http://kripken.github.io/emscripten-site/docs/api_reference/preamble.js.html
var wasmBinary;

// Wasm globals
// For sending to workers.
var wasmModule;

//========================================
// Runtime essentials
//========================================
// whether we are quitting the application. no code should run after this.
// set in exit() and abort()
var ABORT = false;

// set by exit() and abort().  Passed to 'onExit' handler.
// NOTE: This is also used as the process return code code in shell environments
// but only when noExitRuntime is false.
var EXITSTATUS;

// In STRICT mode, we only define assert() when ASSERTIONS is set.  i.e. we
// don't define it at all in release modes.  This matches the behaviour of
// MINIMAL_RUNTIME.
// TODO(sbc): Make this the default even without STRICT enabled.
/** @type {function(*, string=)} */ function assert(condition, text) {
  if (!condition) {
    // This build was created without ASSERTIONS defined.  `assert()` should not
    // ever be called in this configuration but in case there are callers in
    // the wild leave this simple abort() implementation here for now.
    abort(text);
  }
}

/**
 * Indicates whether filename is delivered via file protocol (as opposed to http/https)
 * @noinline
 */ var isFileURI = filename => filename.startsWith("file://");

// include: runtime_common.js
// include: runtime_stack_check.js
// end include: runtime_stack_check.js
// include: runtime_exceptions.js
// end include: runtime_exceptions.js
// include: runtime_debug.js
// end include: runtime_debug.js
// Support for growable heap + pthreads, where the buffer may change, so JS views
// must be updated.
function growMemViews() {
  // `updateMemoryViews` updates all the views simultaneously, so it's enough to check any of them.
  if (wasmMemory.buffer != HEAP8.buffer) {
    updateMemoryViews();
  }
}

var readyPromiseResolve, readyPromiseReject;

// include: runtime_pthread.js
// Pthread Web Worker handling code.
// This code runs only on pthread web workers and handles pthread setup
// and communication with the main thread via postMessage.
var startWorker;

if (ENVIRONMENT_IS_PTHREAD) {
  // Thread-local guard variable for one-time init of the JS state
  var initializedJS = false;
  // Turn unhandled rejected promises into errors so that the main thread will be
  // notified about them.
  self.onunhandledrejection = e => {
    throw e.reason || e;
  };
  function handleMessage(e) {
    try {
      var msgData = e["data"];
      //dbg('msgData: ' + Object.keys(msgData));
      var cmd = msgData.cmd;
      if (cmd === "load") {
        // Preload command that is called once per worker to parse and load the Emscripten code.
        // Until we initialize the runtime, queue up any further incoming messages.
        let messageQueue = [];
        self.onmessage = e => messageQueue.push(e);
        // And add a callback for when the runtime is initialized.
        startWorker = () => {
          // Notify the main thread that this thread has loaded.
          postMessage({
            cmd: "loaded"
          });
          // Process any messages that were queued before the thread was ready.
          for (let msg of messageQueue) {
            handleMessage(msg);
          }
          // Restore the real message handler.
          self.onmessage = handleMessage;
        };
        // Use `const` here to ensure that the variable is scoped only to
        // that iteration, allowing safe reference from a closure.
        for (const handler of msgData.handlers) {
          // The the main module has a handler for a certain even, but no
          // handler exists on the pthread worker, then proxy that handler
          // back to the main thread.
          if (!Module[handler] || Module[handler].proxy) {
            Module[handler] = (...args) => {
              postMessage({
                cmd: "callHandler",
                handler,
                args
              });
            };
            // Rebind the out / err handlers if needed
            if (handler == "print") out = Module[handler];
            if (handler == "printErr") err = Module[handler];
          }
        }
        wasmMemory = msgData.wasmMemory;
        updateMemoryViews();
        wasmModule = msgData.wasmModule;
        createWasm().then(run);
      } else if (cmd === "run") {
        // Call inside JS module to set up the stack frame for this pthread in JS module scope.
        // This needs to be the first thing that we do, as we cannot call to any C/C++ functions
        // until the thread stack is initialized.
        establishStackSpace(msgData.pthread_ptr);
        // Pass the thread address to wasm to store it for fast access.
        __emscripten_thread_init(msgData.pthread_ptr, /*is_main=*/ 0, /*is_runtime=*/ 0, /*can_block=*/ 1, 0, 0);
        PThread.threadInitTLS();
        // Await mailbox notifications with `Atomics.waitAsync` so we can start
        // using the fast `Atomics.notify` notification path.
        __emscripten_thread_mailbox_await(msgData.pthread_ptr);
        if (!initializedJS) {
          initializedJS = true;
        }
        try {
          invokeEntryPoint(msgData.start_routine, msgData.arg);
        } catch (ex) {
          if (ex != "unwind") {
            // The pthread "crashed".  Do not call `_emscripten_thread_exit` (which
            // would make this thread joinable).  Instead, re-throw the exception
            // and let the top level handler propagate it back to the main thread.
            throw ex;
          }
        }
      } else if (msgData.target === "setimmediate") {} else if (cmd === "checkMailbox") {
        if (initializedJS) {
          checkMailbox();
        }
      } else if (cmd) {
        // The received message looks like something that should be handled by this message
        // handler, (since there is a cmd field present), but is not one of the
        // recognized commands:
        err(`worker: received unknown command ${cmd}`);
        err(msgData);
      }
    } catch (ex) {
      __emscripten_thread_crashed();
      throw ex;
    }
  }
  self.onmessage = handleMessage;
}

// ENVIRONMENT_IS_PTHREAD
// end include: runtime_pthread.js
// Memory management
var /** @type {!Int8Array} */ HEAP8, /** @type {!Uint8Array} */ HEAPU8, /** @type {!Int16Array} */ HEAP16, /** @type {!Uint16Array} */ HEAPU16, /** @type {!Int32Array} */ HEAP32, /** @type {!Uint32Array} */ HEAPU32, /** @type {!Float32Array} */ HEAPF32, /** @type {!Float64Array} */ HEAPF64;

// BigInt64Array type is not correctly defined in closure
var /** not-@type {!BigInt64Array} */ HEAP64, /* BigUint64Array type is not correctly defined in closure
/** not-@type {!BigUint64Array} */ HEAPU64;

var runtimeInitialized = false;

function updateMemoryViews() {
  var b = wasmMemory.buffer;
  HEAP8 = new Int8Array(b);
  HEAP16 = new Int16Array(b);
  Module["HEAPU8"] = HEAPU8 = new Uint8Array(b);
  HEAPU16 = new Uint16Array(b);
  HEAP32 = new Int32Array(b);
  Module["HEAPU32"] = HEAPU32 = new Uint32Array(b);
  HEAPF32 = new Float32Array(b);
  HEAPF64 = new Float64Array(b);
  HEAP64 = new BigInt64Array(b);
  HEAPU64 = new BigUint64Array(b);
}

// In non-standalone/normal mode, we create the memory here.
// include: runtime_init_memory.js
// Create the wasm memory. (Note: this only applies if IMPORTED_MEMORY is defined)
// check for full engine support (use string 'subarray' to avoid closure compiler confusion)
function initMemory() {
  if ((ENVIRONMENT_IS_PTHREAD)) {
    return;
  }
  if (Module["wasmMemory"]) {
    wasmMemory = Module["wasmMemory"];
  } else {
    var INITIAL_MEMORY = Module["INITIAL_MEMORY"] || 805306368;
    /** @suppress {checkTypes} */ wasmMemory = new WebAssembly.Memory({
      "initial": INITIAL_MEMORY / 65536,
      // In theory we should not need to emit the maximum if we want "unlimited"
      // or 4GB of memory, but VMs error on that atm, see
      // https://github.com/emscripten-core/emscripten/issues/14130
      // And in the pthreads case we definitely need to emit a maximum. So
      // always emit one.
      "maximum": 49152,
      "shared": true
    });
  }
  updateMemoryViews();
}

// end include: runtime_init_memory.js
// include: memoryprofiler.js
// end include: memoryprofiler.js
// end include: runtime_common.js
function preRun() {
  if (Module["preRun"]) {
    if (typeof Module["preRun"] == "function") Module["preRun"] = [ Module["preRun"] ];
    while (Module["preRun"].length) {
      addOnPreRun(Module["preRun"].shift());
    }
  }
  // Begin ATPRERUNS hooks
  callRuntimeCallbacks(onPreRuns);
}

function initRuntime() {
  runtimeInitialized = true;
  if (ENVIRONMENT_IS_PTHREAD) return startWorker();
  // No ATINITS hooks
  wasmExports["__wasm_call_ctors"]();
}

function postRun() {
  if ((ENVIRONMENT_IS_PTHREAD)) {
    return;
  }
  // PThreads reuse the runtime from the main thread.
  if (Module["postRun"]) {
    if (typeof Module["postRun"] == "function") Module["postRun"] = [ Module["postRun"] ];
    while (Module["postRun"].length) {
      addOnPostRun(Module["postRun"].shift());
    }
  }
  // Begin ATPOSTRUNS hooks
  callRuntimeCallbacks(onPostRuns);
}

/** @param {string|number=} what */ function abort(what) {
  Module["onAbort"]?.(what);
  what = "Aborted(" + what + ")";
  // TODO(sbc): Should we remove printing and leave it up to whoever
  // catches the exception?
  err(what);
  ABORT = true;
  what += ". Build with -sASSERTIONS for more info.";
  // Use a wasm runtime error, because a JS error might be seen as a foreign
  // exception, which means we'd run destructors on it. We need the error to
  // simply make the program stop.
  // FIXME This approach does not work in Wasm EH because it currently does not assume
  // all RuntimeErrors are from traps; it decides whether a RuntimeError is from
  // a trap or not based on a hidden field within the object. So at the moment
  // we don't have a way of throwing a wasm trap from JS. TODO Make a JS API that
  // allows this in the wasm spec.
  // Suppress closure compiler warning here. Closure compiler's builtin extern
  // definition for WebAssembly.RuntimeError claims it takes no arguments even
  // though it can.
  // TODO(https://github.com/google/closure-compiler/pull/3913): Remove if/when upstream closure gets fixed.
  // See above, in the meantime, we resort to wasm code for trapping.
  // In case abort() is called before the module is initialized, wasmExports
  // and its exported '__trap' function is not available, in which case we throw
  // a RuntimeError.
  // We trap instead of throwing RuntimeError to prevent infinite-looping in
  // Wasm EH code (because RuntimeError is considered as a foreign exception and
  // caught by 'catch_all'), but in case throwing RuntimeError is fine because
  // the module has not even been instantiated, even less running.
  if (runtimeInitialized) {
    ___trap();
  }
  /** @suppress {checkTypes} */ var e = new WebAssembly.RuntimeError(what);
  readyPromiseReject?.(e);
  // Throw the error whether or not MODULARIZE is set because abort is used
  // in code paths apart from instantiation where an exception is expected
  // to be thrown when abort is called.
  throw e;
}

var wasmBinaryFile;

function findWasmBinary() {
  if (Module["locateFile"]) {
    return locateFile("gmod-launcher.wasm");
  }
  // Use bundler-friendly `new URL(..., import.meta.url)` pattern; works in browsers too.
  return new URL("gmod-launcher.wasm", import.meta.url).href;
}

function getBinarySync(file) {
  if (file == wasmBinaryFile && wasmBinary) {
    return new Uint8Array(wasmBinary);
  }
  if (readBinary) {
    return readBinary(file);
  }
  // Throwing a plain string here, even though it not normally adviables since
  // this gets turning into an `abort` in instantiateArrayBuffer.
  throw "both async and sync fetching of the wasm failed";
}

async function getWasmBinary(binaryFile) {
  // If we don't have the binary yet, load it asynchronously using readAsync.
  if (!wasmBinary) {
    // Fetch the binary using readAsync
    try {
      var response = await readAsync(binaryFile);
      return new Uint8Array(response);
    } catch {}
  }
  // Otherwise, getBinarySync should be able to get it synchronously
  return getBinarySync(binaryFile);
}

async function instantiateArrayBuffer(binaryFile, imports) {
  try {
    var binary = await getWasmBinary(binaryFile);
    var instance = await WebAssembly.instantiate(binary, imports);
    return instance;
  } catch (reason) {
    err(`failed to asynchronously prepare wasm: ${reason}`);
    abort(reason);
  }
}

async function instantiateAsync(binary, binaryFile, imports) {
  if (!binary) {
    try {
      var response = fetch(binaryFile, {
        credentials: "same-origin"
      });
      var instantiationResult = await WebAssembly.instantiateStreaming(response, imports);
      return instantiationResult;
    } catch (reason) {
      // We expect the most common failure cause to be a bad MIME type for the binary,
      // in which case falling back to ArrayBuffer instantiation should work.
      err(`wasm streaming compile failed: ${reason}`);
      err("falling back to ArrayBuffer instantiation");
    }
  }
  return instantiateArrayBuffer(binaryFile, imports);
}

function getWasmImports() {
  assignWasmImports();
  // prepare imports
  var imports = {
    "env": wasmImports,
    "wasi_snapshot_preview1": wasmImports
  };
  return imports;
}

// Create the wasm instance.
// Receives the wasm imports, returns the exports.
async function createWasm() {
  // Load the wasm module and create an instance of using native support in the JS engine.
  // handle a generated wasm instance, receiving its exports and
  // performing other necessary setup
  /** @param {WebAssembly.Module=} module*/ function receiveInstance(instance, module) {
    wasmExports = instance.exports;
    wasmExports = applySignatureConversions(wasmExports);
    registerTLSInit(wasmExports["_emscripten_tls_init"]);
    assignWasmExports(wasmExports);
    // We now have the Wasm module loaded up, keep a reference to the compiled module so we can post it to the workers.
    wasmModule = module;
    return wasmExports;
  }
  // Prefer streaming instantiation if available.
  function receiveInstantiationResult(result) {
    // 'result' is a ResultObject object which has both the module and instance.
    // receiveInstance() will swap in the exports (to Module.asm) so they can be called
    return receiveInstance(result["instance"], result["module"]);
  }
  var info = getWasmImports();
  // User shell pages can write their own Module.instantiateWasm = function(imports, successCallback) callback
  // to manually instantiate the Wasm module themselves. This allows pages to
  // run the instantiation parallel to any other async startup actions they are
  // performing.
  // Also pthreads and wasm workers initialize the wasm instance through this
  // path.
  if (Module["instantiateWasm"]) {
    return new Promise((resolve, reject) => {
      Module["instantiateWasm"](info, (inst, mod) => {
        resolve(receiveInstance(inst, mod));
      });
    });
  }
  if ((ENVIRONMENT_IS_PTHREAD)) {
    // Instantiate from the module that was recieved via postMessage from
    // the main thread. We can just use sync instantiation in the worker.
    var instance = new WebAssembly.Instance(wasmModule, getWasmImports());
    return receiveInstance(instance, wasmModule);
  }
  wasmBinaryFile ??= findWasmBinary();
  var result = await instantiateAsync(wasmBinary, wasmBinaryFile, info);
  var exports = receiveInstantiationResult(result);
  return exports;
}

// end include: preamble.js
// Begin JS library code
class ExitStatus {
  name="ExitStatus";
  constructor(status) {
    this.message = `Program terminated with exit(${status})`;
    this.status = status;
  }
}

var terminateWorker = worker => {
  worker.terminate();
  // terminate() can be asynchronous, so in theory the worker can continue
  // to run for some amount of time after termination.  However from our POV
  // the worker now dead and we don't want to hear from it again, so we stub
  // out its message handler here.  This avoids having to check in each of
  // the onmessage handlers if the message was coming from valid worker.
  worker.onmessage = e => {};
};

var cleanupThread = pthread_ptr => {
  var worker = PThread.pthreads[pthread_ptr];
  PThread.returnWorkerToPool(worker);
};

var callRuntimeCallbacks = callbacks => {
  while (callbacks.length > 0) {
    // Pass the module as the first argument.
    callbacks.shift()(Module);
  }
};

var onPreRuns = [];

var addOnPreRun = cb => onPreRuns.push(cb);

var runDependencies = 0;

var dependenciesFulfilled = null;

var removeRunDependency = id => {
  runDependencies--;
  Module["monitorRunDependencies"]?.(runDependencies);
  if (runDependencies == 0) {
    if (dependenciesFulfilled) {
      var callback = dependenciesFulfilled;
      dependenciesFulfilled = null;
      callback();
    }
  }
};

var addRunDependency = id => {
  runDependencies++;
  Module["monitorRunDependencies"]?.(runDependencies);
};

var spawnThread = threadParams => {
  var worker = PThread.getNewWorker();
  if (!worker) {
    // No available workers in the PThread pool.
    return 6;
  }
  PThread.runningWorkers.push(worker);
  // Add to pthreads map
  PThread.pthreads[threadParams.pthread_ptr] = worker;
  worker.pthread_ptr = threadParams.pthread_ptr;
  var msg = {
    cmd: "run",
    start_routine: threadParams.startRoutine,
    arg: threadParams.arg,
    pthread_ptr: threadParams.pthread_ptr
  };
  // Ask the worker to start executing its pthread entry point function.
  worker.postMessage(msg, threadParams.transferList);
  return 0;
};

var runtimeKeepaliveCounter = 0;

var keepRuntimeAlive = () => noExitRuntime || runtimeKeepaliveCounter > 0;

var stackSave = () => _emscripten_stack_get_current();

var stackRestore = val => __emscripten_stack_restore(val);

var stackAlloc = sz => __emscripten_stack_alloc(sz);

/** @type{function(number, (number|boolean), ...number)} */ var proxyToMainThread = (funcIndex, emAsmAddr, sync, ...callArgs) => {
  if (coopScope) {
    if (sync) return globalThis.gmodCoop.mainCall(funcIndex, emAsmAddr, callArgs);
    globalThis.gmodCoop.later(() => globalThis.gmodCoop.mainCall(funcIndex, emAsmAddr, callArgs));
    return 0;
  }
  // EM_ASM proxying is done by passing a pointer to the address of the EM_ASM
  // content as `emAsmAddr`.  JS library proxying is done by passing an index
  // into `proxiedJSCallArgs` as `funcIndex`. If `emAsmAddr` is non-zero then
  // `funcIndex` will be ignored.
  // Additional arguments are passed after the first three are the actual
  // function arguments.
  // The serialization buffer contains the number of call params, and then
  // all the args here.
  // We also pass 'sync' to C separately, since C needs to look at it.
  // Allocate a buffer, which will be copied by the C code.
  // First passed parameter specifies the number of arguments to the function.
  // When BigInt support is enabled, we must handle types in a more complex
  // way, detecting at runtime if a value is a BigInt or not (as we have no
  // type info here). To do that, add a "prefix" before each value that
  // indicates if it is a BigInt, which effectively doubles the number of
  // values we serialize for proxying. TODO: pack this?
  var serializedNumCallArgs = callArgs.length * 2;
  var sp = stackSave();
  var args = stackAlloc(serializedNumCallArgs * 8);
  var b = ((args) >>> 3);
  for (var i = 0; i < callArgs.length; i++) {
    var arg = callArgs[i];
    if (typeof arg == "bigint") {
      // The prefix is non-zero to indicate a bigint.
      (growMemViews(), HEAP64)[b + 2 * i >>> 0] = 1n;
      (growMemViews(), HEAP64)[b + 2 * i + 1 >>> 0] = arg;
    } else {
      // The prefix is zero to indicate a JS Number.
      (growMemViews(), HEAP64)[b + 2 * i >>> 0] = 0n;
      (growMemViews(), HEAPF64)[b + 2 * i + 1 >>> 0] = arg;
    }
  }
  var rtn = __emscripten_run_js_on_main_thread(funcIndex, emAsmAddr, serializedNumCallArgs, args, sync);
  stackRestore(sp);
  return rtn;
};

function _proc_exit(code) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(0, 0, 1, code);
  EXITSTATUS = code;
  if (!keepRuntimeAlive()) {
    PThread.terminateAllThreads();
    Module["onExit"]?.(code);
    ABORT = true;
  }
  quit_(code, new ExitStatus(code));
}

function exitOnMainThread(returnCode) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(1, 0, 0, returnCode);
  _exit(returnCode);
}

/** @param {boolean|number=} implicit */ var exitJS = (status, implicit) => {
  EXITSTATUS = status;
  if (ENVIRONMENT_IS_PTHREAD) {
    // implicit exit can never happen on a pthread
    // When running in a pthread we propagate the exit back to the main thread
    // where it can decide if the whole process should be shut down or not.
    // The pthread may have decided not to exit its own runtime, for example
    // because it runs a main loop, but that doesn't affect the main thread.
    exitOnMainThread(status);
    throw "unwind";
  }
  _proc_exit(status);
};

var _exit = exitJS;

var PThread = {
  unusedWorkers: [],
  runningWorkers: [],
  tlsInitFunctions: [],
  pthreads: {},
  init() {
    if ((!(ENVIRONMENT_IS_PTHREAD))) {
      PThread.initMainThread();
    }
  },
  initMainThread() {
    var pthreadPoolSize = 12;
    // Start loading up the Worker pool, if requested.
    while (pthreadPoolSize--) {
      PThread.allocateUnusedWorker();
    }
    // MINIMAL_RUNTIME takes care of calling loadWasmModuleToAllWorkers
    // in postamble_minimal.js
    addOnPreRun(async () => {
      var pthreadPoolReady = PThread.loadWasmModuleToAllWorkers();
      addRunDependency("loading-workers");
      await pthreadPoolReady;
      removeRunDependency("loading-workers");
    });
  },
  terminateAllThreads: () => {
    // Attempt to kill all workers.  Sadly (at least on the web) there is no
    // way to terminate a worker synchronously, or to be notified when a
    // worker in actually terminated.  This means there is some risk that
    // pthreads will continue to be executing after `worker.terminate` has
    // returned.  For this reason, we don't call `returnWorkerToPool` here or
    // free the underlying pthread data structures.
    for (var worker of PThread.runningWorkers) {
      terminateWorker(worker);
    }
    for (var worker of PThread.unusedWorkers) {
      terminateWorker(worker);
    }
    PThread.unusedWorkers = [];
    PThread.runningWorkers = [];
    PThread.pthreads = {};
  },
  returnWorkerToPool: worker => {
    // We don't want to run main thread queued calls here, since we are doing
    // some operations that leave the worker queue in an invalid state until
    // we are completely done (it would be bad if free() ends up calling a
    // queued pthread_create which looks at the global data structures we are
    // modifying). To achieve that, defer the free() til the very end, when
    // we are all done.
    var pthread_ptr = worker.pthread_ptr;
    delete PThread.pthreads[pthread_ptr];
    // Note: worker is intentionally not terminated so the pool can
    // dynamically grow.
    PThread.unusedWorkers.push(worker);
    PThread.runningWorkers.splice(PThread.runningWorkers.indexOf(worker), 1);
    // Not a running Worker anymore
    // Detach the worker from the pthread object, and return it to the
    // worker pool as an unused worker.
    worker.pthread_ptr = 0;
    // Finally, free the underlying (and now-unused) pthread structure in
    // linear memory.
    __emscripten_thread_free_data(pthread_ptr);
  },
  threadInitTLS() {
    // Call thread init functions (these are the _emscripten_tls_init for each
    // module loaded.
    PThread.tlsInitFunctions.forEach(f => f());
  },
  loadWasmModuleToWorker: worker => new Promise(onFinishedLoading => {
    worker.onmessage = e => {
      var d = e["data"];
      var cmd = d.cmd;
      // If this message is intended to a recipient that is not the main
      // thread, forward it to the target thread.
      if (d.targetThread && d.targetThread != _pthread_self()) {
        var targetWorker = PThread.pthreads[d.targetThread];
        if (targetWorker) {
          targetWorker.postMessage(d, d.transferList);
        } else {
          err(`Internal error! Worker sent a message "${cmd}" to target pthread ${d.targetThread}, but that thread no longer exists!`);
        }
        return;
      }
      if (cmd === "checkMailbox") {
        checkMailbox();
      } else if (cmd === "spawnThread") {
        spawnThread(d);
      } else if (cmd === "cleanupThread") {
        // cleanupThread needs to be run via callUserCallback since it calls
        // back into user code to free thread data. Without this it's possible
        // the unwind or ExitStatus exception could escape here.
        callUserCallback(() => cleanupThread(d.thread));
      } else if (cmd === "loaded") {
        worker.loaded = true;
        onFinishedLoading(worker);
      } else if (d.target === "setimmediate") {
        // Worker wants to postMessage() to itself to implement setImmediate()
        // emulation.
        worker.postMessage(d);
      } else if (cmd === "callHandler") {
        Module[d.handler](...d.args);
      } else if (cmd) {
        // The received message looks like something that should be handled by this message
        // handler, (since there is a e.data.cmd field present), but is not one of the
        // recognized commands:
        err(`worker sent an unknown command ${cmd}`);
      }
    };
    worker.onerror = e => {
      var message = "worker sent an error!";
      err(`${message} ${e.filename}:${e.lineno}: ${e.message}`);
      throw e;
    };
    // When running on a pthread, none of the incoming parameters on the module
    // object are present. Proxy known handlers back to the main thread if specified.
    var handlers = [];
    var knownHandlers = [ "onExit", "onAbort", "print", "printErr" ];
    for (var handler of knownHandlers) {
      if (Module.propertyIsEnumerable(handler)) {
        handlers.push(handler);
      }
    }
    // Ask the new worker to load up the Emscripten-compiled page. This is a heavy operation.
    worker.postMessage({
      cmd: "load",
      handlers,
      wasmMemory,
      wasmModule
    });
  }),
  async loadWasmModuleToAllWorkers() {
    // Instantiation is synchronous in pthreads.
    if (ENVIRONMENT_IS_PTHREAD) {
      return;
    }
    let pthreadPoolReady = Promise.all(PThread.unusedWorkers.map(PThread.loadWasmModuleToWorker));
    return pthreadPoolReady;
  },
  allocateUnusedWorker() {
    var worker;
    // If we're using module output, use bundler-friendly pattern.
    if (Module["mainScriptUrlOrBlob"]) {
      var pthreadMainJs = Module["mainScriptUrlOrBlob"];
      if (typeof pthreadMainJs != "string") {
        pthreadMainJs = URL.createObjectURL(pthreadMainJs);
      }
      worker = new Worker(pthreadMainJs, {
        "type": "module",
        // This is the way that we signal to the Web Worker that it is hosting
        // a pthread.
        "name": "em-pthread"
      });
    } else // We need to generate the URL with import.meta.url as the base URL of the JS file
    // instead of just using new URL(import.meta.url) because bundler's only recognize
    // the first case in their bundling step. The latter ends up producing an invalid
    // URL to import from the server (e.g., for webpack the file:// path).
    // See https://github.com/webpack/webpack/issues/12638
    worker = new Worker(new URL("gmod-launcher.mjs", import.meta.url), {
      "type": "module",
      // This is the way that we signal to the Web Worker that it is hosting
      // a pthread.
      "name": "em-pthread"
    });
    PThread.unusedWorkers.push(worker);
  },
  getNewWorker() {
    if (PThread.unusedWorkers.length == 0) {
      // PTHREAD_POOL_SIZE_STRICT should show a warning and, if set to level `2`, return from the function.
      PThread.allocateUnusedWorker();
      PThread.loadWasmModuleToWorker(PThread.unusedWorkers[0]);
    }
    return PThread.unusedWorkers.pop();
  }
};

var UTF8Decoder = globalThis.TextDecoder && new TextDecoder;

var findStringEnd = (heapOrArray, idx, maxBytesToRead, ignoreNul) => {
  var maxIdx = idx + maxBytesToRead;
  if (ignoreNul) return maxIdx;
  // TextDecoder needs to know the byte length in advance, it doesn't stop on
  // null terminator by itself.
  // As a tiny code save trick, compare idx against maxIdx using a negation,
  // so that maxBytesToRead=undefined/NaN means Infinity.
  while (heapOrArray[idx] && !(idx >= maxIdx)) ++idx;
  return idx;
};

/**
     * Given a pointer 'idx' to a null-terminated UTF8-encoded string in the given
     * array that contains uint8 values, returns a copy of that string as a
     * Javascript String object.
     * heapOrArray is either a regular array, or a JavaScript typed array view.
     * @param {number=} idx
     * @param {number=} maxBytesToRead
     * @param {boolean=} ignoreNul - If true, the function will not stop on a NUL character.
     * @return {string}
     */ var UTF8ArrayToString = (heapOrArray, idx = 0, maxBytesToRead, ignoreNul) => {
  idx >>>= 0;
  var endPtr = findStringEnd(heapOrArray, idx, maxBytesToRead, ignoreNul);
  // When using conditional TextDecoder, skip it for short strings as the overhead of the native call is not worth it.
  if (endPtr - idx > 16 && heapOrArray.buffer && UTF8Decoder) {
    return UTF8Decoder.decode(heapOrArray.buffer instanceof ArrayBuffer ? heapOrArray.subarray(idx, endPtr) : heapOrArray.slice(idx, endPtr));
  }
  var str = "";
  while (idx < endPtr) {
    // For UTF8 byte structure, see:
    // http://en.wikipedia.org/wiki/UTF-8#Description
    // https://www.ietf.org/rfc/rfc2279.txt
    // https://tools.ietf.org/html/rfc3629
    var u0 = heapOrArray[idx++];
    if (!(u0 & 128)) {
      str += String.fromCharCode(u0);
      continue;
    }
    var u1 = heapOrArray[idx++] & 63;
    if ((u0 & 224) == 192) {
      str += String.fromCharCode(((u0 & 31) << 6) | u1);
      continue;
    }
    var u2 = heapOrArray[idx++] & 63;
    if ((u0 & 240) == 224) {
      u0 = ((u0 & 15) << 12) | (u1 << 6) | u2;
    } else {
      u0 = ((u0 & 7) << 18) | (u1 << 12) | (u2 << 6) | (heapOrArray[idx++] & 63);
    }
    if (u0 < 65536) {
      str += String.fromCharCode(u0);
    } else {
      var ch = u0 - 65536;
      str += String.fromCharCode(55296 | (ch >> 10), 56320 | (ch & 1023));
    }
  }
  return str;
};

/**
     * Given a pointer 'ptr' to a null-terminated UTF8-encoded string in the
     * emscripten HEAP, returns a copy of that string as a Javascript String object.
     *
     * @param {number} ptr
     * @param {number=} maxBytesToRead - An optional length that specifies the
     *   maximum number of bytes to read. You can omit this parameter to scan the
     *   string until the first 0 byte. If maxBytesToRead is passed, and the string
     *   at [ptr, ptr+maxBytesToReadr[ contains a null byte in the middle, then the
     *   string will cut short at that byte index.
     * @param {boolean=} ignoreNul - If true, the function will not stop on a NUL character.
     * @return {string}
     */ var UTF8ToString = (ptr, maxBytesToRead, ignoreNul) => {
  ptr >>>= 0;
  return ptr ? UTF8ArrayToString((growMemViews(), HEAPU8), ptr, maxBytesToRead, ignoreNul) : "";
};

var onPostRuns = [];

var addOnPostRun = cb => onPostRuns.push(cb);

function establishStackSpace(pthread_ptr) {
  var stackHigh = (growMemViews(), HEAPU32)[(((pthread_ptr) + (52)) >>> 2) >>> 0];
  var stackSize = (growMemViews(), HEAPU32)[(((pthread_ptr) + (56)) >>> 2) >>> 0];
  var stackLow = stackHigh - stackSize;
  // Set stack limits used by `emscripten/stack.h` function.  These limits are
  // cached in wasm-side globals to make checks as fast as possible.
  _emscripten_stack_set_limits(stackHigh, stackLow);
  // Call inside wasm module to set up the stack frame for this pthread in wasm module scope
  stackRestore(stackHigh);
}

/**
     * @param {number} ptr
     * @param {string} type
     */ function getValue(ptr, type = "i8") {
  if (type.endsWith("*")) type = "*";
  switch (type) {
   case "i1":
    return (growMemViews(), HEAP8)[ptr >>> 0];

   case "i8":
    return (growMemViews(), HEAP8)[ptr >>> 0];

   case "i16":
    return (growMemViews(), HEAP16)[((ptr) >>> 1) >>> 0];

   case "i32":
    return (growMemViews(), HEAP32)[((ptr) >>> 2) >>> 0];

   case "i64":
    return (growMemViews(), HEAP64)[((ptr) >>> 3) >>> 0];

   case "float":
    return (growMemViews(), HEAPF32)[((ptr) >>> 2) >>> 0];

   case "double":
    return (growMemViews(), HEAPF64)[((ptr) >>> 3) >>> 0];

   case "*":
    return (growMemViews(), HEAPU32)[((ptr) >>> 2) >>> 0];

   default:
    abort(`invalid type for getValue: ${type}`);
  }
}

var wasmTableMirror = [];

var getWasmTableEntry = funcPtr => {
  var func = wasmTableMirror[funcPtr];
  if (!func) {
    /** @suppress {checkTypes} */ wasmTableMirror[funcPtr] = func = wasmTable.get(funcPtr);
  }
  return func;
};

var invokeEntryPoint = (ptr, arg) => {
  // An old thread on this worker may have been canceled without returning the
  // `runtimeKeepaliveCounter` to zero. Reset it now so the new thread won't
  // be affected.
  runtimeKeepaliveCounter = 0;
  // Same for noExitRuntime.  The default for pthreads should always be false
  // otherwise pthreads would never complete and attempts to pthread_join to
  // them would block forever.
  // pthreads can still choose to set `noExitRuntime` explicitly, or
  // call emscripten_unwind_to_js_event_loop to extend their lifetime beyond
  // their main function.  See comment in src/runtime_pthread.js for more.
  noExitRuntime = 0;
  // pthread entry points are always of signature 'void *ThreadMain(void *arg)'
  // Native codebases sometimes spawn threads with other thread entry point
  // signatures, such as void ThreadMain(void *arg), void *ThreadMain(), or
  // void ThreadMain().  That is not acceptable per C/C++ specification, but
  // x86 compiler ABI extensions enable that to work. If you find the
  // following line to crash, either change the signature to "proper" void
  // *ThreadMain(void *arg) form, or try linking with the Emscripten linker
  // flag -sEMULATE_FUNCTION_POINTER_CASTS to add in emulation for this x86
  // ABI extension.
  if (coopScope) {
    WebAssembly.promising(wasmTable.get(ptr))(arg).then(result => {
      try {
        finish(result);
      } catch (e) {
        if (e != "unwind") throw e;
      }
    }, e => {
      if (e == "unwind" || e instanceof ExitStatus) return;
      err("thread crashed: " + (e?.stack || e));
    });
    return;
  }
  var result = getWasmTableEntry(ptr)(arg);
  function finish(result) {
    // In MINIMAL_RUNTIME the noExitRuntime concept does not apply to
    // pthreads. To exit a pthread with live runtime, use the function
    // emscripten_unwind_to_js_event_loop() in the pthread body.
    if (keepRuntimeAlive()) {
      EXITSTATUS = result;
      return;
    }
    __emscripten_thread_exit(result);
  }
  finish(result);
};

var noExitRuntime = true;

var registerTLSInit = tlsInitFunc => PThread.tlsInitFunctions.push(tlsInitFunc);

/**
     * @param {number} ptr
     * @param {number} value
     * @param {string} type
     */ function setValue(ptr, value, type = "i8") {
  if (type.endsWith("*")) type = "*";
  switch (type) {
   case "i1":
    (growMemViews(), HEAP8)[ptr >>> 0] = value;
    break;

   case "i8":
    (growMemViews(), HEAP8)[ptr >>> 0] = value;
    break;

   case "i16":
    (growMemViews(), HEAP16)[((ptr) >>> 1) >>> 0] = value;
    break;

   case "i32":
    (growMemViews(), HEAP32)[((ptr) >>> 2) >>> 0] = value;
    break;

   case "i64":
    (growMemViews(), HEAP64)[((ptr) >>> 3) >>> 0] = BigInt(value);
    break;

   case "float":
    (growMemViews(), HEAPF32)[((ptr) >>> 2) >>> 0] = value;
    break;

   case "double":
    (growMemViews(), HEAPF64)[((ptr) >>> 3) >>> 0] = value;
    break;

   case "*":
    (growMemViews(), HEAPU32)[((ptr) >>> 2) >>> 0] = value;
    break;

   default:
    abort(`invalid type for setValue: ${type}`);
  }
}

var stringToUTF8Array = (str, heap, outIdx, maxBytesToWrite) => {
  outIdx >>>= 0;
  // Parameter maxBytesToWrite is not optional. Negative values, 0, null,
  // undefined and false each don't write out any bytes.
  if (!(maxBytesToWrite > 0)) return 0;
  var startIdx = outIdx;
  var endIdx = outIdx + maxBytesToWrite - 1;
  // -1 for string null terminator.
  for (var i = 0; i < str.length; ++i) {
    // For UTF8 byte structure, see http://en.wikipedia.org/wiki/UTF-8#Description
    // and https://www.ietf.org/rfc/rfc2279.txt
    // and https://tools.ietf.org/html/rfc3629
    var u = str.codePointAt(i);
    if (u <= 127) {
      if (outIdx >= endIdx) break;
      heap[outIdx++ >>> 0] = u;
    } else if (u <= 2047) {
      if (outIdx + 1 >= endIdx) break;
      heap[outIdx++ >>> 0] = 192 | (u >> 6);
      heap[outIdx++ >>> 0] = 128 | (u & 63);
    } else if (u <= 65535) {
      if (outIdx + 2 >= endIdx) break;
      heap[outIdx++ >>> 0] = 224 | (u >> 12);
      heap[outIdx++ >>> 0] = 128 | ((u >> 6) & 63);
      heap[outIdx++ >>> 0] = 128 | (u & 63);
    } else {
      if (outIdx + 3 >= endIdx) break;
      heap[outIdx++ >>> 0] = 240 | (u >> 18);
      heap[outIdx++ >>> 0] = 128 | ((u >> 12) & 63);
      heap[outIdx++ >>> 0] = 128 | ((u >> 6) & 63);
      heap[outIdx++ >>> 0] = 128 | (u & 63);
      // Gotcha: if codePoint is over 0xFFFF, it is represented as a surrogate pair in UTF-16.
      // We need to manually skip over the second code unit for correct iteration.
      i++;
    }
  }
  // Null-terminate the pointer to the buffer.
  heap[outIdx >>> 0] = 0;
  return outIdx - startIdx;
};

var stringToUTF8 = (str, outPtr, maxBytesToWrite) => stringToUTF8Array(str, (growMemViews(), 
HEAPU8), outPtr, maxBytesToWrite);

var wasmMemory;

function pthreadCreateProxied(pthread_ptr, attr, startRoutine, arg) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(2, 0, 1, pthread_ptr, attr, startRoutine, arg);
  return ___pthread_create_js(pthread_ptr, attr, startRoutine, arg);
}

var _emscripten_has_threading_support = () => !!globalThis.SharedArrayBuffer || !!globalThis.gmodCoop;

var INT53_MAX = 9007199254740992;

var INT53_MIN = -9007199254740992;

var bigintToI53Checked = num => (num < INT53_MIN || num > INT53_MAX) ? NaN : Number(num);

function ___pthread_create_js(pthread_ptr, attr, startRoutine, arg) {
  pthread_ptr >>>= 0;
  attr >>>= 0;
  startRoutine >>>= 0;
  arg >>>= 0;
  if (!_emscripten_has_threading_support()) {
    return 6;
  }
  // List of JS objects that will transfer ownership to the Worker hosting the thread
  var transferList = [];
  var error = 0;
  // Synchronously proxy the thread creation to main thread if possible. If we
  // need to transfer ownership of objects, then proxy asynchronously via
  // postMessage.
  if (ENVIRONMENT_IS_PTHREAD && !coopScope && (transferList.length === 0 || error)) {
    return pthreadCreateProxied(pthread_ptr, attr, startRoutine, arg);
  }
  // If on the main thread, and accessing Canvas/OffscreenCanvas failed, abort
  // with the detected error.
  if (error) return error;
  var threadParams = {
    startRoutine,
    pthread_ptr,
    arg,
    transferList
  };
  if (ENVIRONMENT_IS_PTHREAD) {
    // The prepopulated pool of web workers that can host pthreads is stored
    // in the main JS thread. Therefore if a pthread is attempting to spawn a
    // new thread, the thread creation must be deferred to the main JS thread.
    threadParams.cmd = "spawnThread";
    postMessage(threadParams, transferList);
    // When we defer thread creation this way, we have no way to detect thread
    // creation synchronously today, so we have to assume success and return 0.
    return 0;
  }
  // We are the main thread, so we have the pthread warmup pool in this
  // thread and can fire off JS thread creation directly ourselves.
  return spawnThread(threadParams);
}

var __abort_js = () => abort("");

function __emscripten_init_main_thread_js(tb) {
  tb >>>= 0;
  // Pass the thread address to the native code where they stored in wasm
  // globals which act as a form of TLS. Global constructors trying
  // to access this value will read the wrong value, but that is UB anyway.
  __emscripten_thread_init(tb, /*is_main=*/ !ENVIRONMENT_IS_WORKER, /*is_runtime=*/ 1, /*can_block=*/ !ENVIRONMENT_IS_WEB, /*default_stacksize=*/ 2097152, /*start_profiling=*/ false);
  PThread.threadInitTLS();
}

var handleException = e => {
  // Certain exception types we do not treat as errors since they are used for
  // internal control flow.
  // 1. ExitStatus, which is thrown by exit()
  // 2. "unwind", which is thrown by emscripten_unwind_to_js_event_loop() and others
  //    that wish to return to JS event loop.
  if (e instanceof ExitStatus || e == "unwind") {
    return EXITSTATUS;
  }
  quit_(1, e);
};

var maybeExit = () => {
  if (!keepRuntimeAlive()) {
    try {
      if (ENVIRONMENT_IS_PTHREAD) {
        // exit the current thread, but only if there is one active.
        // TODO(https://github.com/emscripten-core/emscripten/issues/25076):
        // Unify this check with the runtimeExited check above
        if (_pthread_self()) __emscripten_thread_exit(EXITSTATUS);
        return;
      }
      _exit(EXITSTATUS);
    } catch (e) {
      handleException(e);
    }
  }
};

var callUserCallback = func => {
  if (ABORT) {
    return;
  }
  try {
    func();
    maybeExit();
  } catch (e) {
    handleException(e);
  }
};

var waitAsyncPolyfilled = (!Atomics.waitAsync || (globalThis.navigator?.userAgent && Number((navigator.userAgent.match(/Chrom(e|ium)\/([0-9]+)\./) || [])[2]) < 91));

function __emscripten_thread_mailbox_await(pthread_ptr) {
  pthread_ptr >>>= 0;
  if (!waitAsyncPolyfilled) {
    // Wait on the pthread's initial self-pointer field because it is easy and
    // safe to access from sending threads that need to notify the waiting
    // thread.
    // TODO: How to make this work with wasm64?
    var wait = Atomics.waitAsync((growMemViews(), HEAP32), ((pthread_ptr) >>> 2), pthread_ptr);
    wait.value.then(checkMailbox);
    var waitingAsync = pthread_ptr + 128;
    Atomics.store((growMemViews(), HEAP32), ((waitingAsync) >>> 2), 1);
  }
}

var checkMailbox = () => callUserCallback(() => {
  // Only check the mailbox if we have a live pthread runtime. We implement
  // pthread_self to return 0 if there is no live runtime.
  // TODO(https://github.com/emscripten-core/emscripten/issues/25076):
  // Is this check still needed?  `callUserCallback` is supposed to
  // ensure the runtime is alive, and if `_pthread_self` is NULL then the
  // runtime certainly is *not* alive, so this should be a redundant check.
  var pthread_ptr = _pthread_self();
  if (pthread_ptr) {
    // If we are using Atomics.waitAsync as our notification mechanism, wait
    // for a notification before processing the mailbox to avoid missing any
    // work that could otherwise arrive after we've finished processing the
    // mailbox and before we're ready for the next notification.
    __emscripten_thread_mailbox_await(pthread_ptr);
    __emscripten_check_mailbox();
  }
});

function __emscripten_notify_mailbox_postmessage(targetThread, currThreadId) {
  targetThread >>>= 0;
  currThreadId >>>= 0;
  if (targetThread == currThreadId) {
    setTimeout(checkMailbox);
  } else if (ENVIRONMENT_IS_PTHREAD) {
    postMessage({
      targetThread,
      cmd: "checkMailbox"
    });
  } else {
    var worker = PThread.pthreads[targetThread];
    if (!worker) {
      return;
    }
    worker.postMessage({
      cmd: "checkMailbox"
    });
  }
}

var proxiedJSCallArgs = [];

function __emscripten_receive_on_main_thread_js(funcIndex, emAsmAddr, callingThread, numCallArgs, args) {
  emAsmAddr >>>= 0;
  callingThread >>>= 0;
  args >>>= 0;
  // Sometimes we need to backproxy events to the calling thread (e.g.
  // HTML5 DOM events handlers such as
  // emscripten_set_mousemove_callback()), so keep track in a globally
  // accessible variable about the thread that initiated the proxying.
  numCallArgs /= 2;
  proxiedJSCallArgs.length = numCallArgs;
  var b = ((args) >>> 3);
  for (var i = 0; i < numCallArgs; i++) {
    if ((growMemViews(), HEAP64)[b + 2 * i >>> 0]) {
      // It's a BigInt.
      proxiedJSCallArgs[i] = (growMemViews(), HEAP64)[b + 2 * i + 1 >>> 0];
    } else {
      // It's a Number.
      proxiedJSCallArgs[i] = (growMemViews(), HEAPF64)[b + 2 * i + 1 >>> 0];
    }
  }
  // Proxied JS library funcs use funcIndex and EM_ASM functions use emAsmAddr
  var func = emAsmAddr ? ASM_CONSTS[emAsmAddr] : proxiedFunctionTable[funcIndex];
  PThread.currentProxiedOperationCallerThread = callingThread;
  var rtn = func(...proxiedJSCallArgs);
  PThread.currentProxiedOperationCallerThread = 0;
  return rtn;
}

function __emscripten_thread_cleanup(thread) {
  thread >>>= 0;
  // Called when a thread needs to be cleaned up so it can be reused.
  // A thread is considered reusable when it either returns from its
  // entry point, calls pthread_exit, or acts upon a cancellation.
  // Detached threads are responsible for calling this themselves,
  // otherwise pthread_join is responsible for calling this.
  if (!ENVIRONMENT_IS_PTHREAD) cleanupThread(thread); else postMessage({
    cmd: "cleanupThread",
    thread
  });
}

function __emscripten_thread_set_strongref(thread) {
  thread >>>= 0;
}

function __gmtime_js(time, tmPtr) {
  time = bigintToI53Checked(time);
  tmPtr >>>= 0;
  var date = new Date(time * 1e3);
  (growMemViews(), HEAP32)[((tmPtr) >>> 2) >>> 0] = date.getUTCSeconds();
  (growMemViews(), HEAP32)[(((tmPtr) + (4)) >>> 2) >>> 0] = date.getUTCMinutes();
  (growMemViews(), HEAP32)[(((tmPtr) + (8)) >>> 2) >>> 0] = date.getUTCHours();
  (growMemViews(), HEAP32)[(((tmPtr) + (12)) >>> 2) >>> 0] = date.getUTCDate();
  (growMemViews(), HEAP32)[(((tmPtr) + (16)) >>> 2) >>> 0] = date.getUTCMonth();
  (growMemViews(), HEAP32)[(((tmPtr) + (20)) >>> 2) >>> 0] = date.getUTCFullYear() - 1900;
  (growMemViews(), HEAP32)[(((tmPtr) + (24)) >>> 2) >>> 0] = date.getUTCDay();
  var start = Date.UTC(date.getUTCFullYear(), 0, 1, 0, 0, 0, 0);
  var yday = ((date.getTime() - start) / (1e3 * 60 * 60 * 24)) | 0;
  (growMemViews(), HEAP32)[(((tmPtr) + (28)) >>> 2) >>> 0] = yday;
}

var __timegm_js = function(tmPtr) {
  tmPtr >>>= 0;
  var ret = (() => {
    var time = Date.UTC((growMemViews(), HEAP32)[(((tmPtr) + (20)) >>> 2) >>> 0] + 1900, (growMemViews(), 
    HEAP32)[(((tmPtr) + (16)) >>> 2) >>> 0], (growMemViews(), HEAP32)[(((tmPtr) + (12)) >>> 2) >>> 0], (growMemViews(), 
    HEAP32)[(((tmPtr) + (8)) >>> 2) >>> 0], (growMemViews(), HEAP32)[(((tmPtr) + (4)) >>> 2) >>> 0], (growMemViews(), 
    HEAP32)[((tmPtr) >>> 2) >>> 0], 0);
    var date = new Date(time);
    (growMemViews(), HEAP32)[(((tmPtr) + (24)) >>> 2) >>> 0] = date.getUTCDay();
    var start = Date.UTC(date.getUTCFullYear(), 0, 1, 0, 0, 0, 0);
    var yday = ((date.getTime() - start) / (1e3 * 60 * 60 * 24)) | 0;
    (growMemViews(), HEAP32)[(((tmPtr) + (28)) >>> 2) >>> 0] = yday;
    return date.getTime() / 1e3;
  })();
  return BigInt(ret);
};

var __tzset_js = function(timezone, daylight, std_name, dst_name) {
  timezone >>>= 0;
  daylight >>>= 0;
  std_name >>>= 0;
  dst_name >>>= 0;
  // TODO: Use (malleable) environment variables instead of system settings.
  var currentYear = (new Date).getFullYear();
  var winter = new Date(currentYear, 0, 1);
  var summer = new Date(currentYear, 6, 1);
  var winterOffset = winter.getTimezoneOffset();
  var summerOffset = summer.getTimezoneOffset();
  // Local standard timezone offset. Local standard time is not adjusted for
  // daylight savings.  This code uses the fact that getTimezoneOffset returns
  // a greater value during Standard Time versus Daylight Saving Time (DST).
  // Thus it determines the expected output during Standard Time, and it
  // compares whether the output of the given date the same (Standard) or less
  // (DST).
  var stdTimezoneOffset = Math.max(winterOffset, summerOffset);
  // timezone is specified as seconds west of UTC ("The external variable
  // `timezone` shall be set to the difference, in seconds, between
  // Coordinated Universal Time (UTC) and local standard time."), the same
  // as returned by stdTimezoneOffset.
  // See http://pubs.opengroup.org/onlinepubs/009695399/functions/tzset.html
  (growMemViews(), HEAPU32)[((timezone) >>> 2) >>> 0] = stdTimezoneOffset * 60;
  (growMemViews(), HEAP32)[((daylight) >>> 2) >>> 0] = Number(winterOffset != summerOffset);
  var extractZone = timezoneOffset => {
    // Why inverse sign?
    // Read here https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset
    var sign = timezoneOffset >= 0 ? "-" : "+";
    var absOffset = Math.abs(timezoneOffset);
    var hours = String(Math.floor(absOffset / 60)).padStart(2, "0");
    var minutes = String(absOffset % 60).padStart(2, "0");
    return `UTC${sign}${hours}${minutes}`;
  };
  var winterName = extractZone(winterOffset);
  var summerName = extractZone(summerOffset);
  if (summerOffset < winterOffset) {
    // Northern hemisphere
    stringToUTF8(winterName, std_name, 17);
    stringToUTF8(summerName, dst_name, 17);
  } else {
    stringToUTF8(winterName, dst_name, 17);
    stringToUTF8(summerName, std_name, 17);
  }
};

var _emscripten_get_now = () => performance.timeOrigin + performance.now();

var _emscripten_date_now = () => Date.now();

var nowIsMonotonic = 1;

var checkWasiClock = clock_id => clock_id >= 0 && clock_id <= 3;

function _clock_time_get(clk_id, ignored_precision, ptime) {
  ignored_precision = bigintToI53Checked(ignored_precision);
  ptime >>>= 0;
  if (!checkWasiClock(clk_id)) {
    return 28;
  }
  var now;
  // all wasi clocks but realtime are monotonic
  if (clk_id === 0) {
    now = _emscripten_date_now();
  } else if (nowIsMonotonic) {
    now = _emscripten_get_now();
  } else {
    return 52;
  }
  // "now" is in ms, and wasi times are in ns.
  var nsec = Math.round(now * 1e3 * 1e3);
  (growMemViews(), HEAP64)[((ptime) >>> 3) >>> 0] = BigInt(nsec);
  return 0;
}

var readEmAsmArgsArray = [];

var readEmAsmArgs = (sigPtr, buf) => {
  readEmAsmArgsArray.length = 0;
  var ch;
  // Most arguments are i32s, so shift the buffer pointer so it is a plain
  // index into HEAP32.
  while (ch = (growMemViews(), HEAPU8)[sigPtr++ >>> 0]) {
    // Floats are always passed as doubles, so all types except for 'i'
    // are 8 bytes and require alignment.
    var wide = (ch != 105);
    wide &= (ch != 112);
    buf += wide && (buf % 8) ? 4 : 0;
    readEmAsmArgsArray.push(// Special case for pointers under wasm64 or CAN_ADDRESS_2GB mode.
    ch == 112 ? (growMemViews(), HEAPU32)[((buf) >>> 2) >>> 0] : ch == 106 ? (growMemViews(), 
    HEAP64)[((buf) >>> 3) >>> 0] : ch == 105 ? (growMemViews(), HEAP32)[((buf) >>> 2) >>> 0] : (growMemViews(), 
    HEAPF64)[((buf) >>> 3) >>> 0]);
    buf += wide ? 8 : 4;
  }
  return readEmAsmArgsArray;
};

var runMainThreadEmAsm = (emAsmAddr, sigPtr, argbuf, sync) => {
  var args = readEmAsmArgs(sigPtr, argbuf);
  if (ENVIRONMENT_IS_PTHREAD) {
    // EM_ASM functions are variadic, receiving the actual arguments as a buffer
    // in memory. the last parameter (argBuf) points to that data. We need to
    // always un-variadify that, *before proxying*, as in the async case this
    // is a stack allocation that LLVM made, which may go away before the main
    // thread gets the message. For that reason we handle proxying *after* the
    // call to readEmAsmArgs, and therefore we do that manually here instead
    // of using __proxy. (And dor simplicity, do the same in the sync
    // case as well, even though it's not strictly necessary, to keep the two
    // code paths as similar as possible on both sides.)
    return proxyToMainThread(0, emAsmAddr, sync, ...args);
  }
  return ASM_CONSTS[emAsmAddr](...args);
};

function _emscripten_asm_const_async_on_main_thread(emAsmAddr, sigPtr, argbuf) {
  emAsmAddr >>>= 0;
  sigPtr >>>= 0;
  argbuf >>>= 0;
  return runMainThreadEmAsm(emAsmAddr, sigPtr, argbuf, 0);
}

var runEmAsmFunction = (code, sigPtr, argbuf) => {
  var args = readEmAsmArgs(sigPtr, argbuf);
  return ASM_CONSTS[code](...args);
};

function _emscripten_asm_const_int(code, sigPtr, argbuf) {
  code >>>= 0;
  sigPtr >>>= 0;
  argbuf >>>= 0;
  return runEmAsmFunction(code, sigPtr, argbuf);
}

function _emscripten_asm_const_int_sync_on_main_thread(emAsmAddr, sigPtr, argbuf) {
  emAsmAddr >>>= 0;
  sigPtr >>>= 0;
  argbuf >>>= 0;
  return runMainThreadEmAsm(emAsmAddr, sigPtr, argbuf, 1);
}

var _emscripten_check_blocking_allowed = () => {};

var runtimeKeepalivePush = () => {
  runtimeKeepaliveCounter += 1;
};

var _emscripten_exit_with_live_runtime = () => {
  runtimeKeepalivePush();
  throw "unwind";
};

var getHeapMax = () => // Stay one Wasm page short of 4GB: while e.g. Chrome is able to allocate
// full 4GB Wasm memories, the size will wrap back to 0 bytes in Wasm side
// for any code that deals with heap sizes, which would require special
// casing all heap size related code to treat 0 specially.
3221225472;

var alignMemory = (size, alignment) => Math.ceil(size / alignment) * alignment;

var growMemory = size => {
  var oldHeapSize = wasmMemory.buffer.byteLength;
  var pages = ((size - oldHeapSize + 65535) / 65536) | 0;
  try {
    // round size grow request up to wasm page size (fixed 64KB per spec)
    wasmMemory.grow(pages);
    // .grow() takes a delta compared to the previous size
    updateMemoryViews();
    return 1;
  } catch (e) {}
};

function _emscripten_resize_heap(requestedSize) {
  requestedSize >>>= 0;
  var oldSize = (growMemViews(), HEAPU8).length;
  // With multithreaded builds, races can happen (another thread might increase the size
  // in between), so return a failure, and let the caller retry.
  if (requestedSize <= oldSize) {
    return false;
  }
  // Memory resize rules:
  // 1.  Always increase heap size to at least the requested size, rounded up
  //     to next page multiple.
  // 2a. If MEMORY_GROWTH_LINEAR_STEP == -1, excessively resize the heap
  //     geometrically: increase the heap size according to
  //     MEMORY_GROWTH_GEOMETRIC_STEP factor (default +20%), At most
  //     overreserve by MEMORY_GROWTH_GEOMETRIC_CAP bytes (default 96MB).
  // 2b. If MEMORY_GROWTH_LINEAR_STEP != -1, excessively resize the heap
  //     linearly: increase the heap size by at least
  //     MEMORY_GROWTH_LINEAR_STEP bytes.
  // 3.  Max size for the heap is capped at 2048MB-WASM_PAGE_SIZE, or by
  //     MAXIMUM_MEMORY, or by ASAN limit, depending on which is smallest
  // 4.  If we were unable to allocate as much memory, it may be due to
  //     over-eager decision to excessively reserve due to (3) above.
  //     Hence if an allocation fails, cut down on the amount of excess
  //     growth, in an attempt to succeed to perform a smaller allocation.
  // A limit is set for how much we can grow. We should not exceed that
  // (the wasm binary specifies it, so if we tried, we'd fail anyhow).
  var maxHeapSize = getHeapMax();
  if (requestedSize > maxHeapSize) {
    return false;
  }
  // Loop through potential heap size increases. If we attempt a too eager
  // reservation that fails, cut down on the attempted size and reserve a
  // smaller bump instead. (max 3 times, chosen somewhat arbitrarily)
  for (var cutDown = 1; cutDown <= 4; cutDown *= 2) {
    var overGrownHeapSize = oldSize * (1 + .2 / cutDown);
    // ensure geometric growth
    // but limit overreserving (default to capping at +96MB overgrowth at most)
    overGrownHeapSize = Math.min(overGrownHeapSize, requestedSize + 100663296);
    var newSize = Math.min(maxHeapSize, alignMemory(Math.max(requestedSize, overGrownHeapSize), 65536));
    var replacement = growMemory(newSize);
    if (replacement) {
      return true;
    }
  }
  return false;
}

var ENV = {};

var getExecutableName = () => thisProgram || "./this.program";

var getEnvStrings = () => {
  if (!getEnvStrings.strings) {
    // Default values.
    // Browser language detection #8751
    var lang = (globalThis.navigator?.language ?? "C").replace("-", "_") + ".UTF-8";
    var env = {
      "USER": "web_user",
      "LOGNAME": "web_user",
      "PATH": "/",
      "PWD": "/",
      "HOME": "/home/web_user",
      "LANG": lang,
      "_": getExecutableName()
    };
    // Apply the user-provided values, if any.
    for (var x in ENV) {
      // x is a key in ENV; if ENV[x] is undefined, that means it was
      // explicitly set to be so. We allow user code to do that to
      // force variables with default values to remain unset.
      if (ENV[x] === undefined) delete env[x]; else env[x] = ENV[x];
    }
    var strings = [];
    for (var x in env) {
      strings.push(`${x}=${env[x]}`);
    }
    getEnvStrings.strings = strings;
  }
  return getEnvStrings.strings;
};

function _environ_get(__environ, environ_buf) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(3, 0, 1, __environ, environ_buf);
  __environ >>>= 0;
  environ_buf >>>= 0;
  var bufSize = 0;
  var envp = 0;
  for (var string of getEnvStrings()) {
    var ptr = environ_buf + bufSize;
    (growMemViews(), HEAPU32)[(((__environ) + (envp)) >>> 2) >>> 0] = ptr;
    bufSize += stringToUTF8(string, ptr, Infinity) + 1;
    envp += 4;
  }
  return 0;
}

var lengthBytesUTF8 = str => {
  var len = 0;
  for (var i = 0; i < str.length; ++i) {
    // Gotcha: charCodeAt returns a 16-bit word that is a UTF-16 encoded code
    // unit, not a Unicode code point of the character! So decode
    // UTF16->UTF32->UTF8.
    // See http://unicode.org/faq/utf_bom.html#utf16-3
    var c = str.charCodeAt(i);
    // possibly a lead surrogate
    if (c <= 127) {
      len++;
    } else if (c <= 2047) {
      len += 2;
    } else if (c >= 55296 && c <= 57343) {
      len += 4;
      ++i;
    } else {
      len += 3;
    }
  }
  return len;
};

function _environ_sizes_get(penviron_count, penviron_buf_size) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(4, 0, 1, penviron_count, penviron_buf_size);
  penviron_count >>>= 0;
  penviron_buf_size >>>= 0;
  var strings = getEnvStrings();
  (growMemViews(), HEAPU32)[((penviron_count) >>> 2) >>> 0] = strings.length;
  var bufSize = 0;
  for (var string of strings) {
    bufSize += lengthBytesUTF8(string) + 1;
  }
  (growMemViews(), HEAPU32)[((penviron_buf_size) >>> 2) >>> 0] = bufSize;
  return 0;
}

function _fd_close(fd) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(5, 0, 1, fd);
  return 52;
}

function _fd_seek(fd, offset, whence, newOffset) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(6, 0, 1, fd, offset, whence, newOffset);
  offset = bigintToI53Checked(offset);
  newOffset >>>= 0;
  return 70;
}

var printCharBuffers = [ null, [], [] ];

var printChar = (stream, curr) => {
  var buffer = printCharBuffers[stream];
  if (curr === 0 || curr === 10) {
    (stream === 1 ? out : err)(UTF8ArrayToString(buffer));
    buffer.length = 0;
  } else {
    buffer.push(curr);
  }
};

var flush_NO_FILESYSTEM = () => {
  // flush anything remaining in the buffers during shutdown
  if (printCharBuffers[1].length) printChar(1, 10);
  if (printCharBuffers[2].length) printChar(2, 10);
};

var SYSCALLS = {
  varargs: undefined,
  getStr(ptr) {
    var ret = UTF8ToString(ptr);
    return ret;
  }
};

function _fd_write(fd, iov, iovcnt, pnum) {
  if (ENVIRONMENT_IS_PTHREAD) return proxyToMainThread(7, 0, 1, fd, iov, iovcnt, pnum);
  iov >>>= 0;
  iovcnt >>>= 0;
  pnum >>>= 0;
  // hack to support printf in SYSCALLS_REQUIRE_FILESYSTEM=0
  var num = 0;
  for (var i = 0; i < iovcnt; i++) {
    var ptr = (growMemViews(), HEAPU32)[((iov) >>> 2) >>> 0];
    var len = (growMemViews(), HEAPU32)[(((iov) + (4)) >>> 2) >>> 0];
    iov += 8;
    for (var j = 0; j < len; j++) {
      printChar(fd, (growMemViews(), HEAPU8)[ptr + j >>> 0]);
    }
    num += len;
  }
  (growMemViews(), HEAPU32)[((pnum) >>> 2) >>> 0] = num;
  return 0;
}

PThread.init();

// End JS library code
// include: postlibrary.js
// This file is included after the automatically-generated JS library code
// but before the wasm module is created.
{
  // With WASM_ESM_INTEGRATION this has to happen at the top level and not
  // delayed until processModuleArgs.
  initMemory();
  // Begin ATMODULES hooks
  if (Module["noExitRuntime"]) noExitRuntime = Module["noExitRuntime"];
  if (Module["print"]) out = Module["print"];
  if (Module["printErr"]) err = Module["printErr"];
  if (Module["wasmBinary"]) wasmBinary = Module["wasmBinary"];
  // End ATMODULES hooks
  if (Module["arguments"]) arguments_ = Module["arguments"];
  if (Module["thisProgram"]) thisProgram = Module["thisProgram"];
  if (Module["preInit"]) {
    if (typeof Module["preInit"] == "function") Module["preInit"] = [ Module["preInit"] ];
    while (Module["preInit"].length > 0) {
      Module["preInit"].shift()();
    }
  }
}

// Begin runtime exports
// End runtime exports
// Begin JS library exports
// End JS library exports
// end include: postlibrary.js
// proxiedFunctionTable specifies the list of functions that can be called
// either synchronously or asynchronously from other threads in postMessage()d
// or internally queued events. This way a pthread in a Worker can synchronously
// access e.g. the DOM on the main thread.
if (globalThis.gmodCoop && !coopScope) globalThis.gmodCoop.mainCall = (funcIndex, emAsmAddr, args) => (emAsmAddr ? ASM_CONSTS[emAsmAddr] : proxiedFunctionTable[funcIndex])(...args);

var proxiedFunctionTable = [ _proc_exit, exitOnMainThread, pthreadCreateProxied, _environ_get, _environ_sizes_get, _fd_close, _fd_seek, _fd_write ];

var ASM_CONSTS = {
  540511569: () => {
    Module.gmodLevelProgress?.(0, 0, "");
  },
  540511611: () => {
    Module.gmodLevelProgress?.(2, 1, "");
  },
  540511653: ($0, $1) => {
    Module.gmodLevelProgress?.(1, $0, $1 ? UTF8ToString($1) : "");
  },
  540511720: () => (new Date).getTimezoneOffset(),
  540511763: $0 => {
    if (Module.onGuestExit) Module.onGuestExit($0);
  },
  540511815: ($0, $1) => {
    if (Module.gmodResize) Module.gmodResize($0, $1);
  },
  540511869: $0 => {
    document.title = UTF8ToString($0);
  },
  540511908: $0 => {
    document.title = UTF8ToString($0);
  },
  540511947: ($0, $1) => {
    if (Module.gmodSetCursor) Module.gmodSetCursor(UTF8ToString($0), $1);
  },
  540512021: ($0, $1) => Module.gmodNetTransport?.validateCredential($0, (growMemViews(), 
  HEAPU8).slice($1, $1 + 32)) ? 1 : 0,
  540512116: $0 => {
    try {
      Module.gmodOpenPage?.(UTF8ToString($0));
    } finally {
      _free($0);
    }
  },
  540512192: ($0, $1) => {
    Module.gmodNetSend($0, $1);
  },
  540512224: ($0, $1, $2, $3, $4, $5) => {
    try {
      if (Module.gmodHtml) Module.gmodHtml($0, $1, UTF8ToString($2), UTF8ToString($3), $4, $5);
    } finally {
      if ($2) _free($2);
      if ($3) _free($3);
    }
  },
  540512376: ($0, $1, $2) => {
    if (Module.gmodAudioStart) Module.gmodAudioStart($0, $1, $2);
  }
};

function run_guarded(body, argument) {
  try {
    getWasmTableEntry(body)(argument);
  } catch (error) {
    if (!(error instanceof WebAssembly.Exception)) err("guest thread stopped: " + (error.stack || error));
    throw error;
  }
}

function guest_finished(result) {
  out("process exited with " + result);
}

function js_fetch_index(size) {
  const request = new XMLHttpRequest;
  request.open("GET", "__gmod/fs/index", false);
  request.responseType = "arraybuffer";
  try {
    request.send();
  } catch (error) {
    return 0;
  }
  if (request.status !== 200) return 0;
  const data = new Uint8Array(request.response);
  const block = _malloc(data.length + 1);
  (growMemViews(), HEAPU8).set(data, block >>> 0);
  (growMemViews(), HEAPU8)[block + data.length >>> 0] = 0;
  (growMemViews(), HEAPU32)[size >>> 2] = data.length;
  return block;
}

function js_fetch_range(path, first, last, out) {
  // Static build: the installed game's files are plain files under /data/.
  const request = new XMLHttpRequest;
  request.open("GET", "data/" + UTF8ToString(path).split("/").map(encodeURIComponent).join("/"), false);
  request.responseType = "arraybuffer";
  request.setRequestHeader("Range", "bytes=" + first + "-" + last);
  try {
    request.send();
  } catch (error) {
    return -1;
  }
  if (request.status !== 206 && request.status !== 200) return -request.status;
  let data = new Uint8Array(request.response);
  // A web server without Range support sends the whole file.
  if (request.status === 200) data = data.subarray(first, last + 1);
  (growMemViews(), HEAPU8).set(data, out >>> 0);
  return data.length;
}

function js_random(out, bytes) {
  const view = new Uint8Array(bytes);
  for (let offset = 0; offset < bytes; offset += 65536) crypto.getRandomValues(view.subarray(offset, Math.min(bytes, offset + 65536)));
  (growMemViews(), HEAPU8).set(view, out >>> 0);
}

function browser_font(op, parameters) {
  return Module.gmodFont(op, parameters);
}

function browser_gl(operation, parameters) {
  return Module.gmodGL(operation, parameters);
}

function queued_browser_gl(op, parameters, result, error) {
  try {
    (growMemViews(), HEAP32)[result >>> 2 >>> 0] = Module.gmodGL(op, parameters);
    return 0;
  } catch (problem) {
    stringToUTF8(String(problem.stack || problem), error, 1024);
    return 1;
  }
}

function schedule_gpu_turn(callback) {
  if (!Module.gmodGpuTurns) {
    const channel = new MessageChannel;
    channel.port1.onmessage = () => getWasmTableEntry(callback)(0);
    Module.gmodGpuTurns = channel.port2;
  }
  Module.gmodGpuTurns.postMessage(0);
}

function js_steam(op, method, words, out) {
  let bridge = Module.gmodSteam;
  if (bridge === undefined) {
    bridge = null;
    try {
      const request = new XMLHttpRequest;
      request.open("GET", "__gmod/steam/schema", false);
      request.send();
      if (request.status === 200) bridge = JSON.parse(request.responseText);
    } catch (error) {}
    Module.gmodSteam = bridge;
  }
  if (!bridge) return 0;
  const post = body => {
    const request = new XMLHttpRequest;
    request.open("POST", "__gmod/steam/call", false);
    request.setRequestHeader("Content-Type", "application/json");
    request.setRequestHeader("X-Gmod-Steam", bridge.token);
    try {
      request.send(JSON.stringify(body));
    } catch (error) {
      return null;
    }
    if (request.status === 503) Module.gmodSteam = null;
    if (request.status !== 200) return null;
    try {
      return JSON.parse(request.responseText);
    } catch (error) {
      return null;
    }
  };
  const decode = text => Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
  const encode = (address, size) => {
    let text = "";
    for (let at = 0; at < size; at += 32768) text += String.fromCharCode.apply(null, (growMemViews(), 
    HEAPU8).slice(address + at, address + Math.min(size, at + 32768)));
    return btoa(text);
  };
  const high = BigInt(4294967296);
  const wide = at => (BigInt((growMemViews(), HEAPU32)[at + 1 >>> 0]) * high + BigInt((growMemViews(), 
  HEAPU32)[at >>> 0])).toString();
  const base = words >> 2;
  const result = out >> 2;
  if (op === 0) return bridge.methods[UTF8ToString(method)] ? 1 : 0;
  if (op === 2) {
    const reply = post({
      poll: true
    });
    if (!reply || !reply.callbacks.length) return 0;
    const items = reply.callbacks.map(item => ({
      id: item.id,
      data: decode(item.data)
    }));
    let total = 0;
    for (const item of items) total += 8 + ((item.data.length + 3) & ~3);
    const block = _malloc(total);
    if (!block) return 0;
    let at = block;
    for (const item of items) {
      (growMemViews(), HEAPU32)[at >>> 2] = item.id;
      (growMemViews(), HEAPU32)[(at >> 2) + 1 >>> 0] = item.data.length;
      (growMemViews(), HEAPU8).set(item.data, at + 8 >>> 0);
      at += 8 + ((item.data.length + 3) & ~3);
    }
    (growMemViews(), HEAPU32)[result >>> 0] = block;
    (growMemViews(), HEAPU32)[result + 1 >>> 0] = total;
    return 1;
  }
  if (op === 3) {
    const buffer = (growMemViews(), HEAPU32)[base + 2 >>> 0];
    const size = (growMemViews(), HEAPU32)[base + 3 >>> 0];
    const reply = post({
      result: wide(base),
      size
    });
    if (!reply) return 0;
    const data = decode(reply.data);
    if (buffer && data.length) (growMemViews(), HEAPU8).set(data.subarray(0, size), buffer >>> 0);
    (growMemViews(), HEAPU32)[result >>> 0] = reply.failed ? 1 : 0;
    return 1;
  }
  const name = UTF8ToString(method);
  const spec = bridge.methods[name];
  if (!spec) return 0;
  const args = [];
  const pointers = [];
  let word = 0;
  for (const kind of spec.params) {
    if (kind === "u64") {
      args.push(wide(base + word));
      pointers.push(0);
      word += 2;
      continue;
    }
    const value = (growMemViews(), HEAPU32)[base + word++ >>> 0];
    if (kind === "string") args.push(value ? UTF8ToString(value) : ""); else if (kind === "i32") args.push(value | 0); else if (kind === "bool") args.push(value & 255 ? 1 : 0); else if (typeof kind === "string") args.push(value); else args.push(null);
    pointers.push(value);
  }
  spec.params.forEach((kind, index) => {
    if (typeof kind === "string" || kind[0] !== "i") return;
    const size = args[kind[1]] * kind[2];
    args[index] = pointers[index] && size ? encode(pointers[index], size) : "";
  });
  const reply = post({
    method: name,
    args
  });
  if (!reply) return 0;
  for (const index in reply.buffers) if (pointers[index]) (growMemViews(), HEAPU8).set(decode(reply.buffers[index]), pointers[index] >>> 0);
  if (spec.result === "u64") {
    const value = BigInt(reply.value);
    (growMemViews(), HEAPU32)[result >>> 0] = Number(value % high);
    (growMemViews(), HEAPU32)[result + 1 >>> 0] = Number(value / high);
  } else if (spec.result === "string") {
    const bytes = (new TextEncoder).encode(reply.value + String.fromCharCode(0));
    const block = _malloc(bytes.length);
    if (!block) return 0;
    (growMemViews(), HEAPU8).set(bytes, block >>> 0);
    (growMemViews(), HEAPU32)[result >>> 0] = block;
    (growMemViews(), HEAPU32)[result + 1 >>> 0] = 0;
  } else {
    (growMemViews(), HEAPU32)[result >>> 0] = Number(reply.value) >>> 0;
    (growMemViews(), HEAPU32)[result + 1 >>> 0] = 0;
  }
  return 1;
}

function js_get(path, status) {
  const request = new XMLHttpRequest;
  request.open("GET", UTF8ToString(path), false);
  try {
    request.send();
  } catch (error) {
    return 0;
  }
  (growMemViews(), HEAP32)[status >>> 2] = request.status;
  const bytes = (new TextEncoder).encode(request.responseText + String.fromCharCode(0));
  const block = _malloc(bytes.length);
  if (block) (growMemViews(), HEAPU8).set(bytes, block >>> 0);
  return block;
}

function js_resolve(host) {
  const request = new XMLHttpRequest;
  request.open("GET", "__gmod/net/resolve?host=" + encodeURIComponent(UTF8ToString(host)), false);
  try {
    request.send();
  } catch (error) {
    return 0;
  }
  if (request.status !== 200) return 0;
  const parts = request.responseText.split(".").map(Number);
  if (parts.length !== 4 || parts.some(part => !(part >= 0 && part <= 255))) return 0;
  return (parts[0] | parts[1] << 8 | parts[2] << 16 | parts[3] << 24) >>> 0;
}

// Imports from the Wasm binary.
var __ZN6recomp3sse5ArithERNS_3CtxENS0_2OpEbiRNS_3XmmERKS4_y, _malloc, _free, _gmod_set_debug, _gmod_init, _gmod_set_command_line, _gmod_map, _gmod_start, _gmod_written_file, _gmod_input, _gmod_set_display, _gmod_check_graphics, _gmod_set_steam, _gmod_set_avatar, _gmod_set_photon_credential, _gmod_set_network_address, _gmod_net_receive, _gmod_html_event, _gmod_check_audio, __emscripten_tls_init, _pthread_self, __emscripten_thread_init, __emscripten_thread_crashed, __emscripten_run_js_on_main_thread, __emscripten_thread_free_data, __emscripten_thread_exit, __emscripten_check_mailbox, ___trap, _emscripten_stack_set_limits, __emscripten_stack_restore, __emscripten_stack_alloc, _emscripten_stack_get_current, __indirect_function_table, wasmTable;

function assignWasmExports(wasmExports) {
  __ZN6recomp3sse5ArithERNS_3CtxENS0_2OpEbiRNS_3XmmERKS4_y = Module["__ZN6recomp3sse5ArithERNS_3CtxENS0_2OpEbiRNS_3XmmERKS4_y"] = wasmExports["_ZN6recomp3sse5ArithERNS_3CtxENS0_2OpEbiRNS_3XmmERKS4_y"];
  _malloc = Module["_malloc"] = wasmExports["malloc"];
  _free = Module["_free"] = wasmExports["free"];
  _gmod_set_debug = Module["_gmod_set_debug"] = wasmExports["gmod_set_debug"];
  _gmod_init = Module["_gmod_init"] = wasmExports["gmod_init"];
  _gmod_set_command_line = Module["_gmod_set_command_line"] = wasmExports["gmod_set_command_line"];
  _gmod_map = Module["_gmod_map"] = wasmExports["gmod_map"];
  _gmod_start = Module["_gmod_start"] = wasmExports["gmod_start"];
  _gmod_written_file = Module["_gmod_written_file"] = wasmExports["gmod_written_file"];
  _gmod_input = Module["_gmod_input"] = wasmExports["gmod_input"];
  _gmod_set_display = Module["_gmod_set_display"] = wasmExports["gmod_set_display"];
  _gmod_check_graphics = Module["_gmod_check_graphics"] = wasmExports["gmod_check_graphics"];
  _gmod_set_steam = Module["_gmod_set_steam"] = wasmExports["gmod_set_steam"];
  _gmod_set_avatar = Module["_gmod_set_avatar"] = wasmExports["gmod_set_avatar"];
  _gmod_set_photon_credential = Module["_gmod_set_photon_credential"] = wasmExports["gmod_set_photon_credential"];
  _gmod_set_network_address = Module["_gmod_set_network_address"] = wasmExports["gmod_set_network_address"];
  _gmod_net_receive = Module["_gmod_net_receive"] = wasmExports["gmod_net_receive"];
  _gmod_html_event = Module["_gmod_html_event"] = wasmExports["gmod_html_event"];
  _gmod_check_audio = Module["_gmod_check_audio"] = wasmExports["gmod_check_audio"];
  __emscripten_tls_init = wasmExports["_emscripten_tls_init"];
  _pthread_self = wasmExports["pthread_self"];
  __emscripten_thread_init = wasmExports["_emscripten_thread_init"];
  __emscripten_thread_crashed = wasmExports["_emscripten_thread_crashed"];
  __emscripten_run_js_on_main_thread = wasmExports["_emscripten_run_js_on_main_thread"];
  __emscripten_thread_free_data = wasmExports["_emscripten_thread_free_data"];
  __emscripten_thread_exit = wasmExports["_emscripten_thread_exit"];
  __emscripten_check_mailbox = wasmExports["_emscripten_check_mailbox"];
  ___trap = wasmExports["__trap"];
  _emscripten_stack_set_limits = wasmExports["emscripten_stack_set_limits"];
  __emscripten_stack_restore = wasmExports["_emscripten_stack_restore"];
  __emscripten_stack_alloc = wasmExports["_emscripten_stack_alloc"];
  _emscripten_stack_get_current = wasmExports["emscripten_stack_get_current"];
  __indirect_function_table = wasmTable = wasmExports["__indirect_function_table"];
}

var wasmImports;

function assignWasmImports() {
  wasmImports = {
    /** @export */ __pthread_create_js: ___pthread_create_js,
    /** @export */ _abort_js: __abort_js,
    /** @export */ _emscripten_init_main_thread_js: __emscripten_init_main_thread_js,
    /** @export */ _emscripten_notify_mailbox_postmessage: __emscripten_notify_mailbox_postmessage,
    /** @export */ _emscripten_receive_on_main_thread_js: __emscripten_receive_on_main_thread_js,
    /** @export */ _emscripten_thread_cleanup: __emscripten_thread_cleanup,
    /** @export */ _emscripten_thread_mailbox_await: __emscripten_thread_mailbox_await,
    /** @export */ _emscripten_thread_set_strongref: __emscripten_thread_set_strongref,
    /** @export */ _gmtime_js: __gmtime_js,
    /** @export */ _timegm_js: __timegm_js,
    /** @export */ _tzset_js: __tzset_js,
    /** @export */ browser_font,
    /** @export */ clock_time_get: _clock_time_get,
    /** @export */ emscripten_asm_const_async_on_main_thread: _emscripten_asm_const_async_on_main_thread,
    /** @export */ emscripten_asm_const_int: _emscripten_asm_const_int,
    /** @export */ emscripten_asm_const_int_sync_on_main_thread: _emscripten_asm_const_int_sync_on_main_thread,
    /** @export */ emscripten_check_blocking_allowed: _emscripten_check_blocking_allowed,
    /** @export */ emscripten_date_now: _emscripten_date_now,
    /** @export */ emscripten_exit_with_live_runtime: _emscripten_exit_with_live_runtime,
    /** @export */ emscripten_get_now: _emscripten_get_now,
    /** @export */ emscripten_resize_heap: _emscripten_resize_heap,
    /** @export */ environ_get: _environ_get,
    /** @export */ environ_sizes_get: _environ_sizes_get,
    /** @export */ exit: _exit,
    /** @export */ fd_close: _fd_close,
    /** @export */ fd_seek: _fd_seek,
    /** @export */ fd_write: _fd_write,
    /** @export */ guest_finished,
    /** @export */ js_fetch_index,
    /** @export */ js_fetch_range,
    /** @export */ js_get,
    /** @export */ js_random,
    /** @export */ js_resolve,
    /** @export */ js_steam,
    /** @export */ memory: wasmMemory,
    /** @export */ proc_exit: _proc_exit,
    /** @export */ queued_browser_gl,
    /** @export */ run_guarded,
    /** @export */ schedule_gpu_turn
  };
}

// Argument name here must shadow the `wasmExports` global so
// that it is recognised by metadce and minify-import-export-names
// passes.
function applySignatureConversions(wasmExports) {
  // First, make a copy of the incoming exports object
  wasmExports = Object.assign({}, wasmExports);
  var makeWrapper_pp = f => a0 => f(a0) >>> 0;
  var makeWrapper_p = f => () => f() >>> 0;
  wasmExports["malloc"] = makeWrapper_pp(wasmExports["malloc"]);
  wasmExports["pthread_self"] = makeWrapper_p(wasmExports["pthread_self"]);
  wasmExports["_emscripten_stack_alloc"] = makeWrapper_pp(wasmExports["_emscripten_stack_alloc"]);
  wasmExports["emscripten_stack_get_current"] = makeWrapper_p(wasmExports["emscripten_stack_get_current"]);
  return wasmExports;
}

// include: postamble.js
// === Auto-generated postamble setup entry stuff ===
function run() {
  if (runDependencies > 0) {
    dependenciesFulfilled = run;
    return;
  }
  if ((ENVIRONMENT_IS_PTHREAD)) {
    readyPromiseResolve?.(Module);
    initRuntime();
    return;
  }
  preRun();
  // a preRun added a dependency, run will be called later
  if (runDependencies > 0) {
    dependenciesFulfilled = run;
    return;
  }
  function doRun() {
    // run may have just been called through dependencies being fulfilled just in this very frame,
    // or while the async setStatus time below was happening
    Module["calledRun"] = true;
    if (ABORT) return;
    initRuntime();
    readyPromiseResolve?.(Module);
    Module["onRuntimeInitialized"]?.();
    postRun();
  }
  if (Module["setStatus"]) {
    Module["setStatus"]("Running...");
    setTimeout(() => {
      setTimeout(() => Module["setStatus"](""), 1);
      doRun();
    }, 1);
  } else {
    doRun();
  }
}

var wasmExports;

if ((!(ENVIRONMENT_IS_PTHREAD))) {
  // Call createWasm on startup if we are the main thread.
  // Worker threads call this once they receive the module via postMessage
  // In modularize mode the generated code is within a factory function so we
  // can use await here (since it's not top-level-await).
  wasmExports = await (createWasm());
  run();
}

// end include: postamble.js
// include: postamble_modularize.js
// In MODULARIZE mode we wrap the generated code in a factory function
// and return either the Module itself, or a promise of the module.
// We assign to the `moduleRtn` global here and configure closure to see
// this as and extern so it won't get minified.
if (runtimeInitialized) {
  moduleRtn = Module;
} else {
  // Set up the promise that indicates the Module is initialized
  moduleRtn = new Promise((resolve, reject) => {
    readyPromiseResolve = resolve;
    readyPromiseReject = reject;
  });
}


  return moduleRtn;
}

// Export using a UMD style export, or ES6 exports if selected
export default Module;

// Create code for detecting if we are running in a pthread.
// Normally this detection is done when the module is itself run but
// when running in MODULARIZE mode we need use this to know if we should
// run the module constructor on startup (true only for pthreads).
var isPthread = globalThis.self?.name?.startsWith('em-pthread');

isPthread && Module();

