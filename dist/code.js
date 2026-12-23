"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __objRest = (source, exclude) => {
    var target = {};
    for (var prop in source)
      if (__hasOwnProp.call(source, prop) && exclude.indexOf(prop) < 0)
        target[prop] = source[prop];
    if (source != null && __getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(source)) {
        if (exclude.indexOf(prop) < 0 && __propIsEnum.call(source, prop))
          target[prop] = source[prop];
      }
    return target;
  };
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod2) => __copyProps(__defProp({}, "__esModule", { value: true }), mod2);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // node_modules/@noble/hashes/_u64.js
  function setU64FromNum(view, byteOffset, n, isLE) {
    const h = fromNumH(n);
    const l = fromNumL(n);
    view.setUint32(byteOffset, isLE ? l : h, isLE);
    view.setUint32(byteOffset + 4, isLE ? h : l, isLE);
  }
  var fromNumH, fromNumL;
  var init_u64 = __esm({
    "node_modules/@noble/hashes/_u64.js"() {
      fromNumH = (n) => n / 2 ** 32 | 0;
      fromNumL = (n) => n >>> 0;
    }
  });

  // node_modules/@noble/hashes/utils.js
  function isBytes(a) {
    return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
  }
  function anumber(n, title = "") {
    if (typeof n !== "number")
      throw new TypeError(atitle(title) + "expected number, got " + typeof n);
    if (!Number.isSafeInteger(n) || n < 0)
      throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
    return n;
  }
  function _checkOutputLength(length, title = "outputLen") {
    anumber(length, title);
    if (length >= 2 ** 29)
      throw new RangeError(atitle(title) + "expected fewer than 2^29 bytes");
    return length;
  }
  function abool(value, title = "") {
    if (typeof value !== "boolean")
      throw new TypeError(atitle(title) + "expected boolean, got type=" + typeof value);
    return value;
  }
  function abytes(value, length, title = "") {
    if (isBytes(value) && (length === void 0 || value.length === length))
      return value;
    if (length !== void 0)
      anumber(length, "length");
    const bytes = isBytes(value);
    const ofLen = length !== void 0 ? ` of length ${length}` : "";
    const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
    const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
    if (!bytes)
      throw new TypeError(message);
    throw new RangeError(message);
  }
  function ahash(h) {
    if (typeof h !== "function" || typeof h.create !== "function")
      throw new TypeError("expected hash wrapped by utils.createHasher");
    if (Object.prototype.hasOwnProperty.call(h, "tupleMode") && h.tupleMode)
      throw new TypeError("expected a byte-stream hash");
    anumber(h.outputLen);
    anumber(h.blockLen);
    if (h.outputLen < 1 || h.blockLen < 1)
      throw new Error("hash blockLen / outputLen must be >= 1");
  }
  function aexists(instance, checkFinished = true) {
    if (checkFinished !== true && checkFinished !== false)
      throw new TypeError('"checkFinished" expected boolean, got type=' + typeof checkFinished);
    if (instance.destroyed)
      throw new Error("hash was destroyed");
    if (checkFinished && instance.finished)
      throw new Error("digest() was already called");
  }
  function aoutput(out, instance) {
    abytes(out, void 0, "output");
    const min = instance.outputLen;
    if (!(out.length >= min)) {
      throw new RangeError('"output" expected length >= ' + min);
    }
  }
  function clean(...arrays) {
    for (let i = 0; i < arrays.length; i++) {
      arrays[i].fill(0);
    }
  }
  function createView(arr) {
    return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
  }
  function bytesToHex(bytes) {
    abytes(bytes);
    if (hasHexBuiltin)
      return bytes.toHex();
    const batch = [];
    let hex = "";
    for (const byte of bytes) {
      batch.push(hexes[byte]);
      if (batch.length === 4096) {
        hex += batch.join("");
        batch.length = 0;
      }
    }
    return hex + batch.join("");
  }
  function asciiToBase16(ch) {
    return ch >= 48 && ch <= 57 ? ch - 48 : ch >= 65 && ch <= 70 ? ch - (65 - 10) : ch >= 97 && ch <= 102 ? ch - (97 - 10) : void 0;
  }
  function hexToBytes(hex) {
    if (typeof hex !== "string")
      throw new TypeError("hex string expected, got " + typeof hex);
    if (hasHexBuiltin) {
      try {
        return Uint8Array.fromHex(hex);
      } catch (error) {
        if (error instanceof SyntaxError)
          throw new RangeError(error.message);
        throw error;
      }
    }
    const hl = hex.length;
    const al = hl / 2;
    if (hl % 2)
      throw new RangeError("hex string expected, got unpadded hex of length " + hl);
    const array = new Uint8Array(al);
    for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
      const n1 = asciiToBase16(hex.charCodeAt(hi));
      const n2 = asciiToBase16(hex.charCodeAt(hi + 1));
      if (n1 === void 0 || n2 === void 0) {
        const char = hex[hi] + hex[hi + 1];
        throw new RangeError('hex string expected, got non-hex character "' + char + '" at index ' + hi);
      }
      array[ai] = n1 * 16 + n2;
    }
    return array;
  }
  function concatBytes(...arrays) {
    let sum = 0;
    for (let i = 0; i < arrays.length; i++) {
      const a = arrays[i];
      abytes(a);
      sum += a.length;
    }
    const res = new Uint8Array(sum);
    for (let i = 0, pad = 0; i < arrays.length; i++) {
      const a = arrays[i];
      res.set(a, pad);
      pad += a.length;
    }
    return res;
  }
  function _hashOnce(hash, message) {
    try {
      _checkOutputLength(hash.outputLen);
      return hash.update(message).digest();
    } catch (error) {
      hash.destroy();
      throw error;
    }
  }
  function _digestOutput(hash) {
    let out;
    try {
      out = new Uint8Array(_checkOutputLength(hash.outputLen));
      hash.digestInto(out);
      return out;
    } catch (error) {
      if (out)
        clean(out);
      hash.destroy();
      throw error;
    }
  }
  function _wrapShortHash(stateful, maxLen, direct, onlyDefaultOpts = false) {
    const U8_PROTOTYPE = Uint8Array.prototype;
    const GET_PROTOTYPE = Object.getPrototypeOf;
    const IS_VIEW = ArrayBuffer.isView;
    const HAS_OWN = Object.prototype.hasOwnProperty;
    const GET_TAG = Object.getOwnPropertyDescriptor(GET_PROTOTYPE(U8_PROTOTYPE), Symbol.toStringTag).get;
    const oneShot = (msg, opts) => (
      // These intrinsic checks cannot invoke input-controlled code: Proxies fail isView before
      // getPrototypeOf, while subclasses, Buffer, cross-realm views, and forged metadata stay on the
      // stateful path. Passing all checks guarantees a plain Uint8Array, so abytes(msg) is skipped.
      onlyDefaultOpts && opts !== void 0 || !IS_VIEW(msg) || GET_PROTOTYPE(msg) !== U8_PROTOTYPE || GET_TAG.call(msg) !== "Uint8Array" || HAS_OWN.call(msg, "length") || HAS_OWN.call(msg, "buffer") || HAS_OWN.call(msg, "byteOffset") || HAS_OWN.call(msg, "byteLength") || msg.length > maxLen ? stateful(msg, opts) : direct(msg, msg.length)
    );
    return Object.freeze(Object.assign(oneShot, stateful));
  }
  function _initHasher(hashC, hashCons, info) {
    const tmp = hashCons(void 0);
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.canXOF = tmp.canXOF;
    hashC.create = (opts) => hashCons(opts);
    if (info)
      Object.assign(hashC, info);
    return Object.freeze(hashC);
  }
  function _createHasher(hashCons, info) {
    const hashC = (msg, opts) => {
      const h = hashCons(opts);
      try {
        return h.update(msg).digest();
      } catch (error) {
        h.destroy();
        throw error;
      }
    };
    return _initHasher(hashC, hashCons, info);
  }
  function randomBytes(bytesLength = 32) {
    anumber(bytesLength, "bytesLength");
    const cr = typeof globalThis === "object" ? globalThis.crypto : null;
    if (typeof (cr == null ? void 0 : cr.getRandomValues) !== "function")
      throw new Error("crypto.getRandomValues must be defined");
    if (bytesLength > 65536)
      throw new RangeError(`"bytesLength" expected <= 65536, got ${bytesLength}`);
    return cr.getRandomValues(new Uint8Array(bytesLength));
  }
  var atitle, hasHexBuiltin, hexes, oidNist;
  var init_utils = __esm({
    "node_modules/@noble/hashes/utils.js"() {
      atitle = (title) => title ? `"${title}" ` : "";
      hasHexBuiltin = /* @__PURE__ */ (() => (
        // @ts-ignore
        typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
      ))();
      hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
      oidNist = (suffix) => ({
        // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
        // Larger suffix values would need base-128 OID encoding and a different length byte.
        oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
      });
    }
  });

  // node_modules/@noble/hashes/_md.js
  function _primeRoots(out, fn, check) {
    let h = 0;
    for (let p = 2, i = 0; i < out.length; p++) {
      let d = 2;
      while (p % d)
        d++;
      if (d === p) {
        const w = fn(p) % 1 * 2 ** 32 | 0;
        out[i++] = w;
        h = (h << 5) - h + w | 0;
      }
    }
    if (h !== check)
      throw new Error("invalid SHA2 constants");
    return out;
  }
  var HashMD, SHA256_IV;
  var init_md = __esm({
    "node_modules/@noble/hashes/_md.js"() {
      init_u64();
      init_utils();
      HashMD = class {
        constructor(blockLen, outputLen, padOffset, isLE) {
          __publicField(this, "blockLen");
          __publicField(this, "outputLen");
          __publicField(this, "canXOF", false);
          __publicField(this, "padOffset");
          __publicField(this, "isLE");
          // For partial updates less than block size
          __publicField(this, "buffer");
          __publicField(this, "view");
          __publicField(this, "finished", false);
          __publicField(this, "length", 0);
          __publicField(this, "pos", 0);
          __publicField(this, "destroyed", false);
          anumber(blockLen, "blockLen");
          anumber(outputLen, "outputLen");
          anumber(padOffset, "padOffset");
          abool(isLE, "isLE");
          this.blockLen = blockLen;
          this.outputLen = outputLen;
          this.padOffset = padOffset;
          this.isLE = isLE;
          this.buffer = new Uint8Array(blockLen);
          this.view = createView(this.buffer);
        }
        update(data) {
          aexists(this);
          abytes(data);
          const { view, buffer, blockLen } = this;
          const len = data.length;
          let processed = false;
          for (let pos = 0; pos < len; ) {
            const take = Math.min(blockLen - this.pos, len - pos);
            if (take === blockLen) {
              if (len - pos < 2 * blockLen && data.byteLength - pos >= blockLen) {
                buffer.set(len === blockLen ? data : data.subarray(pos, pos + blockLen));
                this.process(view, 0);
                buffer.fill(0);
                pos += blockLen;
                processed = true;
                continue;
              }
              const dataView = createView(data);
              for (; blockLen <= len - pos; pos += blockLen)
                this.process(dataView, pos);
              processed = true;
              continue;
            }
            buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
            this.pos += take;
            pos += take;
            if (this.pos === blockLen) {
              this.process(view, 0);
              this.pos = 0;
              processed = true;
            }
          }
          this.length += data.length;
          if (processed)
            this.roundClean();
          return this;
        }
        digestInto(out) {
          aexists(this);
          aoutput(out, this);
          this.finished = true;
          const { buffer, view, blockLen, isLE } = this;
          let { pos } = this;
          buffer[pos++] = 128;
          buffer.fill(0, pos);
          if (this.padOffset > blockLen - pos) {
            this.process(view, 0);
            buffer.fill(0);
          }
          setU64FromNum(view, blockLen - 8, this.length * 8, isLE);
          this.process(view, 0);
          this.roundClean();
          const len = this.outputLen;
          const outLen = len / 4;
          const state = this.get();
          if (len % 4 || outLen > state.length)
            throw new Error("invalid outputLen");
          for (let i = 0, p = 0; i < outLen; i++, p += 4) {
            const w = state[i];
            if (isLE) {
              out[p] = w;
              out[p + 1] = w >>> 8;
              out[p + 2] = w >>> 16;
              out[p + 3] = w >>> 24;
            } else {
              out[p] = w >>> 24;
              out[p + 1] = w >>> 16;
              out[p + 2] = w >>> 8;
              out[p + 3] = w;
            }
          }
        }
        digest() {
          const { buffer, outputLen } = this;
          this.digestInto(buffer);
          const res = buffer.slice(0, outputLen);
          this.destroy();
          return res;
        }
        _cloneIntoMeta(to) {
          const { buffer, length, finished, destroyed, pos } = this;
          to.destroyed = destroyed;
          to.finished = finished;
          to.length = length;
          to.pos = pos;
          if (pos)
            to.buffer.set(buffer);
          return to;
        }
        clone() {
          return this._cloneInto();
        }
      };
      SHA256_IV = /* @__PURE__ */ _primeRoots(
        /* @__PURE__ */ new Uint32Array(8),
        Math.sqrt,
        -1516613119
      );
    }
  });

  // node_modules/@noble/hashes/sha2.js
  function setBig32(out, pos, word) {
    out[pos] = word >>> 24;
    out[pos + 1] = word >>> 16;
    out[pos + 2] = word >>> 8;
    out[pos + 3] = word;
  }
  function sha256Compress(S, W) {
    let A = S[0], B = S[1], C = S[2], D = S[3], E = S[4], F = S[5], G = S[6], H = S[7];
    let T1 = 0, T2 = 0;
    for (let i = 0; i < 64; i += 2) {
      const j = i & 15;
      let w0 = W[j];
      if (i >= 16) {
        const W15 = W[j + 1 & 15], W2 = W[j + 14 & 15];
        w0 = (w0 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
        W[j] = w0;
      }
      T1 = ((H + SHA256_K[i] | 0) + w0 | 0) + (G ^ E & (F ^ G)) | 0;
      T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
      const j1 = i + 1 & 15;
      let w1 = W[j1];
      if (i >= 16) {
        const W15 = W[j1 + 1 & 15], W2 = W[j1 + 14 & 15];
        w1 = (w1 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j1 + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
        W[j1] = w1;
      }
      T1 = ((H + SHA256_K[i + 1] | 0) + w1 | 0) + (G ^ E & (F ^ G)) | 0;
      T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    S[0] = A + S[0] | 0;
    S[1] = B + S[1] | 0;
    S[2] = C + S[2] | 0;
    S[3] = D + S[3] | 0;
    S[4] = E + S[4] | 0;
    S[5] = F + S[5] | 0;
    S[6] = G + S[6] | 0;
    S[7] = H + S[7] | 0;
  }
  function sha256OneShotCore(input, len, IV, outputLen, W, S) {
    S.set(IV);
    for (let start = 0; ; start += 64) {
      const blockLen = Math.min(64, Math.max(0, len - start));
      let pos = 0;
      for (; pos + 4 <= blockLen; pos += 4) {
        const offset = start + pos;
        W[pos >>> 2] = input[offset] << 24 | input[offset + 1] << 16 | input[offset + 2] << 8 | input[offset + 3];
      }
      for (let i = pos >>> 2; i < 16; i++)
        W[i] = 0;
      let word = 0;
      let shift = 24;
      for (; pos < blockLen; pos++, shift -= 8)
        word |= input[start + pos] << shift;
      if (len >= start && blockLen < 64)
        W[pos >>> 2] = word | 128 << shift;
      const last = len - start < 56;
      if (last)
        W[15] = len * 8;
      sha256Compress(S, W);
      if (last)
        break;
    }
    const out = new Uint8Array(outputLen);
    for (let pos = 0; pos < outputLen; pos += 4)
      setBig32(out, pos, S[pos >>> 2]);
    return out;
  }
  function sha256HashOneShot(input, len, IV, outputLen) {
    const shared = !sha256OneShotBusy;
    const W = shared ? SHA256_W : new Int32Array(16);
    const S = shared ? SHA256_S : new Int32Array(8);
    if (shared)
      sha256OneShotBusy = true;
    try {
      return sha256OneShotCore(input, len, IV, outputLen, W, S);
    } finally {
      for (let i = 0; i < 16; i++)
        W[i] = 0;
      for (let i = 0; i < 8; i++)
        S[i] = 0;
      if (shared)
        sha256OneShotBusy = false;
    }
  }
  function sha256Wrap(stateful, IV) {
    const outputLen = stateful.outputLen;
    return _wrapShortHash(stateful, 119, (input, len) => sha256HashOneShot(input, len, IV, outputLen));
  }
  var SHA256_K, SHA256_W, sha256OneShotBusy, SHA256_S, SHA2_32B, _SHA256, sha256;
  var init_sha2 = __esm({
    "node_modules/@noble/hashes/sha2.js"() {
      init_md();
      init_utils();
      SHA256_K = /* @__PURE__ */ _primeRoots(
        /* @__PURE__ */ new Int32Array(64),
        Math.cbrt,
        -366505483
      );
      SHA256_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
      sha256OneShotBusy = false;
      SHA256_S = /* @__PURE__ */ new Int32Array(8);
      SHA2_32B = class extends HashMD {
        constructor(outputLen, IV) {
          super(64, outputLen, 8, false);
          // Chaining value in one Int32Array(8), updated in place by the shared sha256Compress().
          __publicField(this, "S");
          const S = new Int32Array(8);
          S.set(IV);
          this.S = S;
        }
        get() {
          return this.S;
        }
        _cloneInto(to) {
          (to || (to = new this.constructor())).S.set(this.S);
          return this._cloneIntoMeta(to);
        }
        process(view, offset) {
          for (let i = 0; i < 16; i++, offset += 4)
            SHA256_W[i] = view.getInt32(offset, false);
          sha256Compress(this.S, SHA256_W);
        }
        roundClean() {
          for (let i = 0; i < 16; i++)
            SHA256_W[i] = 0;
        }
        destroy() {
          this.destroyed = true;
          this.buffer.fill(0);
          for (let i = 0; i < 8; i++)
            this.S[i] = 0;
        }
      };
      _SHA256 = class extends SHA2_32B {
        constructor() {
          super(32, SHA256_IV);
        }
      };
      sha256 = /* @__PURE__ */ sha256Wrap(
        /* @__PURE__ */ _createHasher(() => new _SHA256(), /* @__PURE__ */ oidNist(1)),
        SHA256_IV
      );
    }
  });

  // node_modules/@noble/curves/utils.js
  function aarray(item, title, inner = () => {
  }) {
    if (!Array.isArray(item))
      throw new TypeError(`"${title}" expected array, got type=${typeof item}`);
    for (let i = 0; i < item.length; i++)
      inner(item[i], `${title}[${i}]`);
    return item;
  }
  function astring(value, title = "") {
    if (typeof value !== "string") {
      const prefix = title && `"${title}" `;
      throw new TypeError(prefix + "expected string, got type=" + typeof value);
    }
    return value;
  }
  function aobject(value, title = "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value) || Object.prototype.toString.call(value) !== "[object Object]")
      throw new TypeError(title === "object" ? "expected valid options object" : `"${title}" expected object, got type=${typeof value}`);
    return value;
  }
  function _getOwnOption(options, key) {
    const o = options;
    if (hasOwn(o, key))
      return options[key];
    if (!(key in o))
      return void 0;
    for (let p = Object.getPrototypeOf(o); p !== null; p = Object.getPrototypeOf(p)) {
      if (!hasOwn(p, key))
        continue;
      if (p === Object.prototype)
        return void 0;
      throw new TypeError(`param "${String(key)}" is invalid: expected own property`);
    }
    return void 0;
  }
  function afunction(value, title) {
    if (typeof value !== "function")
      throw new TypeError(`"${title}" is invalid: expected function, got ${typeof value}`);
    return value;
  }
  function abool2(value, title = "") {
    if (typeof value !== "boolean")
      throw new TypeError(atitle2(title) + "expected boolean, got type=" + typeof value);
    return value;
  }
  function abignumber(n) {
    if (typeof n === "bigint") {
      if (!isPosBig(n))
        throw new RangeError("positive bigint expected, got " + n);
    } else
      anumber2(n);
    return n;
  }
  function asafenumber(value, title = "") {
    if (typeof value !== "number") {
      const prefix = title && `"${title}" `;
      throw new TypeError(prefix + "expected number, got type=" + typeof value);
    }
    if (!Number.isSafeInteger(value)) {
      const prefix = title && `"${title}" `;
      throw new RangeError(prefix + "expected safe integer, got " + value);
    }
  }
  function numberToHexUnpadded(num) {
    const hex = abignumber(num).toString(16);
    return hex.length & 1 ? "0" + hex : hex;
  }
  function hexToNumber(hex) {
    if (typeof hex !== "string")
      throw new TypeError("hex string expected, got " + typeof hex);
    return hex === "" ? _0n : BigInt("0x" + hex);
  }
  function bytesToNumberBE(bytes) {
    return hexToNumber(bytesToHex(bytes));
  }
  function bytesToNumberLE(bytes) {
    return hexToNumber(bytesToHex(copyBytes(abytes(bytes)).reverse()));
  }
  function numberToBytesBE(n, len) {
    anumber(len);
    if (len === 0)
      throw new Error("zero output length is invalid");
    n = abignumber(n);
    const expectedLen = len * 2;
    const hex = n.toString(16);
    if (hex.length > expectedLen)
      throw new RangeError("number is too large");
    return hexToBytes(hex.padStart(expectedLen, "0"));
  }
  function numberToBytesLE(n, len) {
    return numberToBytesBE(n, len).reverse();
  }
  function copyBytes(bytes) {
    return Uint8Array.from(abytes2(bytes));
  }
  function isPosBig(n) {
    return typeof n === "bigint" && _0n <= n;
  }
  function inRange(n, min, max) {
    return isPosBig(n) && isPosBig(min) && isPosBig(max) && min <= n && n < max;
  }
  function aInRange(title, n, min, max) {
    if (!inRange(n, min, max))
      throw new RangeError("expected valid " + title + ": " + min + " <= n < " + max + ", got " + n);
  }
  function bitLen(n) {
    if (n < _0n)
      throw new Error("expected non-negative bigint, got " + n);
    return n === _0n ? 0 : n.toString(2).length;
  }
  function createHmacDrbg(hashLen, qByteLen, hmacFn) {
    anumber(hashLen, "hashLen");
    anumber(qByteLen, "qByteLen");
    if (typeof hmacFn !== "function")
      throw new TypeError("hmacFn must be a function");
    const u8n = (len) => new Uint8Array(len);
    const NULL = Uint8Array.of();
    const byte0 = Uint8Array.of(0);
    const byte1 = Uint8Array.of(1);
    const _maxDrbgIters = 1e3;
    let v = u8n(hashLen);
    let k = u8n(hashLen);
    let i = 0;
    const reset = () => {
      v.fill(1);
      k.fill(0);
      i = 0;
    };
    const h = (...msgs) => hmacFn(k, concatBytes2(v, ...msgs));
    const reseed = (seed = NULL) => {
      k = h(byte0, seed);
      v = h();
      if (seed.length === 0)
        return;
      k = h(byte1, seed);
      v = h();
    };
    const gen = () => {
      if (i++ >= _maxDrbgIters)
        throw new Error("drbg: tried max amount of iterations");
      let len = 0;
      const out = [];
      while (len < qByteLen) {
        v = h();
        const sl = v.slice();
        out.push(sl);
        len += v.length;
      }
      return concatBytes2(...out);
    };
    const genUntil = (seed, pred) => {
      reset();
      reseed(seed);
      let res = void 0;
      while ((res = pred(gen())) === void 0)
        reseed();
      reset();
      return res;
    };
    return genUntil;
  }
  function validateObject(object, fields = {}, optFields = {}, title = "object") {
    aobject(object, title);
    aobject(fields, "fields");
    aobject(optFields, "optFields");
    function checkField(fieldName, expectedType, isOpt) {
      const label = title === "object" ? `param "${String(fieldName)}"` : `"${title}.${String(fieldName)}"`;
      let val;
      if (!isOpt && expectedType === "function") {
        val = object[fieldName];
      } else {
        try {
          val = _getOwnOption(object, fieldName);
        } catch (e) {
          throw new TypeError(`${label} is invalid: expected own property`);
        }
      }
      if (isOpt && val === void 0)
        return;
      const current = typeof val;
      if (current !== expectedType || val === null)
        throw new TypeError(`${label} is invalid: expected ${expectedType}, got ${current}`);
    }
    const iter = (f, isOpt) => Object.entries(f).forEach(([k, v]) => checkField(k, v, isOpt));
    iter(fields, false);
    iter(optFields, true);
  }
  var abytes2, anumber2, hasOwn, bytesToHex2, concatBytes2, hexToBytes2, isBytes2, randomBytes2, _0n, _1n, atitle2, bitMask;
  var init_utils2 = __esm({
    "node_modules/@noble/curves/utils.js"() {
      init_utils();
      abytes2 = (value, length, title) => abytes(value, length, title);
      anumber2 = anumber;
      hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
      bytesToHex2 = bytesToHex;
      concatBytes2 = (...arrays) => concatBytes(...arrays);
      hexToBytes2 = (hex) => hexToBytes(hex);
      isBytes2 = isBytes;
      randomBytes2 = (bytesLength) => randomBytes(bytesLength);
      _0n = /* @__PURE__ */ BigInt(0);
      _1n = /* @__PURE__ */ BigInt(1);
      atitle2 = (title) => title ? `"${title}" ` : "";
      bitMask = (n) => {
        anumber2(n, "n");
        return (_1n << BigInt(n)) - _1n;
      };
    }
  });

  // node_modules/@noble/curves/abstract/modular.js
  function mod(a, b) {
    if (b <= _0n2)
      throw new Error("mod: expected positive modulus, got " + b);
    const result = a % b;
    return result >= _0n2 ? result : b + result;
  }
  function pow(num, power, modulo) {
    if (modulo <= _1n2)
      throw new Error("pow: expected modulus > 1, got " + modulo);
    if (typeof power !== "bigint")
      throw new TypeError("invalid exponent: expected bigint, got " + typeof power);
    if (power < _0n2)
      throw new Error("invalid exponent, negatives unsupported");
    if (power === _0n2)
      return _1n2;
    if (power === _1n2)
      return num;
    let d = num % modulo;
    if (d < _0n2)
      d += modulo;
    if (power < POW_WINDOWED_MIN) {
      let p2 = _1n2;
      while (power > _0n2) {
        if (power & _1n2)
          p2 = p2 * d % modulo;
        d = d * d % modulo;
        power >>= _1n2;
      }
      return p2;
    }
    const digits = [];
    while (power > _0n2) {
      digits.push(Number(power & _15n));
      power >>= _4n;
    }
    const table = new Array(16);
    table[0] = _1n2;
    table[1] = d;
    for (let i = 2; i < 16; i++)
      table[i] = table[i - 1] * d % modulo;
    let p = table[digits[digits.length - 1]];
    for (let w = digits.length - 2; w >= 0; w--) {
      p = p * p % modulo;
      p = p * p % modulo;
      p = p * p % modulo;
      p = p * p % modulo;
      const digit = digits[w];
      if (digit !== 0)
        p = p * table[digit] % modulo;
    }
    return p;
  }
  function invert(number, modulo) {
    if (number === _0n2)
      throw new Error("invert: expected non-zero number");
    if (modulo <= _1n2)
      throw new Error("invert: expected modulus > 1, got " + modulo);
    let a = mod(number, modulo);
    let b = modulo;
    let x = _0n2, u = _1n2;
    while (a !== _0n2) {
      const q = b / a;
      const r = b - a * q;
      const m = x - u * q;
      b = a, a = r, x = u, u = m;
    }
    const gcd = b;
    if (gcd !== _1n2)
      throw new Error("invert: does not exist");
    return mod(x, modulo);
  }
  function invertCt(a, prime) {
    if (prime <= _1n2)
      throw new Error("invertCt: expected prime modulus > 1, got " + prime);
    const an = mod(a, prime);
    if (an === _0n2)
      throw new Error("invertCt: expected non-zero number");
    const inverse = pow(an, prime - _2n, prime);
    if (mod(an * inverse, prime) !== _1n2)
      throw new Error("invertCt: does not exist");
    return inverse;
  }
  function assertIsSquare(Fp, root, n) {
    const F = Fp;
    if (!F.eql(F.sqr(root), n))
      throw new Error("Cannot find square root");
  }
  function aoddModulus(order, fnName) {
    if ((order & _1n2) === _0n2)
      throw new Error(fnName + ": expected odd modulus, got " + order);
  }
  function sqrt3mod4(Fp, n) {
    const F = Fp;
    const p1div4 = (F.ORDER + _1n2) / _4n;
    const root = F.pow(n, p1div4);
    assertIsSquare(F, root, n);
    return root;
  }
  function sqrt5mod8(Fp, n) {
    const F = Fp;
    const p5div8 = (F.ORDER - _5n) / _8n;
    const n2 = F.mul(n, _2n);
    const v = F.pow(n2, p5div8);
    const nv = F.mul(n, v);
    const i = F.mul(F.mul(nv, _2n), v);
    const root = F.mul(nv, F.sub(i, F.ONE));
    assertIsSquare(F, root, n);
    return root;
  }
  function sqrt9mod16(P) {
    const Fp_ = Field(P);
    const tn = tonelliShanks(P);
    const c1 = tn(Fp_, Fp_.neg(Fp_.ONE));
    const c2 = tn(Fp_, c1);
    const c3 = tn(Fp_, Fp_.neg(c1));
    const c4 = (P + _7n) / _16n;
    return (Fp, n) => {
      const F = Fp;
      let tv1 = F.pow(n, c4);
      let tv2 = F.mul(tv1, c1);
      const tv3 = F.mul(tv1, c2);
      const tv4 = F.mul(tv1, c3);
      const e1 = F.eql(F.sqr(tv2), n);
      const e2 = F.eql(F.sqr(tv3), n);
      tv1 = F.cmov(tv1, tv2, e1);
      tv2 = F.cmov(tv4, tv3, e2);
      const e3 = F.eql(F.sqr(tv2), n);
      const root = F.cmov(tv1, tv2, e3);
      assertIsSquare(F, root, n);
      return root;
    };
  }
  function tonelliShanks(P) {
    if (P < _3n)
      throw new Error("sqrt is not defined for small field");
    aoddModulus(P, "tonelliShanks");
    let Q = P - _1n2;
    let S = 0;
    while (Q % _2n === _0n2) {
      Q /= _2n;
      S++;
    }
    let Z = _2n;
    const _Fp = Field(P);
    while (FpLegendre(_Fp, Z) === 1) {
      if (Z++ > 1e3)
        throw new Error("Cannot find square root: probably non-prime P");
    }
    if (S === 1)
      return sqrt3mod4;
    let cc = _Fp.pow(Z, Q);
    const Q1div2 = (Q + _1n2) / _2n;
    return function tonelliSlow(Fp, n) {
      const F = Fp;
      if (F.is0(n))
        return n;
      if (FpLegendre(F, n) !== 1)
        throw new Error("Cannot find square root");
      let M = S;
      let c = F.mul(F.ONE, cc);
      let t2 = F.pow(n, Q);
      let R = F.pow(n, Q1div2);
      while (!F.eql(t2, F.ONE)) {
        if (F.is0(t2))
          throw new Error("Cannot find square root: probably non-prime P");
        let i = 1;
        let t_tmp = F.sqr(t2);
        while (!F.eql(t_tmp, F.ONE)) {
          i++;
          t_tmp = F.sqr(t_tmp);
          if (i === M)
            throw new Error("Cannot find square root");
        }
        const exponent = _1n2 << BigInt(M - i - 1);
        const b = F.pow(c, exponent);
        M = i;
        c = F.sqr(b);
        t2 = F.mul(t2, c);
        R = F.mul(R, b);
      }
      return R;
    };
  }
  function FpSqrt(P) {
    aoddModulus(P, "Fp.sqrt");
    if (P % _4n === _3n)
      return sqrt3mod4;
    if (P % _8n === _5n)
      return sqrt5mod8;
    if (P % _16n === _9n)
      return sqrt9mod16(P);
    return tonelliShanks(P);
  }
  function validateField(field) {
    aobject(field, "field");
    if (typeof field.ORDER !== "bigint")
      throw new TypeError('param "ORDER" is invalid: expected bigint, got ' + typeof field.ORDER);
    asafenumber(field.BYTES, "BYTES");
    asafenumber(field.BITS, "BITS");
    for (const name of FIELD_FIELDS)
      afunction(field[name], "field." + name);
    if (field.BYTES < 1 || field.BITS < 1)
      throw new Error("invalid field: expected BYTES/BITS > 0");
    if (field.ORDER <= _1n2)
      throw new Error("invalid field: expected ORDER > 1, got " + field.ORDER);
    return field;
  }
  function FpInvertBatch(Fp, nums, passZero = false) {
    validateField(Fp);
    aarray(nums, "nums");
    abool2(passZero, "passZero");
    const F = Fp;
    const inverted = new Array(nums.length).fill(passZero ? F.ZERO : void 0);
    const multipliedAcc = nums.reduce((acc2, num, i) => {
      if (F.is0(num))
        return acc2;
      inverted[i] = acc2;
      return F.mul(acc2, num);
    }, F.ONE);
    const invertedAcc = F.inv(multipliedAcc);
    nums.reduceRight((acc2, num, i) => {
      if (F.is0(num))
        return acc2;
      inverted[i] = F.mul(acc2, inverted[i]);
      return F.mul(acc2, num);
    }, invertedAcc);
    return inverted;
  }
  function FpLegendre(Fp, n) {
    validateField(Fp);
    const F = Fp;
    aoddModulus(F.ORDER, "FpLegendre");
    const p1mod2 = (F.ORDER - _1n2) / _2n;
    const powered = F.pow(n, p1mod2);
    const yes = F.eql(powered, F.ONE);
    const zero = F.eql(powered, F.ZERO);
    const no = F.eql(powered, F.neg(F.ONE));
    if (!yes && !zero && !no)
      throw new Error("invalid Legendre symbol result");
    return yes ? 1 : zero ? 0 : -1;
  }
  function nLength(n, nBitLength) {
    if (nBitLength !== void 0)
      anumber2(nBitLength);
    if (n <= _0n2)
      throw new Error("invalid n length: expected positive n, got " + n);
    if (nBitLength !== void 0 && nBitLength < 1)
      throw new Error("invalid n length: expected positive bit length, got " + nBitLength);
    const bits = bitLen(n);
    if (nBitLength !== void 0 && nBitLength < bits)
      throw new Error(`invalid n length: expected nBitLength (${nBitLength}) >= bitLen(n) (${bits})`);
    const _nBitLength = nBitLength !== void 0 ? nBitLength : bits;
    const nByteLength = Math.ceil(_nBitLength / 8);
    return { nBitLength: _nBitLength, nByteLength };
  }
  function Field(ORDER, opts = {}) {
    Object.freeze(_Field.prototype);
    return new _Field(ORDER, opts);
  }
  function getFieldBytesLength(fieldOrder) {
    if (typeof fieldOrder !== "bigint")
      throw new Error("field order must be bigint");
    if (fieldOrder <= _1n2)
      throw new Error("field order must be greater than 1");
    const bitLength = bitLen(fieldOrder - _1n2);
    return Math.ceil(bitLength / 8);
  }
  function getMinHashLength(fieldOrder) {
    const length = getFieldBytesLength(fieldOrder);
    return length + Math.ceil(length / 2);
  }
  function mapHashToField(key, fieldOrder, isLE = false) {
    abytes2(key);
    abool2(isLE, "isLE");
    const len = key.length;
    const fieldLen = getFieldBytesLength(fieldOrder);
    const minLen = Math.max(getMinHashLength(fieldOrder), 16);
    if (len < minLen || len > 1024)
      throw new Error("expected " + minLen + "-1024 bytes of input, got " + len);
    const num = isLE ? bytesToNumberLE(key) : bytesToNumberBE(key);
    const reduced = mod(num, fieldOrder - _1n2) + _1n2;
    return isLE ? numberToBytesLE(reduced, fieldLen) : numberToBytesBE(reduced, fieldLen);
  }
  var _0n2, _1n2, _2n, _3n, _4n, _5n, _7n, _8n, _9n, _15n, _16n, POW_WINDOWED_MIN, FIELD_FIELDS, FIELD_SQRT, _Field;
  var init_modular = __esm({
    "node_modules/@noble/curves/abstract/modular.js"() {
      init_utils2();
      _0n2 = /* @__PURE__ */ BigInt(0);
      _1n2 = /* @__PURE__ */ BigInt(1);
      _2n = /* @__PURE__ */ BigInt(2);
      _3n = /* @__PURE__ */ BigInt(3);
      _4n = /* @__PURE__ */ BigInt(4);
      _5n = /* @__PURE__ */ BigInt(5);
      _7n = /* @__PURE__ */ BigInt(7);
      _8n = /* @__PURE__ */ BigInt(8);
      _9n = /* @__PURE__ */ BigInt(9);
      _15n = /* @__PURE__ */ BigInt(15);
      _16n = /* @__PURE__ */ BigInt(16);
      POW_WINDOWED_MIN = /* @__PURE__ */ BigInt("0x10000000000000000");
      FIELD_FIELDS = [
        "create",
        "isValid",
        "is0",
        "neg",
        "inv",
        "sqrt",
        "sqr",
        "eql",
        "add",
        "sub",
        "mul",
        "pow",
        "div",
        "addN",
        "subN",
        "mulN",
        "sqrN"
      ];
      FIELD_SQRT = /* @__PURE__ */ new WeakMap();
      _Field = class {
        constructor(ORDER, opts = {}) {
          __publicField(this, "ORDER");
          __publicField(this, "BITS");
          __publicField(this, "BYTES");
          __publicField(this, "isLE");
          __publicField(this, "ZERO", _0n2);
          __publicField(this, "ONE", _1n2);
          __publicField(this, "_lengths");
          __publicField(this, "_mod");
          if (ORDER <= _1n2)
            throw new Error("invalid field: expected ORDER > 1, got " + ORDER);
          let _nbitLength = void 0;
          this.isLE = false;
          validateObject(opts, {}, {
            BITS: "number",
            sqrt: "function",
            isLE: "boolean",
            allowedLengths: "object",
            modFromBytes: "boolean"
          });
          const BITS = _getOwnOption(opts, "BITS");
          const sqrt = _getOwnOption(opts, "sqrt");
          const isLE = _getOwnOption(opts, "isLE");
          const allowedLengths = _getOwnOption(opts, "allowedLengths");
          const modFromBytes = _getOwnOption(opts, "modFromBytes");
          if (typeof BITS === "number")
            _nbitLength = BITS;
          if (typeof sqrt === "function")
            Object.defineProperty(this, "sqrt", { value: sqrt, enumerable: true });
          if (typeof isLE === "boolean")
            this.isLE = isLE;
          if (allowedLengths)
            this._lengths = Object.freeze(allowedLengths.slice());
          if (typeof modFromBytes === "boolean")
            this._mod = modFromBytes;
          const { nBitLength, nByteLength } = nLength(ORDER, _nbitLength);
          if (nByteLength > 2048)
            throw new Error("invalid field: expected ORDER of <= 2048 bytes");
          this.ORDER = ORDER;
          this.BITS = nBitLength;
          this.BYTES = nByteLength;
          Object.freeze(this);
        }
        create(num) {
          return mod(num, this.ORDER);
        }
        isValid(num) {
          if (typeof num !== "bigint")
            throw new TypeError("invalid field element: expected bigint, got " + typeof num);
          return _0n2 <= num && num < this.ORDER;
        }
        is0(num) {
          return num === _0n2;
        }
        // is valid and invertible
        isValidNot0(num) {
          return !this.is0(num) && this.isValid(num);
        }
        isOdd(num) {
          return (num & _1n2) === _1n2;
        }
        neg(num) {
          return mod(-num, this.ORDER);
        }
        eql(lhs, rhs) {
          return lhs === rhs;
        }
        sqr(num) {
          return mod(num * num, this.ORDER);
        }
        add(lhs, rhs) {
          return mod(lhs + rhs, this.ORDER);
        }
        sub(lhs, rhs) {
          return mod(lhs - rhs, this.ORDER);
        }
        mul(lhs, rhs) {
          return mod(lhs * rhs, this.ORDER);
        }
        pow(num, power) {
          return pow(num, power, this.ORDER);
        }
        div(lhs, rhs) {
          return mod(lhs * invert(rhs, this.ORDER), this.ORDER);
        }
        // Same as above, but doesn't normalize
        sqrN(num) {
          return num * num;
        }
        addN(lhs, rhs) {
          return lhs + rhs;
        }
        subN(lhs, rhs) {
          return lhs - rhs;
        }
        mulN(lhs, rhs) {
          return lhs * rhs;
        }
        inv(num) {
          return invert(num, this.ORDER);
        }
        sqrt(num) {
          let sqrt = FIELD_SQRT.get(this);
          if (!sqrt)
            FIELD_SQRT.set(this, sqrt = FpSqrt(this.ORDER));
          return sqrt(this, num);
        }
        toBytes(num) {
          return this.isLE ? numberToBytesLE(num, this.BYTES) : numberToBytesBE(num, this.BYTES);
        }
        fromBytes(bytes, skipValidation = false) {
          abytes2(bytes);
          abool2(skipValidation, "skipValidation");
          const { _lengths: allowedLengths, BYTES, isLE, ORDER, _mod: modFromBytes } = this;
          if (allowedLengths) {
            if (bytes.length < 1 || !allowedLengths.includes(bytes.length) || bytes.length > BYTES) {
              throw new Error("Field.fromBytes: expected " + allowedLengths + " bytes, got " + bytes.length);
            }
            const padded = new Uint8Array(BYTES);
            padded.set(bytes, isLE ? 0 : padded.length - bytes.length);
            bytes = padded;
          }
          if (bytes.length !== BYTES)
            throw new Error("Field.fromBytes: expected " + BYTES + " bytes, got " + bytes.length);
          let scalar = isLE ? bytesToNumberLE(bytes) : bytesToNumberBE(bytes);
          if (modFromBytes)
            scalar = mod(scalar, ORDER);
          if (!skipValidation) {
            if (!this.isValid(scalar))
              throw new Error("invalid field element: outside of range 0..ORDER");
          }
          return scalar;
        }
        // TODO: we don't need it here, move out to separate fn
        invertBatch(lst) {
          return FpInvertBatch(this, lst, true);
        }
        // We can't move this out because Fp6, Fp12 implement it
        // and it's unclear what to return in there.
        cmov(a, b, condition) {
          abool2(condition, "condition");
          return condition ? b : a;
        }
      };
    }
  });

  // node_modules/@noble/curves/abstract/curve.js
  function validatePointCons(Point) {
    const pc = Point;
    if (typeof pc !== "function")
      throw new TypeError('"Point" expected constructor, got type=' + typeof Point);
    afunction(pc.fromAffine, "Point.fromAffine");
    afunction(pc.fromBytes, "Point.fromBytes");
    afunction(pc.fromHex, "Point.fromHex");
    aobject(pc.BASE, "Point.BASE");
    aobject(pc.ZERO, "Point.ZERO");
    validateField(pc.Fp);
    validateField(pc.Fn);
  }
  function normalizeZ(c, points) {
    validatePointCons(c);
    validateMSMPoints(points, c);
    const invertedZs = FpInvertBatch(c.Fp, points.map((p) => p.Z));
    return points.map((p, i) => c.fromAffine(p.toAffine(invertedZs[i])));
  }
  function validateW(W, bits, min = 1) {
    anumber2(W, "windowSize");
    if (W < min || W > bits)
      throw new RangeError("invalid window size, expected [" + min + ".." + bits + "], got W=" + W);
  }
  function validateTableBytes(numPoints, fpBytes) {
    const bytes = numPoints * (4 * fpBytes + 128);
    if (bytes > TABLE_BYTES_MAX)
      throw new RangeError("invalid window size: table would need ~" + Math.ceil(bytes / 2 ** 20) + " MiB, max " + TABLE_BYTES_MAX / 2 ** 20 + " MiB");
  }
  function probeRandomBytes(randomBytes3, length) {
    if (randomBytes3 === void 0)
      return void 0;
    afunction(randomBytes3, "randomBytes");
    try {
      const probe = randomBytes3(length);
      if (!isBytes2(probe) || probe.length !== length)
        return void 0;
    } catch (e) {
      return void 0;
    }
    return randomBytes3;
  }
  function validateMSMPoints(points, c) {
    aarray(points, "points");
    points.forEach((p, i) => {
      if (!(p instanceof c))
        throw new Error("invalid point at index " + i);
    });
  }
  function validateMSMScalars(scalars, field, maxScalar) {
    if (!Array.isArray(scalars))
      throw new Error("array of scalars expected");
    scalars.forEach((s, i) => {
      const ok = maxScalar === void 0 ? field.isValid(s) : isPosBig(s) && s < maxScalar;
      if (!ok)
        throw new Error("invalid scalar at index " + i);
    });
  }
  function getWindowSize(P) {
    return pointWindowSizes.get(P) || 1;
  }
  function oddMultiples(p, size) {
    const dbl = p.double();
    const t2 = [p];
    for (let j = 1; j < size; j++)
      t2.push(t2[j - 1].add(dbl));
    return t2;
  }
  function wnafDigits(n, W) {
    const size = 2 ** W;
    const half = size / 2;
    const mask = BigInt(size - 1);
    const d = [];
    while (n > _0n3) {
      let w = 0;
      if (n & _1n3) {
        w = Number(n & mask);
        if (w >= half)
          w -= size;
        n -= BigInt(w);
      }
      d.push(w);
      n >>= _1n3;
    }
    return d;
  }
  function signedWindowDigits(n, W, windows) {
    const size = 2 ** W;
    const half = size / 2;
    const mask = BigInt(size - 1);
    const shiftBy = BigInt(W);
    const d = [];
    for (let w = 0; w < windows; w++) {
      let v = Number(n & mask);
      n >>= shiftBy;
      if (v > half) {
        v -= size;
        n += _1n3;
      }
      d.push(v);
    }
    if (n !== _0n3)
      throw new Error("invalid wnaf");
    return d;
  }
  function wnafWalk(zero, tables, digits) {
    let max = 0;
    for (const d of digits)
      max = Math.max(max, d.length);
    let acc2 = zero;
    for (let bit = max - 1; bit >= 0; bit--) {
      if (bit !== max - 1)
        acc2 = acc2.double();
      for (let i = 0; i < digits.length; i++) {
        const w = digits[i][bit];
        if (w) {
          const item = tables[i][Math.abs(w) - 1 >> 1];
          acc2 = acc2.add(w < 0 ? item.negate() : item);
        }
      }
    }
    return acc2;
  }
  function mulAddUnsafe(c, points, scalars, allowOversized = false) {
    validatePointCons(c);
    validateMSMPoints(points, c);
    abool2(allowOversized, "allowOversized");
    validateMSMScalars(scalars, c.Fn, allowOversized ? c.Fn.ORDER ** _4n2 : void 0);
    if (points.length !== scalars.length)
      throw new Error("arrays of points and scalars must have equal length");
    const tables = points.map((p) => oddMultiples(p, 4));
    const digits = scalars.map((n) => wnafDigits(n, 4));
    return wnafWalk(c.ZERO, tables, digits);
  }
  function createField(order, field, isLE) {
    if (field) {
      if (field.ORDER !== order)
        throw new Error("Field.ORDER must match order: Fp == p, Fn == n");
      validateField(field);
      return field;
    } else {
      return Field(order, { isLE });
    }
  }
  function createCurveFields(type, CURVE, curveOpts = {}, FpFnLE) {
    if (type !== "weierstrass" && type !== "edwards")
      throw new Error('expected curve type "weierstrass" or "edwards"');
    if (FpFnLE === void 0)
      FpFnLE = type === "edwards";
    if (!CURVE || typeof CURVE !== "object")
      throw new Error(`expected valid ${type} CURVE object`);
    validateObject(curveOpts);
    const _b = type === "weierstrass" ? "b" : "d";
    const own = {};
    for (const p of ["p", "n", "h", "Gx", "Gy", "a", _b]) {
      const val = _getOwnOption(CURVE, p);
      if (val !== void 0)
        own[p] = val;
    }
    for (const p of ["p", "n", "h"]) {
      const val = own[p];
      if (!(isPosBig(val) && val !== _0n3))
        throw new Error(`CURVE.${p} must be positive bigint`);
    }
    const Fp = createField(own.p, _getOwnOption(curveOpts, "Fp"), FpFnLE);
    const Fn = createField(own.n, _getOwnOption(curveOpts, "Fn"), FpFnLE);
    for (const p of ["Gx", "Gy", "a", _b]) {
      if (!Fp.isValid(own[p]))
        throw new Error(`CURVE.${p} must be valid field element of CURVE.Fp`);
    }
    CURVE = Object.freeze(__spreadValues(__spreadValues({}, CURVE), own));
    return { CURVE, Fp, Fn };
  }
  function createKeygen(randomSecretKey, getPublicKey) {
    return function keygen(seed) {
      const secretKey = randomSecretKey(seed);
      return { secretKey, publicKey: getPublicKey(secretKey) };
    };
  }
  var _0n3, _1n3, _4n2, BLIND_BYTES, BLIND_BITS, FW_WINDOW, TABLE_BYTES_MAX, pointWindowSizes, ScalarMultiplier;
  var init_curve = __esm({
    "node_modules/@noble/curves/abstract/curve.js"() {
      init_utils2();
      init_modular();
      _0n3 = /* @__PURE__ */ BigInt(0);
      _1n3 = /* @__PURE__ */ BigInt(1);
      _4n2 = /* @__PURE__ */ BigInt(4);
      BLIND_BYTES = 16;
      BLIND_BITS = 128;
      FW_WINDOW = 5;
      TABLE_BYTES_MAX = /* @__PURE__ */ (() => 2 ** 31)();
      pointWindowSizes = /* @__PURE__ */ new WeakMap();
      ScalarMultiplier = class {
        // Parametrized with a given Point class (not individual point)
        constructor(Point, randomBytes3) {
          __publicField(this, "Point");
          __publicField(this, "BASE");
          __publicField(this, "ZERO");
          __publicField(this, "randomBytes");
          __publicField(this, "wnafPrecomputes", /* @__PURE__ */ new WeakMap());
          __publicField(this, "baseCanBeBlinded");
          __publicField(this, "bits");
          validatePointCons(Point);
          this.randomBytes = probeRandomBytes(randomBytes3, BLIND_BYTES);
          this.Point = Point;
          this.BASE = Point.BASE;
          this.ZERO = Point.ZERO;
          this.bits = Point.Fn.BITS;
        }
        /**
         * Creates a signed fixed-window wNAF precomputation table: for every window w, the
         * multiples `[1..2^(W−1)]⋅2^(w⋅W)⋅P`, flattened. All doublings are baked into the table,
         * so cached multiplication is additions-only. `windows = ceil(bits/W) + 1`: the extra
         * window absorbs the final carry of signed-digit recoding.
         * For a 256-bit curve and W=6, the table is 44⋅32 = 1408 points.
         * @param point - Point instance
         * @param W - window size
         * @param bits - scalar bitlength the table must cover
         */
        buildWnafTable(point, W, bits) {
          const windows = Math.ceil(bits / W) + 1;
          const half = 2 ** (W - 1);
          const comp = [];
          let base = point;
          for (let w = 0; w < windows; w++) {
            let acc2 = base;
            for (let i = 0; i < half; i++) {
              comp.push(acc2);
              acc2 = acc2.add(base);
            }
            base = comp[comp.length - 1].double();
          }
          return { W, bits, windows, comp };
        }
        /**
         * Implements ec multiplication using precomputed signed fixed-window wNAF tables.
         * Constant-time: fixed window count with one table addition per window — zero digits feed
         * the fake accumulator — and no doublings; the lookup scans the whole window slice.
         * Scalar bounds are validated by the public entry points ({@link ScalarMultiplier.mulCT},
         * {@link ScalarMultiplier.mulCTBlinded}, {@link ScalarMultiplier.mulUnsafe});
         * signedWindowDigits throws if `n` exceeds the table.
         * @returns real and fake (for const-time) points
         */
        wnafCachedCT(precomputes, n) {
          const { W, windows, comp } = precomputes;
          const half = 2 ** (W - 1);
          const digits = signedWindowDigits(n, W, windows);
          let p = this.ZERO;
          let f = this.BASE;
          for (let w = 0; w < windows; w++) {
            const digit = digits[w];
            const start = w * half;
            const idx = Math.abs(digit) - 1;
            let sel = comp[start];
            for (let i = 1; i < half; i++)
              sel = i === idx ? comp[start + i] : sel;
            const neg = sel.negate();
            if (digit === 0)
              f = f.add(comp[start]);
            else
              p = p.add(digit < 0 ? neg : sel);
          }
          return { p, f };
        }
        // Cache key is point identity plus (W, bits); at most two entries exist per point (public-width
        // `Fn.BITS` and blinded `Fn.BITS + BLIND_BITS`). Callers must not reuse the same point with
        // incompatible `transform(...)` layouts and expect a separate cache entry.
        getWnafPrecomputes(W, point, bits, transform) {
          let entries = this.wnafPrecomputes.get(point);
          let comp = entries == null ? void 0 : entries.find((entry) => entry.W === W && entry.bits === bits);
          if (!comp) {
            comp = this.buildWnafTable(point, W, bits);
            if (typeof transform === "function")
              comp = __spreadProps(__spreadValues({}, comp), { comp: transform(comp.comp) });
            if (!entries) {
              entries = [];
              this.wnafPrecomputes.set(point, entries);
            }
            entries.push(comp);
          }
          return comp;
        }
        assertPoint(point) {
          if (!(point instanceof this.Point))
            throw new TypeError('"point" expected Point instance, got type=' + typeof point);
        }
        // Shared prologue of the constant-time entry points. Rejects scalar 0: in key/signature-style
        // callers a zero scalar means broken upstream plumbing, and concrete Points already reject it.
        // Uses inRange instead of Fn.isValidNot0: validateField() only certifies the arithmetic subset.
        validateMulInput(point, scalar) {
          this.assertPoint(point);
          if (!inRange(scalar, _1n3, this.Point.Fn.ORDER))
            throw new Error("invalid scalar");
        }
        // Constant-time dispatch shared by mulCT / mulCTBlinded. Un-precomputed points (W===1, e.g.
        // ECDH peer keys) skip building a throwaway cached table in favor of a small fixed-window
        // multiply. `n` must be < 2^bits.
        runCT(point, n, bits, transform) {
          const W = getWindowSize(point);
          if (W === 1)
            return this.fixedWindowCT(point, n, bits);
          return this.wnafCachedCT(this.getWnafPrecomputes(W, point, bits, transform), n);
        }
        mulCT(point, scalar, transform) {
          this.validateMulInput(point, scalar);
          return this.runCT(point, scalar, this.bits, transform);
        }
        mulCTBlinded(point, scalar, transform) {
          this.validateMulInput(point, scalar);
          if (this.randomBytes === void 0)
            throw new Error("randomBytes is required for scalar blinding");
          const bits = this.Point.Fn.BITS + BLIND_BITS;
          const blind = this.randomBytes(BLIND_BYTES);
          if (!isBytes2(blind) || blind.length !== BLIND_BYTES)
            throw new Error("randomBytes returned invalid byte array");
          blind[0] = blind[0] & 63 | 128;
          const n = scalar + bytesToNumberBE(blind) * this.Point.Fn.ORDER;
          return this.runCT(point, n, bits, transform);
        }
        /**
         * Constant-time multiplication `n*point` for an un-precomputed point, via a small fixed window.
         * A cached wNAF table only pays off when reused; a flat 2^FW_WINDOW table (`size-1` adds) is
         * far cheaper to build for a single use. The point-operation sequence is independent of `n`:
         * build the table, then per window exactly FW_WINDOW doublings, a data-oblivious scan over
         * every table entry, and one addition (adds the identity when the window digit is 0 — never
         * skipped).
         *
         * `n` must be `< 2^bits`. Assumes complete addition (adding the identity costs the same as any
         * add), which holds for the Weierstrass/Edwards point types used here. The table is left in
         * projective form (no normalizeZ): normalizing this small a table costs more than the
         * mixed-add savings it would buy for a single multiply.
         * @returns real point `p`; `f` duplicates it only to match {@link wnafCachedCT}'s return shape
         * (this path needs no fake accumulator — its op-count is already scalar-independent).
         */
        fixedWindowCT(point, n, bits) {
          const W = FW_WINDOW;
          const size = 1 << W;
          const mask = bitMask(W);
          const table = new Array(size);
          table[0] = this.ZERO;
          for (let i = 1; i < size; i++)
            table[i] = table[i - 1].add(point);
          const windows = Math.ceil(bits / W);
          let acc2 = this.ZERO;
          for (let window = windows - 1; window >= 0; window--) {
            if (window !== windows - 1)
              for (let d = 0; d < W; d++)
                acc2 = acc2.double();
            const digit = Number(n >> BigInt(window * W) & mask);
            let sel = table[0];
            for (let i = 1; i < size; i++)
              sel = i === digit ? table[i] : sel;
            acc2 = acc2.add(sel);
          }
          return { p: acc2, f: acc2 };
        }
        shouldBlind(point, cofactor) {
          if (this.randomBytes === void 0)
            return false;
          if (cofactor === _1n3)
            return true;
          if (point !== this.BASE)
            return false;
          if (this.baseCanBeBlinded === void 0)
            this.baseCanBeBlinded = this.mulUnsafe(this.BASE, this.Point.Fn.ORDER).is0();
          return this.baseCanBeBlinded;
        }
        mulSecret(point, scalar, cofactor, transform) {
          return this.shouldBlind(point, cofactor) ? this.mulCTBlinded(point, scalar, transform) : this.mulCT(point, scalar, transform);
        }
        mulUnsafe(point, scalar, transform) {
          this.assertPoint(point);
          if (!isPosBig(scalar))
            throw new Error("invalid scalar");
          const W = getWindowSize(point);
          if (W === 1 || scalar >= this.Point.Fn.ORDER)
            return mulAddUnsafe(this.Point, [point], [scalar], true);
          const precomputes = this.getWnafPrecomputes(W, point, this.bits, transform);
          return this.wnafCachedCT(precomputes, scalar).p;
        }
        // Remembers the window size used for precomputed wNAF multiplication of the given point
        // and drops any previously built tables. Usually only the base point is precomputed.
        // W=1 resets the point to the un-precomputed (table-less) paths.
        // W is additionally capped so tables stay under ~2 GiB ({@link TABLE_BYTES_MAX}).
        setWindowSize(point, W) {
          this.assertPoint(point);
          validateW(W, this.bits);
          const windows = Math.ceil((this.bits + BLIND_BITS) / W) + 1;
          validateTableBytes(windows * 2 ** (W - 1), this.Point.Fp.BYTES);
          pointWindowSizes.set(point, W);
          this.wnafPrecomputes.delete(point);
        }
        // True when a window size is set: tables themselves are built lazily on first multiply.
        hasWindowSize(point) {
          return getWindowSize(point) !== 1;
        }
      };
    }
  });

  // node_modules/@noble/hashes/hmac.js
  var _HMAC, hmac;
  var init_hmac = __esm({
    "node_modules/@noble/hashes/hmac.js"() {
      init_utils();
      _HMAC = class {
        constructor(hash, key) {
          __publicField(this, "oHash");
          __publicField(this, "iHash");
          __publicField(this, "blockLen");
          __publicField(this, "outputLen");
          __publicField(this, "canXOF", false);
          __publicField(this, "finished", false);
          __publicField(this, "destroyed", false);
          ahash(hash);
          abytes(key, void 0, "key");
          this.iHash = hash.create();
          if (typeof this.iHash.update !== "function")
            throw new Error("expected Hash instance");
          this.blockLen = this.iHash.blockLen;
          this.outputLen = this.iHash.outputLen;
          const blockLen = this.blockLen;
          const pad = new Uint8Array(blockLen);
          let hashedKey;
          let oHash;
          try {
            if (key.length > blockLen) {
              const keyHash = hash.create();
              try {
                hashedKey = new Uint8Array(_checkOutputLength(keyHash.outputLen));
                keyHash.update(key).digestInto(hashedKey);
              } finally {
                keyHash.destroy();
              }
            }
            pad.set(hashedKey != null ? hashedKey : key);
            for (let i = 0; i < pad.length; i++)
              pad[i] ^= 54;
            this.iHash.update(pad);
            this.oHash = oHash = hash.create();
            for (let i = 0; i < pad.length; i++)
              pad[i] ^= 54 ^ 92;
            oHash.update(pad);
          } catch (error) {
            this.iHash.destroy();
            oHash == null ? void 0 : oHash.destroy();
            throw error;
          } finally {
            clean(pad);
            if (hashedKey)
              clean(hashedKey);
          }
        }
        update(buf) {
          aexists(this);
          this.iHash.update(buf);
          return this;
        }
        digestInto(out) {
          aexists(this);
          aoutput(out, this);
          this.finished = true;
          const buf = out.subarray(0, this.outputLen);
          this.iHash.digestInto(buf);
          this.oHash.update(buf);
          this.oHash.digestInto(buf);
          this.destroy();
        }
        digest() {
          aexists(this);
          return _digestOutput(this);
        }
        _cloneInto(to) {
          const existing = to;
          to || (to = Object.create(Object.getPrototypeOf(this), {}));
          const { oHash, iHash, finished, destroyed, blockLen, outputLen, canXOF } = this;
          to = to;
          to.finished = finished;
          to.destroyed = destroyed;
          to.blockLen = blockLen;
          to.outputLen = outputLen;
          to.canXOF = canXOF;
          to.oHash = oHash._cloneInto(existing == null ? void 0 : existing.oHash);
          to.iHash = iHash._cloneInto(existing == null ? void 0 : existing.iHash);
          return to;
        }
        clone() {
          return this._cloneInto();
        }
        destroy() {
          this.destroyed = true;
          this.oHash.destroy();
          this.iHash.destroy();
        }
      };
      hmac = /* @__PURE__ */ (() => {
        const hmac_ = (hash, key, message) => _hashOnce(new _HMAC(hash, key), message);
        hmac_.create = (hash, key) => new _HMAC(hash, key);
        return hmac_;
      })();
    }
  });

  // node_modules/@noble/curves/abstract/der.js
  var _0n4, DERErr, _DER, DER;
  var init_der = __esm({
    "node_modules/@noble/curves/abstract/der.js"() {
      init_utils2();
      _0n4 = /* @__PURE__ */ BigInt(0);
      DERErr = class extends Error {
        constructor(m = "") {
          super(m);
        }
      };
      _DER = {
        // asn.1 DER encoding utils
        Err: DERErr,
        // Basic building block is TLV (Tag-Length-Value)
        _tlv: {
          encode: (tag, data) => {
            const { Err: E } = _DER;
            asafenumber(tag, "tag");
            if (tag < 0 || tag > 255)
              throw new E("tlv.encode: wrong tag");
            astring(data, "data");
            if (data.length & 1)
              throw new E("tlv.encode: unpadded data");
            const dataLen = data.length / 2;
            const len = numberToHexUnpadded(dataLen);
            if (len.length / 2 & 128)
              throw new E("tlv.encode: long form length too big");
            const lenLen = dataLen > 127 ? numberToHexUnpadded(len.length / 2 | 128) : "";
            const t2 = numberToHexUnpadded(tag);
            return t2 + lenLen + len + data;
          },
          // v - value, l - left bytes (unparsed)
          decode(tag, data) {
            const { Err: E } = _DER;
            data = abytes2(data, void 0, "DER data");
            let pos = 0;
            if (tag < 0 || tag > 255)
              throw new E("tlv.decode: wrong tag");
            if (data.length < 2 || data[pos++] !== tag)
              throw new E("tlv.decode: wrong tlv");
            const first = data[pos++];
            const isLong = !!(first & 128);
            let length = 0;
            if (!isLong)
              length = first;
            else {
              const lenLen = first & 127;
              if (!lenLen)
                throw new E("tlv.decode(long): indefinite length not supported");
              if (lenLen > 4)
                throw new E("tlv.decode(long): byte length is too big");
              const lengthBytes = data.subarray(pos, pos + lenLen);
              if (lengthBytes.length !== lenLen)
                throw new E("tlv.decode: length bytes not complete");
              if (lengthBytes[0] === 0)
                throw new E("tlv.decode(long): zero leftmost byte");
              for (const b of lengthBytes)
                length = length << 8 | b;
              pos += lenLen;
              if (length < 128)
                throw new E("tlv.decode(long): not minimal encoding");
            }
            const v = data.subarray(pos, pos + length);
            if (v.length !== length)
              throw new E("tlv.decode: wrong value length");
            return { v, l: data.subarray(pos + length) };
          }
        },
        // https://crypto.stackexchange.com/a/57734 Leftmost bit of first byte is 'negative' flag,
        // since we always use positive integers here. It must always be empty:
        // - add zero byte if exists
        // - if next byte doesn't have a flag, leading zero is not allowed (minimal encoding)
        _int: {
          encode(num) {
            const { Err: E } = _DER;
            abignumber(num);
            if (num < _0n4)
              throw new E("integer: negative integers are not allowed");
            let hex = numberToHexUnpadded(num);
            if (Number.parseInt(hex[0], 16) & 8)
              hex = "00" + hex;
            if (hex.length & 1)
              throw new E("unexpected DER parsing assertion: unpadded hex");
            return hex;
          },
          decode(data) {
            const { Err: E } = _DER;
            if (data.length < 1)
              throw new E("invalid signature integer: empty");
            if (data[0] & 128)
              throw new E("invalid signature integer: negative");
            if (data.length > 1 && data[0] === 0 && !(data[1] & 128))
              throw new E("invalid signature integer: unnecessary leading zero");
            return bytesToNumberBE(data);
          }
        },
        toSig(bytes, maxScalarBytes) {
          const { Err: E, _int: int, _tlv: tlv } = _DER;
          if (maxScalarBytes !== void 0) {
            anumber2(maxScalarBytes, "maxScalarBytes");
            if (maxScalarBytes < 1)
              throw new E("invalid signature: maxScalarBytes must be positive");
          }
          const data = abytes2(bytes, void 0, "signature");
          const { v: seqBytes, l: seqLeftBytes } = tlv.decode(48, data);
          if (seqLeftBytes.length)
            throw new E("invalid signature: left bytes after parsing");
          const { v: rBytes, l: rLeftBytes } = tlv.decode(2, seqBytes);
          const { v: sBytes, l: sLeftBytes } = tlv.decode(2, rLeftBytes);
          if (sLeftBytes.length)
            throw new E("invalid signature: left bytes after parsing");
          if (maxScalarBytes !== void 0 && (rBytes.length > maxScalarBytes || sBytes.length > maxScalarBytes))
            throw new E("invalid signature: integer too large");
          return { r: int.decode(rBytes), s: int.decode(sBytes) };
        },
        hexFromSig(sig) {
          const { _tlv: tlv, _int: int } = _DER;
          validateObject(sig, { r: "bigint", s: "bigint" }, {}, "sig");
          const rs = tlv.encode(2, int.encode(sig.r));
          const ss = tlv.encode(2, int.encode(sig.s));
          const seq = rs + ss;
          return tlv.encode(48, seq);
        }
      };
      DER = /* @__PURE__ */ (() => {
        Object.freeze(_DER._tlv);
        Object.freeze(_DER._int);
        return Object.freeze(_DER);
      })();
    }
  });

  // node_modules/@noble/curves/abstract/weierstrass.js
  function _splitEndoScalar(k, basis, n) {
    aInRange("scalar", k, _0n5, n);
    const [[a1, b1], [a2, b2]] = basis;
    const c1 = divNearest(b2 * k, n);
    const c2 = divNearest(-b1 * k, n);
    let k1 = k - c1 * a1 - c2 * a2;
    let k2 = -c1 * b1 - c2 * b2;
    const k1neg = k1 < _0n5;
    const k2neg = k2 < _0n5;
    if (k1neg)
      k1 = -k1;
    if (k2neg)
      k2 = -k2;
    const MAX_NUM = bitMask(Math.ceil(bitLen(n) / 2)) + _1n4;
    if (k1 < _0n5 || k1 >= MAX_NUM || k2 < _0n5 || k2 >= MAX_NUM) {
      throw new Error("splitScalar (endomorphism): failed for k");
    }
    return { k1neg, k1, k2neg, k2 };
  }
  function validateSigFormat(format) {
    if (typeof format !== "string")
      throw new TypeError("Signature format must be a string, got type=" + typeof format);
    if (!["compact", "recovered", "der"].includes(format))
      throw new RangeError('Signature format must be "compact", "recovered", or "der"');
    return format;
  }
  function validateSigOpts(opts, def) {
    validateObject(opts);
    const optsn = {};
    for (let optName of Object.keys(def)) {
      const value = _getOwnOption(opts, optName);
      optsn[optName] = value === void 0 ? def[optName] : value;
    }
    abool2(optsn.lowS, "lowS");
    abool2(optsn.prehash, "prehash");
    if (optsn.format !== void 0)
      validateSigFormat(optsn.format);
    return optsn;
  }
  function weierstrass(params, extraOpts = {}) {
    var _a;
    const validated = createCurveFields("weierstrass", params, extraOpts);
    const Fp = validated.Fp;
    const Fn = validated.Fn;
    let CURVE = validated.CURVE;
    const { h: cofactor, n: CURVE_ORDER } = CURVE;
    validateObject(extraOpts, {}, {
      allowInfinityPoint: "boolean",
      clearCofactor: "function",
      isTorsionFree: "function",
      fromBytes: "function",
      toBytes: "function",
      endo: "object",
      randomBytes: "function"
    });
    const endoOpts = _getOwnOption(extraOpts, "endo");
    const allowInfinityPoint = _getOwnOption(extraOpts, "allowInfinityPoint");
    const clearCofactor = _getOwnOption(extraOpts, "clearCofactor");
    const isTorsionFree = _getOwnOption(extraOpts, "isTorsionFree");
    const fromBytes = _getOwnOption(extraOpts, "fromBytes");
    const toBytes = _getOwnOption(extraOpts, "toBytes");
    const randomBytes3 = (_a = _getOwnOption(extraOpts, "randomBytes")) != null ? _a : randomBytes2;
    let endo;
    if (endoOpts) {
      const beta = _getOwnOption(endoOpts, "beta");
      const basises = _getOwnOption(endoOpts, "basises");
      if (!Fp.is0(CURVE.a) || typeof beta !== "bigint" || !Array.isArray(basises)) {
        throw new Error('invalid endo: expected "beta": bigint and "basises": array');
      }
      endo = { beta, basises: basises.map((basis) => [...basis]) };
    }
    const lengths = getWLengths(Fp, Fn);
    function assertCompressionIsSupported() {
      if (!Fp.isOdd)
        throw new Error("compression is not supported: Field does not have .isOdd()");
    }
    function pointToBytes(_c, point, isCompressed) {
      if (point.is0()) {
        if (!allowInfinityPoint)
          throw new RangeError("bad point: ZERO");
        return Uint8Array.of(0);
      }
      const { x, y } = point.toAffine();
      const bx = Fp.toBytes(x);
      abool2(isCompressed, "isCompressed");
      if (isCompressed) {
        assertCompressionIsSupported();
        const hasEvenY = !Fp.isOdd(y);
        return concatBytes2(pprefix(hasEvenY), bx);
      } else {
        return concatBytes2(Uint8Array.of(4), bx, Fp.toBytes(y));
      }
    }
    function pointFromBytes(bytes) {
      abytes2(bytes, void 0, "Point");
      const { publicKey: comp, publicKeyUncompressed: uncomp } = lengths;
      const length = bytes.length;
      const head = bytes[0];
      const tail = bytes.subarray(1);
      if (allowInfinityPoint && length === 1 && head === 0)
        return { x: Fp.ZERO, y: Fp.ZERO };
      if (length === comp && (head === 2 || head === 3)) {
        const x = Fp.fromBytes(tail);
        if (!Fp.isValid(x))
          throw new RangeError("bad point: is not on curve, wrong x");
        const y2 = weierstrassEquation(x);
        let y;
        try {
          y = Fp.sqrt(y2);
        } catch (sqrtError) {
          const err = sqrtError instanceof Error ? ": " + sqrtError.message : "";
          throw new RangeError("bad point: is not on curve, sqrt error" + err);
        }
        if (Fp.is0(y))
          throw new RangeError("bad point: y=0");
        assertCompressionIsSupported();
        const evenY = Fp.isOdd(y);
        const evenH = (head & 1) === 1;
        if (evenH !== evenY)
          y = Fp.neg(y);
        return { x, y };
      } else if (length === uncomp && head === 4) {
        const L = Fp.BYTES;
        const x = Fp.fromBytes(tail.subarray(0, L));
        const y = Fp.fromBytes(tail.subarray(L, L * 2));
        if (!isValidXY(x, y))
          throw new RangeError("bad point: is not on curve");
        if (Fp.is0(y))
          throw new RangeError("bad point: y=0");
        return { x, y };
      } else {
        throw new RangeError(`bad point: got length ${length}, expected compressed=${comp} or uncompressed=${uncomp}`);
      }
    }
    const encodePoint = toBytes === void 0 ? pointToBytes : toBytes;
    const decodePoint = fromBytes === void 0 ? pointFromBytes : fromBytes;
    const b3 = Fp.mul(CURVE.b, _3n2);
    const mulA = Fp.is0(CURVE.a) ? (_) => Fp.ZERO : (x) => Fp.mul(CURVE.a, x);
    const isAm3 = Fp.eql(CURVE.a, Fp.neg(Fp.mul(Fp.ONE, _3n2)));
    const B = CURVE.b;
    function weierstrassEquation(x) {
      const x2 = Fp.sqr(x);
      const x3 = Fp.mul(x2, x);
      return Fp.add(Fp.add(x3, Fp.mul(x, CURVE.a)), CURVE.b);
    }
    function isValidXY(x, y) {
      const left = Fp.sqr(y);
      const right = weierstrassEquation(x);
      return Fp.eql(left, right);
    }
    if (!isValidXY(CURVE.Gx, CURVE.Gy))
      throw new Error("bad curve params: generator point");
    const _4a3 = Fp.mul(Fp.pow(CURVE.a, _3n2), _4n3);
    const _27b2 = Fp.mul(Fp.sqr(CURVE.b), BigInt(27));
    if (Fp.is0(Fp.add(_4a3, _27b2)))
      throw new Error("bad curve params: a or b");
    function acoord(title, n, banZero = false) {
      if (!Fp.isValid(n) || banZero && Fp.is0(n))
        throw new RangeError(`bad point coordinate ${title}`);
      return typeof n === "object" && n !== null ? Fp.create(n) : n;
    }
    function aprjpoint(other) {
      if (!(other instanceof Point))
        throw new Error("Weierstrass Point expected");
    }
    function splitEndoScalarN(k) {
      if (!endo || !endo.basises)
        throw new Error("no endo");
      return _splitEndoScalar(k, endo.basises, Fn.ORDER);
    }
    function pushWnafPair(points, scalars, p, k) {
      if (!Fn.isValid(k))
        throw new RangeError("invalid scalar: out of range");
      if (endo) {
        const { k1neg, k1, k2neg, k2 } = splitEndoScalarN(k);
        const psi = new Point(Fp.mul(p.X, endo.beta), p.Y, p.Z);
        points.push(k1neg ? p.negate() : p, k2neg ? psi.negate() : psi);
        scalars.push(k1, k2);
      } else {
        points.push(p);
        scalars.push(k);
      }
    }
    const validityCache = /* @__PURE__ */ new WeakSet();
    const _Point = class _Point {
      /** Does NOT validate if the point is valid. Use `.assertValidity()`. */
      constructor(X, Y, Z) {
        __publicField(this, "X");
        __publicField(this, "Y");
        __publicField(this, "Z");
        this.X = acoord("x", X);
        this.Y = acoord("y", Y, true);
        this.Z = acoord("z", Z);
        Object.freeze(this);
      }
      static CURVE() {
        return CURVE;
      }
      /** Does NOT validate if the point is valid. Use `.assertValidity()`. */
      static fromAffine(p) {
        const { x, y } = p || {};
        if (!p || !Fp.isValid(x) || !Fp.isValid(y))
          throw new Error("invalid affine point");
        if (p instanceof _Point)
          throw new Error("projective point not allowed");
        if (Fp.is0(x) && Fp.is0(y))
          return _Point.ZERO;
        return new _Point(x, y, Fp.ONE);
      }
      static fromBytes(bytes) {
        const P = _Point.fromAffine(decodePoint(abytes2(bytes, void 0, "point")));
        P.assertValidity();
        return P;
      }
      static fromHex(hex) {
        return _Point.fromBytes(hexToBytes2(hex));
      }
      get x() {
        return this.toAffine().x;
      }
      get y() {
        return this.toAffine().y;
      }
      /**
       * @param isLazy - true will defer table computation until the first multiplication
       */
      precompute(windowSize = 6, isLazy = true) {
        abool2(isLazy, "isLazy");
        wnaf.setWindowSize(this, windowSize);
        if (!isLazy)
          this.multiply(_3n2);
        return this;
      }
      // TODO: return `this`
      /** A point on curve is valid if it conforms to equation. */
      assertValidity() {
        const p = this;
        if (p.is0()) {
          if (allowInfinityPoint && Fp.is0(p.X) && Fp.is0(p.Z))
            return;
          throw new RangeError("bad point: ZERO");
        }
        if (validityCache.has(p))
          return;
        const { X, Y, Z } = p;
        const Z2 = Fp.sqr(Z);
        const left = Fp.mul(Fp.sqr(Y), Z);
        const X3 = Fp.mul(Fp.sqr(X), X);
        const right = Fp.add(Fp.add(X3, mulA(Fp.mul(X, Z2))), Fp.mul(CURVE.b, Fp.mul(Z2, Z)));
        if (!Fp.eql(left, right))
          throw new RangeError("bad point: equation left != right");
        if (!p.isTorsionFree())
          throw new RangeError("bad point: not in prime-order subgroup");
        validityCache.add(p);
      }
      hasEvenY() {
        const { y } = this.toAffine();
        if (!Fp.isOdd)
          throw new Error("Field doesn't support isOdd");
        return !Fp.isOdd(y);
      }
      /** Compare one point to another. */
      equals(other) {
        aprjpoint(other);
        const { X: X1, Y: Y1, Z: Z1 } = this;
        const { X: X2, Y: Y2, Z: Z2 } = other;
        const U1 = Fp.eql(Fp.mul(X1, Z2), Fp.mul(X2, Z1));
        const U2 = Fp.eql(Fp.mul(Y1, Z2), Fp.mul(Y2, Z1));
        return U1 && U2;
      }
      /** Flips point to one corresponding to (x, -y) in Affine coordinates. */
      negate() {
        return new _Point(this.X, Fp.neg(this.Y), this.Z);
      }
      // Renes-Costello-Batina exception-free doubling formula.
      // There is 30% faster Jacobian formula, but it is not complete.
      // https://eprint.iacr.org/2015/1060, algorithm 3
      // Cost: 8M + 3S + 3*a + 2*b3 + 15add.
      double() {
        const { X: X1, Y: Y1, Z: Z1 } = this;
        if (isAm3) {
          let t03 = Fp.sqr(X1), t12 = Fp.sqr(Y1), t22 = Fp.sqr(Z1);
          let t32 = Fp.mul(X1, Y1);
          t32 = Fp.addN(t32, t32);
          let Z32 = Fp.mul(X1, Z1);
          Z32 = Fp.addN(Z32, Z32);
          let Y32 = Fp.mul(B, t22);
          Y32 = Fp.subN(Y32, Z32);
          let X32 = Fp.addN(Y32, Y32);
          Y32 = Fp.addN(X32, Y32);
          X32 = Fp.subN(t12, Y32);
          Y32 = Fp.addN(t12, Y32);
          Y32 = Fp.mul(X32, Y32);
          X32 = Fp.mul(X32, t32);
          t32 = Fp.addN(t22, t22);
          t22 = Fp.addN(t22, t32);
          Z32 = Fp.mul(B, Z32);
          Z32 = Fp.subN(Z32, t22);
          Z32 = Fp.subN(Z32, t03);
          t32 = Fp.addN(Z32, Z32);
          Z32 = Fp.addN(Z32, t32);
          t32 = Fp.addN(t03, t03);
          t03 = Fp.addN(t32, t03);
          t03 = Fp.subN(t03, t22);
          t03 = Fp.mul(t03, Z32);
          Y32 = Fp.add(Y32, t03);
          t03 = Fp.mul(Y1, Z1);
          t03 = Fp.addN(t03, t03);
          Z32 = Fp.mul(t03, Z32);
          X32 = Fp.sub(X32, Z32);
          Z32 = Fp.mul(t03, t12);
          Z32 = Fp.add(Z32, Z32);
          Z32 = Fp.add(Z32, Z32);
          return new _Point(X32, Y32, Z32);
        }
        let X3 = Fp.ZERO, Y3 = Fp.ZERO, Z3 = Fp.ZERO;
        let t02 = Fp.mul(X1, X1);
        let t1 = Fp.mul(Y1, Y1);
        let t2 = Fp.mul(Z1, Z1);
        let t3 = Fp.mul(X1, Y1);
        t3 = Fp.add(t3, t3);
        Z3 = Fp.mul(X1, Z1);
        Z3 = Fp.add(Z3, Z3);
        X3 = mulA(Z3);
        Y3 = Fp.mul(b3, t2);
        Y3 = Fp.add(X3, Y3);
        X3 = Fp.sub(t1, Y3);
        Y3 = Fp.add(t1, Y3);
        Y3 = Fp.mul(X3, Y3);
        X3 = Fp.mul(t3, X3);
        Z3 = Fp.mul(b3, Z3);
        t2 = mulA(t2);
        t3 = Fp.sub(t02, t2);
        t3 = mulA(t3);
        t3 = Fp.add(t3, Z3);
        Z3 = Fp.add(t02, t02);
        t02 = Fp.add(Z3, t02);
        t02 = Fp.add(t02, t2);
        t02 = Fp.mul(t02, t3);
        Y3 = Fp.add(Y3, t02);
        t2 = Fp.mul(Y1, Z1);
        t2 = Fp.add(t2, t2);
        t02 = Fp.mul(t2, t3);
        X3 = Fp.sub(X3, t02);
        Z3 = Fp.mul(t2, t1);
        Z3 = Fp.add(Z3, Z3);
        Z3 = Fp.add(Z3, Z3);
        return new _Point(X3, Y3, Z3);
      }
      // Renes-Costello-Batina exception-free addition formula.
      // There is 30% faster Jacobian formula, but it is not complete.
      // https://eprint.iacr.org/2015/1060, algorithm 1
      // Cost: 12M + 0S + 3*a + 3*b3 + 23add.
      add(other) {
        aprjpoint(other);
        const { X: X1, Y: Y1, Z: Z1 } = this;
        const { X: X2, Y: Y2, Z: Z2 } = other;
        if (isAm3) {
          let t03 = Fp.mul(X1, X2), t12 = Fp.mul(Y1, Y2), t22 = Fp.mul(Z1, Z2);
          let t32 = Fp.addN(X1, Y1);
          let t42 = Fp.addN(X2, Y2);
          t32 = Fp.mul(t32, t42);
          t42 = Fp.addN(t03, t12);
          t32 = Fp.subN(t32, t42);
          t42 = Fp.addN(Y1, Z1);
          let X32 = Fp.addN(Y2, Z2);
          t42 = Fp.mul(t42, X32);
          X32 = Fp.addN(t12, t22);
          t42 = Fp.subN(t42, X32);
          X32 = Fp.addN(X1, Z1);
          let Y32 = Fp.addN(X2, Z2);
          X32 = Fp.mul(X32, Y32);
          Y32 = Fp.addN(t03, t22);
          Y32 = Fp.subN(X32, Y32);
          let Z32 = Fp.mul(B, t22);
          X32 = Fp.subN(Y32, Z32);
          Z32 = Fp.addN(X32, X32);
          X32 = Fp.addN(X32, Z32);
          Z32 = Fp.subN(t12, X32);
          X32 = Fp.addN(t12, X32);
          Y32 = Fp.mul(B, Y32);
          t12 = Fp.addN(t22, t22);
          t22 = Fp.addN(t12, t22);
          Y32 = Fp.subN(Y32, t22);
          Y32 = Fp.subN(Y32, t03);
          t12 = Fp.addN(Y32, Y32);
          Y32 = Fp.addN(t12, Y32);
          t12 = Fp.addN(t03, t03);
          t03 = Fp.addN(t12, t03);
          t03 = Fp.subN(t03, t22);
          t12 = Fp.mul(t42, Y32);
          t22 = Fp.mul(t03, Y32);
          Y32 = Fp.mul(X32, Z32);
          Y32 = Fp.add(Y32, t22);
          X32 = Fp.mul(t32, X32);
          X32 = Fp.sub(X32, t12);
          Z32 = Fp.mul(t42, Z32);
          t12 = Fp.mul(t32, t03);
          Z32 = Fp.add(Z32, t12);
          return new _Point(X32, Y32, Z32);
        }
        let X3 = Fp.ZERO, Y3 = Fp.ZERO, Z3 = Fp.ZERO;
        let t02 = Fp.mul(X1, X2);
        let t1 = Fp.mul(Y1, Y2);
        let t2 = Fp.mul(Z1, Z2);
        let t3 = Fp.add(X1, Y1);
        let t4 = Fp.add(X2, Y2);
        t3 = Fp.mul(t3, t4);
        t4 = Fp.add(t02, t1);
        t3 = Fp.sub(t3, t4);
        t4 = Fp.add(X1, Z1);
        let t5 = Fp.add(X2, Z2);
        t4 = Fp.mul(t4, t5);
        t5 = Fp.add(t02, t2);
        t4 = Fp.sub(t4, t5);
        t5 = Fp.add(Y1, Z1);
        X3 = Fp.add(Y2, Z2);
        t5 = Fp.mul(t5, X3);
        X3 = Fp.add(t1, t2);
        t5 = Fp.sub(t5, X3);
        Z3 = mulA(t4);
        X3 = Fp.mul(b3, t2);
        Z3 = Fp.add(X3, Z3);
        X3 = Fp.sub(t1, Z3);
        Z3 = Fp.add(t1, Z3);
        Y3 = Fp.mul(X3, Z3);
        t1 = Fp.add(t02, t02);
        t1 = Fp.add(t1, t02);
        t2 = mulA(t2);
        t4 = Fp.mul(b3, t4);
        t1 = Fp.add(t1, t2);
        t2 = Fp.sub(t02, t2);
        t2 = mulA(t2);
        t4 = Fp.add(t4, t2);
        t02 = Fp.mul(t1, t4);
        Y3 = Fp.add(Y3, t02);
        t02 = Fp.mul(t5, t4);
        X3 = Fp.mul(t3, X3);
        X3 = Fp.sub(X3, t02);
        t02 = Fp.mul(t3, t1);
        Z3 = Fp.mul(t5, Z3);
        Z3 = Fp.add(Z3, t02);
        return new _Point(X3, Y3, Z3);
      }
      subtract(other) {
        aprjpoint(other);
        return this.add(other.negate());
      }
      is0() {
        return this.equals(_Point.ZERO);
      }
      /**
       * Constant time multiplication.
       * Uses precomputed tables (signed fixed-window wNAF) when available.
       * Uses scalar blinding and avoids endomorphism splitting in the secret-scalar path.
       * @param scalar - by which the point would be multiplied
       * @returns New point
       */
      multiply(scalar) {
        if (!Fn.isValidNot0(scalar))
          throw new RangeError("invalid scalar: out of range");
        const { p, f } = wnaf.mulSecret(this, scalar, cofactor, normalize);
        return normalize([p, f])[0];
      }
      /**
       * Non-constant-time multiplication. Uses width-4 wNAF with GLV endomorphism splitting
       * when available (two half-width scalars sharing one halved doubling chain).
       * It's faster, but should only be used when you don't care about
       * an exposed secret key e.g. sig verification, which works over *public* keys.
       */
      multiplyUnsafe(scalar) {
        const p = this;
        const sc = scalar;
        if (!Fn.isValid(sc))
          throw new RangeError("invalid scalar: out of range");
        if (sc === _0n5 || p.is0())
          return _Point.ZERO;
        if (sc === _1n4)
          return p;
        if (wnaf.hasWindowSize(this))
          return wnaf.mulUnsafe(p, sc, normalize);
        const points = [];
        const scalars = [];
        pushWnafPair(points, scalars, p, sc);
        return mulAddUnsafe(_Point, points, scalars);
      }
      /**
       * Non-constant-time double-scalar multiplication `a⋅this + b⋅other` (Strauss–Shamir).
       * Both walks share one doubling chain via {@link mulAddUnsafe}, and GLV endomorphism
       * (when available) halves the chain again by splitting each scalar into two half-width
       * parts. Used by ECDSA verification and public-key recovery for `R = u1⋅G + u2⋅P`.
       * Only for public scalars.
       */
      mulAddUnsafe(a, other, b) {
        aprjpoint(other);
        const points = [];
        const scalars = [];
        pushWnafPair(points, scalars, this, a);
        pushWnafPair(points, scalars, other, b);
        return mulAddUnsafe(_Point, points, scalars);
      }
      /**
       * Converts Projective point to affine (x, y) coordinates.
       * (X, Y, Z) ∋ (x=X/Z, y=Y/Z).
       * @param invertedZ - Z^-1 (inverted zero) - optional, precomputation is useful for invertBatch
       */
      toAffine(invertedZ) {
        const p = this;
        let iz = invertedZ;
        if (iz != null && !Fp.isValid(iz))
          throw new RangeError('"invertedZ" expected valid field element');
        const { X, Y, Z } = p;
        if (Fp.eql(Z, Fp.ONE))
          return { x: X, y: Y };
        const is0 = p.is0();
        if (iz == null)
          iz = is0 ? Fp.ONE : Fp.inv(Z);
        const x = Fp.mul(X, iz);
        const y = Fp.mul(Y, iz);
        const zz = Fp.mul(Z, iz);
        if (is0)
          return { x: Fp.ZERO, y: Fp.ZERO };
        if (!Fp.eql(zz, Fp.ONE))
          throw new Error("invZ was invalid");
        return { x, y };
      }
      /**
       * Checks whether Point is free of torsion elements (is in prime subgroup).
       * Always torsion-free for cofactor=1 curves.
       */
      isTorsionFree() {
        if (cofactor === _1n4)
          return true;
        if (isTorsionFree)
          return isTorsionFree(_Point, this);
        return wnaf.mulUnsafe(this, CURVE_ORDER).is0();
      }
      clearCofactor() {
        if (cofactor === _1n4)
          return this;
        if (clearCofactor)
          return clearCofactor(_Point, this);
        return cofactor < Fn.ORDER ? this.multiplyUnsafe(cofactor) : wnaf.mulUnsafe(this, cofactor, normalize);
      }
      isSmallOrder() {
        if (cofactor === _1n4)
          return this.is0();
        return this.clearCofactor().is0();
      }
      toBytes(isCompressed = true) {
        abool2(isCompressed, "isCompressed");
        this.assertValidity();
        return encodePoint(_Point, this, isCompressed);
      }
      toHex(isCompressed = true) {
        return bytesToHex2(this.toBytes(isCompressed));
      }
      toString() {
        return `<Point ${this.is0() ? "ZERO" : this.toHex()}>`;
      }
    };
    __publicField(_Point, "BASE", new _Point(CURVE.Gx, CURVE.Gy, Fp.ONE));
    __publicField(_Point, "ZERO", new _Point(Fp.ZERO, Fp.ONE, Fp.ZERO));
    __publicField(_Point, "Fp", Fp);
    __publicField(_Point, "Fn", Fn);
    let Point = _Point;
    const normalize = (points) => normalizeZ(Point, points);
    const wnaf = new ScalarMultiplier(Point, randomBytes3);
    if (wnaf.bits >= 6)
      Point.BASE.precompute(6);
    Object.freeze(Point.prototype);
    Object.freeze(Point);
    return Point;
  }
  function pprefix(hasEvenY) {
    return Uint8Array.of(hasEvenY ? 2 : 3);
  }
  function getWLengths(Fp, Fn) {
    return {
      secretKey: Fn.BYTES,
      publicKey: 1 + Fp.BYTES,
      publicKeyUncompressed: 1 + 2 * Fp.BYTES,
      publicKeyHasPrefix: true,
      // Raw compact `(r || s)` signature width; DER and recovered signatures use
      // different lengths outside this helper.
      signature: 2 * Fn.BYTES
    };
  }
  function ecdh(Point, ecdhOpts = {}) {
    var _a;
    validatePointCons(Point);
    validateObject(ecdhOpts, {}, { randomBytes: "function" });
    const { Fn } = Point;
    const randomBytes_ = (_a = _getOwnOption(ecdhOpts, "randomBytes")) != null ? _a : randomBytes2;
    const lengths = Object.assign(getWLengths(Point.Fp, Fn), {
      seed: Math.max(getMinHashLength(Fn.ORDER), 16)
    });
    function isValidSecretKey(secretKey) {
      try {
        const num = Fn.fromBytes(secretKey);
        return Fn.isValidNot0(num);
      } catch (error) {
        return false;
      }
    }
    function isValidPublicKey(publicKey, isCompressed) {
      const { publicKey: comp, publicKeyUncompressed } = lengths;
      if (isCompressed !== void 0)
        abool2(isCompressed, "isCompressed");
      try {
        const l = publicKey.length;
        if (isCompressed === true && l !== comp)
          return false;
        if (isCompressed === false && l !== publicKeyUncompressed)
          return false;
        return !Point.fromBytes(publicKey).is0();
      } catch (error) {
        return false;
      }
    }
    function randomSecretKey(seed) {
      seed = seed === void 0 ? randomBytes_(lengths.seed) : seed;
      return mapHashToField(abytes2(seed, lengths.seed, "seed"), Fn.ORDER);
    }
    function getPublicKey(secretKey, isCompressed = true) {
      return Point.BASE.multiply(Fn.fromBytes(secretKey)).toBytes(isCompressed);
    }
    function isProbPub(item) {
      const { secretKey, publicKey, publicKeyUncompressed } = lengths;
      const allowedLengths = Fn._lengths;
      if (!isBytes2(item))
        return void 0;
      const l = abytes2(item, void 0, "key").length;
      const isPub = l === publicKey || l === publicKeyUncompressed;
      const isSec = l === secretKey || !!(allowedLengths == null ? void 0 : allowedLengths.includes(l));
      if (isPub && isSec)
        return void 0;
      return isPub;
    }
    function getSharedSecret(secretKeyA, publicKeyB, isCompressed = true) {
      if (isProbPub(secretKeyA) === true)
        throw new Error("first arg must be private key");
      if (isProbPub(publicKeyB) === false)
        throw new Error("second arg must be public key");
      const s = Fn.fromBytes(secretKeyA);
      const b = Point.fromBytes(publicKeyB);
      if (b.is0())
        throw new Error("invalid public key: point at infinity");
      return b.multiply(s).toBytes(isCompressed);
    }
    const utils = {
      isValidSecretKey,
      isValidPublicKey,
      randomSecretKey
    };
    const keygen = createKeygen(randomSecretKey, getPublicKey);
    Object.freeze(utils);
    Object.freeze(lengths);
    return Object.freeze({ getPublicKey, getSharedSecret, keygen, Point, utils, lengths });
  }
  function ecdsa(Point, hash, ecdsaOpts = {}) {
    validatePointCons(Point);
    const hash_ = hash;
    ahash(hash_);
    validateObject(ecdsaOpts, {}, {
      hmac: "function",
      lowS: "boolean",
      randomBytes: "function",
      bits2int: "function",
      bits2int_modN: "function"
    });
    const opts = /* @__PURE__ */ Object.create(null);
    for (const k of ["hmac", "lowS", "randomBytes", "bits2int", "bits2int_modN"]) {
      const v = _getOwnOption(ecdsaOpts, k);
      if (v !== void 0)
        opts[k] = v;
    }
    const randomBytes3 = opts.randomBytes === void 0 ? randomBytes2 : opts.randomBytes;
    const hmac2 = opts.hmac === void 0 ? (key, msg) => hmac(hash_, key, msg) : opts.hmac;
    const { Fp, Fn } = Point;
    const { ORDER: CURVE_ORDER, BITS: fnBits } = Fn;
    const blindLength = getMinHashLength(CURVE_ORDER);
    const csprng = probeRandomBytes(randomBytes3, blindLength);
    const { keygen, getPublicKey, getSharedSecret, utils, lengths } = ecdh(Point, opts);
    const defaultSigOpts = {
      prehash: true,
      lowS: typeof opts.lowS === "boolean" ? opts.lowS : true,
      format: "compact",
      extraEntropy: false
    };
    const hasLargeRecoveryLifts = CURVE_ORDER * _2n2 + _1n4 < Fp.ORDER;
    function isBiggerThanHalfOrder(number) {
      const HALF = CURVE_ORDER >> _1n4;
      return number > HALF;
    }
    function validateRS(title, num) {
      if (!Fn.isValidNot0(num))
        throw new Error(`invalid signature ${title}: out of range 1..Point.Fn.ORDER`);
      return num;
    }
    function assertFieldSignIsSupported() {
      if (!Fp.isOdd)
        throw new Error("Field doesn't support isOdd");
    }
    function getRecoveryBit(x, y, r) {
      assertFieldSignIsSupported();
      return (x === r ? 0 : 2) | Number(Fp.isOdd(y));
    }
    function assertRecoverableCurve() {
      if (hasLargeRecoveryLifts)
        throw new Error('"recovered" sig type is not supported for cofactor >2 curves');
    }
    function validateSigLength(bytes, format) {
      validateSigFormat(format);
      const size = lengths.signature;
      const sizer = format === "compact" ? size : format === "recovered" ? size + 1 : void 0;
      return abytes2(bytes, sizer);
    }
    class Signature {
      constructor(r, s, recovery) {
        __publicField(this, "r");
        __publicField(this, "s");
        __publicField(this, "recovery");
        this.r = validateRS("r", r);
        this.s = validateRS("s", s);
        if (recovery != null) {
          assertRecoverableCurve();
          if (![0, 1, 2, 3].includes(recovery))
            throw new Error("invalid recovery id");
          this.recovery = recovery;
        }
        Object.freeze(this);
      }
      static fromBytes(bytes, format = defaultSigOpts.format) {
        validateSigLength(bytes, format);
        let recid;
        if (format === "der") {
          if (bytes.length > 2 * Fn.BYTES + 16)
            throw new DER.Err("invalid signature: DER signature too long");
          const { r: r3, s: s2 } = DER.toSig(abytes2(bytes), Fn.BYTES + 1);
          return new Signature(r3, s2);
        }
        if (format === "recovered") {
          recid = bytes[0];
          format = "compact";
          bytes = bytes.subarray(1);
        }
        const L = lengths.signature / 2;
        const r = bytes.subarray(0, L);
        const s = bytes.subarray(L, L * 2);
        return new Signature(Fn.fromBytes(r), Fn.fromBytes(s), recid);
      }
      static fromHex(hex, format) {
        return this.fromBytes(hexToBytes2(hex), format);
      }
      assertRecovery() {
        const { recovery } = this;
        if (recovery == null)
          throw new Error("invalid recovery id: must be present");
        return recovery;
      }
      addRecoveryBit(recovery) {
        return new Signature(this.r, this.s, recovery);
      }
      // Unlike the top-level helper below, this method expects a digest that has
      // already been hashed to the curve's message representative.
      recoverPublicKey(messageHash) {
        const { r, s } = this;
        const recovery = this.assertRecovery();
        const radj = recovery === 2 || recovery === 3 ? r + CURVE_ORDER : r;
        if (!Fp.isValid(radj))
          throw new Error("invalid recovery id: sig.r+curve.n != R.x");
        const x = Fp.toBytes(radj);
        const R = Point.fromBytes(concatBytes2(pprefix((recovery & 1) === 0), x));
        const ir = Fn.inv(radj);
        const h = bits2int_modN(abytes2(messageHash, void 0, "msgHash"));
        const u1 = Fn.create(-h * ir);
        const u2 = Fn.create(s * ir);
        const Q = Point.BASE.mulAddUnsafe(u1, R, u2);
        if (Q.is0())
          throw new Error("invalid recovery: point at infinify");
        Q.assertValidity();
        return Q;
      }
      // Signatures should be low-s, to prevent malleability.
      hasHighS() {
        return isBiggerThanHalfOrder(this.s);
      }
      toBytes(format = defaultSigOpts.format) {
        validateSigFormat(format);
        if (format === "der")
          return hexToBytes2(DER.hexFromSig(this));
        const { r, s } = this;
        const rb = Fn.toBytes(r);
        const sb = Fn.toBytes(s);
        if (format === "recovered") {
          assertRecoverableCurve();
          return concatBytes2(Uint8Array.of(this.assertRecovery()), rb, sb);
        }
        return concatBytes2(rb, sb);
      }
      toHex(format) {
        return bytesToHex2(this.toBytes(format));
      }
    }
    Object.freeze(Signature.prototype);
    Object.freeze(Signature);
    const bits2int = opts.bits2int === void 0 ? function bits2int_def(bytes) {
      if (bytes.length > 8192)
        throw new Error("input is too large");
      const num = bytesToNumberBE(bytes);
      const delta = bytes.length * 8 - fnBits;
      return delta > 0 ? num >> BigInt(delta) : num;
    } : opts.bits2int;
    const bits2int_modN = opts.bits2int_modN === void 0 ? function bits2int_modN_def(bytes) {
      return Fn.create(bits2int(bytes));
    } : opts.bits2int_modN;
    const ORDER_MASK = bitMask(fnBits);
    function int2octets(num) {
      aInRange("num < 2^" + fnBits, num, _0n5, ORDER_MASK);
      return Fn.toBytes(num);
    }
    function validateMsgAndHash(message, prehash) {
      abytes2(message, void 0, "message");
      return prehash ? abytes2(hash_(message), void 0, "prehashed message") : message;
    }
    function prepSig(message, secretKey, opts2) {
      const { lowS, prehash, extraEntropy, format } = validateSigOpts(opts2, defaultSigOpts);
      message = validateMsgAndHash(message, prehash);
      const h1int = bits2int_modN(message);
      const d = Fn.fromBytes(secretKey);
      if (!Fn.isValidNot0(d))
        throw new Error("invalid private key");
      const seedArgs = [int2octets(d), int2octets(h1int)];
      if (extraEntropy !== false) {
        const e = extraEntropy === true ? randomBytes3(lengths.secretKey) : extraEntropy;
        seedArgs.push(abytes2(e, void 0, "extraEntropy"));
      }
      const seed = concatBytes2(...seedArgs);
      const m = h1int;
      function k2sig(kBytes) {
        const k = bits2int(kBytes);
        if (!Fn.isValidNot0(k))
          return;
        const q = Point.BASE.multiply(k).toAffine();
        const r = Fn.create(q.x);
        if (r === _0n5)
          return;
        let s;
        if (csprng !== void 0) {
          const b = bytesToNumberBE(mapHashToField(csprng(blindLength), CURVE_ORDER));
          const ibk = Fn.inv(Fn.mul(b, k));
          const bm = Fn.mul(b, m);
          const bd = Fn.mul(b, d);
          s = Fn.create(ibk * Fn.create(bm + bd * r));
        } else {
          const ik = invertCt(k, CURVE_ORDER);
          s = Fn.create(ik * Fn.create(m + r * d));
        }
        if (s === _0n5)
          return;
        let recovery = getRecoveryBit(q.x, q.y, r);
        let normS = s;
        if (lowS && isBiggerThanHalfOrder(s)) {
          normS = Fn.neg(s);
          recovery ^= 1;
        }
        return new Signature(r, normS, hasLargeRecoveryLifts ? void 0 : recovery);
      }
      return { seed, k2sig, format };
    }
    function sign(message, secretKey, opts2 = {}) {
      const { seed, k2sig, format } = prepSig(message, secretKey, opts2);
      const drbg = createHmacDrbg(hash_.outputLen, Fn.BYTES, hmac2);
      const sig = drbg(seed, k2sig);
      return sig.toBytes(format);
    }
    let publicKeyLengths;
    function getPublicKeyLengths() {
      if (publicKeyLengths !== void 0)
        return publicKeyLengths;
      const res = [];
      const encodings = [
        [Point.BASE, true],
        [Point.BASE, false],
        [Point.ZERO, true]
      ];
      for (const [p, isCompressed] of encodings) {
        try {
          const len = p.toBytes(isCompressed).length;
          if (!res.includes(len))
            res.push(len);
        } catch (e) {
        }
      }
      return publicKeyLengths = res;
    }
    function verify(signature, message, publicKey, opts2 = {}) {
      const { lowS, prehash, format } = validateSigOpts(opts2, defaultSigOpts);
      publicKey = abytes2(publicKey, void 0, "publicKey");
      const pubLens = getPublicKeyLengths();
      if (!pubLens.includes(publicKey.length))
        throw new RangeError(`"publicKey" expected Uint8Array of length ${pubLens.join(" or ")}, got length=${publicKey.length}`);
      message = validateMsgAndHash(message, prehash);
      if (!isBytes2(signature)) {
        const end = signature instanceof Signature ? ", use sig.toBytes()" : "";
        throw new TypeError("verify expects Uint8Array signature" + end);
      }
      validateSigLength(signature, format);
      try {
        const sig = Signature.fromBytes(signature, format);
        const P = Point.fromBytes(publicKey);
        if (P.is0())
          return false;
        if (lowS && sig.hasHighS())
          return false;
        const { r, s } = sig;
        const h = bits2int_modN(message);
        const is = Fn.inv(s);
        const u1 = Fn.create(h * is);
        const u2 = Fn.create(r * is);
        const R = Point.BASE.mulAddUnsafe(u1, P, u2);
        if (R.is0())
          return false;
        const q = R.toAffine();
        const v = Fn.create(q.x);
        if (v !== r)
          return false;
        if (format === "recovered" && sig.recovery !== getRecoveryBit(q.x, q.y, r))
          return false;
        return true;
      } catch (e) {
        return false;
      }
    }
    function recoverPublicKey(signature, message, opts2 = {}) {
      const { prehash } = validateSigOpts(opts2, defaultSigOpts);
      message = validateMsgAndHash(message, prehash);
      return Signature.fromBytes(signature, "recovered").recoverPublicKey(message).toBytes();
    }
    return Object.freeze({
      keygen,
      getPublicKey,
      getSharedSecret,
      utils,
      lengths,
      Point,
      sign,
      verify,
      recoverPublicKey,
      Signature,
      hash: hash_
    });
  }
  var divNearest, _0n5, _1n4, _2n2, _3n2, _4n3;
  var init_weierstrass = __esm({
    "node_modules/@noble/curves/abstract/weierstrass.js"() {
      init_hmac();
      init_utils();
      init_utils2();
      init_curve();
      init_der();
      init_modular();
      divNearest = (num, den) => (num + (num >= 0 ? den : -den) / _2n2) / den;
      _0n5 = /* @__PURE__ */ BigInt(0);
      _1n4 = /* @__PURE__ */ BigInt(1);
      _2n2 = /* @__PURE__ */ BigInt(2);
      _3n2 = /* @__PURE__ */ BigInt(3);
      _4n3 = /* @__PURE__ */ BigInt(4);
    }
  });

  // node_modules/@noble/curves/nist.js
  var p256_CURVE, p256_Point, p256;
  var init_nist = __esm({
    "node_modules/@noble/curves/nist.js"() {
      init_sha2();
      init_weierstrass();
      p256_CURVE = /* @__PURE__ */ (() => ({
        p: BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff"),
        n: BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551"),
        h: BigInt(1),
        a: BigInt("0xffffffff00000001000000000000000000000000fffffffffffffffffffffffc"),
        b: BigInt("0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b"),
        Gx: BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296"),
        Gy: BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5")
      }))();
      p256_Point = /* @__PURE__ */ weierstrass(p256_CURVE);
      p256 = /* @__PURE__ */ ecdsa(p256_Point, sha256);
    }
  });

  // src/lib/licenseCrypto.ts
  var licenseCrypto_exports = {};
  __export(licenseCrypto_exports, {
    b64urlToBytes: () => b64urlToBytes,
    bytesToB64url: () => bytesToB64url,
    es256Verify: () => es256Verify,
    sha256B64url: () => sha256B64url,
    utf8Bytes: () => utf8Bytes
  });
  function utf8Bytes(text) {
    const out = [];
    for (let i = 0; i < text.length; i++) {
      let c = text.charCodeAt(i);
      if (c >= 55296 && c <= 56319) {
        const d = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
        if (d >= 56320 && d <= 57343) {
          c = 65536 + (c - 55296 << 10) + (d - 56320);
          i++;
        } else c = 65533;
      } else if (c >= 56320 && c <= 57343) c = 65533;
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
      else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
    }
    return new Uint8Array(out);
  }
  function bytesToB64url(d) {
    var _a, _b;
    let s = "";
    for (let i = 0; i < d.length; i += 3) {
      const n = d[i] << 16 | ((_a = d[i + 1]) != null ? _a : 0) << 8 | ((_b = d[i + 2]) != null ? _b : 0);
      s += B64URL[n >> 18 & 63] + B64URL[n >> 12 & 63];
      if (i + 1 < d.length) s += B64URL[n >> 6 & 63];
      if (i + 2 < d.length) s += B64URL[n & 63];
    }
    return s;
  }
  function b64urlToBytes(s) {
    const t2 = s.replace(/=+$/, "");
    if (t2.length % 4 === 1) return null;
    const out = [];
    let buf = 0;
    let bits = 0;
    for (let i = 0; i < t2.length; i++) {
      const v = B64_INDEX[t2[i]];
      if (v === void 0) return null;
      buf = buf << 6 | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push(buf >> bits & 255);
      }
    }
    return new Uint8Array(out);
  }
  function sha256B64url(text) {
    return bytesToB64url(sha256(utf8Bytes(text)));
  }
  function es256Verify(signingInput, signatureB64, jwk) {
    const x = b64urlToBytes(jwk.x);
    const y = b64urlToBytes(jwk.y);
    const sig = b64urlToBytes(signatureB64);
    if (!x || !y || !sig || x.length !== 32 || y.length !== 32 || sig.length !== 64) return false;
    const pub = new Uint8Array(65);
    pub[0] = 4;
    pub.set(x, 1);
    pub.set(y, 33);
    return p256.verify(sig, utf8Bytes(signingInput), pub, { prehash: true, lowS: false });
  }
  var B64URL, B64_INDEX;
  var init_licenseCrypto = __esm({
    "src/lib/licenseCrypto.ts"() {
      "use strict";
      init_sha2();
      init_nist();
      B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
      B64_INDEX = {};
      for (let i = 0; i < 64; i++) B64_INDEX[B64URL[i]] = i;
      B64_INDEX["+"] = 62;
      B64_INDEX["/"] = 63;
    }
  });

  // src/lib/perf.ts
  var t0 = Date.now();
  var side = "code";
  function perfLog(label, ms) {
    const now = Date.now();
    console.log(`[DSL perf] ${side} t=${now % 1e6} +${now - t0}ms ${label}${ms != null ? ` (${ms}ms)` : ""}`);
  }
  async function perfTime(label, fn) {
    const s = Date.now();
    try {
      return await fn();
    } finally {
      perfLog(label, Date.now() - s);
    }
  }
  var acc = /* @__PURE__ */ new Map();
  function perfAdd(name, ms) {
    var _a;
    const a = (_a = acc.get(name)) != null ? _a : { ms: 0, n: 0 };
    a.ms += ms;
    a.n++;
    acc.set(name, a);
  }
  function perfSync(name, fn) {
    const s = Date.now();
    try {
      return fn();
    } finally {
      perfAdd(name, Date.now() - s);
    }
  }
  async function perfAsync(name, fn) {
    const s = Date.now();
    try {
      return await fn();
    } finally {
      perfAdd(name, Date.now() - s);
    }
  }
  function perfDump(label) {
    const parts = [...acc.entries()].sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => `${k}=${v.ms}ms/${v.n}`);
    acc.clear();
    perfLog(`${label} \xB7 ${parts.join(" ")}`);
  }

  // src/lib/sharedMains.ts
  function createSharedRead(collect) {
    let cur = null;
    return (reqId, nodeIds, who, arg) => {
      if (reqId == null) return collect(arg);
      const key = (nodeIds != null ? nodeIds : []).join(",");
      if (!cur || cur.reqId !== reqId || cur.key !== key) cur = { reqId, key, p: collect(arg), pts: false, find: false };
      const s = cur;
      s[who] = true;
      if (s.pts && s.find) cur = null;
      return s.p;
    };
  }

  // src/shared/messages.ts
  function post(msg) {
    figma.ui.postMessage(msg);
  }

  // src/lib/i18n.ts
  var STRINGS = {
    // 공통 진행/상태
    "common.exporting": "Exporting\u2026",
    "common.verifying": "Checking key\u2026",
    "common.running": "Running\u2026",
    // 팔레트
    "palette.invalidHex": "Enter the base color as #RRGGBB",
    "palette.invalidHex2": "Enter the second color as #RRGGBB",
    // 추출 / 토큰 생성
    // 바인딩(적용)
    "apply.cancelRequested": "Canceling\u2026",
    // 연결 목록의 속성 이름 — API 필드명 대신 디자인 말(원래 이름은 툴팁으로).
    "bind.layerSelectTip": "Click to select this layer on the canvas",
    // 리네임
    "rename.none": "No names to change",
    // 마법사
    // 다크 테마 생성
    "dark.hint": "Connects Semantic to Global steps for Dark",
    "dark.hintTip": "Backgrounds get dark surfaces, text and borders get flipped lightness. Text keeps 4.5:1 contrast, icons 3:1, and your own Dark edits stay.",
    "dark.genBtn": "Create Dark",
    // 내보내기
    "export.saved": "File saved",
    "export.empty": "No variables to export \u2014 create some first",
    // 라이선스
    "license.needKey": "Enter a license key",
    // 유료 게이팅
    // 마법사 단계 라벨(WIZARD_STEPS id 기준) + 건너뜀 사유
    "wizard.step.create": "Create",
    "wizard.step.dark": "Dark mode",
    "wizard.step.textStyles": "Text styles",
    "wizard.step.bind": "Connect",
    "wizard.step.rename": "Rename layers",
    // 역할 매핑 단계 — 쓰임 역할은 만들기 단계가 이미 만들었을 때(§2.12 12.10).
    // 바인딩 스킵 사유(라벨 맵)
    "reason.no-match": "No match",
    "reason.already-bound": "Already connected",
    "reason.deleted-var": "Connected to a deleted variable",
    "reason.changed": "Changed in the meantime",
    "reason.error": "Connection failed",
    "reason.size-fraction": "Fractional size (whole numbers only)",
    "reason.fraction": "Fractional value (whole numbers only)",
    // 마법사 시퀀서 단계 결과
    "wizard.seq.stoppedPrev": "Skipped \u2014 previous step stopped",
    "wizard.seq.createDone": "{created} new \xB7 {updated} updated",
    "wizard.seq.dark": "Filled {filled} Dark {filled#value|values}",
    "wizard.seq.darkScale": " \xB7 {g} {g#step|steps} created",
    "wizard.seq.darkModeCreated": " \xB7 Dark mode created",
    "wizard.seq.darkKept": " \xB7 kept {n} Semantic {n#variable|variables} you edited",
    "wizard.seq.darkUpToDate": "All Dark values already filled",
    "wizard.seq.darkMigrate": "Dark needs updating \u2014 press \u201CCreate Dark\u201D in Tools",
    "wizard.seq.darkNoTarget": "Skipped \u2014 create Semantic variables first",
    "wizard.seq.darkNothing": "No Semantic color points to a Global",
    "wizard.seq.textStyles": "{created} new \xB7 {updated} updated",
    "wizard.seq.textStylesLinked": " \xB7 connected to {a} text {a#layer|layers}",
    "wizard.seq.textStylesMissing": " \xB7 {k} to check",
    "wizard.seq.textStylesNoRow": "{n} text {n#style uses|styles use} plain values \u2014 no Global row",
    // 결과 줄 tip 첫 줄(B.100)
    "wizard.seq.renameDone": "Renamed {count} {count#layer|layers}",
    "wizard.seq.bindDone": "Connected {n} {n#spot|spots}",
    "wizard.seq.bindRoles": " \xB7 {k} new Semantic",
    "wizard.seq.bindTs": " \xB7 {t} text style {t#spot|spots}",
    "wizard.seq.bindTsOnly": "Connected {t} text style {t#spot|spots}",
    "wizard.seq.bindNoneOn": "Nothing turned on to connect",
    "wizard.seq.bindTsFail": " \xB7 couldn't connect text styles",
    "wizard.seq.bindNone": "Connected 0 spots \u2014 no values match a variable",
    "wizard.seq.bindAllBound": "Connected 0 spots \u2014 all already connected",
    "wizard.seq.bindAllOff": "Connected 0 spots \u2014 the rest are turned off",
    // 마법사 완료 요약(summarize, wizard.ts)
    /* ---------- 정적 HTML 라벨(ui.html, data-i18n[-html]) ---------- */
    "common.cancel": "Cancel",
    "v4.colEmpty": "No variables in this collection",
    "apply.done": "Connected \u201C{name}\u201D to {n} {n#layer|layers}",
    "apply.changedColor": " \xB7 color changed",
    "apply.changedValue": " \xB7 value changed",
    "apply.skipped": " \xB7 {m} skipped",
    "apply.undo": " \xB7 {undo} to undo",
    "apply.none": "No spots to connect in the selection: {name}",
    "apply.otherKind": "Couldn't pick a property for this variable",
    "apply.failed": "Couldn't connect \u2014 try again",
    "apply.elsewhere": "Connect elsewhere",
    "apply.notInScope": "Not in this variable's scope",
    "apply.t.fill": "Fill",
    "apply.t.stroke": "Stroke color",
    "apply.t.text": "Text color",
    "apply.t.shadow": "Shadow color",
    "apply.t.gap": "Gap",
    "apply.t.padding": "Padding (all sides)",
    "apply.t.padding-top": "Top",
    "apply.t.padding-bottom": "Bottom",
    "apply.t.padding-left": "Left",
    "apply.t.padding-right": "Right",
    "apply.t.radius": "All 4 corners",
    "apply.t.radius-tl": "Top left",
    "apply.t.radius-tr": "Top right",
    "apply.t.radius-bl": "Bottom left",
    "apply.t.radius-br": "Bottom right",
    "apply.reason.no-scope": "No property in its scope",
    "apply.reason.no-prop": "Layer has no such property",
    "apply.reason.not-autolayout": "Not auto layout",
    "apply.reason.no-stroke": "No visible stroke",
    "apply.reason.no-shadow": "No shadow",
    "apply.reason.font": "Font not loaded",
    "apply.reason.empty-text": "Empty text",
    "apply.reason.other-kind": "No property to connect",
    "apply.reason.error": "Rejected by Figma",
    "vm.duplicate": "Duplicate",
    "vm.delete": "Delete",
    "vm.copiedShort": "Copied",
    "vm.copyFailedShort": "Couldn't copy",
    "list.createVar": "Create variable",
    "newVar.type": "Type",
    "newVar.tColor": "Color",
    "newVar.tNumber": "Number",
    "newVar.tString": "String",
    "newVar.tBool": "Boolean",
    "newVar.create": "Create",
    "newVar.creating": "Creating\u2026",
    "newVar.busy": "Creating\u2026",
    "newVar.created": "Variable created \xB7 {undo} to undo",
    "newVar.failed": "Couldn't create \u2014 try again",
    "newVar.dupFailed": "Couldn't duplicate \u2014 try again",
    "newVar.newCollection": "Variables (new)",
    "del.title": "Delete variable \u201C{name}\u201D?",
    "del.aliases": "{m} {m#variable|variables} pointing here will lose their target",
    "del.layers": "Connected layers and styles will lose this variable",
    "del.confirm": "Delete",
    "del.done": "Variable deleted \xB7 {undo} to undo",
    "del.failed": "Couldn't delete \u2014 try again",
    "detail.selectAll": "Select all",
    "detail.usesNoSel": "Select layers to search inside them",
    "edit.goTarget": "Go to target",
    "edit.pickFilterFit": "Same property",
    "edit.pickFilterAll": "Show all",
    "edit.pickFilterAria": "Filter candidates",
    "op.applyVar": "Connect variable",
    "op.createVar": "Create variable",
    "op.dupVar": "Duplicate",
    "op.delVar": "Delete",
    "create.sumManual": " \xB7 {n} skipped (your own variables)",
    "common.close": "Close",
    // 변수 관리(넓은 화면)
    "vm.search": "Search variables",
    "vm.copyName": "Copy name",
    "vm.copyCss": "Copy CSS name",
    "vm.detail": "Details",
    // 변수 고치기(§4.4 고치기, PR 3.5)
    "edit.name": "Name",
    "edit.nameAria": "Name (full path)",
    "edit.valueAria": "{mode} value",
    "edit.save": "Save",
    "edit.savingBtn": "Saving\u2026",
    "edit.saving": "Saving\u2026",
    "edit.noChange": "Nothing changed",
    "edit.checkInput": "Check your input",
    "edit.deleted": "This variable was deleted",
    "edit.conflict": "Changed elsewhere \u2014 close and open again",
    "edit.maybeSaved": "May have saved \u2014 close and open again",
    "edit.partial": "Only part was saved",
    "edit.closedMissing": "Not in the list now: {name}",
    "edit.closedPartialMissing": "Partly saved \xB7 not in the list: {name}",
    "edit.nameEmptySeg": "Name has an empty part between \u201C/\u201D",
    "edit.nameDup": "This collection already has that name",
    "edit.nameRejected": "Figma doesn't accept this name",
    "edit.valueRejected": "Figma doesn't accept this value",
    "edit.scopeRejected": "Figma doesn't accept this scope",
    "edit.tabProps": "Properties",
    // 상세 팝업 탭(§4.8 VF-D35)
    "edit.tabsAria": "Variable info",
    "edit.saveFailed": "Couldn't save \u2014 try again",
    "edit.errColor": "Enter as #RRGGBB",
    "edit.errNumber": "Enter a number",
    "edit.errNeedValue": "Enter a value",
    "edit.targetDeleted": "The target variable was deleted",
    "edit.deletedTarget": "(deleted variable)",
    "edit.changesHead": "What changes on save",
    "edit.groupMove": "Group move: {from} \u2192 {to}",
    "edit.newGroup": "(new group)",
    "edit.groupEmptied": "\xB7 group \u201C{group}\u201D becomes empty and is removed",
    "edit.cssLabel": "CSS:",
    "edit.cssClash": "\xB7 same CSS name as \u201C{name}\u201D",
    "edit.pickAria": "Choose a target for {mode}",
    "edit.pickSearch": "Search by variable name",
    "edit.writeValue": "Use value",
    "edit.pickOutOfRules": "Target is outside the rules \u2014 can't re-pick",
    "edit.pickNoMatch": "No matching variables",
    "edit.confirm": "Discard your changes?",
    "edit.discard": "Discard",
    "edit.keep": "Keep editing",
    "vm.noTier": "None",
    "vm.tierWhyOwned": "Plugin collection",
    "vm.tierWhyEmpty": "No variables to judge, so None",
    "vm.tierWhyName": "Name has Component, so Component",
    "vm.tierWhyAlias": "{a} of {n} point to others, so {tier}",
    "vm.tierWhyDirect": "{d} of {n} have direct values, so Global",
    "vm.dCollection": "Collection",
    "vm.dScopes": "Scope",
    // 상세 팝업 용도 고르기(ia-v4 §4.8 V-F4) — 피그마 용도 23개의 한글 이름(층 목록). 채움 하위는 요약에서 scope.sum.*.
    "scope.ALL_SCOPES": "All properties",
    "scope.ALL_FILLS": "Fill",
    "scope.FRAME_FILL": "Frame",
    "scope.SHAPE_FILL": "Shape",
    "scope.TEXT_FILL": "Text",
    "scope.STROKE_COLOR": "Stroke",
    "scope.EFFECT_COLOR": "Effects",
    "scope.CORNER_RADIUS": "Corner radius",
    "scope.WIDTH_HEIGHT": "Width and height",
    "scope.GAP": "Gap",
    "scope.STROKE_FLOAT": "Stroke",
    "scope.OPACITY": "Layer opacity",
    "scope.COLOR_OPACITY": "Color opacity",
    "scope.EFFECT_FLOAT": "Effects",
    "scope.TEXT_CONTENT": "Text content",
    "scope.FONT_WEIGHT": "Font weight",
    "scope.FONT_SIZE": "Font size",
    "scope.LINE_HEIGHT": "Line height",
    "scope.LETTER_SPACING": "Letter spacing",
    "scope.PARAGRAPH_SPACING": "Paragraph spacing",
    "scope.PARAGRAPH_INDENT": "Paragraph indent",
    "scope.FONT_FAMILY": "Font family",
    "scope.FONT_STYLE": "Font style",
    "scope.sum.FRAME_FILL": "Frame fill",
    "scope.sum.SHAPE_FILL": "Shape fill",
    "scope.sum.TEXT_FILL": "Text fill",
    "scope.textHead": "Text",
    "scope.none": "None \u2014 won't show in any property",
    "scope.boolNone": "Boolean variables can't have a scope",
    "scope.emptyNote": "This variable won't show in any property",
    "vm.dDesc": "Description",
    "vm.dNoUses": "Not used in the selection",
    // 탭
    // IA v3 레이어 › 연결(§4.6)
    // 단계 표시 · 버튼(§4.6 그림 개편 — "찾기"는 이전의 "미리보기")
    "bind.link": "Connect",
    "bind.linkN": "Connect {n} {n#spot|spots}",
    "bind.finding": "Finding\u2026",
    "bind.findFailedLock": "Couldn't read the selection \u2014 press \u201CTry again\u201D",
    "bind.needOn": "Turn on a variable to connect",
    // 빈 상태(목록 자리)
    // 배지 줄
    // 트리 목록(IA v4 §2.7)
    "tree.count": "{n}",
    "tree.places": "{n} {n#spot|spots}",
    "tree.expand": "Expand",
    "tree.collapse": "Collapse",
    "tree.headAria": "Turn all in {name} on or off",
    "v4.bindTop": "Only turned-on spots get connected",
    "bind.allOn": "All on",
    "bind.allOff": "All off",
    // 변수 카드 "값 → 변수"
    "bind.count": "{k} {k#spot|spots}",
    "bind.switchAria": "Connect {name}",
    // 연결 후 결과 카드
    "bind.candChanged": "Spots changed \xB7 {a} added \xB7 {b} removed",
    // IA v3 변수 탭(§4.2~§4.4)
    "var.loading": "Loading variable\u2026",
    "wizard.toBind": "Connect \u2192",
    "list.big": "Selection is large, so it isn't read automatically",
    "list.bigCount": "{n} {n#layer|layers}",
    "list.bigCountCapped": "{n}+ layers",
    "list.read": "Read",
    "list.sideColAria": "{name}, level {badge}, {num}",
    "list.noGroup": "(no group)",
    "list.rebase": "Read again",
    "list.noMatch": "No variables match \u201C{q}\u201D",
    "list.searchClear": "Clear search",
    "list.libVar": "Library variable \xB7 managed in its source file",
    "select.capped": "Selected only {found} of {requested} {requested#layer|layers}",
    "select.none": "Layers not found \u2014 deleted or on another page",
    "select.partial": "Selected {found} {found#layer|layers} \u2014 {missing} not found",
    "list.dUses": "Used in",
    "list.detailBig": "Selection is large, so it isn't searched automatically",
    "list.find": "Find",
    "list.usesMore": "+{n} more",
    "tab.variables": "Variables",
    "tab.select": "Selection",
    "tab.tools": "Tools",
    // 도구 탭(ia-v4 §4.11a "S-6b" — B.56)
    "tools.intro": "Creates in the file \u2014 no selection needed",
    "tools.palette": "Brand palette",
    "tools.paletteSub": "Steps, harmony and neutrals from a base color",
    "tools.dark": "Dark mode",
    "tools.darkSub": "Fills Dark values by flipping Light colors",
    "tools.textStyles": "Text styles",
    "tools.textStylesSub": "Default steps or selected text as text styles",
    // 스타일 → 변수(ia-v4 §4.11b — B.127 · 부록 B.127 키 표)
    "tools.stv": "Styles to variables",
    "tools.stvSub": "Connect variables to local styles",
    "stv.hint": "Local styles only \xB7 layers stay the same",
    "stv.reading": "Reading styles\u2026",
    "stv.readFail": "Couldn't read styles",
    "stv.needOn": "Turn on styles to connect",
    "stv.readAgain": "Read again",
    "stv.grpColor": "Color",
    "stv.grpText": "Text",
    "stv.grpEffect": "Effect",
    "stv.grpCount": "{n} {n#style|styles}",
    "stv.whyConnected": "Already connected",
    "stv.whyPaint": "Not a solid color",
    "stv.whyNoShadow": "No shadow color",
    "stv.whyNothing": "Nothing to connect",
    "stv.whyChanged": "Changed since read",
    "stv.pctKept": "{n}% kept",
    "stv.propSize": "Font size",
    "stv.propLh": "Line height",
    "stv.propLs": "Letter spacing",
    "stv.propFont": "Font",
    "stv.sum": "{c} new {c#variable|variables}",
    "stv.sumSkip": " \xB7 {h} skipped",
    "stv.sumNone": "No new variables",
    "stv.run": "Connect {s} {s#style|styles}",
    "stv.empty": "No local color, text or effect styles",
    "stv.running": "Connecting styles\u2026",
    "stv.done": "\u2713 {s} {s#style|styles} connected \xB7 {c} new {c#variable|variables}",
    "stv.reused": "{r} reused",
    "stv.skipped": "{h} skipped",
    "stv.failed": "{f} failed",
    "stv.doneHint": "Layers using these styles now use the variables",
    "stv.view": "View variables",
    "stv.doneBtn": "Done",
    // 컴포넌트 만들기(docs/component-system/generator.md §3.1 — B.106 분석 · 결과)
    "tools.component": "Create components",
    "tools.componentSub": "Components and sets from frames inside a frame",
    "tools.beta": "Beta \xB7 Free",
    // Arrange variants(ia-v4 §4.12 — B.130)
    "tools.arrange": "Arrange variants",
    "tools.arrangeSub": "Line up a set's variants in a labeled grid",
    "tools.free": "Free",
    "av.hint": "Lines up variants in a grid \u2014 names unchanged",
    "av.setHead": "Component set",
    "av.setMeta": "{props} \xB7 {n} {n#variant|variants}",
    "av.layout": "Layout",
    "av.cols": "Columns",
    "av.rows": "Rows",
    "av.groups": "Groups",
    "av.none": "None",
    "av.labels": "Show labels",
    "av.cells": "{c} {c#cell|cells}",
    "av.emptyPart": " \xB7 {e} empty",
    "av.emptyNote": "Empty cells have no variant \u2014 nothing is created",
    "av.undoNote": "Arranged before",
    "av.undo": "Undo arrange",
    "av.footCount": "{n} {n#variant|variants}",
    "av.run": "Arrange",
    "av.reading": "Reading selection\u2026",
    "av.block.none": "Select a component set or variant",
    "av.block.multi": "Select one component set",
    "av.block.notSet": "This isn't part of a component set",
    "av.block.remote": "Library set \u2014 open its file to arrange",
    "av.block.otherPage": "Set is on another page \u2014 open it first",
    "av.block.autoLayout": "Uses auto layout \u2014 turn it off first",
    "av.block.tooMany": "This set has more than 400 variants",
    "av.block.setErrors": "Fix the set's variant names in Figma first",
    "av.block.error": "Couldn't read the selection \u2014 try again",
    "av.done": "Arranged {n} {n#variant|variants}",
    "av.donePart": " \xB7 {e} empty",
    "av.warn.skipped": " \u2014 labels skipped",
    "av.warn.font": "Couldn't load Inter or Roboto",
    "av.warn.parentLayout": "Parent uses auto layout",
    "av.undone": "Put {n} {n#variant|variants} back",
    "av.err.changed": "The set changed \u2014 check it and arrange again",
    "av.err.undoChanged": "The set changed \u2014 can't undo",
    "op.avArrange": "Arrange variants",
    "op.avUndo": "Undo arrange",
    "cg.stepsAria": "Steps",
    "cg.stepAnalyze": "Analyze",
    "cg.stepPreview": "Preview",
    /* 2 미리보기(generator.md §3.7 — B.115) */
    "cg.toMake": "3 Create \u2192",
    "cg.backPreview": "\u2039 2 Preview",
    "cg.backList": "\u2039 Back to list",
    "cg.pvHead": "Frame \u201C{name}\u201D \xB7 {a} component {a#set|sets} \xB7 {b} {b#component|components}",
    "cg.pvApplied": " \xB7 {a} already applied",
    "cg.previewHint": "Sets that are ready are on. Turn off what you don\u2019t need.",
    "cg.previewHintNone": "Turn on what to create.",
    "cg.pvSecSet": "Component sets \xB7 {s} / {a} on",
    "cg.pvSecSingle": "Components \xB7 {s} / {b} on",
    "cg.pvSecBlocked": "Can\u2019t combine \xB7 {c}",
    "cg.pvDetail": "Analysis details \xB7 {i} existing {i#instance|instances} \xB7 {j} {j#icon|icons}",
    "cg.detailName": "Analysis details",
    "cg.pvVariant": "{v} {v#variant|variants}",
    "cg.pvVariantOf": "{s} of {m} {m#variant|variants}",
    "cg.offFixNote": "Finish the variants first",
    "cg.pvAfterConfig": "Properties and variables show once the variants are done",
    "cg.pvFix": " \xB7 fix the variants",
    "cg.pvKind.TEXT": "Text",
    "cg.pvKind.BOOLEAN": "Boolean",
    "cg.pvKind.INSTANCE_SWAP": "Swap",
    "cg.pvKind.VARIANT": "Variant",
    "cg.pvEdit": "Edit",
    "cg.pvBoolOn": "Shown",
    "cg.pvBoolOff": "Hidden",
    "cg.pvIconMore": " +{n}",
    "cg.pvRowsMore": "+{n} more \u2014 Edit to see all",
    "cg.pvOffMore": "{n} more {n#component|components} (off)",
    "cg.pvFoldAria": "Show properties of {name}",
    "cg.pvMore": " +{n} more",
    "cg.thumbMore": "+{n}",
    "cg.pvMoreBtn": "More \xB7 {c} can\u2019t combine \xB7 analysis details",
    "cg.pvMoreBtn0": "More \xB7 analysis details",
    "cg.pvNameErr": " \xB7 {x} name {x#error|errors}",
    "cg.pvPropNone": "No properties",
    "cg.pvSummary": "{k} {k#item|items} \xB7 {n} {n#variant|variants}",
    "cg.pvLockFix": "Fix the variants first",
    "cg.pvBandSet": "As a set",
    "cg.pvBandOne": "As a component",
    "cg.pvBandAxes": "{axes} = {variant} \xB7 default {combo}",
    "cg.pvBandProps": "{p} {p#property|properties}",
    "cg.tabConfig": "Variants",
    "cg.tabPropsN": "Properties {p}",
    "cg.tabMapN": "Variables {r}",
    "cg.pvCombosHead": "Variants to create \xB7 {s} / {m}",
    "cg.pvCombosOff": "Turn on to create all found variants",
    "cg.setOn": "Create as set",
    "cg.setOff": "Don't create as set",
    "cg.previewOffHint": "Turn on to edit",
    "cg.frameLabel": "Frame to analyze",
    "cg.frameMeta": "FRAME \xB7 {n} {n#layer|layers} \xB7 {w} \xD7 {h}",
    "cg.readOnlyNote": "Analyzing doesn't change the file. Creating works on copies and keeps the originals.",
    "cg.reading": "Reading selection\u2026",
    "cg.pickFrame": "Select a frame on the canvas",
    "cg.oneFrame": "Only one frame can be analyzed",
    "cg.tooMany": "Too many layers \u2014 the limit is 2,000",
    "cg.peekError": "Couldn't read the selection \u2014 select again",
    "cg.analyze": "Analyze",
    "cg.analyzing": "Analyzing\u2026",
    "cg.reanalyze": "Refresh",
    "cg.treeHead": "Layer structure",
    "cg.candHead": "Analysis result",
    "cg.candSub": "(what we found)",
    "cg.secSummary": "Summary",
    "cg.summary": "Found {n} \xB7 sets {g} \xB7 components {s} \xB7 instances {i}",
    "cg.summaryHeld": "Not included {h}",
    "cg.statusDone": "Analysis done",
    "cg.secSets": "Component sets found",
    "cg.setHead": "{label} \xD7 {k}",
    "cg.evCount": "{e} {e#clue|clues}",
    "cg.ev.namePattern": "Name pattern:",
    "cg.ev.parentPath": "Parent path:",
    "cg.ev.propDiff": "Property differences:",
    "cg.evParent": "Same parent {name}",
    "cg.evConflictName": "Shapes differ \u2014 base names {names}",
    "cg.evConflictDiff": "Shapes differ \u2014 differences don\u2019t line up: {d}",
    "cg.evSupport": "Supports \u2014 {d}",
    "cg.evNone.singleLevel": "Doesn't apply \u2014 one name level",
    "cg.evNone.noAxisWords": "Doesn't apply \u2014 no Variant words",
    "cg.evNone.parent": "Doesn't apply \u2014 different parents",
    "cg.evNone.same": "Doesn't apply \u2014 no differences",
    "cg.evNone.textOnly": "Doesn't apply \u2014 only text differs",
    "cg.diff.size": "{k} {k#size|sizes}",
    "cg.diff.fill": "{k} {k#fill|fills}",
    "cg.diff.stroke": "{k} {k#stroke|strokes}",
    "cg.diff.visible": "{k} visibility {k#state|states}",
    "cg.diff.instanceMain": "{k} main {k#component|components}",
    "cg.diff.text": "{k} {k#text|texts}",
    "cg.axisLabel": "Variant:",
    "cg.diffLabel": "Differences:",
    "cg.axisLine": "{axis} = {values}",
    "cg.combos": "{m} of {p} {p#variant|variants} found",
    "cg.missingLabel": "Missing variants:",
    "cg.missingTail": "{list} \u2014 won't create",
    "cg.dupes": "{k} identical variants \u2014 only one can be used",
    "cg.membersLabel": "Frames:",
    "cg.secSingles": "Components found",
    "cg.grpPlain": "Frames",
    "cg.grpIcon": "Icon frames",
    "cg.secInstances": "Existing instances",
    "cg.secProps": "Properties found",
    "cg.grpText": "Text",
    "cg.grpBoolean": "Boolean",
    "cg.secHeld": "Not included",
    "cg.held.conflict": "Not included \xB7 shapes differ",
    "cg.held.noAxis": "Not included \xB7 no variant names",
    "cg.held.changed": "Not included \xB7 changed while analyzing",
    "cg.held.insideComponent": "Not included \xB7 inside a component",
    "cg.heldMembersNote": "These frames can still be made one by one",
    "cg.noAxisNote": "Name the options to turn it on",
    "cg.none": "None",
    "cg.tailCand": "Found",
    "cg.tailLocked": "Locked",
    "cg.tailComponent": "Existing component \u2014 unchanged",
    "cg.tailParent": "Inside {name}",
    "cg.tailIn": "In {name}",
    "cg.tailInHint": "In {name} ({hint})",
    "cg.tailBoolLink": "Can also be a Boolean",
    "cg.tailCandLink": "Can also be a component",
    "cg.mixed": "Mixed styles",
    "cg.tailHorizontal": "Horizontal",
    "cg.tailVertical": "Vertical",
    "cg.tailGrid": "Grid",
    "cg.tailInstance": "Instance",
    "cg.tailHidden": "Hidden",
    "cg.tailImage": "Image fill",
    "cg.tailVars": "{n} {n#variable|variables}",
    "cg.tailShown": "Visible",
    "cg.tailHiddenOf": "Hidden {k}/{n}",
    "cg.tailSwap": "Swap",
    "cg.tailLibrary": "Library",
    "cg.tailNoMain": "Couldn't read main component",
    "cg.tailHiddenNow": "Hidden now",
    "cg.tailIcon": "Icon",
    "cg.moreRows": "{n} more {n#row|rows}",
    "cg.boundSummary": "{n} {n#place|places} use variables \u2014 {groupsPart}",
    "cg.boundNone": "Nothing uses variables",
    "cg.bound.fill": "Fill {n}",
    "cg.bound.stroke": "Stroke {n}",
    "cg.bound.space": "Padding \xB7 gap {n}",
    "cg.bound.radius": "Radius {n}",
    "cg.bound.size": "Size {n}",
    "cg.bound.text": "Text {n}",
    "cg.bound.other": "Other {n}",
    "cg.imageNote": "Image fills can't be properties \u2014 override on instances",
    "cg.err.gone": "Couldn't find the frame to analyze",
    "cg.err.notFrame": "Only frames can be analyzed",
    "cg.err.tooMany": "Too many layers \u2014 the limit is 2,000",
    "cg.errAction": "Select the frame again, then analyze",
    // 3단계 검토 · 4단계 범위(generator.md §3.2 — B.107a · CG7-D1–CG7-D9)
    "cg.blocked.conflict": "Shapes differ \u2014 make them one by one",
    "cg.blocked.changed": "Changed while analyzing \u2014 analyze again",
    "cg.subHintSet": "Rename variants and values if you like. Pick the default. \u201CAuto\u201D means we filled it in",
    "cg.subHintNoAxis": "Name the variant and its values to combine these. Values come from the {from}.",
    "cg.subHintNoAxisPlain": "Name the variant and its values to combine these.",
    "cg.prefill.instanceMain": "main component name",
    "cg.prefill.fill": "fill color",
    "cg.auto": "Auto",
    "cg.axisName": "Variant name",
    "cg.axisValues": "Values",
    "cg.axisPlaceholder": "e.g. Type \xB7 State",
    "cg.colDefault": "Default",
    "cg.colMember": "Frame",
    "cg.colCombo": "Variant",
    "cg.colValue": "Value",
    "cg.colUse": "Frame to use",
    "cg.defaultAria": "{name} \u2014 default variant",
    "cg.useAria": "{name} \u2014 frame for this variant",
    "cg.valueAria": "{name} \u2014 value",
    "cg.axisAria": "Variant {n} name",
    "cg.valueOfAria": "Variant {n} value {v}",
    "cg.missingLine": "Missing variants: {list} \u2014 won't create",
    "cg.issue.dupPick": "Some frames look the same \u2014 pick one for each",
    "cg.issue.axisEmpty": "Enter a Variant name",
    "cg.issue.badChar": "Names can't use = or ,",
    "cg.issue.axisDup": "Variant names can't repeat",
    "cg.issue.values": "Values can't repeat or be empty",
    "cg.issue.noDefault": "Pick a default variant",
    "cg.blockedHint.conflict": "These frames differ too much to combine. Turn them on under Components",
    "cg.blockedHint.changed": "Frames changed while analyzing \u2014 analyze again",
    "cg.setScopeMissing": " \xB7 {x} missing {x#variant|variants} won't be created",
    "cg.defaultTail": "{name} \xB7 default",
    "cg.defaultLocked": "Default variant can't be off \u2014 change it above",
    "cg.notMade": "{combo} \u2014 won't create",
    "cg.tailConflictMember": "Shapes differ from similar frames",
    "cg.tailChangedMember": "Changed while analyzing",
    "cg.stepMake": "Create",
    "cg.makeHint": "Check what to create. Ones turned off won\u2019t be created.",
    "cg.makeSetTail": "{m} of {p} found \xB7 {s} to create",
    "cg.makeForced": "Inside another \u2014 created with it",
    "cg.makeCycle": "Contains itself \u2014 skipped",
    "cg.makeSummary": "{k} {k#item|items} \xB7 {n} {n#variant|variants} to create",
    // B.109 5단계 매핑(generator.md §3.4 — 2026-12-14 정밀 시안 확정 문구)
    "cg.stepMap": "Variables",
    "cg.mapOld": "Older analysis lacks size and color \u2014 analyze again",
    "cg.mapReading": "Reading variables\u2026",
    "cg.mapTailErr": " \xB7 {x} {x#error|errors}",
    "cg.mapNone": "No variables to connect",
    "cg.mapSummary": "{r} variable {r#link|links}",
    "cg.mapLockErr": "Turn off mismatched connections or choose other variables",
    "cg.mapLockMake": "Can create after variables are read",
    "cg.mapSubHint": "Only variables with the same value. Chosen automatically",
    "cg.mapDefault": " \xB7 default",
    "cg.mapColTarget": "Where",
    "cg.mapColCur": "Current value",
    "cg.mapColVar": "Variable",
    "cg.mapColVal": "Variable value",
    "cg.mapColState": "Status",
    "cg.mapRoot": "Root",
    "cg.mapPickNone": "None",
    "cg.mapNoOther": "No other variables with the same value",
    "cg.mapPickFirst": "Choose a variable first",
    "cg.mapSt.ok": "To connect",
    "cg.mapSt.existing": "Already connected \xB7 {name}",
    "cg.mapSt.mismatch": "Value differs",
    "cg.mapSt.scope": "Scope doesn't fit",
    "cg.mapSt.missing": "Variable missing",
    "cg.mapField.width": "Width",
    "cg.mapField.height": "Height",
    "cg.mapField.paddingTop": "Top padding",
    "cg.mapField.paddingRight": "Right padding",
    "cg.mapField.paddingBottom": "Bottom padding",
    "cg.mapField.paddingLeft": "Left padding",
    "cg.mapField.itemSpacing": "Gap",
    "cg.mapField.radius": "Radius",
    "cg.mapField.radius.topLeft": "Top left radius",
    "cg.mapField.radius.topRight": "Top right radius",
    "cg.mapField.radius.bottomRight": "Bottom right radius",
    "cg.mapField.radius.bottomLeft": "Bottom left radius",
    "cg.mapField.strokeWeight": "Stroke weight",
    "cg.mapField.fill": "Fill",
    "cg.mapField.stroke": "Stroke color",
    "cg.mapField.fontSize": "Font size",
    // B.110 6단계 속성(generator.md §3.5 — 2026-12-14 정밀 시안 b110/v1 확정 문구)
    "cg.stepProps": "Properties",
    "cg.propSubHint": "Only properties turned on are created \xB7 auto-named",
    "cg.propNone": "No properties to create",
    "cg.propNoneOn": "No properties on",
    "cg.propLockName": "Fix the property names",
    "cg.propKind.TEXT": "Text",
    "cg.propKind.BOOLEAN": "Boolean",
    "cg.propKind.INSTANCE_SWAP": "Instance Swap",
    "cg.propColName": "Name",
    "cg.propColLayer": "Layer",
    "cg.propColDefault": "Default value",
    "cg.propColState": "Status",
    "cg.propIn": "{layer} \xB7 in {owner}",
    "cg.propShown": "Visible",
    "cg.propHidden": "Hidden",
    "cg.propLibrary": " \xB7 library",
    "cg.propSt.differs": "Differs by variant",
    "cg.propSt.mixed": "Mixed styles",
    "cg.propDiffersTip": "Values differ by variant, so it stays a variant difference",
    "cg.makePropTail": " \xB7 {p} {p#property|properties}",
    "cg.makeMapTail": " \xB7 {r} variable {r#link|links}",
    "cg.makeMapReading": " \xB7 reading variables\u2026",
    "cg.make": "Create",
    "cg.makeNone": "Turn on at least one item",
    "cg.needChild": "It\u2019s inside another \u2014 it has to be created too",
    "cg.nextNone": "Turn on at least one item",
    "cg.planErr": "The plan has things to fix",
    "cg.planIssue.propName": "Property name is empty",
    "cg.planIssue.propBadChar": "Names can't use = or ,",
    "cg.planIssue.propDup": "Property names repeat",
    "cg.planIssue.noValues": "No values",
    "cg.planIssue.valueName": "Value name is empty",
    "cg.planIssue.valueDup": "Value names repeat",
    "cg.planIssue.noDefault": "No default value",
    "cg.planIssue.notFound": "Couldn't find variants to create",
    "cg.planIssue.dupCombo": "A variant appears more than once",
    "cg.planIssue.defaultOutside": "Default variant is not among those to create",
    "cg.planIssue.mapping": "Some variable connections don't match",
    "cg.making": "Creating {name}",
    "cg.stopping": "Stopping\u2026",
    "cg.cancel": "Cancel",
    "cg.keepAsk": "Keep what was created?",
    "cg.keep": "Keep",
    "cg.rollback": "Undo all",
    // B.114 CG14-D2 — 머리 말 + 0이 아닌 숫자 조각(" · " 이음)
    "cg.resDone": "Created",
    "cg.resPartial": "Only some were created",
    "cg.resOkN": "{n} done",
    "cg.resCancelN": "{n} canceled",
    "cg.resFailN": "{n} failed",
    "cg.resMade": "Created",
    "cg.resFailed": "Couldn't create",
    "cg.resLine": "{name} \u2014 {reason}",
    "cg.genReason.changed": "Changed after analysis \xB7 analyze again",
    "cg.genReason.cancelHalf": "Canceled before finishing",
    "cg.genReason.cancelNone": "Canceled, not created",
    "cg.genReason.hasInstance": "Kept because it has instances",
    "cg.genReason.childFail": "Couldn\u2019t place the component inside it",
    "cg.genReason.save": "Couldn't save the record",
    "cg.genReason.error": "Couldn't create",
    "cg.genReason.deleteFail": "Couldn't delete",
    "cg.genReason.unclear": "Doesn\u2019t match the record \xB7 skipped",
    "cg.genReason.mapChanged": "Variable connections don't match \xB7 check in 2 Preview",
    "cg.genReason.mapFail": "Couldn't connect variables",
    "cg.genReason.propChanged": "Properties changed \xB7 check in 2 Preview",
    "cg.genReason.propFail": "Couldn't create properties",
    "cg.genReason.verify": "Check after creating didn't match",
    "cg.resVarChanged": "Variables changed during the run",
    "cg.clearRun": "Delete this run",
    "cg.toStart": "Start over",
    "cg.clearConfirm": "Deletes the components this run created",
    "cg.clearOk": "Delete",
    "cg.leftBand": "{n} couldn't be deleted",
    "cg.recOne": "1 unfinished run",
    "cg.recMany": "{n} unfinished runs",
    "cg.recRow": "{name} \xB7 {at} \xB7 item {i}/{m}",
    "cg.recOrphan": "{name} \xB7 no record",
    "cg.resume": "Continue",
    "cg.discard": "Delete",
    "cg.err.planStale": "The analysis record changed",
    "cg.errAction.planStale": "Refresh",
    "cg.err.genBusy": "Another run is in progress",
    "cg.err.genGone": "Couldn't find this run's record",
    "cg.err.genSave": "Couldn't save the record",
    "op.cgGenerate": "Create components",
    "op.cgClear": "Delete this run",
    "op.cgApply": "Apply",
    "op.cgRevert": "Restore originals",
    // 8단계 적용(generator.md §3.6 — B.111)
    "cg.stepApply": "Apply",
    "cg.toApply": "4 Apply \u2192",
    "cg.backMake": "\u2039 3 Create",
    "cg.backApply": "\u2039 4 Apply",
    "cg.applyHint": "Choose targets. Originals are hidden and instances placed.",
    "cg.applyMode": "Method",
    "cg.applyModeSel": "Selection",
    "cg.applyModeMan": "Manual",
    "cg.applyHead": "Targets \xB7 {a} on \xB7 {x} left out",
    "cg.applySrc.gen": "Created from",
    "cg.applySrc.selection": "Selection",
    "cg.applySrc.manual": "Manual",
    "cg.applyExTail": "Left out \xB7 {reason}",
    "cg.applyEx.gone": "Can't find it",
    "cg.applyEx.container": "This is the analyzed frame",
    "cg.applyEx.applied": "Already applied",
    "cg.applyEx.isInstance": "Already an instance",
    "cg.applyEx.inComponent": "Inside a component",
    "cg.applyEx.inInstance": "Inside an instance",
    "cg.applyEx.hidden": "Hidden",
    "cg.applyEx.locked": "Locked",
    "cg.applyEx.nested": "Inside {name}, changes with it",
    "cg.applyEx.noMatch": "No matching component",
    "cg.applyEx.structure": "Structure differs",
    "cg.applyEx.layout": "Can't move the position to an instance",
    "cg.applyEx.values": "Can't move values to an instance",
    "cg.applyEx.vars": "Can't move variable connections",
    "cg.applyEx.iconMissing": "No matching icon",
    "cg.diff.icon": "{k} {k#icon|icons}",
    "cg.iconSlotTail": "Used as Icon in {name}",
    "cg.makeIcons": " \xB7 {n} {n#icon|icons}",
    "cg.anSwapTail": "One component \xB7 Swap Icon",
    "cg.swapInnerTail": "Part of {name}",
    "cg.applyChecking": "Checking targets\u2026",
    "cg.applyEmpty": "No targets \u2014 select on the canvas, then add",
    "cg.applyAddSel": "Add selection",
    "cg.applyAddOne": "Add target",
    "cg.applyNote": "After applying, \u201CRestore originals\u201D in the result undoes it",
    "cg.apply": "Apply",
    "cg.applyNone": "Turn on at least one target",
    "cg.applySubAria": "{name} \u2014 choose a component",
    "cg.applySubHint": "Choose the component for this target",
    "cg.applyOwn": "Created from",
    "cg.applyNoOpt": "No matching component",
    "cg.applyPut": "Add",
    "cg.applyChange": "Change",
    "cg.applyPickNone": "Select a target on the canvas",
    "cg.applyPickOne": "Select just one target",
    "cg.applyHave": "Already in the list",
    "cg.applying": "{name} \xB7 {i}/{n}",
    "cg.applyResDone": "Applied",
    "cg.applyResPartial": "Only some were applied",
    "cg.applyResFailed": "Couldn't apply",
    "cg.applyReason.ok": "Applied",
    "cg.applyReason.changed": "Changed after checking",
    "cg.applyReason.kept": "Couldn't apply, left as is",
    "cg.applyReason.restored": "Couldn't apply, original shown again",
    "cg.applyReason.restore": "Couldn't show the original again \xB7 check it",
    "cg.applyReason.save": "Couldn't save the record",
    "cg.applyReason.cancel": "Canceled, not applied",
    "cg.applyReason.error": "Couldn't apply",
    "cg.revert": "Restore originals",
    "cg.revertAsk": "Restores the {n} applied {n#target|targets} to originals",
    "cg.revertOk": "Restore",
    "cg.applyToList": "Back to list",
    "cg.applyToListAsk": "Once in the list, you can't restore here",
    "cg.applyLeaveAsk": "After leaving, you can't restore this here",
    "cg.applyLeaveGo": "Continue",
    "cg.revertLeft": "{n} couldn't be restored",
    "cg.revertReason.restore": "Couldn't show the original again",
    "cg.revertReason.mismatch": "Record doesn't match, left as is",
    "cg.revertReason.error": "Couldn't restore",
    "cg.revertReason.saveOnly": "Restored, but couldn't save the record",
    "cg.applyRecOne": "1 unfinished apply \u2014 {name}",
    "cg.applyRecMany": "{n} unfinished applies",
    "cg.applyRecFix": "Clean up",
    "cg.applyRec.instOnly": "Instance only",
    "cg.applyRec.hiddenUnchecked": "Original hidden \xB7 not checked",
    "cg.applyRec.manual": "Original hidden \xB7 no record \u2014 check it",
    "cg.applyRecDel": "Delete instance",
    "cg.applyRecCheck": "Check again",
    "cg.applyRecDelAsk": "Deletes the instance of {name}. The original stays.",
    "cg.applyRecCheckAsk": "Checks {name} again. If it doesn't match, the original is shown again.",
    "cg.err.applyCheck": "Couldn't check targets",
    "cg.err.applySave": "Couldn't save the apply record",
    "cg.errAction.applySave": "Press \u201CTry again\u201D",
    "cg.err.applyBusy": "Another task is in progress",
    "cg.err.applyGone": "Couldn't find this apply record",
    "cg.reanalyzeConfirm": "Refreshing clears what you set in Preview",
    // B.107b 저장 · 복구(generator.md §3.2 ⑧ — 2026-12-14 정밀 시안 승인 문구)
    "cg.loaded": "Loaded the earlier analysis",
    "cg.loadedStale": "Loaded the earlier analysis \xB7 The frame has changed. Refresh to update.",
    "cg.err.save": "Couldn't save the analysis",
    "cg.errAction.save": "Press \u201CTry again\u201D",
    "cg.err.planSave": "Couldn't save your choices",
    "cg.err.mapRead": "Couldn't read variables",
    "cg.errAction.mapRead": "Press \u201CTry again\u201D",
    "cg.errAction.planSave": "May be lost when the plugin closes \u2014 press \u201CTry again\u201D",
    "tools.paletteHint": "Creates Global color variables from a base color",
    // 다크 비교 목록(ia-v4 §4.11a S-6c1 T-D19)
    "tools.darkListHead": "{n} Semantic",
    "tools.darkColLight": "Light",
    "tools.darkColDark": "Dark",
    "tools.darkCalc": "Connected",
    "tools.darkUser": "Custom",
    "tools.darkUserTip": "\u201CCreate Dark\u201D keeps Dark connections you edited",
    "tools.darkNone": "None",
    "tools.darkNoneTip": "\u201CCreate Dark\u201D connects it",
    "tools.darkStaleTip": "Light changed, so it connects again",
    "tools.darkNoLink": "No Dark connection",
    "tools.darkRowAria": "{name} \xB7 Light {light} \xB7 Dark {dark} \xB7 {state}",
    "tools.darkReadFail": "Couldn't read Dark connections",
    "tools.darkRefreshFail": "Couldn't refresh Dark connections",
    // 텍스트 스타일 도구(§4.11a S-6c1 ③-b)
    "tools.tsHint": "Default text steps \xB7 double-click a name to edit",
    "tools.tsFamily": "Font",
    "tools.tsVars": "Also create and connect text variables",
    "tools.tsVarsHint": "Off: styles get plain values",
    "tools.tsVarsTip": "Creates font size variables and connects them. Line height and letter spacing get variables only for whole px.",
    "tools.tsHasTip": "A style with this name and value exists \u2014 creating updates it",
    "tools.tsMake": "Create {k} {k#text style|text styles}",
    "tools.tsNeedOn": "Turn on styles to create",
    "tools.tsReading": "Reading styles\u2026",
    "tools.tsReadFail": "Couldn't read existing styles",
    "tools.tsRefreshFail": "Couldn't refresh styles \u2014 using the old list",
    "tools.tsDone": "Text styles created \xB7 {c} new \xB7 {u} updated",
    "tools.tsDoneBound": " \xB7 {b} {b#variable|variables} connected",
    // TS-S(ia-v4 §4.11a "TS-S" · B.72) — [읽기]로 선택 글자 후보 · 만들고 바로 연결
    "tools.tsHintSel": "Styles from read text, connected \xB7 double-click to rename",
    "tools.tsReadNote": "To create from selected text",
    "tools.tsReadFrom": " \xB7 text source",
    "tools.tsMakeLink": "Create & connect {k}",
    "tools.tsSelZero": "No text to use in the selection",
    "tools.tsSelZeroHint": "Select other layers and \u201CRead\u201D again",
    "tools.tsSelReadFail": "Couldn't read selected text",
    "palette.seedLabel": "Base color",
    "palette.seedHex": "Base color hex",
    "palette.brand2Pick": "Choose second color",
    "palette.brand2Hex": "Second color hex",
    "palette.use.primary": "Primary",
    "palette.use.secondary": "Secondary",
    "palette.use.accent-1": "Harmony 1",
    "palette.use.accent-2": "Harmony 2",
    "palette.use.accent-3": "Harmony 3",
    "palette.use.neutral": "Neutral",
    "palette.use.success": "Success",
    "palette.use.warning": "Warning",
    "palette.use.error": "Error",
    "palette.use.info": "Info",
    "palette.rowAria": "{family} \xB7 {use} \xB7 11 colors",
    "palette.count": "{f} {f#family|families} \xB7 {k} {k#color|colors}",
    "palette.make": "Create {k} {k#variable|variables}",
    "palette.counting": "Counting changed variables\u2026",
    "palette.overwriteN": "{n} existing {n#variable|variables} will change value",
    "palette.overwriteMore": " +{m} more",
    "palette.countFail": "Couldn't count changed variables",
    "palette.done": "Palette created \xB7 {c} new \xB7 {u} updated",
    "op.palette": "Brand palette",
    // IA v4 선택 탭(§4.1)
    "v4.selMany": "{name} + {k} more",
    "v4.loading": "Loading\u2026",
    "v4.rebaseTip": "Read again from the current canvas selection",
    "v4.rebaseTipEmpty": "Nothing selected on the canvas \u2014 click for selection help",
    "v4.noSel": "Select layers on the canvas",
    "v4.noVarsFile": "No variables in this file yet",
    "v4.reading": "Reading selection\u2026",
    "v4.libOnly": "Library variables only \xB7 connect in Figma's right panel",
    "v4.libSame": "{k} {k#spot|spots} match the library \u2014 connect in Figma",
    // 문구 임시 — UX 라이팅 단계에서 확정(2026-11-19 사용자, IA v4 §4.1 상태 5)
    "v4.makeArrow": "Create variables \u2192",
    "v4.find0": "Spots to connect",
    "v4.linkPlaces": "{m} {m#spot|spots} to connect",
    "v4.makeValues": "{n} {n#value|values} to create",
    "v4.makeLinkN": "Create {n}, connect {p} \u2192",
    "v4.findTip": "Skips layers inside instances and hidden layers. Includes the instances' main components.",
    "v4.mainsLine": "Also connects {c} main {c#component|components} outside the selection",
    "v4.mainsMore": "+ {n} more",
    "v4.allBoundMains": "Also connected {c} main {c#component|components}",
    "v4.offlineText": "Some text wasn't read while offline",
    // ia-v4 §4.1 "오프라인 읽기" ③ — 글꼴 시간 초과(font-offline) 레이어가 있을 때 카드 1 회색 줄
    "v4.decimalSkipped": "{d} decimal {d#value|values} skipped",
    // ia-v4 §4.1 "소수 줄(B.140)" SD-D1 — 카드 1 m = n = 0의 회색 줄
    "v4.instSkipped": "Didn't count inside {k} {k#instance|instances}",
    // ia-v4 §4.1 "인스턴스 안쪽 줄(B.102)" IK-D2
    "v4.linkN": "Connect {n} {n#spot|spots}",
    "v4.allBound": "\u2713 All found values are connected",
    "v4.allLinked": "\u2713 All connectable spots are connected",
    // 삭제된 연결이 있을 때(카드 3의 값 — ia-v4 §4.1 B.65): m = n = 0이어도 ✓ 대신. ✓ 없음.
    "v4.noNewLinks": "No new spots to connect",
    "v4.newTs": "{u} new text {u#style|styles}",
    // B.101 HS-D2 — 첫 화면 새 Text Style 줄
    "v4.newTsGo": "Create text styles \u2192",
    // B.101 HS-D2 — 만들기 화면 Text Style 탭으로(줄 모두 켬)
    "v4.viewVars": "View variables",
    "v4.nothingToLink": "No values to connect",
    "v4.fixPlacesChip": "To fix {s}",
    "v4.skipFixHead": "To fix",
    "reasonHelp.fraction": "Round to a whole number to connect",
    "reasonHelp.size-fraction": "Use a whole-number size to connect",
    "reasonHelp.deleted-var": "Use \u201CDisconnect\u201D on the Selection tab",
    "bind.skipSelectBtn": "Select layers",
    "v4.bindListAria": "Variables to connect",
    "v4.linked": "Connected {n} {n#spot|spots}",
    "v4.linkedSkipped": " \xB7 {m} skipped",
    "bind.swappedTail": " \xB7 switched {k} Global {k#spot|spots} to Semantic",
    // ia-v4 §2.9a(SC-D58)
    "bind.createdTail": " \xB7 {k} {k#variable|variables} created",
    // ia-v4 §2.9c(B.69) — 무료 연결이 만든 변수 수(재사용은 세지 않음)
    "v4.tsPlaces": "{t} text style {t#spot|spots}",
    "v4.readCancelled": "Reading canceled",
    "v4.reread": "Read again",
    "v4.tsReadFailed": "Couldn't read text styles",
    // B.73 — 로컬 변수 0개 텍스트 스타일 미리보기 실패 줄
    "v4.usesTip": "Includes layers inside instances",
    "v4.places": "{n} {n#spot|spots}",
    "v4.deletedN": "{n} {n#spot|spots} connected to deleted variables",
    "v4.select": "Select",
    "v4.unbind": "Disconnect",
    "v4.unbound": "Disconnected {k} deleted-variable {k#spot|spots} \xB7 {undo} to undo",
    "v4.unboundFailed": " \xB7 couldn't disconnect {m}",
    "v4.unbindFail.font": "Font not loaded",
    "v4.unbindFail.error": "Figma error",
    "v4.rename": "Rename layers",
    "v4.back": "Back",
    "v4.backHome": "\u2190 Back",
    "v4.subBind": "Connect",
    "v4.varEmpty": "No variables yet",
    "v4.varEmptyDescPaid": "Create Global and Semantic variables from selected layers",
    // B.120 VE-D1 — 빈 상태 설명(유료)
    "v4.varEmptyDescFree": "Create Global variables from selected layers",
    // B.120 VE-D1 — 빈 상태 설명(무료 — 만들기는 Global만)
    "v4.makeFromSel": "Create from selection",
    "tab.settings": "Settings",
    // 최소화(IA v3 §4.9)
    "ui.minimize": "Minimize",
    "ui.export": "Export as code",
    "ui.enlarge": "Larger window",
    "ui.shrink": "Smaller window",
    "ui.expand": "Expand",
    "ui.expandBusy": "Expand \xB7 working",
    "ui.expandFail": "Expand \xB7 a task failed",
    // 선택 표시줄(§4.1)
    "sel.unnamed": "(Unnamed)",
    // 변수 만들기 화면(IA v4 §4.3)
    "make.title": "Create variables",
    "make.noSelTip": "Nothing selected \u2014 create variables in the Variables tab",
    "make.subRight": " \xB7 values found",
    "make.top": "Only turned-on values get created or connected",
    "make.freeBox": "Free: Global variables only",
    "make.freeBoxPaid": "Semantic \xB7 text styles \xB7 Dark mode",
    "make.freeSemTop": "\u{1F512} Semantic variables are Pro",
    "make.globalN": "{g} Global",
    // 무료 규칙(IA v4 §4.9 F2 · §4.3a F8)
    "paid.semantic": "Semantic variables are Pro",
    // 선택 탭 만들기 카드(IA v4 §4.1 "만들기 카드" — 상태 6)
    "mkc.subFree": "Creates Global variables from found values \xB7 no limit",
    "mkc.subPaid": "Creates Global and Semantic variables and connects them",
    "mkc.link": "Connect {o} {o#spot|spots} \u2192",
    "mkc.label": "Most-used values \xB7 {name}",
    "mkc.titleLib": "{n} {n#spot|spots} without variables",
    // 문구 임시 — UX 라이팅 단계에서 확정(2026-11-19 사용자, IA v4 §4.1 상태 5)
    "mkc.noDefault": "No default values \u2014 choose in \u201CCreate variables\u201D",
    "mkc.moreNote": "+ {k} more \u2014 see all in \u201CCreate variables\u201D",
    "mkc.readFailed": "Couldn't read the selection",
    "make.license": "License \u2192",
    "make.tabsAria": "What to create",
    "make.semTop": "Created along with turned-on Globals",
    "make.tsTop": "Only turned-on text styles get created",
    "make.semNone": "No Global on \u2014 no Semantic to create",
    "make.semZero": "No Semantic to create",
    "make.after": "After creating",
    "make.optLink": "Connect now",
    "make.optRename": "Rename layers",
    "make.optDark": "Dark mode",
    "common.paidTag": "Pro",
    "make.run": "Create variables",
    "make.runN": "Create {g} {g#variable|variables}",
    "make.runLinkN": "Create {g}, connect {p}",
    "make.needLink": "Nothing to create \u2014 turn on \u201CConnect now\u201D",
    "make.nothing": "Nothing to create or connect",
    "make.runStyles": "Create {t} text {t#style|styles}",
    "make.needOn": "Turn on values to create",
    "make.counting": "Counting\u2026",
    "make.countFail": "Couldn't count",
    // 만들 수 미리보기 실패(ia-v4 §4.3 "만들 수" · B.46)
    "make.countGR": "{g} Global \xB7 {r} Semantic",
    "make.countStyles": " \xB7 {t} text {t#style|styles}",
    "make.textOffNote": "Text rows are off \u2014 not created this time",
    // B.116 S5-D6 — 만들기 아래 줄
    "make.tagHas": "Exists",
    "make.tagHasTip": "A variable with this name exists \u2014 only its value changes",
    "make.tagReuse": "Reused",
    "make.tagReuseTip": "A variable with the same value exists \u2014 it's used instead",
    "make.tagManual": "Your own",
    "make.styleOnly": "Styles",
    // 굵기 줄 곳 수 자리 — 레이어에 붙이지 않음(ia-v4 §4.3 "굵기 줄" B.100)
    "make.tagManualTip": "You created this variable \u2014 it won't be overwritten",
    "make.rowAria": "Create {name}",
    "make.semNote": "Layers get connected to Semantic. Turning off a Global drops its Semantic.",
    "make.tsNote": "Double-click a name to edit it. Only properties turned on in Global \u203A Typography get variables.",
    "make.tsVarHint": "Turn on Typography in Global to connect variables",
    "make.tsDup": "Duplicate text style name",
    "make.tsExists": "A text style with this name exists",
    "make.tsHasTip": "A text style with the same values exists \u2014 only its name changes",
    "make.tsEditAria": "Text style name",
    "make.zero": "No values found in this selection",
    "make.runLocked": "Can't change while creating",
    "make.partialTitle": "Some steps didn't finish",
    "make.partialKept": "Created variables stay \xB7 see the Variables tab",
    "make.partialStatus": "Some \u201CCreate variables\u201D steps didn't finish",
    "make.stepOf": "Step {i}/{n}",
    "make.stepOff": "Turned off",
    "make.stepCancelled": "Skipped \u2014 canceled",
    // [취소]로 돌지 않은 켠 단계(ia-v4 §4.3 R9-D2 · B.16 B8)
    "make.run.create": "Creating\u2026",
    "make.run.dark": "Creating Dark mode\u2026",
    "make.run.textStyles": "Creating text styles\u2026",
    "make.run.bind": "Connecting\u2026",
    "make.run.rename": "Renaming layers\u2026",
    "make.cancelled": "Canceled",
    "make.cancelledUpTo": "Canceled \xB7 done up to \u201C{step}\u201D",
    "make.done.create": "{g} Global \xB7 {r} Semantic",
    "make.done.semOnly": "{r} Semantic",
    "make.done.swapped": "Switched {k} Global {k#spot|spots} to Semantic",
    // ia-v4 §2.9a(SC-D58) — 다 됨 글 나머지 맨 앞
    "make.done.dark": "{k} Dark {k#value|values}",
    "make.done.styles": "{s} text {s#style|styles}",
    "make.done.missing": "{k} to check",
    "make.done.stylesLinked": "{s} text {s#style|styles} ({a} text {a#layer|layers})",
    "make.done.rename": "Renamed {c} {c#layer|layers}",
    "make.done.manual": "Skipped {m} of your own {m#variable|variables}",
    "make.done.notLinked": "Not connected yet",
    "make.done.madeG": "{g} Global {g#variable|variables}",
    "make.done.madeR": "{r} Semantic {r#variable|variables}",
    "make.done.places": "{n} {n#spot|spots}",
    "make.done.placesTs": "{n} {n#spot|spots} and {t} text style {t#spot|spots}",
    "make.done.placesTsOnly": "{t} text style {t#spot|spots}",
    "make.done.noPlace": "No spots connected",
    "make.done.sentCreateBind": "Created {c} and connected {b}",
    "make.done.sentCreate": "Created {c}",
    "make.done.sentBind": "Connected {b}",
    "common.view": "View",
    // 공통 상태 줄(§4.1·§2.3)
    "status.paid": "Pro feature",
    // B.116 S5-D7 — 한 줄, [라이선스 →]는 그대로
    "status.paidAction": "License \u2192",
    "lock.tipSuffix": "Pro feature",
    // B.116 S5-D7
    "status.noSelection": "Nothing selected \u2014 select layers on the canvas",
    "status.failed": "{op} failed",
    "status.view": "View",
    // 작업 이름 — 최소화 중 실패 안내("{op} 실패 · [보기]")
    "op.extract": "Read values",
    "op.dark": "Create Dark",
    "op.light": "Create Light",
    "op.aliasFix": "Match aliases",
    "op.textStyles": "Create text styles",
    "op.stv": "Styles to variables",
    "op.bind": "Connect",
    "op.find": "Find",
    "op.rename": "Rename layers",
    "op.export": "Export",
    "op.unbind": "Disconnect deleted variables",
    "op.updateVar": "Edit",
    "op.wizard": "Create variables",
    // 만들기 화면 실행(ia-v4 §2.6 · B.16 B2 — 키 그대로)
    // 변수 탭 하위 화면(PR 1 중간 상태)
    // 단계 레일(#5) — 만들기 4단계 · 적용 3단계
    // 플러그인 설정(#19) — 설정 탭에만
    "settings.title": "Defaults",
    "settings.hint": "Used when creating, connecting, and renaming layers",
    "settings.base": "Base size",
    "settings.depth": "Rename depth",
    // 수동·폴백 행의 값 입력 칸 툴팁(칸이 좁아 라벨 대신 툴팁으로 설명한다).
    // 격자로 옮긴 값이 허용오차 밖이면 스냅은 되고 연결만 실패한다 — 실제로 옮겼을 때만 붙이는 꼬리.
    // 격자는 설정에서 고르는 값이라 스냅은 정책이 아니라 선택이다 — 색 정리와 같은 되돌리기.
    // 마법사 카드
    // 칩의 「변수연결」과 체크박스의 「역할 매핑」을 가르는 범례 — 붙여 쓴 「변수연결」은
    // 파이프 칩(wizard.step.bind) 표기 그대로다(적용 탭 카드 제목은 띄어 쓴 「변수 연결」).
    // 공통(정적 라벨)
    // 온보딩 / 가이드
    // 첫 실행 배너(온보딩 흡수)
    // 진행(파이프라인 카드)
    // 브랜드 팔레트
    "palette.brand2": "Second color",
    "palette.harmony": "Harmony",
    "palette.neutral": "Neutral",
    "palette.status": "Status",
    "palette.harmonyTip": "Turn on the second color to choose",
    // 하모니 선택지 — 보조색을 브랜드색에서 몇 도 돌려 뽑을지.
    "harmony.complementary": "Complementary",
    "harmony.analogous": "Analogous",
    "harmony.triadic": "Triadic",
    "harmony.split": "Split complementary",
    "harmony.tetradic": "Tetradic",
    // 토큰 생성
    // 토큰 행 — 체크박스·등장 횟수(N×)는 라벨을 놓을 자리가 없어 툴팁으로만 뜻을 밝힌다.
    // 텍스트 스타일
    // 스캔의 옵션이 아니라 스캔 뒤에 누르는 동작(결정 2026-08-06) — 라벨도 「~으로」가 아니라 「~ 채우기」로,
    // 지금 무슨 일이 일어나는지를 적는다.
    // 스타일 행의 이름 칸 — 파랑(등록됨) / 앰버(신규)로 갈리는 뜻을 툴팁이 말한다.
    // 적용(바인딩)
    "bind.nothing": "Nothing to connect",
    "bind.skipCappedTip": " \xB7 list shows up to {shown}",
    // 스킵 칩 툴팁 — 사유 건수(속성 단위)와 레이어 수가 다를 수 있어 레이어 쪽을 따로 밝힌다.
    "bind.skipChipTip": "Select {count} {count#layer|layers} \u2014 {names}",
    "bind.skipChipTipMore": "Select {count} {count#layer|layers} \u2014 {names}, and more",
    // 리네임
    // 이름 정리 화면(IA v4 §4.4)
    "rename.top": "Only turned-on layers get renamed",
    "rename.treeAria": "New names",
    "rename.footNote": "Only layer names change \xB7 {undo} to undo",
    "rename.applyBtn": "Rename",
    "rename.applyN": "Rename {k}",
    "rename.switchAria": "Rename to \u201C{name}\u201D",
    "rename.needOn": "Turn on a layer to rename",
    "rename.doneStatus": "Renamed {k} {k#layer|layers} \xB7 {undo} to undo",
    "rename.subRight": "{n} {n#name|names} to change",
    // 이름을 지키는 사유(#7b) — 미리보기의 흐린 행에 붙는다. 키는 KeepReason과 1:1.
    // 내보내기
    "export.title": "Export to code",
    "export.hint": "Saves a code file right away",
    "export.runBtn": "Export",
    // 셀렉트는 값이 곧 라벨이라 머리말이 없다 — 무엇을 고르는 칸인지는 툴팁이 맡는다.
    "export.formatTip": "Code format",
    "export.fmtW3c": "W3C Design Tokens JSON",
    "export.fmtCss": "CSS variables",
    "export.fontUnitTip": "Font size unit \u2014 rem divides by the base size",
    // 요금제 / 라이선스
    "license.title": "License",
    "license.keyPlaceholder": "Enter license key",
    "license.verify": "Check key",
    // B.126 키 = Figma 계정 1개(ia-v4 §4.10 LA-D1–LA-D7)
    "license.tieAsk": "Tie this key to {name}'s Figma account? To move it later, contact us.",
    "license.tieAskNoName": "Tie this key to your Figma account? To move it later, contact us.",
    "license.tie": "Tie key",
    "license.tiedTo": "Tied to {name}'s Figma account",
    "license.signIn": "Sign in to Figma to check the key",
    "license.hint": "Go Pro to unlock \u{1F512} features",
    // 한 버튼이 티어에 따라 갈린다(결정 2026-08-06) — 라벨은 두 목적지를 함께 적는다.
    "license.manage": "User Info",
    // B.135 PL-D10 — ↗ 뺌
    "license.manageTip": "Opens your purchase and license key page",
    // B.141 LK-D7 — 평생권만
    "license.buy": "Get Pro",
    // B.135 PL-D10
    "license.refund": "Refund within 14 days",
    // B.135 PL-D9
    "license.refundTip": "Email us within 14 days of purchase for a full refund \u2014 {email}",
    "footer.getPro": "Get Pro",
    // B.135 PL-D10 하단 띠 칩
    "footer.pro": "PRO",
    "license.buyTip": "Opens the checkout page",
    "license.linkPending": "Payment pages aren't ready yet",
    "license.devTier": "Dev: force tier",
    "license.devTierNote": "(only when no key is checked)",
    // PR 4 — 코드에 직접 쓰던 문구를 옮김(docs/pr4-copy-table.md). 조각을 받는 자리는 {…Part}
    // 공통 · 접근성 이름
    "tab.listAria": "Task tabs",
    "list.sideAria": "Collections and groups",
    "list.gridAria": "Variable list",
    // 변수 탭 표(ia-v4 §4.6 "변수 탭 표 — V-F1")
    "list.allVars": "All variables",
    "list.colName": "Name",
    "list.modeDefaultTag": "Default",
    "list.cellTip": "{mode}: {value}",
    "list.cellHint": "F2 edit \xB7 Enter details \xB7 Space connect",
    "list.cellEdAria": "{name} \xB7 {mode}",
    "list.cellSaveFailed": "Couldn't save {name} \xB7 {mode}",
    "list.cellSaveFailedWhy": "Couldn't save {name} \xB7 {mode} \u2014 {reason}",
    "list.cellConflict": "{name} \xB7 {mode} \u2014 changed elsewhere, not saved",
    "list.cellDeleted": "{name} \u2014 variable deleted, not saved",
    "list.cpCustom": "Custom",
    "list.cpVars": "Variables",
    "list.cpHex": "Hex",
    "list.cpSv": "Saturation \xB7 brightness",
    "list.cpSvText": "Saturation {s}% \xB7 brightness {v}%",
    "list.cpHue": "Hue",
    "list.cpAlpha": "Opacity",
    "list.cellMaybe": "{name} \xB7 {mode} \u2014 may not have saved, check it",
    "common.retry": "Try again",
    // 레이어 › 연결
    "bind.linking": "Connecting\u2026",
    "bind.progressOf": "Processing {done} / {total}\u2026 ({pct}%)",
    "bind.progressCount": "Processing {done}\u2026",
    // 레이어 › 연결 — 찾기 · 연결의 수(2026-11-05, pr4-copy-table.md 11)
    // 새 역할(§2.12, §4.6)
    "bind.newRole": "N",
    "bind.newRoleAria": "New Semantic",
    "bind.newRoleTip": "Alias of {global}",
    "bind.newNote": "Connects a new Semantic that aliases a Global",
    // N 안내 줄(ia-v4 §4.2 B.79)
    "bind.linkingOf": "Connecting\u2026 {done} / {total}",
    "bind.waitLink": "Wait for \u201CConnect\u201D to finish",
    "bind.waitOp": "Wait for \u201C{op}\u201D to finish",
    "bind.skipSelected": "Selected {n} {n#layer|layers} \xB7 {reason}",
    // 레이어 › 이름
    // 만들기 › 색 · 토큰
    // 만들기 결과 · 미리보기 꼬리 — 새로 만든(만들) 쓰임 역할 수(§2.12 12.10).
    "create.sumRoles": " \xB7 {n} Semantic",
    "palette.lowChroma": "Base color is nearly gray \u2014 use as neutral",
    "create.sumGlobals": "{n} Global ({c} new \xB7 {u} updated)",
    "create.sumPruned": " \xB7 {n} old {n#color|colors} removed",
    "create.sumBase": " \xB7 {n} {n#value|values} converted to base {base}px ({examples}{morePart})",
    "create.sumBaseMore": " and more",
    "extract.skipHidden": "Skipped hidden layers \u2014 show them, then read again",
    "extract.skipInstance": "Skipped inside instances \u2014 select the main component",
    "extract.skipGradient": "Skipped gradient and image fills \u2014 can't be variables",
    "extract.skipFraction": "Left out fractions like 26.67px \u2014 not step values",
    // 만들기 › 테마(역할 매핑 · 다크)
    "dark.prereqLoading": "Loading variables\u2026",
    "dark.prereqNoVars": "No plugin Semantic \u2014 create some in \u201CSelection\u201D first",
    "dark.gotoSelect": "Selection tab \u2192",
    "dark.modeAddedShort": "Dark mode added \xB7 ",
    // 다크 결과 · 띠 · 옮기기(ia-v3 13.7 D-T1 · A.25 — 임시 문구, UX 라이팅 단계에서 확정)
    "dark.doneFill": "{modePart}Dark connected for {n} Semantic{scalePart}{keptPart}",
    "dark.scalePart": " \xB7 {g} Global {g#step|steps} created",
    "dark.keptPart": " \xB7 {k} edited Semantic kept",
    "dark.upToDate": "Dark is all connected{scalePart}{keptPart}",
    "dark.nothing": "No Semantic to connect \u2014 none point to Global",
    "dark.unfilled": "{n} Semantic without Dark \u2014 press \u201CCreate Dark\u201D",
    "dark.needMigrate": "Dark sits in Global \u2014 \u201CCreate Dark\u201D moves it",
    "dark.migrateTitle": "Move the dark setup?",
    "dark.migrateBody": "Global stays one palette without modes. Dark moves to Semantic and points to Global steps. Your Dark edits point to matching steps. The Global Dark mode is removed.",
    "dark.migrateLayers": " Layers connected straight to Global won't change in Dark. \u201CConnect\u201D (Pro) can switch them.",
    "dark.migrateLost": " {x} Dark {x#edit|edits} in Global with nowhere to move will be removed.",
    "dark.migrateUndo": " One {undo} undoes it.",
    "dark.migrateGo": "Move and create",
    "dark.migrated": "Dark setup moved ({a} Semantic moved{addedPart}) \xB7 ",
    "dark.migratedAdded": " \xB7 {g} {g#step|steps} created",
    "dark.errNoCol": "Couldn't find the collection",
    "dark.errAddMode": "Couldn't add Dark mode \u2014 {why}",
    "dark.errAddModePlan": "Your Figma plan may not allow more modes",
    "dark.errSameMode": "Semantic default mode is named Dark \u2014 rename it",
    // B.103 어두운 기준 → Light 만들기(ia-v4 §4.11a ③-a 어두운 기준 모습)
    "dark.darkSource": "Default mode is dark \u2014 \u201CCreate Light\u201D adds Light",
    "dark.genLight": "Create Light",
    "dark.lightDone": "Light created for {n} Semantic",
    "list.aliasFixNotice": "{n} {n#color|colors} on your palette have mismatched aliases",
    "list.aliasFix": "Match aliases",
    "list.aliasFixTip": "Connects the mismatched side to the variable that fits the color. Names and palette values don't change.",
    "list.aliasFixed": "Aliases matched for {n} Semantic",
    "list.aliasFixNone": "No aliases to match",
    "list.aliasFixOld": "Old Dark setup \u2014 move it in Tools first",
    "list.aliasFixNoDark": "No Dark mode \u2014 create it in Tools",
    "list.aliasFixDarkSource": "Default mode is dark \u2014 \u201CCreate Light\u201D first",
    "dark.lightMovedOnly": "Current colors of {m} Semantic moved to Dark",
    "dark.lightFrames": " \xB7 {f} {f#layer|layers} set to Dark",
    "dark.lightFramesFail": " \xB7 {u} {u#layer|layers} couldn't be set",
    "dark.lightDoneTip": "Current colors moved to the Dark mode. Layers outside this page weren't set.",
    "dark.errLightOld": "Move the old setup with \u201CCreate Dark\u201D first",
    "dark.errNotDarkSource": "Default mode isn't dark \u2014 use \u201CCreate Dark\u201D",
    "dark.errDarkSource": "Default mode is dark \u2014 run \u201CCreate Light\u201D first",
    // 만들기 › 타이포(텍스트 스타일)
    // 안 쓰는 변수 찾기(docs/unused-vars.md)
    "unused.title": "Find unused variables",
    "unused.titleN": "{n} unused {n#variable|variables}",
    "unused.loading": "Loading pages\u2026",
    "unused.reading": "Reading file\u2026 page {done} / {total}",
    "unused.checking": "Checking before delete\u2026 page {done} / {total}",
    "unused.summary": "Read {p} {p#page|pages} \xB7 {l} {l#layer|layers}",
    "unused.libNote": "Can't check use in other files",
    "unused.none": "No unused variables",
    "unused.top": "Only variables turned on are deleted",
    "unused.chainTag": "Points only to unused",
    "unused.chainTip": "{m} unused {m#variable|variables} point to this. Deleting only this leaves them pointing to a deleted variable.",
    "unused.keepWarn": "{m} kept {m#variable|variables} will point to a deleted variable",
    "unused.deleteBtn": "Delete {k} selected",
    "unused.deleteNeed": "Turn on variables to delete",
    "unused.readFail": "Couldn't read the file",
    "unused.deleted": "{d} {d#variable|variables} deleted \xB7 {undo} to undo",
    "unused.deletedNone": "No variables deleted",
    "unused.skippedTail": " \xB7 {s} skipped",
    "unused.skippedTip": "Started being used after reading, or already deleted",
    "unused.failedTail": " \xB7 {f} couldn't delete",
    "unused.deleteFail": "Couldn't delete unused variables",
    "op.deleteUnused": "Delete unused variables",
    "textStyle.missRoleStuck": "{name}: couldn't restore Semantic variable names \u2014 {vars}",
    "textStyle.missingN": " \xB7 {k} to check",
    "textStyle.warnMixed": "Skipped text with mixed styles",
    "textStyle.missRename": "Name clash \u201C{from}\u201D \u2192 \u201C{to}\u201D \u2014 kept the old name",
    "textStyle.noteLhPx": "{name}: line heights differ by role, used px",
    "textStyle.noteLsPx": "{name}: letter spacings differ by role, used px",
    "textStyle.missStyle": "{name}: font style {style} \u2192 Regular",
    "textStyle.missFamily": "{name}: font not found \u2014 \u201C{family}\u201D",
    "textStyle.missFontKeep": "{name}: couldn't load font, skipped values \u2014 \u201C{font}\u201D",
    "textStyle.missError": "{name}: couldn't finish, may be partial \u2014 {error}",
    "textStyle.missVar": "{name}: variable missing, not connected \u2014 \u201C{var}\u201D",
    "textStyle.missDecimal": "{name}: fractional font size, not created ({size}px)",
    "textStyle.decimalRow": "Font size is a fraction \u2014 won't create",
    "textStyle.noteKeepLh": "{name}: kept the line height variable, not {n}%",
    "textStyle.noteKeepLs": "{name}: kept the letter spacing variable, not {n}%",
    "textStyle.noteLhPct": "{role}: line height {n}% kept \u2014 not connected",
    "textStyle.noteLsPct": "{role}: letter spacing {n}% kept \u2014 not connected",
    // 설정 › 라이선스
    "license.priceHint": "Pro \xB7 Launch price {price} once \xB7 1 Figma account",
    // B.141 LK-D7 — 평생권 출시가
    "license.setupHint": "Pre-release \u2014 key check and links don't work yet",
    // “현재” 줄 — FREE / PAID는 그대로(§2.9 예외)
    "license.current": "Current: {tier} ({source}){expPart}",
    "license.srcKey": "License key{statusPart}",
    "license.srcKeyStatus": " \xB7 {status}",
    "license.status.active": "Active",
    "license.status.grace": "Grace period",
    "license.status.expired": "Expired",
    "license.srcDev": "Dev override",
    "license.srcNone": "No key",
    "license.expires": " \xB7 expires {date}",
    // 알림(code.ts postLicense) — 상태 줄
    "license.noteApplied": "License key checked",
    "license.noteGrace": "You're offline \u2014 using this device's saved license",
    "license.noteOffline": "You're offline \u2014 can't check the key",
    "license.verifyFailed": "Couldn't check the key \u2014 make sure it's correct",
    // 서버가 code로 알려 준 사유 — 상태 줄(결정 5-(b))
    "license.err.server.expired": "Subscription ended \u2014 renew it to continue",
    "license.err.server.invalid": "That key isn't valid \u2014 check it",
    "license.err.server.inactive": "This key is no longer active",
    // B.135 PL-D5
    "license.err.server.taken": "This key is tied to another Figma account \u2014 contact us to move it",
    "license.err.server.refunded": "This key was refunded",
    "license.err.server.server": "The key server isn't working \u2014 try again later",
    // 플러그인 쪽 기술 사유 — 툴팁(noteTip)에만
    "license.err.badBody": "Couldn't read the server response",
    "license.err.noToken": "Response has no signed license",
    "license.err.b64Len": "Bad base64url length",
    "license.err.b64Char": "Bad base64url character",
    "license.err.notJwt": "Not a JWT (needs 3 dot-separated parts)",
    "license.err.noExp": "Missing exp claim",
    "license.err.expired": "License expired",
    "license.err.notYet": "License not valid yet (nbf)",
    "license.err.iss": "Issuer (iss) mismatch",
    "license.err.aud": "Audience (aud) mismatch",
    "license.err.sub": "License is for another account",
    "license.err.tier": "Unknown plan",
    "license.err.decode": "Couldn't decode the license",
    "license.err.alg": "No signature algorithm (alg=none rejected)",
    "license.err.sig": "Signature check failed",
    // 오류 설명(errors.ts explainError) — 설명 · 할 일
    "err.font": "Couldn't load the font",
    "err.fontAction": "Turn on or install the font first",
    "err.scope": "The variable's scope doesn't allow this property",
    "err.scopeAction": "Run \u201CCreate variables\u201D again to fix the scope",
    "err.prop": "Couldn't set the property (e.g., unpublished component)",
    "err.propAction": "Publish the component or check the target layer",
    "err.readonly": "No edit access, or the file is read-only",
    "err.readonlyAction": "Try again in a file you can edit",
    "err.network": "Couldn't reach the network",
    "err.networkAction": "Check your internet connection and try again",
    "err.storage": "Couldn't save settings on this device",
    "err.storageAction": "Try again in a moment",
    "err.unknown": "Something went wrong",
    "err.unknownAction": "Check the selection and try again",
    "err.badHex": "Not a valid color code: {value}",
    // JSON 가져오기(docs/json-import.md §8 — B.128)
    "op.import": "Import from JSON",
    "import.title": "Import from JSON",
    "import.emptyBtn": "Import JSON",
    "import.chooseFile": "Choose file\u2026",
    "import.pastePh": "Paste JSON here",
    "import.formats": "W3C Design Tokens JSON \xB7 Tokens Studio \xB7 Figma export",
    "import.read": "Read",
    "import.back": "Back",
    "import.needInput": "Choose a file or paste JSON",
    "import.reading": "Reading JSON\u2026",
    "import.sum": "Found {n} {n#item|items}{setsPart}",
    "import.setsPart": " \xB7 {s} sets",
    "import.sumOverridden": " \xB7 {n} overridden by later sets",
    "import.onlyOn": "Only items turned on are imported",
    "import.grpNew": "New",
    "import.grpDiff": "Different",
    "import.grpSame": "Same",
    "import.grpBad": "Can't import",
    "import.applyN": "Import {k}",
    "import.noneOn": "Turn on at least one item",
    "import.nothing": "Nothing to import \u2014 it all matches",
    "import.needs": "Needs \u201C{target}\u201D",
    "import.rsName": "Name isn't valid in Figma",
    "import.rsValue": "Value isn't supported: {value}",
    "import.rsPercent": "Percent needs a font size \u2014 skipped",
    "import.rsType": "Not supported: {type}",
    "import.rsAlias": "Points to \u201C{target}\u201D \u2014 not found",
    "import.rsAliasType": "Points to \u201C{target}\u201D \u2014 different type",
    "import.rsNoBase": "Not in the base set",
    "import.rsKind": "Type differs \u2014 {file} in file, {now} now",
    "import.rsTaken": "\u201C{name}\u201D already holds another value",
    "import.errJson": "Couldn't read JSON \u2014 {detail}",
    "import.errSize": "Couldn't read \u2014 file is over 2 MB",
    "import.errMany": "Couldn't read \u2014 over 5,000 items",
    "import.errEmpty": "Couldn't find variables in this JSON",
    "import.confirmTitle": "Update {d} {d#value|values}?",
    "import.confirmBody": "Layers using them will change",
    "import.confirmOk": "Update",
    "import.applying": "Importing\u2026 {done} / {total}",
    "import.done": "{c} new \xB7 {u} updated",
    "import.undoPart": " \xB7 {undo} to undo",
    "import.doneNone": "Nothing imported",
    "import.skippedPart": " \xB7 {s} skipped",
    "import.failedPart": " \xB7 {f} failed",
    "import.canceledPart": " \xB7 {x} canceled",
    "import.errApply": "Couldn't import",
    "import.errAll": "Couldn't import anything",
    "import.failMode": "Couldn't add mode \u201C{mode}\u201D \u2014 Figma plan limit",
    "import.failChanged": "Changed since preview \u2014 read again",
    "import.failPro": "Updating values needs Pro",
    "import.failError": "{message}",
    "import.fromStyle": "from \u201C{style}\u201D",
    "import.proNote": "Updates and Semantic auto-connect need Pro",
    "import.proTip": "On Free, existing values stay as they are. Imported Semantic variables aren't used for auto-connect."
    // 접근성 · 국제화
  };
  var undoKey = "\u2318Z";
  function t(key, vars) {
    var _a;
    const tpl = (_a = STRINGS[key]) != null ? _a : key;
    if (!vars && !tpl.includes("{undo}")) return tpl;
    const v = vars != null ? vars : {};
    return tpl.replace(
      /\{(\w+)#([^|{}]*)\|([^{}]*)\}/g,
      (all, k, one, other) => k in v ? Number(String(v[k]).replace(/,/g, "")) === 1 ? one : other : all
    ).replace(/\{(\w+)\}/g, (_, k) => k in v ? String(v[k]) : k === "undo" ? undoKey : `{${k}}`);
  }

  // src/lib/nodePaint.ts
  var VECTOR_TYPES = /* @__PURE__ */ new Set(["VECTOR", "BOOLEAN_OPERATION", "STAR", "POLYGON", "LINE"]);
  function paintsOf(node, field) {
    if (node == null || typeof node !== "object" || !(field in node)) return null;
    const p = node[field];
    return Array.isArray(p) ? p : null;
  }
  function hasVisibleFill(node) {
    const f = paintsOf(node, "fills");
    return !!f && f.some((p) => p.visible !== false);
  }
  function hasImageFill(node) {
    const f = paintsOf(node, "fills");
    return !!f && f.some((p) => p.visible !== false && p.type === "IMAGE");
  }
  function hasColorFill(node) {
    const f = paintsOf(node, "fills");
    return !!f && f.some((p) => p.visible !== false && p.type !== "IMAGE");
  }
  function hasVisibleStroke(node) {
    const s = paintsOf(node, "strokes");
    return !!s && s.some((p) => p.visible !== false);
  }

  // src/lib/tokens.ts
  var clamp01 = (n) => Math.min(1, Math.max(0, n));
  var to255 = (c) => Math.round(clamp01(c) * 255);
  function rgbToHex(rgb) {
    const h = (c) => to255(c).toString(16).padStart(2, "0");
    return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`.toLowerCase();
  }
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) throw new Error(t("err.badHex", { value: hex }));
    const n = parseInt(m[1], 16);
    return { r: (n >> 16 & 255) / 255, g: (n >> 8 & 255) / 255, b: (n & 255) / 255 };
  }
  var opacityPct = (o) => Math.round(o * 1e4) / 100;
  function roundAlpha(a) {
    return Math.round(clamp01(a != null ? a : 1) * 100) / 100;
  }
  function colorKey(hex, alpha) {
    const a = roundAlpha(alpha);
    return a === 1 ? hex.toLowerCase() : `${hex.toLowerCase()}@${a}`;
  }
  function exportColorHex(c) {
    var _a;
    const a = Math.round(clamp01((_a = c.a) != null ? _a : 1) * 255);
    return a >= 255 ? rgbToHex(c) : `${rgbToHex(c)}${a.toString(16).padStart(2, "0")}`;
  }
  function alphaPct(alpha) {
    return Math.round(alpha * 100);
  }
  function resolvedTypeFor(category) {
    switch (category) {
      case "color":
      case "effectColor":
        return "COLOR";
      case "fontFamily":
        return "STRING";
      default:
        return "FLOAT";
    }
  }
  function resolvedTypeForToken(t2) {
    return resolvedTypeFor(t2.category);
  }
  function unitDescription(t2) {
    if ((t2.category === "lineHeight" || t2.category === "letterSpacing") && t2.unit && t2.unit !== "px" && typeof t2.value === "number") {
      return stringValueForUnit(t2.value, t2.unit);
    }
    return void 0;
  }
  function pxConversions(tokens, base) {
    var _a;
    const out = [];
    for (const t2 of tokens) {
      if (!t2.unit || t2.unit === "px" || typeof t2.value !== "number") continue;
      out.push({
        name: t2.name,
        from: stringValueForUnit(t2.value, t2.unit),
        // 토큰이 자기 폰트 크기를 알고 있으면 그것으로 환산(없으면 base) — setGlobalLiteral과 같은 규칙.
        to: toPx(t2.value, t2.unit, { base, fontSize: (_a = t2.fontSize) != null ? _a : base })
      });
    }
    return out;
  }
  function stringValueForUnit(value, unit) {
    switch (unit) {
      case "percent":
        return `${value}%`;
      case "em":
        return `${value}em`;
      case "rem":
        return `${value}rem`;
      case "ratio":
        return `${value}`;
      case "px":
        return `${value}px`;
    }
  }
  function scopesFor(source) {
    switch (source) {
      case "fill":
        return ["ALL_FILLS"];
      case "stroke":
        return ["STROKE_COLOR"];
      case "strokeWidth":
        return ["STROKE_FLOAT"];
      case "effectColor":
        return ["EFFECT_COLOR"];
      case "gap":
        return ["GAP"];
      case "size":
        return ["WIDTH_HEIGHT"];
      case "radius":
        return ["CORNER_RADIUS"];
      case "fontSize":
        return ["FONT_SIZE"];
      case "lineHeight":
        return ["LINE_HEIGHT"];
      case "letterSpacing":
        return ["LETTER_SPACING"];
      case "fontFamily":
        return ["FONT_FAMILY"];
      case "fontWeight":
        return ["FONT_WEIGHT"];
      case "effectFloat":
        return ["EFFECT_FLOAT"];
      case "opacity":
        return ["OPACITY"];
    }
  }
  function scopesForSources(sources) {
    const set = /* @__PURE__ */ new Set();
    for (const s of sources) for (const sc of scopesFor(s)) set.add(sc);
    return [...set];
  }
  var VALID_SCOPES = {
    COLOR: /* @__PURE__ */ new Set(["ALL_SCOPES", "ALL_FILLS", "FRAME_FILL", "SHAPE_FILL", "TEXT_FILL", "STROKE_COLOR", "EFFECT_COLOR"]),
    FLOAT: /* @__PURE__ */ new Set(["ALL_SCOPES", "TEXT_CONTENT", "GAP", "WIDTH_HEIGHT", "CORNER_RADIUS", "STROKE_FLOAT", "FONT_SIZE", "LINE_HEIGHT", "LETTER_SPACING", "FONT_WEIGHT", "EFFECT_FLOAT", "OPACITY", "COLOR_OPACITY", "PARAGRAPH_SPACING", "PARAGRAPH_INDENT"]),
    STRING: /* @__PURE__ */ new Set(["ALL_SCOPES", "TEXT_CONTENT", "FONT_FAMILY", "FONT_STYLE"]),
    BOOLEAN: /* @__PURE__ */ new Set(["ALL_SCOPES"])
  };
  function scopesForType(scopes, type) {
    const ok = VALID_SCOPES[type];
    return scopes.filter((s) => ok.has(s));
  }
  function scopeForSemanticRole(role) {
    const segs = role.toLowerCase().split("/");
    const prop = segs[0] === "color" && segs.length >= 2 ? segs[1] : segs[0];
    if (segs[0] !== "color") {
      switch (segs[0]) {
        case "spacing":
          return ["GAP"];
        case "radius":
          return ["CORNER_RADIUS"];
        case "stroke-width":
          return ["STROKE_FLOAT"];
        case "size":
          return ["WIDTH_HEIGHT"];
        case "opacity":
          return ["OPACITY"];
      }
    }
    switch (prop) {
      case "text":
        return ["TEXT_FILL"];
      case "border":
        return ["STROKE_COLOR"];
      case "icon":
        return ["SHAPE_FILL", "STROKE_COLOR"];
      case "shadow":
        return segs[0] === "color" ? ["EFFECT_COLOR"] : void 0;
      case "surface":
      case "background":
        return ["FRAME_FILL", "SHAPE_FILL"];
      default:
        return void 0;
    }
  }
  function toPx(value, unit, opts = {}) {
    var _a, _b;
    const base = (_a = opts.base) != null ? _a : 16;
    const fontSize = (_b = opts.fontSize) != null ? _b : base;
    switch (unit) {
      case "px":
        return value;
      case "rem":
        return value * base;
      case "em":
        return value * fontSize;
      case "percent":
        return fontSize * value / 100;
      case "ratio":
        return fontSize * value;
    }
  }
  function colorTokenName(hex) {
    return `color/${hex.replace("#", "").toLowerCase()}`;
  }
  function numberTokenName(group, value) {
    const v = Number.isInteger(value) ? String(value) : String(value).replace(".", "_");
    return `${group}/${v}`;
  }

  // src/lib/color.ts
  var mod360 = (h) => (h % 360 + 360) % 360;
  function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function linearToSrgb(c) {
    return c <= 31308e-7 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  }
  function linearRgbToOklab(r, g, b) {
    const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
    const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
    const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
    const l_ = Math.cbrt(l);
    const m_ = Math.cbrt(m);
    const s_ = Math.cbrt(s);
    return {
      L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
      a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
      b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
    };
  }
  function oklabToLinearRgb(lab) {
    const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
    const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
    const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;
    const l = l_ ** 3;
    const m = m_ ** 3;
    const s = s_ ** 3;
    return {
      r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    };
  }
  function oklabToOklch(lab) {
    const c = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
    const h = c < 1e-7 ? 0 : mod360(Math.atan2(lab.b, lab.a) * 180 / Math.PI);
    return { l: lab.L, c, h };
  }
  function oklchToOklab(lch) {
    const hr = lch.h * Math.PI / 180;
    return { L: lch.l, a: lch.c * Math.cos(hr), b: lch.c * Math.sin(hr) };
  }
  function rgbToOklch(rgb) {
    return oklabToOklch(linearRgbToOklab(srgbToLinear(rgb.r), srgbToLinear(rgb.g), srgbToLinear(rgb.b)));
  }
  function oklchToRgb(lch) {
    const lin = oklabToLinearRgb(oklchToOklab(lch));
    return { r: clamp01(linearToSrgb(lin.r)), g: clamp01(linearToSrgb(lin.g)), b: clamp01(linearToSrgb(lin.b)) };
  }
  function hexToOklch(hex) {
    return rgbToOklch(hexToRgb(hex));
  }
  function oklchToHex(lch) {
    return rgbToHex(oklchToRgb(lch));
  }
  function inGamut(lch) {
    const lin = oklabToLinearRgb(oklchToOklab(lch));
    const eps = 1e-4;
    return lin.r >= -eps && lin.r <= 1 + eps && lin.g >= -eps && lin.g <= 1 + eps && lin.b >= -eps && lin.b <= 1 + eps;
  }
  function clampToGamut(lch) {
    if (inGamut(lch)) return lch;
    let lo = 0;
    let hi = lch.c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut({ l: lch.l, c: mid, h: lch.h })) lo = mid;
      else hi = mid;
    }
    return { l: lch.l, c: lo, h: lch.h };
  }
  function relativeLuminance(rgb) {
    const r = srgbToLinear(rgb.r);
    const g = srgbToLinear(rgb.g);
    const b = srgbToLinear(rgb.b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrastRatio(a, b) {
    const la = relativeLuminance(a);
    const lb = relativeLuminance(b);
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  // src/lib/colorName.ts
  var STEP_LIST = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  var STEP_L = STEP_LIST.map((_, i) => 0.97 + (0.16 - 0.97) * (i / (STEP_LIST.length - 1)));
  var ACHROMATIC_C = 0.03;
  var LIGHT_GRAY_L = 0.9;
  var LIGHT_ACHROMATIC_C = 0.01;
  var HUE_CENTERS = [
    { name: "red", h: 25 },
    { name: "orange", h: 65 },
    { name: "yellow", h: 100 },
    { name: "green", h: 145 },
    { name: "teal", h: 190 },
    { name: "blue", h: 250 },
    { name: "indigo", h: 285 },
    { name: "purple", h: 320 },
    { name: "pink", h: 355 }
  ];
  var HUE_FAMILIES = [...HUE_CENTERS.map((c) => c.name), "gray"];
  function angularDist(a, b) {
    const d = Math.abs(((a - b) % 360 + 360) % 360);
    return Math.min(d, 360 - d);
  }
  function hueName(h) {
    let best = HUE_CENTERS[0];
    let bestD = Infinity;
    for (const c of HUE_CENTERS) {
      const d = angularDist(h, c.h);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best.name;
  }
  function stepForL(l) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < STEP_LIST.length; i++) {
      const d = Math.abs(STEP_L[i] - l);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return STEP_LIST[best];
  }
  function classifyColor(hex, flatC) {
    const o = hexToOklch(hex);
    const achromatic = o.c < (flatC != null ? flatC : o.l >= LIGHT_GRAY_L ? LIGHT_ACHROMATIC_C : ACHROMATIC_C);
    if (achromatic && o.l >= 0.985) return { family: "gray", step: 0, achromatic };
    if (achromatic && o.l <= 0.05) return { family: "gray", step: 1e3, achromatic };
    return { family: achromatic ? "gray" : hueName(o.h), step: stepForL(o.l), achromatic };
  }
  function stepRefL(step) {
    if (step === 0) return 1;
    if (step === 1e3) return 0;
    const i = STEP_LIST.indexOf(step);
    if (i >= 0) return STEP_L[i];
    for (let k = 0; k < STEP_LIST.length - 1; k++) if ((STEP_LIST[k] + STEP_LIST[k + 1]) / 2 === step) return (STEP_L[k] + STEP_L[k + 1]) / 2;
    return NaN;
  }
  function midSteps(step) {
    const i = STEP_LIST.indexOf(step);
    if (i < 0) return { lighter: null, darker: null };
    return { lighter: i > 0 ? (STEP_LIST[i - 1] + step) / 2 : null, darker: i < STEP_LIST.length - 1 ? (step + STEP_LIST[i + 1]) / 2 : null };
  }
  var cmpHex = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function nameColorsByHue(hexes2, opaqueCount = hexes2.length, taken = /* @__PURE__ */ new Set()) {
    const used = new Set(taken);
    const out = /* @__PURE__ */ new Map();
    const info = new Map(hexes2.map((h) => [h, __spreadProps(__spreadValues({}, classifyColor(h)), { l: hexToOklch(h).l })]));
    const nameOf = (fam, step) => `color/${fam}/${step}`;
    const fallback = (base) => {
      for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
    };
    const phase = (list) => {
      var _a, _b, _c, _d;
      const groups = /* @__PURE__ */ new Map();
      for (const h of list) {
        const c = info.get(h);
        const k = nameOf(c.family, c.step);
        groups.set(k, [...(_a = groups.get(k)) != null ? _a : [], h]);
      }
      const owners = /* @__PURE__ */ new Map();
      const losers = [];
      for (const [k, hs] of groups) {
        const c = info.get(hs[0]);
        const ref = stepRefL(c.step);
        const sorted = [...hs].sort((a, b) => Math.abs(info.get(a).l - ref) - Math.abs(info.get(b).l - ref) || cmpHex(a, b));
        let ownerL;
        let rest = sorted;
        if (!used.has(k)) {
          owners.set(k, sorted[0]);
          out.set(sorted[0], k);
          used.add(k);
          ownerL = info.get(sorted[0]).l;
          rest = sorted.slice(1);
        } else {
          ownerL = (_b = ownerLOf.get(k)) != null ? _b : ref;
        }
        for (const h of rest) losers.push({ hex: h, stepName: k, ownerL, step: c.step, fam: c.family });
        if (owners.has(k)) ownerLOf.set(k, ownerL);
      }
      const wants = /* @__PURE__ */ new Map();
      const fallbackers = [];
      const byKeySide = /* @__PURE__ */ new Map();
      for (const x of losers) {
        const side2 = info.get(x.hex).l > x.ownerL ? "lighter" : "darker";
        const key = `${x.stepName}|${side2}`;
        byKeySide.set(key, [...(_c = byKeySide.get(key)) != null ? _c : [], x]);
      }
      for (const [key, xs] of byKeySide) {
        const side2 = key.endsWith("|lighter") ? "lighter" : "darker";
        const sorted = [...xs].sort((a, b) => Math.abs(info.get(a.hex).l - a.ownerL) - Math.abs(info.get(b.hex).l - b.ownerL) || cmpHex(a.hex, b.hex));
        const first = sorted[0];
        const mid = midSteps(first.step)[side2];
        if (mid != null) {
          const m = nameOf(first.fam, mid);
          wants.set(m, [...(_d = wants.get(m)) != null ? _d : [], { hex: first.hex, refL: stepRefL(mid) }]);
        } else fallbackers.push({ hex: first.hex, stepName: first.stepName, refL: stepRefL(first.step) });
        for (const x of sorted.slice(1)) fallbackers.push({ hex: x.hex, stepName: x.stepName, refL: stepRefL(x.step) });
      }
      const stepOfHex = new Map(losers.map((x) => [x.hex, x]));
      for (const [m, ws] of wants) {
        const sorted = [...ws].sort((a, b) => Math.abs(info.get(a.hex).l - a.refL) - Math.abs(info.get(b.hex).l - b.refL) || cmpHex(a.hex, b.hex));
        let i = 0;
        if (!used.has(m)) {
          out.set(sorted[0].hex, m);
          used.add(m);
          i = 1;
        }
        for (const w of sorted.slice(i)) {
          const x = stepOfHex.get(w.hex);
          fallbackers.push({ hex: w.hex, stepName: x.stepName, refL: stepRefL(x.step) });
        }
      }
      fallbackers.sort((a, b) => cmpHex(a.stepName, b.stepName) || Math.abs(info.get(a.hex).l - a.refL) - Math.abs(info.get(b.hex).l - b.refL) || cmpHex(a.hex, b.hex));
      for (const f of fallbackers) {
        const n = fallback(f.stepName);
        out.set(f.hex, n);
        used.add(n);
      }
    };
    const ownerLOf = /* @__PURE__ */ new Map();
    const uniq = [...new Set(hexes2)];
    const opaque = uniq.filter((h) => hexes2.indexOf(h) < opaqueCount);
    phase(opaque);
    phase(uniq.filter((h) => !out.has(h)));
    return hexes2.map((h) => out.get(h));
  }
  var STEP_SET = /* @__PURE__ */ new Set([0, 1e3, ...STEP_LIST]);
  var COLOR_NAME_RE = /^color\/([a-z]+)\/(\d+)((?:-[a-z0-9]+)*)$/;
  function isExtractOnlyColorName(name) {
    const m = COLOR_NAME_RE.exec(name);
    if (!m) return false;
    if (!STEP_SET.has(Number(m[2]))) return true;
    return m[3].split("-").filter(Boolean).some((p) => /^\d+$/.test(p));
  }
  function resolveGlobalNames(reqs, file) {
    var _a, _b;
    const out = /* @__PURE__ */ new Map();
    const memo = /* @__PURE__ */ new Map();
    const reserved = /* @__PURE__ */ new Map();
    for (const r of reqs) reserved.set(r.name, /* @__PURE__ */ new Set([...(_a = reserved.get(r.name)) != null ? _a : [], r.key]));
    const assigned = /* @__PURE__ */ new Map();
    const hexBase = /* @__PURE__ */ new Map();
    const free = (name, key) => {
      if (file.has(name)) return false;
      const a = assigned.get(name);
      if (a != null && a !== key) return false;
      const rs = reserved.get(name);
      return !rs || rs.size === 1 && rs.has(key) || [...rs].every((k) => k === key);
    };
    const nextN = (base, key) => {
      for (let i = 2; ; i++) if (free(`${base}-${i}`, key)) return `${base}-${i}`;
    };
    const fileNames = [...file.keys()].sort();
    for (const r of reqs) {
      const mk = `${r.name}\0${r.key}`;
      const hit = memo.get(mk);
      if (hit) {
        out.set(r.name, hit);
        continue;
      }
      let res;
      if (((_b = file.get(r.name)) == null ? void 0 : _b.key) === r.key) res = { name: r.name, reuse: true };
      else if (r.hex) {
        const fam = classifyColor(r.hex).family;
        const n = fileNames.find((x) => {
          var _a2, _b2;
          return ((_a2 = file.get(x)) == null ? void 0 : _a2.key) === r.key && ((_b2 = COLOR_NAME_RE.exec(x)) == null ? void 0 : _b2[1]) === fam && isExtractOnlyColorName(x);
        });
        if (n) res = { name: n, reuse: true };
      }
      if (!res) {
        if (!r.hex) res = { name: free(r.name, r.key) ? r.name : nextN(r.name, r.key), reuse: false };
        else {
          const hex = r.hex;
          const a = r.alphaPct != null && r.alphaPct < 100 ? r.alphaPct : void 0;
          let base = hexBase.get(hex);
          if (!base) {
            const orig = r.name.replace(/-a\d+(-\d+)?$/, "");
            base = baseFor(orig, hex, r.key, file, free, nextN, a != null);
            hexBase.set(hex, base);
          }
          const want = a != null ? `${base}-a${a}` : base;
          res = { name: free(want, r.key) ? want : nextN(want, r.key), reuse: false };
        }
      }
      if (!res.reuse) assigned.set(res.name, r.key);
      if (res.reuse && r.hex && !(r.alphaPct != null && r.alphaPct < 100)) hexBase.set(r.hex, res.name);
      memo.set(mk, res);
      out.set(r.name, res);
    }
    return out;
  }
  function baseFor(orig, hex, key, file, free, nextN, translucent) {
    const f = file.get(orig);
    if (f ? !!f.hex && f.hex === hex : free(orig, key) || translucent) return orig;
    const m = COLOR_NAME_RE.exec(orig);
    if (!m) return orig;
    const fam = m[1];
    const step = Number(m[2]);
    const stepName = `color/${fam}/${step}`;
    const plain = m[3] === "";
    if (plain && STEP_LIST.includes(step)) {
      const ownerL = (f == null ? void 0 : f.hex) ? hexToOklch(f.hex).l : stepRefL(step);
      const side2 = hexToOklch(hex).l > ownerL ? "lighter" : "darker";
      const mid = midSteps(step)[side2];
      if (mid != null && !file.has(`color/${fam}/${mid}`) && free(`color/${fam}/${mid}`, key)) return `color/${fam}/${mid}`;
    }
    if (plain && STEP_SET.has(step)) return nextN(stepName, key);
    const c = classifyColor(hex);
    return nextN(`color/${c.family}/${c.step}`, key);
  }

  // src/lib/palette.ts
  var STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  var LOW_CHROMA = 0.03;
  function isPaletteColorName(name) {
    if (!name.startsWith("color/")) return false;
    const parts = name.split("/");
    if (parts.length !== 3) return false;
    const base = parts[1].replace(/-\d+$/, "");
    if (!HUE_FAMILIES.includes(base)) return false;
    return /^\d+$/.test(parts[2]) && STEPS.includes(Number(parts[2]));
  }
  function paletteFamilyOf(name) {
    if (!isPaletteColorName(name)) return null;
    return name.split("/")[1];
  }

  // src/lib/usageRoles.ts
  var STRUCTURAL = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "shape", "group", "content", "body", "row", "text-group", "media"]);
  function pickOwner(dsRole, highConfidence, known) {
    if (dsRole && known(dsRole) && !STRUCTURAL.has(dsRole)) return dsRole;
    return highConfidence != null ? highConfidence : void 0;
  }
  function composeName(group, prop) {
    return prop ? `${group}/${prop}` : `${group}/default`;
  }
  var PILL_RADIUS = 9999;
  function isPillRadius(v, width, height) {
    const short = Math.min(width, height);
    return v > 0 && Number.isFinite(short) && v >= short / 2;
  }
  function pillCorners(values, width, height, keep) {
    return values.map((v) => isPillRadius(v, width, height) && !(keep == null ? void 0 : keep.has(String(Math.round(v * 100) / 100))) ? PILL_RADIUS : v);
  }
  var near = (a, b) => Math.abs(a - b) < 5e-3;
  function paddingProp(field, p) {
    if (near(p.left, p.right) && near(p.top, p.bottom) && near(p.left, p.top)) return "padding";
    if (field === "paddingLeft" || field === "paddingRight") return near(p.left, p.right) ? "padding-x" : field === "paddingLeft" ? "padding-left" : "padding-right";
    return near(p.top, p.bottom) ? "padding-y" : field === "paddingTop" ? "padding-top" : "padding-bottom";
  }
  var CORNER_SUFFIX = {
    topLeftRadius: "top-left",
    topRightRadius: "top-right",
    bottomLeftRadius: "bottom-left",
    bottomRightRadius: "bottom-right"
  };
  var SIDE_SUFFIX = {
    strokeTopWeight: "top",
    strokeRightWeight: "right",
    strokeBottomWeight: "bottom",
    strokeLeftWeight: "left"
  };
  function allSame(values) {
    const live = values.filter((v) => v > 0);
    return live.every((v) => near(v, live[0]));
  }
  function radiusName(field, corners) {
    var _a;
    if (allSame(corners)) {
      const live = corners.filter((v) => v > 0);
      return live.length && near(live[0], PILL_RADIUS) ? "radius/full" : composeName("radius", void 0);
    }
    return `radius/${(_a = CORNER_SUFFIX[field]) != null ? _a : "default"}`;
  }
  function strokeName(field, sides) {
    var _a;
    if (field === "strokeWeight" || allSame(sides)) return composeName("stroke-width", void 0);
    return `stroke-width/${(_a = SIDE_SUFFIX[field]) != null ? _a : "default"}`;
  }
  function simpleNumericName(field, sizeKind) {
    switch (field) {
      case "itemSpacing":
        return composeName("spacing", "gap");
      case "counterAxisSpacing":
      case "gridRowGap":
        return composeName("spacing", "row-gap");
      case "gridColumnGap":
        return composeName("spacing", "column-gap");
      case "opacity":
        return composeName("opacity", void 0);
      case "width":
      case "height":
        return sizeKind ? `size/${sizeKind}` : null;
      default:
        return null;
    }
  }
  var TEXT_GROUP = {
    fontSize: "font-size",
    lineHeight: "line-height",
    letterSpacing: "letter-spacing",
    fontFamily: "font-family"
  };
  function textUsageName(field) {
    const g = TEXT_GROUP[field];
    return g ? `${g}/text` : null;
  }
  function colorUse(nodeType, field, insideIconFrame) {
    if (field === "effects") return "shadow";
    if (nodeType === "TEXT" && field === "fills") return "text";
    if (VECTOR_TYPES.has(nodeType)) return "icon";
    if (insideIconFrame && (nodeType === "RECTANGLE" || nodeType === "ELLIPSE")) return "icon";
    return field === "fills" ? "background" : "border";
  }
  function bgKindOf(hex) {
    const o = hexToOklch(hex);
    if (o.c >= LOW_CHROMA) return "chroma";
    return o.l < 0.5 ? "dark" : "light";
  }
  function colorSlotKey(hex, bg, alpha) {
    const k = colorKey(hex, alpha);
    return bg ? `${k}|${bg}` : k;
  }
  var INVERSE_USES = /* @__PURE__ */ new Set(["text", "icon", "border"]);
  var STATUS_WORDS = ["success", "warning", "danger", "info"];
  var STATUS_OF_HUE = { red: "danger", orange: "warning", yellow: "warning", green: "success", teal: "success", blue: "info" };
  var STATUS_MIN_C = 8e-3;
  function statusOf(hex, brandHue) {
    var _a;
    const o = hexToOklch(hex.split("@")[0]);
    if (o.c < STATUS_MIN_C) return null;
    const h = hueName(o.h);
    if (brandHue && h === brandHue) return null;
    return (_a = STATUS_OF_HUE[h]) != null ? _a : null;
  }
  var statusUse = (use) => use !== "shadow";
  function brandPickOf(counts) {
    let best;
    for (const [raw, count] of counts) {
      const hex = raw.split("@")[0].toLowerCase();
      if (!(count > 0) || hexToOklch(hex).c < LOW_CHROMA) continue;
      if (!best || count > best.count || count === best.count && hex < best.hex) best = { hex, count };
    }
    return best == null ? void 0 : best.hex;
  }
  function brandHueOf(fileBrandHex, pickHex) {
    for (const raw of [fileBrandHex, pickHex]) {
      if (!raw) continue;
      const o = hexToOklch(raw.split("@")[0]);
      if (o.c >= LOW_CHROMA) return hueName(o.h);
    }
    return void 0;
  }
  var byCountThenHex = (a, b) => b.count - a.count || (a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0);
  function colorRoleRef(colors, existingDefaultHex, use, brandHue) {
    var _a, _b;
    if (existingDefaultHex) return existingDefaultHex.split("@")[0].toLowerCase();
    const totals = /* @__PURE__ */ new Map();
    const opaque = /* @__PURE__ */ new Set();
    for (const c of colors) {
      const hex = c.hex.toLowerCase();
      if (statusUse(use) && statusOf(hex, brandHue)) continue;
      totals.set(hex, ((_a = totals.get(hex)) != null ? _a : 0) + c.count);
      if (c.alpha == null || c.alpha >= 1) opaque.add(hex);
    }
    const all = [...totals].map(([hex, count]) => ({ hex, count }));
    if (use === "background" || use === "text" || use === "icon") {
      const neutral = all.filter((x) => opaque.has(x.hex) && hexToOklch(x.hex).c < LOW_CHROMA);
      if (neutral.length) {
        const sign = use === "background" ? -1 : 1;
        return neutral.sort((a, b) => sign * (lOf(a.hex) - lOf(b.hex)) || byCountThenHex(a, b))[0].hex;
      }
    }
    return (_b = all.sort(byCountThenHex)[0]) == null ? void 0 : _b.hex;
  }
  function colorRoleBases(colors, existingDefaultHex, use, brandHue) {
    const out = /* @__PURE__ */ new Map();
    const refHex = colorRoleRef(colors, existingDefaultHex, use, brandHue);
    const ref = refHex ? hexToOklch(refHex) : void 0;
    const refDark = !!ref && ref.l < 0.35;
    const refExtreme = !!ref && (refDark || ref.l >= 0.85);
    const sameSide = ref && ref.l < 0.5 ? "dark" : "light";
    const inverseUse = use == null || INVERSE_USES.has(use);
    for (const c of colors) {
      const hex = c.hex.toLowerCase();
      const key = colorSlotKey(hex, c.bg, c.alpha);
      if (hex === refHex) {
        out.set(key, "default");
        continue;
      }
      const o = hexToOklch(hex);
      const opposite = refDark ? o.l >= 0.85 : o.l < 0.35;
      if (ref && inverseUse && refExtreme && opposite && c.bg && (c.bg === "chroma" || c.bg === sameSide)) {
        out.set(key, "inverse");
        continue;
      }
      const st = statusUse(use) ? statusOf(hex, brandHue) : null;
      if (st) {
        out.set(key, st);
        continue;
      }
      if (!ref) continue;
      if (o.c >= LOW_CHROMA) {
        out.set(key, "brand");
        continue;
      }
      out.set(key, o.l > ref.l ? "subtle" : "strong");
    }
    return out;
  }
  function nameKindOf(base, value) {
    if (base.startsWith("color/")) {
      const last = base.slice(base.lastIndexOf("/") + 1);
      if (last === "brand") return "chroma";
      if (last === "subtle" || last === "strong") return "ladder";
      if (last === "inverse") return "inverse";
      if (STATUS_WORDS.includes(last)) return "status";
      return "default";
    }
    if (base === "radius/full") return "plain";
    if (value === "" || Number.isNaN(Number(value))) return "plain";
    return base.startsWith("line-height/") || base.startsWith("letter-spacing/") ? "leading" : "number";
  }
  var SIZE_SMALL = ["sm", "xs", "2xs"];
  var SIZE_LARGE = ["lg", "xl", "2xl"];
  var TIGHT = ["tight", "tighter", "tightest"];
  var LOOSE = ["loose", "looser", "loosest"];
  var isDefaultTail = (base) => base.endsWith("/default");
  var tailName = (base, word) => isDefaultTail(base) ? `${base.slice(0, base.lastIndexOf("/"))}/${word}` : `${base}-${word}`;
  var LIGHTER = ["subtle", "subtler", "subtlest"];
  var DARKER = ["strong", "stronger", "strongest"];
  var LADDER_WORDS = [...LIGHTER, ...DARKER];
  var FAMILIES = ["red", "orange", "yellow", "green", "teal", "blue", "indigo", "purple", "pink"];
  var esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function familyRe(base, kind) {
    const lad = LADDER_WORDS.join("|");
    const tail = `(?:-(?:${lad})|-a\\d+)?(?:-\\d+)?$`;
    switch (kind) {
      case "number":
      case "leading": {
        const words = (kind === "leading" ? [...TIGHT, ...LOOSE] : [...SIZE_SMALL, ...SIZE_LARGE]).join("|");
        if (isDefaultTail(base)) return new RegExp(`^${esc(base.slice(0, base.lastIndexOf("/")))}/(?:default|${words})(?:-\\d+)?$`);
        return new RegExp(`^${esc(base)}(?:-(?:${words}))?(?:-\\d+)?$`);
      }
      case "plain":
        return new RegExp(`^${esc(base)}(?:-\\d+)?$`);
      case "default":
        return new RegExp(`^${esc(base)}${tail}`);
      case "inverse":
      case "status":
        return new RegExp(`^${esc(base)}(?:-(?:${lad}))?${tail}`);
      case "chroma":
        return new RegExp(`^${esc(base)}(?:-(?:${FAMILIES.join("|")})(?:-(?:${lad}))?|-(?:${lad}))?${tail}`);
      case "ladder": {
        const i = base.lastIndexOf("/");
        const words = base.slice(i + 1) === "strong" ? DARKER : LIGHTER;
        return new RegExp(`^${esc(base.slice(0, i))}/(?:${words.join("|")})${tail}`);
      }
    }
  }
  function legacyStatusGroup(name, use) {
    const p = `color/${use}`;
    if (familyRe(`${p}/subtle`, "ladder").test(name)) return 0;
    if (familyRe(`${p}/strong`, "ladder").test(name)) return 1;
    if (familyRe(`${p}/brand`, "chroma").test(name)) return 2;
    return -1;
  }
  function byLegacyOrder(use) {
    const p = `color/${use}`;
    const baseOf = (g) => g === 0 ? `${p}/subtle` : g === 1 ? `${p}/strong` : `${p}/brand`;
    return (a, b) => {
      const ga = legacyStatusGroup(a, use);
      const gb = legacyStatusGroup(b, use);
      const ka = ga < 0 ? 9 : ga;
      const kb = gb < 0 ? 9 : gb;
      if (ka !== kb) return ka - kb;
      return ga < 0 ? cmpStr(a, b) : byFamilyOrder(baseOf(ga))(a, b);
    };
  }
  function statusBaseUse(base) {
    const m = /^color\/([^/]+)\/([^/]+)$/.exec(base);
    return m && STATUS_WORDS.includes(m[2]) ? m[1] : void 0;
  }
  function familyRank(name, base) {
    if (name === base) return [0, 0, ""];
    const m = /-(\d+)$/.exec(name);
    return m ? [2, Number(m[1]), name] : [1, 0, name];
  }
  function byFamilyOrder(base) {
    return (a, b) => {
      const x = familyRank(a, base);
      const y = familyRank(b, base);
      return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0);
    };
  }
  var hexOfKey = (v) => v.split("@")[0].toLowerCase();
  var alphaOfKey = (v) => v.includes("@") ? Number(v.split("@")[1]) : void 0;
  var lOf = (hex) => hexToOklch(hex).l;
  var famOf = (hex) => classifyColor(hex).family;
  var cmpStr = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function assignNames(requests, existing, opts = {}) {
    var _a, _b, _c;
    const out = /* @__PURE__ */ new Map();
    const groups = /* @__PURE__ */ new Map();
    for (const r of requests) {
      let g = groups.get(r.base);
      if (!g) groups.set(r.base, g = { kind: (_a = r.kind) != null ? _a : nameKindOf(r.base, r.value), refHex: r.refHex, values: /* @__PURE__ */ new Map() });
      if (r.refHex && !g.refHex) g.refHex = r.refHex;
      g.values.set(r.value, ((_b = g.values.get(r.value)) != null ? _b : 0) + r.count);
    }
    const taken = new Map([...existing].map(([n, v]) => [n, typeof v === "string" ? v ? [v] : [] : v]));
    const canReuse = (_c = opts.canReuse) != null ? _c : () => true;
    for (const [base, g] of groups) {
      const fam = familyRe(base, g.kind);
      const left = [];
      for (const value of g.values.keys()) {
        if (opts.reuse !== false) {
          const names = [...taken].filter(([n, v]) => fam.test(n) && v.includes(value) && canReuse(n, value, base)).map(([n]) => n).sort(byFamilyOrder(base));
          if (names.length) {
            out.set(`${base}\0${value}`, names[0]);
            continue;
          }
        }
        left.push(value);
      }
      if (!left.length) continue;
      const assign = (value, name) => {
        out.set(`${base}\0${value}`, name);
        const arr = taken.get(name);
        taken.set(name, arr ? [...arr, value] : [value]);
      };
      const fallback = (name) => {
        for (let i = 2; ; i++) if (!taken.has(`${name}-${i}`)) return `${name}-${i}`;
      };
      if (g.kind === "number" || g.kind === "leading") assignNumbers(base, g.kind, g.values, left, taken, assign, fallback);
      else if (g.kind === "plain") {
        for (const value of sortByCount(left, g.values)) assign(value, taken.has(base) ? fallback(base) : base);
      } else assignColors(base, g.kind, g.refHex, g.values, left, taken, assign, fallback);
    }
    return out;
  }
  function sortByCount(values, counts) {
    return [...values].sort((a, b) => {
      var _a, _b;
      return ((_a = counts.get(b)) != null ? _a : 0) - ((_b = counts.get(a)) != null ? _b : 0) || cmpValue(a, b);
    });
  }
  function holderValue(taken, name) {
    const v = taken.get(name);
    return v && v.length ? v[0] : void 0;
  }
  function assignNumbers(base, kind, counts, left, taken, assign, fallback) {
    let rest = sortByCount(left, counts);
    let ref;
    const held = holderValue(taken, base);
    if (held != null && !Number.isNaN(Number(held))) ref = Number(held);
    else {
      const first = rest[0];
      rest = rest.slice(1);
      ref = Number(first);
      assign(first, taken.has(base) ? fallback(base) : base);
    }
    const side2 = (vals, words) => {
      const sorted = [...vals].sort((a, b) => Math.abs(Number(a) - ref) - Math.abs(Number(b) - ref) || Number(a) - Number(b));
      for (const v of sorted) {
        const free = words.map((w) => tailName(base, w)).find((n) => !taken.has(n));
        assign(v, free != null ? free : fallback(tailName(base, words[words.length - 1])));
      }
    };
    const same = rest.filter((v) => Math.abs(Number(v) - ref) < 5e-3);
    for (const v of same) assign(v, fallback(base));
    const lead = kind === "leading";
    side2(rest.filter((v) => Number(v) < ref - 49e-4), lead ? TIGHT : SIZE_SMALL);
    side2(rest.filter((v) => Number(v) > ref + 49e-4), lead ? LOOSE : SIZE_LARGE);
  }
  function assignColors(base, kind, refHex, counts, left, taken, assign, fallback) {
    var _a, _b, _c, _d, _e;
    const slotOf = /* @__PURE__ */ new Map();
    const slotAssigned = /* @__PURE__ */ new Set();
    const slotOwner = /* @__PURE__ */ new Map();
    const slotFree = (name, hex) => {
      const own = slotOwner.get(name);
      if (own) return own === hex;
      const v = taken.get(name);
      if (!v) return true;
      return v.length > 0 && v.every((x) => hexOfKey(x) === hex);
    };
    const setSlot = (hex, name) => {
      slotOf.set(hex, name);
      slotOwner.set(name, hex);
    };
    const hexCount = /* @__PURE__ */ new Map();
    for (const v of left) hexCount.set(hexOfKey(v), ((_a = hexCount.get(hexOfKey(v))) != null ? _a : 0) + ((_b = counts.get(v)) != null ? _b : 0));
    const hexes2 = [...hexCount.keys()].sort((a, b) => {
      var _a2, _b2;
      return ((_a2 = hexCount.get(b)) != null ? _a2 : 0) - ((_b2 = hexCount.get(a)) != null ? _b2 : 0) || cmpStr(a, b);
    });
    const fellBack = /* @__PURE__ */ new Set();
    const pick = (hex, cands) => {
      const free = cands.find((n) => slotFree(n, hex));
      if (!free) fellBack.add(hex);
      setSlot(hex, free != null ? free : cands[cands.length - 1]);
    };
    const ladderSide = (list, refL, prefix) => {
      const lighter = list.filter((h) => lOf(h) > refL).sort((a, b) => Math.abs(lOf(a) - refL) - Math.abs(lOf(b) - refL) || cmpStr(a, b));
      const darker = list.filter((h) => lOf(h) <= refL).sort((a, b) => Math.abs(lOf(a) - refL) - Math.abs(lOf(b) - refL) || cmpStr(a, b));
      for (const h of lighter) pick(h, LIGHTER.map((w) => `${prefix}-${w}`));
      for (const h of darker) pick(h, DARKER.map((w) => `${prefix}-${w}`));
    };
    if (kind === "ladder") {
      const i = base.lastIndexOf("/");
      const words = base.slice(i + 1) === "strong" ? DARKER : LIGHTER;
      const refL = refHex ? lOf(refHex) : 0;
      const sorted = [...hexes2].sort((a, b) => Math.abs(lOf(a) - refL) - Math.abs(lOf(b) - refL) || cmpStr(a, b));
      for (const h of sorted) pick(h, words.map((w) => `${base.slice(0, i)}/${w}`));
    } else if (kind === "default") {
      for (const h of hexes2) pick(h, [base]);
    } else {
      const held = holderValue(taken, base);
      let rest = hexes2;
      let refH;
      if (held) refH = hexOfKey(held);
      else {
        refH = hexes2[0];
        rest = hexes2.slice(1);
        pick(refH, [base]);
      }
      if (kind === "inverse" || kind === "status") ladderSide(rest.filter((h) => h !== refH), lOf(refH), base);
      else {
        const refFam = famOf(refH);
        ladderSide(rest.filter((h) => h !== refH && famOf(h) === refFam), lOf(refH), base);
        const byFam = /* @__PURE__ */ new Map();
        for (const h of rest) {
          if (h === refH || famOf(h) === refFam) continue;
          const f = famOf(h);
          byFam.set(f, [...(_c = byFam.get(f)) != null ? _c : [], h]);
        }
        for (const [f, list] of byFam) {
          const famName = `${base}-${f}`;
          const famHeld = holderValue(taken, famName);
          let famRef;
          let others = list;
          if (famHeld) famRef = hexOfKey(famHeld);
          else {
            famRef = list[0];
            others = list.slice(1);
            pick(famRef, [famName]);
          }
          ladderSide(others.filter((h) => h !== famRef), lOf(famRef), famName);
        }
      }
      if (held && rest.includes(refH) && !slotOf.has(refH)) setSlot(refH, base);
    }
    const alphaOf = (v) => {
      var _a2;
      return (_a2 = alphaOfKey(v)) != null ? _a2 : 1;
    };
    const byHex = /* @__PURE__ */ new Map();
    for (const v of left) byHex.set(hexOfKey(v), [...(_d = byHex.get(hexOfKey(v))) != null ? _d : [], v]);
    const nameFree = (n, hex) => !taken.has(n) && (!slotOwner.has(n) || slotOwner.get(n) === hex);
    for (const [hex, vals] of byHex) {
      const slot = (_e = slotOf.get(hex)) != null ? _e : base;
      const fb = fellBack.has(hex);
      const order = [...vals].sort((a, b) => {
        var _a2, _b2;
        return ((_a2 = counts.get(b)) != null ? _a2 : 0) - ((_b2 = counts.get(a)) != null ? _b2 : 0) || alphaOf(b) - alphaOf(a) || cmpValue(a, b);
      });
      const fileVals = !fb ? taken.get(slot) : void 0;
      const held = fileVals && fileVals.length && fileVals.every((x) => hexOfKey(x) === hex) && !slotAssigned.has(slot) ? fileVals[0] : void 0;
      let refA;
      let rest = order;
      if (held != null) refA = alphaOf(held);
      else {
        const first = order[0];
        rest = order.slice(1);
        refA = alphaOf(first);
        assign(first, fb || taken.has(slot) ? fallback(slot) : slot);
        slotAssigned.add(slot);
      }
      const side2 = (list, words) => {
        const sorted = [...list].sort((a, b) => Math.abs(alphaOf(a) - refA) - Math.abs(alphaOf(b) - refA) || alphaOf(a) - alphaOf(b));
        sorted.forEach((v, i) => {
          const cands = words.map((w) => `${slot}-${w}`);
          if (fb) {
            assign(v, fallback(cands[Math.min(i, cands.length - 1)]));
            return;
          }
          const free = cands.find((n) => nameFree(n, hex));
          assign(v, free != null ? free : fallback(cands[cands.length - 1]));
        });
      };
      for (const v of rest.filter((x) => Math.abs(alphaOf(x) - refA) < 5e-3)) assign(v, fallback(slot));
      side2(rest.filter((x) => alphaOf(x) < refA - 49e-4), LIGHTER);
      side2(rest.filter((x) => alphaOf(x) > refA + 49e-4), DARKER);
    }
  }
  function cmpValue(a, b) {
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  var OLD_LADDER = /^(spacing|radius|size|stroke-width)\/(none|3xs|2xs|xs|sm|md|lg|xl|2xl|3xl|4xl|full|thin|thick)(-\d+)?$/;
  var OLD_COLOR = /* @__PURE__ */ new Set(["color/background/default", "color/text/default", "color/border/default", "color/background/brand"]);
  function isOldLadderName(name) {
    return OLD_LADDER.test(name);
  }
  function isOldColorName(name) {
    return OLD_COLOR.has(name);
  }
  function valueKey(v) {
    return typeof v === "number" ? String(Math.round(v * 100) / 100) : v.toLowerCase();
  }
  var AUTO_ROLE_KEY = "dsl.autoRole";
  var AUTO_NAME_KEY = "dsl.autoName";
  function autoNameKept(name, autoName) {
    return !autoName || autoName === name;
  }
  var TEXT_STEP_KEY = "dsl.textStep";

  // src/lib/tiers.ts
  var TIER_NUM = { global: 1, semantic: 2, component: 3 };
  var CANONICAL_NAME = { global: "Global", semantic: "Semantic" };
  function hasComponentWord(name) {
    return /\bcomponents?\b/i.test(name);
  }
  function judgeUserTier(name, collectionId, samples) {
    let counted = 0;
    let alias = 0;
    for (const s of samples) {
      if (s.alias && s.targetCollection === collectionId) continue;
      counted++;
      if (s.alias) alias++;
    }
    if (counted === 0) return { tier: 0, why: { kind: "empty", alias, counted } };
    if (hasComponentWord(name)) return { tier: 3, why: { kind: "name", alias, counted } };
    const tier = 5 * alias >= 4 * counted ? 2 : 5 * alias <= counted ? 1 : 0;
    return { tier, why: { kind: "ratio", alias, counted } };
  }
  function pickOwned(cols, marker) {
    var _a;
    const out = { global: void 0, semantic: void 0 };
    for (const role of ["global", "semantic"]) {
      out[role] = (_a = cols.find((c) => marker(c) === role)) != null ? _a : cols.find((c) => !marker(c) && c.name === CANONICAL_NAME[role]);
    }
    return out;
  }

  // src/lib/collectionRoles.ts
  var OWNED_KEY = "dsl.owned";
  function ownedMarker(c) {
    try {
      const fn = c.getPluginData;
      return typeof fn === "function" ? fn.call(c, OWNED_KEY) || "" : "";
    } catch (e) {
      return "";
    }
  }
  function ownedCollections(cols) {
    return pickOwned(cols, ownedMarker);
  }
  function ownedCollection(cols, role) {
    return ownedCollections(cols)[role];
  }
  function ensureOwnedCollection(cols, role) {
    var _a;
    const found = ownedCollection(cols, role);
    const col = found != null ? found : figma.variables.createVariableCollection(CANONICAL_NAME[role]);
    if (ownedMarker(col) !== role) {
      try {
        (_a = col.setPluginData) == null ? void 0 : _a.call(col, OWNED_KEY, role);
      } catch (e) {
      }
    }
    return col;
  }
  function samplesByCollection(cols, vars) {
    var _a, _b, _c;
    const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const colOfVar = new Map(vars.map((v) => [v.id, v.variableCollectionId]));
    const out = /* @__PURE__ */ new Map();
    for (const v of vars) {
      const raw = (_b = v.valuesByMode) == null ? void 0 : _b[(_a = modeOf.get(v.variableCollectionId)) != null ? _a : ""];
      const isAlias5 = !!raw && typeof raw === "object" && raw.type === "VARIABLE_ALIAS";
      const s = isAlias5 ? { alias: true, targetCollection: (_c = colOfVar.get(raw.id)) != null ? _c : null } : { alias: false };
      const arr = out.get(v.variableCollectionId);
      if (arr) arr.push(s);
      else out.set(v.variableCollectionId, [s]);
    }
    return out;
  }
  function collectionTierInfo(cols, vars) {
    var _a;
    const owned = ownedCollections(cols);
    const samples = samplesByCollection(cols, vars);
    const out = /* @__PURE__ */ new Map();
    for (const c of cols) {
      const role = owned.global === c ? "global" : owned.semantic === c ? "semantic" : null;
      out.set(c.id, role ? { tier: TIER_NUM[role], why: { kind: "owned" } } : judgeUserTier(c.name, c.id, (_a = samples.get(c.id)) != null ? _a : []));
    }
    return out;
  }
  function collectionTiers(cols, vars) {
    return new Map([...collectionTierInfo(cols, vars)].map(([id, i]) => [id, i.tier]));
  }
  function ownedIds(cols) {
    var _a, _b;
    const o = ownedCollections(cols);
    return new Set([(_a = o.global) == null ? void 0 : _a.id, (_b = o.semantic) == null ? void 0 : _b.id].filter((x) => !!x));
  }
  function pluginGlobalNames(cols, vars) {
    var _a;
    const gId = (_a = ownedCollections(cols).global) == null ? void 0 : _a.id;
    return new Set(gId ? vars.filter((v) => v.variableCollectionId === gId).map((v) => v.name) : []);
  }

  // src/lib/sameValue.ts
  var round2 = (n) => Math.round(n * 100) / 100;
  function sameNumber(a, b) {
    return round2(a) === round2(b);
  }
  function valueKeyOf(kind, value, alpha) {
    if (kind === "color") {
      const s = String(value);
      return s.includes("@") ? s.toLowerCase() : colorKey(s, alpha);
    }
    if (kind === "num") return String(round2(Number(value)));
    return String(value);
  }
  function scopeFitsPlace(scopes, allowed) {
    return scopes.includes("ALL_SCOPES") || allowed.some((s) => scopes.includes(s));
  }
  var isRole = (v) => v.hops > 0 && (v.autoRole || isOldColorName(v.name));
  var droppedAlias = (v) => v.hops > 0 && (v.mirror || !v.autoRole && isOldLadderName(v.name));
  var cmpName = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  var cmpSameName = (a, b) => Number(b.user) - Number(a.user) || a.colIdx - b.colIdx;
  function candidateOrder(a, b) {
    return Number(b.hops > 0) - Number(a.hops > 0) || a.hops - b.hops || cmpName(a.name, b.name) || cmpSameName(a, b);
  }
  function candidatePool(place, vars) {
    const aliases = [];
    const raws = [];
    const roles = [];
    for (const v of vars) {
      if (v.key == null || v.key !== place.key || v.type !== place.type) continue;
      if (!scopeFitsPlace(v.scopes, place.allowed)) continue;
      if (v.hops === 0) raws.push(v);
      else if (droppedAlias(v)) continue;
      else if (isRole(v)) roles.push(v);
      else if (!place.textGroup || v.name.startsWith(`${place.textGroup}/`)) aliases.push(v);
    }
    return { aliases, raws, roles };
  }
  function pickCandidate(place, vars) {
    var _a;
    const pool = candidatePool(place, vars);
    let role;
    if (pool.roles.length) {
      if (place.textGroup) {
        role = pool.roles.filter((v) => v.name.startsWith(`${place.textGroup}/`)).sort((a, b) => cmpName(a.name, b.name) || cmpSameName(a, b))[0];
      } else if (place.roleOk) {
        const ok = place.roleOk;
        role = pool.roles.filter((v) => ok(v.name)).sort((a, b) => cmpName(a.name, b.name) || cmpSameName(a, b))[0];
      } else if (place.usage) {
        const re = familyRe(place.usage, nameKindOf(place.usage, place.key));
        const ord = byFamilyOrder(place.usage);
        role = pool.roles.filter((v) => re.test(v.name)).sort((a, b) => ord(a.name, b.name) || cmpSameName(a, b))[0];
      }
      const lu = (_a = place.legacyUse) != null ? _a : place.usage ? statusBaseUse(place.usage) : void 0;
      if (!role && lu) {
        const ord = byLegacyOrder(lu);
        role = pool.roles.filter((v) => v.legacyOk && legacyStatusGroup(v.name, lu) >= 0).sort((a, b) => ord(a.name, b.name) || cmpSameName(a, b))[0];
      }
    }
    const all = [...pool.aliases, ...pool.raws, ...role ? [role] : []].sort(candidateOrder);
    if (all.length) return { variable: all[0], alias: all[0].hops > 0 };
    if (place.type !== "COLOR" && !(place.type === "FLOAT" && place.tokenName && !place.textGroup)) return null;
    const ex = vars.filter((v) => v.collection === "pluginGlobal" && v.hops === 0 && v.key === place.key && v.type === place.type && (place.type === "COLOR" || v.name === place.tokenName)).sort((a, b) => cmpName(a.name, b.name) || cmpSameName(a, b))[0];
    return ex ? { variable: ex, alias: false, scopeAdd: place.allowed[0] } : null;
  }
  function splitPlaces(places, vars) {
    var _a, _b, _c, _d;
    const link = [];
    const made = [];
    const none = [];
    const byValue = /* @__PURE__ */ new Map();
    const memo = /* @__PURE__ */ new Map();
    for (const p of places) {
      const mk = p.roleOk ? "" : `${p.type}\0${p.key}\0${p.allowed.join("|")}\0${(_a = p.usage) != null ? _a : ""}\0${(_b = p.tokenName) != null ? _b : ""}\0${(_c = p.textGroup) != null ? _c : ""}`;
      let pick = mk ? memo.get(mk) : void 0;
      if (pick === void 0) {
        pick = pickCandidate(p, vars);
        if (mk) memo.set(mk, pick);
      }
      if (pick) {
        link.push({ place: p, pick });
        continue;
      }
      if (!p.make) {
        none.push(p);
        continue;
      }
      made.push(p);
      const k = `${p.make.kind}\0${p.key}`;
      let mv = byValue.get(k);
      if (!mv) {
        mv = __spreadProps(__spreadValues({ kind: p.make.kind, value: p.make.value }, p.make.alpha != null && p.make.alpha < 1 ? { alpha: p.make.alpha } : {}), { by: {} });
        byValue.set(k, mv);
      }
      const g = p.allowed.join("|");
      mv.by[g] = ((_d = mv.by[g]) != null ? _d : 0) + 1;
    }
    return { link, make: [...byValue.values()], made, none };
  }
  function tokenReuse(groups, vars) {
    if (!groups.length) return null;
    const out = [];
    for (const g of groups) {
      const p = pickCandidate(g, vars);
      if (!p) return null;
      out.push(p);
    }
    return out;
  }
  function userRadiusKeys(vars) {
    const out = /* @__PURE__ */ new Set();
    for (const v of vars) {
      if (v.collection === "pluginGlobal" || v.autoRole || v.type !== "FLOAT" || v.key == null) continue;
      if (v.scopes.includes("ALL_SCOPES") || !v.scopes.includes("CORNER_RADIUS")) continue;
      if (droppedAlias(v)) continue;
      out.add(v.key);
    }
    return out;
  }
  function tokenable(kind, value) {
    if (kind === "color" || kind === "opacity") return true;
    const v = round2(Number(value));
    return v > 0 && Number.isInteger(v);
  }
  function aliasCovers(vars, q) {
    let re;
    return vars.some((v) => {
      if (v.hops === 0 || v.key !== q.key || v.type !== q.type || droppedAlias(v)) return false;
      if (!v.scopes.includes("ALL_SCOPES") && !q.need.every((s) => v.scopes.includes(s))) return false;
      if (!isRole(v)) return true;
      re != null ? re : re = familyRe(q.base, nameKindOf(q.base, q.key));
      return re.test(v.name);
    });
  }

  // src/lib/scopes.ts
  var FIELD_SCOPE = {
    width: "WIDTH_HEIGHT",
    height: "WIDTH_HEIGHT",
    itemSpacing: "GAP",
    counterAxisSpacing: "GAP",
    gridRowGap: "GAP",
    gridColumnGap: "GAP",
    paddingLeft: "GAP",
    paddingRight: "GAP",
    paddingTop: "GAP",
    paddingBottom: "GAP",
    topLeftRadius: "CORNER_RADIUS",
    topRightRadius: "CORNER_RADIUS",
    bottomLeftRadius: "CORNER_RADIUS",
    bottomRightRadius: "CORNER_RADIUS",
    strokeWeight: "STROKE_FLOAT",
    strokeTopWeight: "STROKE_FLOAT",
    strokeRightWeight: "STROKE_FLOAT",
    strokeBottomWeight: "STROKE_FLOAT",
    strokeLeftWeight: "STROKE_FLOAT",
    fontSize: "FONT_SIZE",
    lineHeight: "LINE_HEIGHT",
    letterSpacing: "LETTER_SPACING",
    opacity: "OPACITY"
  };
  var FILL_SCOPES = ["ALL_FILLS", "FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];
  var STROKE_SCOPES = ["STROKE_COLOR"];
  var FRAME_LIKE = /* @__PURE__ */ new Set(["FRAME", "COMPONENT", "COMPONENT_SET", "INSTANCE", "SECTION"]);
  var TEXT_FILLS = ["ALL_FILLS", "TEXT_FILL"];
  var FRAME_FILLS = ["ALL_FILLS", "FRAME_FILL"];
  var SHAPE_FILLS = ["ALL_FILLS", "SHAPE_FILL"];
  function fillScopesFor(nodeType) {
    if (nodeType === "TEXT") return TEXT_FILLS;
    if (FRAME_LIKE.has(nodeType)) return FRAME_FILLS;
    return SHAPE_FILLS;
  }
  var EFFECT_SCOPES = ["EFFECT_COLOR"];
  function fieldScopes(field) {
    if (field === "fills") return FILL_SCOPES;
    if (field === "strokes") return STROKE_SCOPES;
    if (field === "effects") return EFFECT_SCOPES;
    if (field === "fontFamily") return ["FONT_FAMILY"];
    const s = FIELD_SCOPE[field];
    return s ? [s] : null;
  }
  function sameScopes(a, b) {
    const sa = new Set(a);
    const sb = new Set(b);
    return sa.size === sb.size && [...sa].every((x) => sb.has(x));
  }
  var MERGE_PART_FILLS = ["FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];
  function mergeScopes(current, add2, type) {
    if (current.includes("ALL_SCOPES")) return [...current];
    const set = /* @__PURE__ */ new Set([...current, ...add2]);
    if (set.has("ALL_FILLS")) for (const p of MERGE_PART_FILLS) set.delete(p);
    return scopesForType([...set], type);
  }

  // src/lib/naming.ts
  var EMITTED_ROLES = [
    // 구조 폴백(역할을 못 정했을 때)
    "container",
    "wrapper",
    "stack-x",
    // 가로 오토레이아웃 묶음(ia-v3 §2.12 12.12 N-D6) — container처럼 맥락 없음 · 맥락 통과
    "stack-y",
    // 세로 오토레이아웃 묶음
    "shape",
    // HTML 랜드마크
    "header",
    "footer",
    "main",
    "aside",
    "nav",
    "section",
    "hero",
    // 본문 첫 블록(큰 제목 + 이미지) — section보다 구체적
    "logo",
    // 헤더 첫 자리의 작은 묶음(마크·워드마크)
    "actions",
    // 헤더 끝의 링크/버튼 2~3개(Sign in · Sign up)
    "article",
    "figure",
    // 역할 세분화 1차(ia-v4 §4.4 B1–B3) — 폴백 자리에서만, 자식에게는 맥락을 통과시킨다
    "row",
    // 이름표 글자 + 값 한 줄
    "text-group",
    // 글자만 2개 이상
    "media",
    // 사진(+ 작은 아이콘)만 담은 상자
    // 이름 힌트로만 붙는 역할(ia-v4 §4.4 "이름 힌트" · B.28) — 구조 판정은 없다
    "breadcrumb",
    // 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 LR-D11 · LR-D12 · B.81)
    "tabs",
    "tab",
    "button-group",
    // 버튼 묶음 — Layer Renamer 구조 판정만(LR-D13)
    // 폼 컨트롤 — 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 "폼 컨트롤" LR-D22 · LR-D28 · B.84)
    "checkbox",
    "radio",
    "toggle",
    "search-bar",
    "select",
    "textarea",
    "slider",
    "label",
    // 라벨 글자 — 인식 전용에서 옮김(LR-D25)
    // 탐색 역할 — 이름 힌트 + Layer Renamer 구조 판정(ia-v4 §4.4 "탐색 역할" LR-D30 · B.85). 부품 ellipsis · prev · next는 넣지 않는다.
    "pagination",
    "links",
    "icon-group",
    "menu",
    // 탐색 역할 2(ia-v4 §4.4 "탐색 역할 2" LR-D38 · B.86) — segment는 텍스트 스타일 label 판정이 읽는다. 부품 step · connector는 넣지 않는다.
    "segmented-control",
    "stepper",
    "segment",
    // 데이터 표시 역할(ia-v4 §4.4 "데이터 표시 역할" LR-D59 · B.88) — table은 아래 컴포넌트에 있음. 부품은 넣지 않는다.
    "accordion",
    "carousel",
    // 컴포넌트
    "button",
    "chip",
    "card",
    "table",
    "list",
    "item",
    "field",
    "input",
    "modal",
    "overlay",
    "progress",
    "indicator",
    // 요소
    "icon",
    "image",
    "thumbnail",
    "background",
    "swatch",
    "border",
    "divider",
    "badge",
    "status",
    "avatar"
  ];
  var RECOGNIZED_ROLES = [
    "content",
    "group",
    "body",
    "leading",
    "trailing",
    "sidebar",
    "sheet",
    "drawer",
    "dialog",
    "popup",
    "title"
  ];
  var ROLE_VOCAB = [...EMITTED_ROLES, ...RECOGNIZED_ROLES];
  var ROLE_KEY = "dsRole";
  var NAME_KEY = "dsNameKey";
  var KEPT_KEY = "dsKept";
  function nameKeyFor(name, stored) {
    if (!stored || !name) return void 0;
    return stored.length > name.length + 1 && stored.endsWith("-" + name) ? stored : void 0;
  }
  var ROLE_SET = new Set(ROLE_VOCAB);
  function isKnownRole(seg) {
    return ROLE_SET.has(seg);
  }
  var REFINED_ROLES = /* @__PURE__ */ new Set(["row", "text-group", "media"]);
  function isScopeRole(seg) {
    return ROLE_SET.has(seg) && !REFINED_ROLES.has(seg);
  }
  function kebab(input) {
    return input.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/[\s/]+/g, "-").replace(/_/g, (_m, i, s) => /\d/.test(s[i - 1] || "") && /\d/.test(s[i + 1] || "") ? "_" : "-").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
  }
  function layerNameFromRole(ancestorName, role, opts = {}) {
    const ctx = ancestorName ? kebab(ancestorName) : "";
    const parts = limitDepth([...ctx ? ctx.split("-") : [], kebab(role)], opts.maxDepth);
    return parts.filter(Boolean).join("-");
  }
  function limitDepth(segs, maxDepth = 8) {
    if (segs.length <= maxDepth) return segs;
    return segs.slice(segs.length - maxDepth);
  }
  var DEFAULT_NAME_RE = /^(Frame|Group|Rectangle|Ellipse|Line|Polygon|Star|Vector|Component|Instance|Slice|Section|Union|Subtract|Intersect|Exclude|Mask|Arrow)( ?\d+)?( copy( \d+)?)?$/;
  function isDefaultName(name) {
    const n = name.trim();
    if (!n) return true;
    return DEFAULT_NAME_RE.test(n);
  }
  var PRIMITIVE_NS = /* @__PURE__ */ new Set([
    "color",
    "colour",
    "spacing",
    "space",
    "gap",
    "padding",
    "size",
    "sizing",
    "radius",
    "border-radius",
    "opacity",
    "font",
    "font-size",
    "font-weight",
    "line-height",
    "letter-spacing",
    "number",
    "dimension",
    "width",
    "height",
    "elevation",
    "shadow",
    "z"
  ]);
  var LEAF_ROLE = /* @__PURE__ */ new Map([
    ["background", "background"],
    ["bg", "background"],
    ["fill", "background"],
    ["surface", "background"],
    ["swatch", "swatch"],
    ["sample", "swatch"],
    ["border", "border"],
    ["stroke", "border"],
    ["outline", "border"],
    ["icon", "icon"],
    ["glyph", "icon"],
    ["divider", "divider"],
    ["separator", "divider"],
    ["rule", "divider"],
    ["image", "image"],
    ["img", "image"],
    ["picture", "image"],
    ["thumbnail", "thumbnail"],
    ["thumb", "thumbnail"],
    ["avatar", "avatar"],
    ["badge", "badge"],
    ["dot", "badge"],
    ["status", "status"],
    ["indicator", "indicator"],
    ["progress", "progress"],
    ["overlay", "overlay"],
    ["scrim", "overlay"],
    ["backdrop", "overlay"],
    ["input", "input"]
  ]);
  function parseTokenName(tokenName) {
    var _a;
    const segs = tokenName.split("/").map((s) => s.trim()).filter(Boolean);
    if (!segs.length) return { roleLeaf: null, context: null, primitive: false };
    if (PRIMITIVE_NS.has(kebab(segs[0]))) return { roleLeaf: null, context: null, primitive: true };
    const roleLeaf = (_a = LEAF_ROLE.get(kebab(segs[segs.length - 1]))) != null ? _a : null;
    const ctxSegs = roleLeaf ? segs.slice(0, -1) : segs;
    const context = ctxSegs.length ? ctxSegs.map(kebab).filter(Boolean).join("-") : null;
    return { roleLeaf, context, primitive: false };
  }
  var UNIT_WORDS = /* @__PURE__ */ new Set(["percent", "px", "em", "rem", "ratio", "pt"]);
  var GENERIC_ROLES = /* @__PURE__ */ new Set(["frame", "container", "wrapper", "stack-x", "stack-y", "content", "group", "section", "body", "main", "shape"]);
  var STRUCT_FALLBACK_WHOLE = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y"]);
  function pickScope(name) {
    if (STRUCT_FALLBACK_WHOLE.has(kebab(name).replace(/(?:-\d+)+$/, ""))) return null;
    const segs = kebab(name).split("-").filter((s) => s && !/^\d+$/.test(s) && !UNIT_WORDS.has(s) && !/^[0-9a-f]{6}$/.test(s) && !GENERIC_ROLES.has(s));
    if (!segs.length) return null;
    const known = segs.filter(isScopeRole);
    return known.length ? known[known.length - 1] : segs[segs.length - 1];
  }

  // src/lib/hiddenScopes.ts
  var ORIG_SCOPES_KEY = "dsl.origScopes";
  var SCOPE_KEPT_KEY = "dsl.scopeKept";
  var HIDE_TYPES = /* @__PURE__ */ new Set(["COLOR", "FLOAT", "STRING"]);
  function pd(v, k) {
    try {
      return typeof v.getPluginData === "function" ? v.getPluginData(k) || "" : "";
    } catch (e) {
      return "";
    }
  }
  function setPd(v, k, val) {
    if (typeof v.setPluginData === "function") v.setPluginData(k, val);
  }
  function readOrig(v) {
    const raw = pd(v, ORIG_SCOPES_KEY);
    if (!raw) return void 0;
    try {
      const a = JSON.parse(raw);
      return Array.isArray(a) && a.every((x) => typeof x === "string") ? a : null;
    } catch (e) {
      return null;
    }
  }
  var emptyScopes = (v) => {
    var _a;
    return ((_a = v.scopes) != null ? _a : []).length === 0;
  };
  function isAutoHidden(v) {
    return emptyScopes(v) && !!readOrig(v);
  }
  function scopesOf(v) {
    if (emptyScopes(v)) {
      const o = readOrig(v);
      if (o) return o;
    }
    return v.scopes;
  }
  function setScopes(v, s) {
    if (isAutoHidden(v)) setPd(v, ORIG_SCOPES_KEY, JSON.stringify([...s]));
    else v.scopes = [...s];
  }
  function keepScopes(v) {
    setPd(v, ORIG_SCOPES_KEY, "");
    setPd(v, SCOPE_KEPT_KEY, "1");
  }
  var isAlias = (x) => !!x && typeof x === "object" && x.type === "VARIABLE_ALIAS" && typeof x.id === "string";
  async function syncGlobalHiding(paid) {
    var _a, _b;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    const glob = ownedCollection(cols, "global");
    const sem = ownedCollection(cols, "semantic");
    const pointed = /* @__PURE__ */ new Set();
    if (glob && sem) {
      for (const v of vars) {
        if (v.variableCollectionId !== sem.id) continue;
        for (const val of Object.values((_a = v.valuesByMode) != null ? _a : {})) if (isAlias(val)) pointed.add(val.id);
      }
    }
    const meets = (v) => !!glob && v.variableCollectionId === glob.id && HIDE_TYPES.has(v.resolvedType) && pointed.has(v.id) && !pd(v, SCOPE_KEPT_KEY);
    let n = 0;
    for (const v of vars) {
      const orig = readOrig(v);
      if (orig !== void 0) {
        const empty = emptyScopes(v);
        if (orig === null || !empty) {
          if (!empty) setPd(v, SCOPE_KEPT_KEY, "1");
          else v.scopes = ["ALL_SCOPES"];
          setPd(v, ORIG_SCOPES_KEY, "");
          n++;
          continue;
        }
        if (!meets(v)) {
          v.scopes = [...orig];
          setPd(v, ORIG_SCOPES_KEY, "");
          n++;
        }
        continue;
      }
      if (paid && meets(v) && !emptyScopes(v)) {
        setPd(v, ORIG_SCOPES_KEY, JSON.stringify([...(_b = v.scopes) != null ? _b : []]));
        v.scopes = [];
        n++;
      }
    }
    return n;
  }

  // src/lib/varKind.ts
  var FIRST_FLOAT = {
    spacing: "gap",
    radius: "radius",
    size: "size",
    "stroke-width": "stroke",
    opacity: "opacity",
    "font-size": "text",
    "line-height": "text",
    "letter-spacing": "text",
    "font-weight": "text"
    // 굵기(B.100 TY-D6)
  };
  var DIRS = ["top", "right", "bottom", "left"];
  var CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
  function lastFloatKind(seg) {
    if (["gap", "row-gap", "column-gap", "spacing", "padding", "padding-x", "padding-y"].includes(seg)) return "gap";
    if (DIRS.some((d) => seg === `padding-${d}`)) return "gap";
    if (seg === "radius" || CORNERS.some((c) => seg === `radius-${c}`)) return "radius";
    if (["size", "width", "height"].includes(seg)) return "size";
    if (seg === "stroke-width" || DIRS.some((d) => seg === `stroke-width-${d}`)) return "stroke";
    if (seg === "opacity") return "opacity";
    if (["font-size", "line-height", "letter-spacing", "font-weight"].includes(seg)) return "text";
    return null;
  }
  var TAIL_WORDS = [
    "gap",
    "row-gap",
    "column-gap",
    "spacing",
    "padding",
    "padding-x",
    "padding-y",
    ...DIRS.map((d) => `padding-${d}`),
    "radius",
    ...CORNERS.map((c) => `radius-${c}`),
    "size",
    "width",
    "height",
    "stroke-width",
    ...DIRS.map((d) => `stroke-width-${d}`),
    "opacity",
    "font-size",
    "line-height",
    "letter-spacing",
    "font-weight"
  ];
  var SCOPE_KIND = {
    GAP: "gap",
    CORNER_RADIUS: "radius",
    WIDTH_HEIGHT: "size",
    STROKE_FLOAT: "stroke",
    OPACITY: "opacity",
    FONT_SIZE: "text",
    LINE_HEIGHT: "text",
    LETTER_SPACING: "text",
    FONT_FAMILY: "text",
    FONT_WEIGHT: "text"
  };
  function varKind(v) {
    var _a, _b, _c, _d;
    if (v.type === "COLOR") return "color";
    if (v.type === "BOOLEAN") return "other";
    const segs = v.name.split("/").map((s) => s.trim().toLowerCase());
    const first = (_a = segs[0]) != null ? _a : "";
    const last = (_b = segs[segs.length - 1]) != null ? _b : "";
    if (v.type === "FLOAT" && FIRST_FLOAT[first]) return FIRST_FLOAT[first];
    if (v.type === "STRING" && first === "font-family") return "text";
    if (v.type === "FLOAT") {
      const k = lastFloatKind(last);
      if (k) return k;
    }
    if (v.type === "STRING" && last === "font-family") return "text";
    if (v.type === "FLOAT" || v.type === "STRING") {
      const kinds = new Set(((_d = (_c = v.origScopes) != null ? _c : v.scopes) != null ? _d : []).map((s) => SCOPE_KIND[s]).filter(Boolean));
      if (kinds.size === 1) return [...kinds][0];
    }
    if (v.type === "FLOAT") {
      const w = nameWord(last, TAIL_WORDS);
      if (w) return lastFloatKind(w);
    }
    if (v.type === "STRING" && nameWord(last, ["font-family"])) return "text";
    return "other";
  }
  var TEXT_SCOPE = {
    "font-size": "FONT_SIZE",
    "line-height": "LINE_HEIGHT",
    "letter-spacing": "LETTER_SPACING",
    "font-family": "FONT_FAMILY",
    "font-weight": "FONT_WEIGHT"
  };
  var TEXT_WORDS = Object.keys(TEXT_SCOPE);
  function textWordOf(segs, tail) {
    var _a;
    for (const s of [segs[segs.length - 1], segs[0]]) if (s && TEXT_SCOPE[s]) return s;
    return tail ? nameWord((_a = segs[segs.length - 1]) != null ? _a : "", TEXT_WORDS) : null;
  }
  function textFieldOf(name, scopes) {
    const segs = name.split("/").map((s) => s.trim().toLowerCase());
    const byName3 = { "font-size": "fontSize", "line-height": "lineHeight", "letter-spacing": "letterSpacing", "font-family": "fontFamily", "font-weight": "fontWeight" };
    const exact = textWordOf(segs, false);
    if (exact) return byName3[exact];
    const byScope = { FONT_SIZE: "fontSize", LINE_HEIGHT: "lineHeight", LETTER_SPACING: "letterSpacing", FONT_FAMILY: "fontFamily", FONT_WEIGHT: "fontWeight" };
    for (const s of scopes) if (byScope[s]) return byScope[s];
    const tail = textWordOf(segs, true);
    return tail ? byName3[tail] : null;
  }
  function textScope(name) {
    const w = textWordOf(name.split("/").map((s) => s.trim().toLowerCase()), true);
    return w ? TEXT_SCOPE[w] : null;
  }
  function scopesForNew(name, type) {
    const k = varKind({ name, type });
    switch (k) {
      case "gap":
        return ["GAP"];
      case "radius":
        return ["CORNER_RADIUS"];
      case "size":
        return ["WIDTH_HEIGHT"];
      case "stroke":
        return ["STROKE_FLOAT"];
      case "opacity":
        return ["OPACITY"];
      case "color":
        return ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"];
      case "text": {
        const s = textScope(name);
        return s ? [s] : void 0;
      }
      default:
        return void 0;
    }
  }
  var FILL_SUB = ["FRAME_FILL", "SHAPE_FILL", "TEXT_FILL"];
  function expand(scopes) {
    const out = /* @__PURE__ */ new Set();
    for (const s of scopes) {
      if (s === "ALL_FILLS") FILL_SUB.forEach((x) => out.add(x));
      else out.add(s);
    }
    return out;
  }
  var APPLY_TARGETS = {
    color: ["fill", "stroke", "text", "shadow"],
    gap: ["gap", "padding", "padding-top", "padding-bottom", "padding-left", "padding-right"],
    radius: ["radius", "radius-tl", "radius-tr", "radius-bl", "radius-br"]
  };
  var TARGET_SCOPES = {
    fill: ["FRAME_FILL", "SHAPE_FILL"],
    text: ["TEXT_FILL"],
    stroke: ["STROKE_COLOR"],
    shadow: ["EFFECT_COLOR"],
    gap: ["GAP"],
    padding: ["GAP"],
    "padding-top": ["GAP"],
    "padding-right": ["GAP"],
    "padding-bottom": ["GAP"],
    "padding-left": ["GAP"],
    radius: ["CORNER_RADIUS"],
    "radius-tl": ["CORNER_RADIUS"],
    "radius-tr": ["CORNER_RADIUS"],
    "radius-bl": ["CORNER_RADIUS"],
    "radius-br": ["CORNER_RADIUS"]
  };
  function targetAllowed(scopes, target) {
    if (scopes.includes("ALL_SCOPES")) return true;
    const ex = expand(scopes);
    return TARGET_SCOPES[target].some((s) => ex.has(s));
  }
  function nameWord(last, words) {
    let best = null;
    for (const w of words) if ((last === w || last.startsWith(`${w}-`)) && (!best || w.length > best.length)) best = w;
    return best;
  }
  var DIR_RE = /(?:^|-)(top|right|bottom|left)(?:-|$)/;
  function strokeDirOf(last) {
    const m = DIR_RE.exec(last);
    return m ? m[1] : null;
  }
  var MANUAL_KEY = "dsl.manual";
  var IMPORTED_KEY = "dsl.imported";
  function duplicateName(name, taken) {
    const base = `${name}-copy`;
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }

  // src/lib/selCards.ts
  var PADDING = /* @__PURE__ */ new Set(["paddingLeft", "paddingRight", "paddingTop", "paddingBottom"]);
  var RADIUS = /* @__PURE__ */ new Set(["cornerRadius", "topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]);
  var STROKE = /* @__PURE__ */ new Set(["strokeWeight", "strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"]);
  var TEXT = /* @__PURE__ */ new Set(["fontSize", "lineHeight", "letterSpacing", "fontFamily"]);
  var COLOR = /* @__PURE__ */ new Set(["fills", "strokes", "effects"]);
  function fieldKind(field) {
    if (!field) return "other";
    if (field === "itemSpacing" || field === "counterAxisSpacing" || PADDING.has(field) || field.startsWith("grid")) return "gap";
    if (RADIUS.has(field)) return "radius";
    if (field === "width" || field === "height") return "size";
    if (STROKE.has(field)) return "stroke";
    if (field === "opacity") return "opacity";
    if (COLOR.has(field)) return "color";
    if (TEXT.has(field)) return "text";
    return "other";
  }
  var FIX_SKIP_REASONS = ["fraction", "size-fraction", "deleted-var"];
  var INSTANCE_SKIP_REASONS = ["instance-children", "library-main"];
  var TEXT_GROUP2 = { fontSize: "FONT_SIZE", lineHeight: "LINE_HEIGHT", letterSpacing: "LETTER_SPACING", fontFamily: "FONT_FAMILY" };
  var KIND_GROUPS = {
    color: ["ALL_FILLS|TEXT_FILL", "ALL_FILLS|FRAME_FILL", "ALL_FILLS|SHAPE_FILL", "STROKE_COLOR"],
    effectColor: ["EFFECT_COLOR"],
    gap: ["GAP"],
    radius: ["CORNER_RADIUS"],
    size: ["WIDTH_HEIGHT"],
    strokeWidth: ["STROKE_FLOAT"],
    opacity: ["OPACITY"]
  };
  function tokenGroups(tk) {
    var _a;
    if (tk.freeBy) return Object.entries(tk.freeBy).filter(([, n]) => n > 0).map(([k]) => k);
    const g = TEXT_GROUP2[tk.category];
    return g ? [g] : [...(_a = KIND_GROUPS[tk.category]) != null ? _a : []];
  }

  // src/lib/bind.ts
  var SKIP_PREVIEW_CAP = 200;
  function capSkipsByReason(skips, cap) {
    if (skips.length <= cap) return skips;
    const byReason = /* @__PURE__ */ new Map();
    for (const s of skips) {
      const list = byReason.get(s.reason);
      if (list) list.push(s);
      else byReason.set(s.reason, [s]);
    }
    const queues = [...byReason.values()];
    const out = [];
    for (let i = 0; out.length < cap; i++) {
      let progressed = false;
      for (const q of queues) {
        if (i >= q.length) continue;
        out.push(q[i]);
        progressed = true;
        if (out.length === cap) break;
      }
      if (!progressed) break;
    }
    return out;
  }
  function pruneToAffected(nodeIndex, candidates, skips) {
    var _a, _b, _c, _d;
    const byId = new Map(nodeIndex.map((n) => [n.id, n]));
    const seeds = [...candidates.map((c) => c.nodeId), ...skips.map((s) => s.nodeId)];
    const keep = new Set(seeds);
    for (const id of seeds) {
      let p = (_b = (_a = byId.get(id)) == null ? void 0 : _a.parentId) != null ? _b : null;
      while (p && !keep.has(p)) {
        keep.add(p);
        p = (_d = (_c = byId.get(p)) == null ? void 0 : _c.parentId) != null ? _d : null;
      }
    }
    return nodeIndex.filter((n) => keep.has(n.id));
  }
  var liveVarIds = /* @__PURE__ */ new Set();
  function isAlias2(x) {
    return !!x && typeof x === "object" && x.type === "VARIABLE_ALIAS";
  }
  function isLiveAlias(x, live = liveVarIds) {
    return isAlias2(x) && live.has(x.id);
  }
  var remoteMemo = /* @__PURE__ */ new Map();
  function resetRemoteMemo() {
    remoteMemo.clear();
  }
  function rememberedRemote(id) {
    return remoteMemo.get(id);
  }
  function noteRemote(id, v) {
    if (v) remoteMemo.set(id, v.remote === true);
  }
  async function remoteFlags(ids) {
    const out = /* @__PURE__ */ new Map();
    const ask = [];
    for (const id of ids) {
      const m = remoteMemo.get(id);
      if (m !== void 0) out.set(id, m);
      else ask.push(id);
    }
    const got = await Promise.all(ask.map((id) => figma.variables.getVariableByIdAsync(id).catch(() => null)));
    ask.forEach((id, i) => {
      const v = got[i];
      noteRemote(id, v);
      out.set(id, v ? v.remote === true : null);
    });
    return out;
  }
  async function collectLiveVarIds(selection2, local, deep = true) {
    var _a, _b;
    const __cl = Date.now();
    const seen = /* @__PURE__ */ new Set();
    const stack = selection2.slice();
    const take = (raw) => {
      if (!raw) return;
      for (const a of Array.isArray(raw) ? raw : [raw]) if (isAlias2(a)) seen.add(a.id);
    };
    while (stack.length) {
      const n = stack.pop();
      const bv = n.boundVariables;
      if (bv) for (const v of Object.values(bv)) take(v);
      for (const key of ["fills", "strokes"]) {
        const ps = n[key];
        if (Array.isArray(ps)) for (const p of ps) take((_a = p.boundVariables) == null ? void 0 : _a.color);
      }
      const ef = n.effects;
      if (Array.isArray(ef)) for (const e of ef) take((_b = e.boundVariables) == null ? void 0 : _b.color);
      if (deep && "children" in n) for (const c of n.children) stack.push(c);
    }
    perfLog(`collectLiveVarIds traverse seen=${seen.size}`, Date.now() - __cl);
    const __lk = Date.now();
    let __n = 0;
    const live = new Set(local);
    const ask = [...seen].filter((id) => !live.has(id));
    __n = ask.length;
    for (const [id, remote] of await remoteFlags(ask)) if (remote === true) live.add(id);
    perfLog(`collectLiveVarIds lookups=${__n} remote=${live.size - local.size}`, Date.now() - __lk);
    return live;
  }
  function aliasesState(list, live) {
    const aliases = list.filter(isAlias2);
    if (!aliases.length) return "none";
    return aliases.some((a) => !isLiveAlias(a, live)) ? "deleted" : "bound";
  }
  function nodeFieldState(node, field) {
    const bv = node.boundVariables;
    const entry = bv == null ? void 0 : bv[field];
    if (!entry) {
      if (field === "strokeWeight") {
        const sides = STROKE_SIDE_FIELDS.map((f) => bv == null ? void 0 : bv[f]).filter((x) => !!x);
        if (sides.length) return aliasesState(sides);
      }
      return "none";
    }
    return aliasesState(Array.isArray(entry) ? entry : [entry]);
  }
  var STROKE_SIDE_FIELDS = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
  function colorState(x, node, field, index, live) {
    var _a;
    const own = (_a = x.boundVariables) == null ? void 0 : _a.color;
    const bv = node.boundVariables;
    const arr = bv == null ? void 0 : bv[field];
    return aliasesState([own, Array.isArray(arr) ? arr[index] : void 0], live);
  }
  function paintState(x, live) {
    var _a;
    return aliasesState([(_a = x.boundVariables) == null ? void 0 : _a.color], live);
  }
  function textFieldState(node, field) {
    const fromBv = nodeFieldState(node, field);
    if (fromBv !== "none") return fromBv;
    const len = node.characters.length;
    const getRange = node.getRangeBoundVariable;
    if (len === 0 || typeof getRange !== "function") return "none";
    const full = getRange.call(node, 0, len, field);
    if (full === figma.mixed) return "bound";
    return aliasesState([full]);
  }
  function hasStyleId(node, key) {
    const v = node[key];
    if (v === figma.mixed) return true;
    return typeof v === "string" && v !== "";
  }
  var TEXT_RANGE_FIELDS = ["fontSize", "lineHeight", "letterSpacing", "fontFamily"];
  var STYLE_KEY_OF = { fills: "fillStyleId", strokes: "strokeStyleId", effects: "effectStyleId" };
  function stateReason(s) {
    return s === "bound" ? "already-bound" : s === "deleted" ? "deleted-var" : null;
  }
  function sameVarValue(a, b) {
    var _a, _b;
    if (a == null || b == null) return false;
    if (typeof a === "number" && typeof b === "number") return sameNumber(a, b);
    if (typeof a === "string" && typeof b === "string") return a === b;
    if (isRGB(a) && isRGB(b)) return valueKeyOf("color", rgbToHex(a), roundAlpha((_a = a.a) != null ? _a : 1)) === valueKeyOf("color", rgbToHex(b), roundAlpha((_b = b.a) != null ? _b : 1));
    return false;
  }
  function soleAliasId(list, live) {
    const aliases = list.filter(isAlias2);
    if (!aliases.length || aliases.some((a) => !isLiveAlias(a, live))) return void 0;
    const ids = new Set(aliases.map((a) => a.id));
    return ids.size === 1 ? [...ids][0] : void 0;
  }
  function colorAliases(x, node, field, index) {
    var _a, _b;
    const own = (_a = x.boundVariables) == null ? void 0 : _a.color;
    const arr = (_b = node.boundVariables) == null ? void 0 : _b[field];
    return [own, Array.isArray(arr) ? arr[index] : void 0];
  }
  function fieldAliases(node, field) {
    const bv = node.boundVariables;
    const entry = bv == null ? void 0 : bv[field];
    const own = entry ? Array.isArray(entry) ? entry : [entry] : [];
    return field === "strokeWeight" ? [...own, ...STROKE_SIDE_FIELDS.map((f) => bv == null ? void 0 : bv[f])] : own;
  }
  function textAliases(node, field) {
    const getRange = node.getRangeBoundVariable;
    const len = node.characters.length;
    if (len > 0 && typeof getRange === "function") {
      const full = getRange.call(node, 0, len, field);
      return full && full !== figma.mixed ? [full] : [];
    }
    return fieldAliases(node, field);
  }
  function swapSource(ctx, list, node) {
    const ix = ctx.ixOf(node);
    if (ctx.noNewRoles || !ix.swapIds.size) return void 0;
    const id = soleAliasId(list);
    return id && ix.swapIds.has(id) ? ix.byId.get(id) : void 0;
  }
  function pushSwap(ctx, from, base, kind) {
    var _a, _b;
    if (kind === "color") {
      if (!from.colorHex) {
        note(ctx.res, "already-bound", base.node, ctx.preview, base.field);
        return;
      }
      const alpha = (_a = from.colorAlpha) != null ? _a : 1;
      ctx.slots.push(__spreadProps(__spreadValues(__spreadProps(__spreadValues({}, base), { kind, value: colorKey(from.colorHex, alpha), display: from.colorHex }), alpha !== 1 ? { alpha } : {}), { noMatchReason: "already-bound", fromId: from.variable.id }));
      return;
    }
    const v = kind === "num" ? from.num : (_b = from.num) != null ? _b : from.str;
    const stroke = /^stroke(Top|Right|Bottom|Left)?Weight$/.test(base.field);
    const bad = typeof v === "number" && (kind === "num" ? round2(v) <= 0 || stroke && isFrac(v) : base.field === "lineHeight" && v <= 0 || base.field === "letterSpacing" && v === 0);
    if (v == null || bad) {
      note(ctx.res, "already-bound", base.node, ctx.preview, base.field);
      return;
    }
    ctx.slots.push(__spreadProps(__spreadValues({}, base), { kind, value: v, display: String(v), noMatchReason: "already-bound", fromId: from.variable.id }));
  }
  function aspectLocked(n) {
    const x = n;
    if ("targetAspectRatio" in x) return x.targetAspectRatio != null;
    return x.constrainProportions === true;
  }
  function lockedSizeState(n) {
    const w = nodeFieldState(n, "width");
    const h = nodeFieldState(n, "height");
    if (w === "deleted" || h === "deleted") return { state: "deleted", field: w === "deleted" ? "width" : "height" };
    if (w === "bound" || h === "bound") return { state: "bound", field: w === "bound" ? "width" : "height" };
    return { state: "none", field: "width" };
  }
  function lockedAxis(n) {
    const x = n;
    return x.layoutSizingHorizontal === "FIXED" ? "width" : x.layoutSizingVertical === "FIXED" ? "height" : null;
  }
  function isEffectivelyVisible(node) {
    let p = node;
    while (p) {
      if ("visible" in p && p.visible === false) return false;
      p = p.parent;
    }
    return true;
  }
  var pageOf = (n) => {
    let p = n;
    while (p && p.type !== "PAGE") p = p.parent;
    return p != null ? p : null;
  };
  async function collectLocalMains(roots) {
    var _a;
    const out = { units: [], mainOf: /* @__PURE__ */ new Map(), remote: /* @__PURE__ */ new Set(), hiddenMains: [] };
    const rootIds = new Set(roots.map((r) => r.id));
    const inRoots = (n) => {
      let p = n;
      while (p) {
        if (rootIds.has(p.id)) return true;
        p = p.parent;
      }
      return false;
    };
    const seenUnits = /* @__PURE__ */ new Set();
    const seenNodes = /* @__PURE__ */ new Set();
    const queue = roots.filter((r) => isEffectivelyVisible(r));
    while (queue.length) {
      const n = queue.shift();
      if (seenNodes.has(n.id)) continue;
      seenNodes.add(n.id);
      if (n.visible === false) continue;
      if (n.type === "INSTANCE") {
        let main = null;
        try {
          main = await perfAsync("getMainComponentAsync", () => n.getMainComponentAsync());
        } catch (e) {
          main = null;
        }
        if (!main) continue;
        if (main.remote) {
          out.remote.add(n.id);
          continue;
        }
        const parent = main.parent;
        const unit = parent && parent.type === "COMPONENT_SET" ? parent : main;
        const unitVisible = isEffectivelyVisible(unit);
        if (unitVisible && isEffectivelyVisible(main)) out.mainOf.set(n.id, main);
        if (seenUnits.has(unit.id)) continue;
        seenUnits.add(unit.id);
        if (inRoots(unit)) continue;
        if (!unitVisible) {
          out.hiddenMains.push(unit);
          continue;
        }
        const page = pageOf(unit);
        if (page && page !== figma.currentPage) {
          try {
            await perfAsync("page.loadAsync", () => page.loadAsync());
          } catch (e) {
          }
        }
        const unitRoots = unit.type === "COMPONENT_SET" ? unit.children.filter((c) => c.type === "COMPONENT") : [unit];
        out.units.push({ id: unit.id, name: unit.name, page: (_a = page == null ? void 0 : page.name) != null ? _a : "", roots: [...unitRoots] });
        for (const r of unitRoots) queue.push(r);
        continue;
      }
      if ("children" in n) for (const c of n.children) queue.push(c);
    }
    return out;
  }
  function countNodes(sel, units = []) {
    let n = 0;
    const visited = /* @__PURE__ */ new Set();
    const count = (roots) => {
      const stack = roots.slice().reverse();
      while (stack.length) {
        const x = stack.pop();
        if (visited.has(x.id)) continue;
        visited.add(x.id);
        if (x.visible === false) continue;
        n++;
        if (x.type === "INSTANCE") continue;
        if ("children" in x) for (const c of x.children) stack.push(c);
      }
    };
    count(sel);
    for (const u of units) count(u.roots);
    return n;
  }
  function sameAsMain(inst, main, field, index) {
    const a = inst[field];
    const b = main[field];
    if (a === void 0 && b === void 0) return false;
    const pick = (v) => index != null && Array.isArray(v) ? v[index] : v;
    try {
      return JSON.stringify(pick(a)) === JSON.stringify(pick(b));
    } catch (e) {
      return false;
    }
  }
  var placeFilter = null;
  var dropFixReasons = false;
  function note(res, key, node, preview, field) {
    var _a, _b, _c, _d, _e;
    if (dropFixReasons && (FIX_SKIP_REASONS.includes(key) || INSTANCE_SKIP_REASONS.includes(key))) return;
    if (node && field && (placeFilter == null ? void 0 : placeFilter(node, field))) return;
    res.reasons[key] = ((_a = res.reasons[key]) != null ? _a : 0) + 1;
    const kind = fieldKind(field);
    const byKind = (_d = (_c = (_b = res.counts) != null ? _b : res.counts = {})[key]) != null ? _d : _c[key] = {};
    byKind[kind] = ((_e = byKind[kind]) != null ? _e : 0) + 1;
    if (!node || !preview) return;
    const k = `${node.id}|${key}`;
    if (preview.skipSeen.has(k)) return;
    preview.skipSeen.add(k);
    preview.skips.push({ nodeId: node.id, name: node.name, type: node.type, reason: key, field });
  }
  function skip(res, key, node, preview, field) {
    res.skipped++;
    note(res, key, node, preview, field);
  }
  function onlyMatch(only, s) {
    const key = s.allowed.join("|");
    const v = slotKey(s);
    return only.some((it) => {
      if (!it.groups.includes(key)) return false;
      if (s.kind === "color") return typeof it.value === "string" && valueKeyOf("color", it.value, it.alpha) === v;
      if (typeof s.value === "number") return typeof it.value === "number" && valueKeyOf("num", it.value) === v;
      return it.value === s.value;
    });
  }
  function dsRoleOwner(node) {
    const fn = node.getPluginData;
    let role;
    try {
      role = typeof fn === "function" ? fn.call(node, ROLE_KEY) || void 0 : void 0;
    } catch (e) {
      role = void 0;
    }
    return pickOwner(role, void 0, isKnownRole);
  }
  async function bindSelection(selection2, apply = true, hooks = {}, opts = {}) {
    var _a, _b, _c, _d, _e, _f, _g;
    let __t = Date.now();
    const __lap = (name) => {
      const n = Date.now();
      perfLog(`bindSelection ${apply ? "apply" : "preview"} \xB7 ${name}`, n - __t);
      __t = n;
    };
    fontStats.count = 0;
    fontStats.ms = 0;
    fontStats.slow = [];
    const baseRead = await readVarInfos();
    __lap(`readVarInfos vars=${baseRead.vars.length}`);
    const excl = { excludeImported: !!opts.noNewRoles };
    const index = indexFrom(baseRead, excl);
    const ixBySig = /* @__PURE__ */ new Map([["", index]]);
    const comboByNode = /* @__PURE__ */ new Map();
    const nearestMemo = /* @__PURE__ */ new Map();
    const comboOfNode = (node) => {
      let c = comboByNode.get(node.id);
      if (!c) {
        const combo = modeComboOf(node, baseRead.cols, nearestMemo);
        comboByNode.set(node.id, c = { sig: comboSig(combo), combo });
      }
      return c;
    };
    const sigOf2 = (node) => comboOfNode(node).sig;
    const ixOf = (node) => {
      const { sig, combo } = comboOfNode(node);
      let ix = ixBySig.get(sig);
      if (!ix) ixBySig.set(sig, ix = indexFrom(infosFrom(baseRead.cols, baseRead.vars, combo), excl));
      return ix;
    };
    const mains = (_a = opts.mains) != null ? _a : await collectLocalMains(selection2);
    __lap(`collectLocalMains units=${mains.units.length}`);
    const cancelledEarly = async () => {
      if (apply || !hooks.shouldCancel) return false;
      if (hooks.yieldToEvents) await hooks.yieldToEvents();
      return hooks.shouldCancel();
    };
    if (await cancelledEarly()) return { bound: 0, skipped: 0, reasons: {}, cancelled: true };
    const mainRoots = mains.units.flatMap((u) => u.roots);
    const localVars = await figma.variables.getLocalVariablesAsync();
    __lap("getLocalVariablesAsync");
    liveVarIds = await collectLiveVarIds([...selection2, ...mainRoots], new Set(localVars.map((v) => v.id)));
    __lap("collectLiveVarIds");
    if (await cancelledEarly()) return { bound: 0, skipped: 0, reasons: {}, cancelled: true };
    const res = { bound: 0, skipped: 0, reasons: {} };
    const prog = { done: 0, total: hooks.onProgress ? countNodes(selection2, mains.units) : 0, every: 50 };
    const preview = { candidates: [], nodeIndex: [], skips: [], skipSeen: /* @__PURE__ */ new Set() };
    const ctx = {
      index,
      ixOf,
      sigOf: sigOf2,
      res,
      preview,
      slots: [],
      skipText: opts.skipTextStyleNode,
      noNewRoles: !!opts.noNewRoles,
      // 만들 값 후보(ia-v4 §2.9c — B.69): 무료 · 찾기(미리보기)이고 `only` 없음 · 로컬 변수 1개 이상일 때만
      createNew: !!opts.noNewRoles && !apply && !opts.only && localVars.length > 0,
      mainOf: mains.mainOf,
      remote: mains.remote,
      visited: /* @__PURE__ */ new Set(),
      brandCounts: /* @__PURE__ */ new Map()
    };
    for (const node of selection2) {
      if (!isEffectivelyVisible(node)) {
        note(res, "hidden", node, preview);
        continue;
      }
      await walk(node, ctx, hooks, prog, 0, null);
      if (res.cancelled) break;
    }
    __lap(`walk selection nodes=${prog.done} fonts=${fontStats.count} fontMs=${fontStats.ms} slow=${fontStats.slow.join(",")}`);
    for (const u of mains.hiddenMains) note(res, "hidden", u, preview);
    dropFixReasons = true;
    try {
      for (const u of mains.units) {
        if (res.cancelled) break;
        ctx.mainId = u.id;
        for (const r of u.roots) {
          await walk(r, ctx, hooks, prog, 0, null);
          if (res.cancelled) break;
        }
      }
    } finally {
      dropFixReasons = false;
    }
    ctx.mainId = void 0;
    __lap(`walk mains nodes=${prog.done}`);
    if (mains.units.length) res.mains = mains.units.map((u) => ({ id: u.id, name: u.name, page: u.page }));
    if (opts.only) {
      const only = opts.only;
      const off = (_b = opts.off) != null ? _b : [];
      let offN = 0;
      ctx.slots = ctx.slots.filter((s) => {
        if (s.fromId || onlyMatch(only, s)) return true;
        if (off.length && onlyMatch(off, s)) offN++;
        return false;
      });
      if (offN) res.reasons["make-off"] = ((_c = res.reasons["make-off"]) != null ? _c : 0) + offN;
    }
    __lap("only filter");
    perfSync("resolveSlots", () => resolveSlots(ctx));
    if (apply && preview.candidates.length) {
      const known = /* @__PURE__ */ new Map();
      for (const s of ctx.slots) known.set(s.node.id, s.node);
      const r = await bindSelectedItems(
        preview.candidates.map((c) => __spreadValues(__spreadValues(__spreadValues(__spreadValues(__spreadValues({ nodeId: c.nodeId, field: c.field, index: c.index, variableId: c.variableId, newRole: c.newRole }, c.mainId ? { mainId: c.mainId } : {}), c.pillFrom != null ? { pillFrom: c.pillFrom } : {}), c.scopeAdd ? { scopeAdd: c.scopeAdd } : {}), c.fromId ? { fromId: c.fromId } : {}), c.range ? { range: c.range } : {})),
        {},
        known
        // 찾기에서 본 레이어 그대로(다시 찾지 않는다)
      );
      res.bound = r.bound;
      res.skipped += r.skipped;
      for (const [k, v] of Object.entries(r.reasons)) res.reasons[k] = ((_d = res.reasons[k]) != null ? _d : 0) + v;
      res.newRoles = r.newRoles;
      if (r.swapped) res.swapped = r.swapped;
      if (r.mainsBound.length) res.mainsBound = r.mainsBound;
      for (const c of preview.candidates) {
        const id = c.newRole ? r.createdIds[roleKey(c.newRole.name, (_e = c.modeSig) != null ? _e : "")] : void 0;
        if (id) c.variableId = id;
      }
    }
    {
      res.candidates = preview.candidates;
      const skips = capSkipsByReason(preview.skips, SKIP_PREVIEW_CAP);
      res.nodes = pruneToAffected(preview.nodeIndex, res.candidates, skips);
      res.skips = skips;
      const layers = {};
      for (const s of preview.skips) layers[s.reason] = ((_f = layers[s.reason]) != null ? _f : 0) + 1;
      res.skipLayers = layers;
    }
    perfDump("bindSelection breakdown");
    __lap(`finish total nodes=${prog.done} fonts=${fontStats.count} fontMs=${fontStats.ms}`);
    (_g = hooks.onProgress) == null ? void 0 : _g.call(hooks, prog.done, prog.total);
    return res;
  }
  function keyOfValue(type, val) {
    if (val == null) return null;
    if (type === "COLOR") return isRGB(val) ? valueKeyOf("color", rgbToHex(val), roundAlpha(val.a)) : null;
    if (type === "FLOAT") return typeof val === "number" ? valueKeyOf("num", val) : null;
    if (type === "STRING") return typeof val === "string" ? valueKeyOf("text", val) : null;
    return null;
  }
  async function readVarInfos(combo) {
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    return infosFrom(cols, vars, combo);
  }
  var readModes = (n, key) => {
    try {
      const v = n[key];
      return v && typeof v === "object" ? v : null;
    } catch (e) {
      return null;
    }
  };
  function nearestExplicitModes(node, memo) {
    const chain = [];
    let base = {};
    let cur = node;
    while (cur) {
      const hit = memo.get(cur.id);
      if (hit) {
        base = hit;
        break;
      }
      chain.push(cur);
      if (cur.type === "PAGE" || cur.type === "DOCUMENT") break;
      try {
        cur = cur.parent;
      } catch (e) {
        break;
      }
    }
    for (let i = chain.length - 1; i >= 0; i--) {
      const ex = readModes(chain[i], "explicitVariableModes");
      let merged = base;
      if (ex) {
        const own = Object.entries(ex).filter(([, m]) => !!m);
        if (own.length) merged = __spreadValues(__spreadValues({}, base), Object.fromEntries(own));
      }
      memo.set(chain[i].id, merged);
      base = merged;
    }
    return base;
  }
  function modeComboOf(node, cols, memo) {
    var _a;
    if (!node) return null;
    const read = (n, key) => {
      try {
        const v = n[key];
        return v && typeof v === "object" ? v : null;
      } catch (e) {
        return null;
      }
    };
    const resolved = (_a = read(node, "resolvedVariableModes")) != null ? _a : {};
    const pick = /* @__PURE__ */ new Map();
    for (const c of cols) if (resolved[c.id]) pick.set(c.id, resolved[c.id]);
    if (pick.size < cols.length && memo) {
      const ex = nearestExplicitModes(node, memo);
      for (const c of cols) if (!pick.has(c.id) && ex[c.id]) pick.set(c.id, ex[c.id]);
    } else if (pick.size < cols.length) {
      let cur = node;
      for (let i = 0; cur && i < 200; i++) {
        const ex = read(cur, "explicitVariableModes");
        if (ex) {
          for (const c of cols) if (!pick.has(c.id) && ex[c.id]) pick.set(c.id, ex[c.id]);
        }
        if (cur.type === "PAGE" || cur.type === "DOCUMENT" || pick.size === cols.length) break;
        try {
          cur = cur.parent;
        } catch (e) {
          break;
        }
      }
    }
    let out = null;
    for (const c of cols) {
      const m = pick.get(c.id);
      if (m && m !== c.defaultModeId && c.modes.some((x) => x.modeId === m)) (out != null ? out : out = {})[c.id] = m;
    }
    return out;
  }
  var comboSig = (c) => c ? Object.keys(c).sort().map((k) => `${k}=${c[k]}`).join("|") : "";
  function modesWith(cols, combo) {
    const m = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    if (combo) {
      for (const [k, v] of Object.entries(combo)) if (m.has(k)) m.set(k, v);
    }
    return m;
  }
  function infosFrom(cols, vars, combo) {
    var _a, _b, _c, _d;
    const modeOf = modesWith(cols, combo);
    const colIdx = new Map(cols.map((c, i) => [c.id, i]));
    const owned = ownedCollections(cols);
    const gId = (_a = owned.global) == null ? void 0 : _a.id;
    const sId = (_b = owned.semantic) == null ? void 0 : _b.id;
    const byId = new Map(vars.map((v) => [v.id, v]));
    const globalNames = pluginGlobalNames(cols, vars);
    const infos = [];
    const valueOf3 = /* @__PURE__ */ new Map();
    for (const v of vars) {
      let cur = v;
      let hops = 0;
      let val;
      let rawId;
      for (let i = 0; i < 12 && cur; i++) {
        const mode = modeOf.get(cur.variableCollectionId);
        const x = mode ? cur.valuesByMode[mode] : void 0;
        if (isAlias2(x)) {
          cur = byId.get(x.id);
          hops++;
        } else {
          val = x;
          rawId = cur.id;
          break;
        }
      }
      const key = keyOfValue(v.resolvedType, val);
      if (val != null) valueOf3.set(v.id, val);
      const collection = v.variableCollectionId === gId ? "pluginGlobal" : v.variableCollectionId === sId ? "pluginSemantic" : "user";
      infos.push(__spreadValues(__spreadProps(__spreadValues({
        id: v.id,
        name: v.name,
        type: v.resolvedType,
        key,
        scopes: (_c = scopesOf(v)) != null ? _c : ["ALL_SCOPES"],
        hops,
        collection,
        autoRole: readFlag(v, AUTO_ROLE_KEY),
        manual: collection === "pluginGlobal" && readFlag(v, MANUAL_KEY)
      }, collection === "pluginSemantic" && readFlag(v, IMPORTED_KEY) ? { imported: true } : {}), {
        // 거울(12.7) — 플러그인 Global 컬렉션 밖의 별칭 변수가 플러그인 Global 컬렉션의 변수와 이름이 같음(ia-v4 §2.9 S2-P4 "뺀다")
        mirror: hops > 0 && collection !== "pluginGlobal" && globalNames.has(v.name),
        legacyOk: readFlag(v, AUTO_ROLE_KEY) && !readFlag(v, MANUAL_KEY) && autoNameKept(v.name, readStr(v, AUTO_NAME_KEY)),
        user: collection === "user",
        colIdx: (_d = colIdx.get(v.variableCollectionId)) != null ? _d : 0
      }), key != null && rawId ? { rawId } : {}));
    }
    return { cols, vars, infos, byId, infoById: new Map(infos.map((i) => [i.id, i])), valueOf: valueOf3 };
  }
  var roleKey = (name, sig) => sig ? `${name}\0${sig}` : name;
  function indexFrom(read, opts = {}) {
    var _a, _b;
    const tierOf = collectionTiers(read.cols, read.vars);
    const entries = [];
    const semNames = /* @__PURE__ */ new Map();
    const addSem = (name, key) => {
      const arr = semNames.get(name);
      if (!arr) semNames.set(name, key ? [key] : []);
      else if (key && !arr.includes(key)) arr.push(key);
    };
    for (const info of read.infos) {
      const v = read.byId.get(info.id);
      const tier = (_a = tierOf.get(v.variableCollectionId)) != null ? _a : 0;
      if (tier === 2) addSem(v.name, "");
      const val = read.valueOf.get(v.id);
      if (info.key == null || val == null) continue;
      const e = { variable: v, info, tier, type: v.resolvedType, scopes: (_b = scopesOf(v)) != null ? _b : ["ALL_SCOPES"] };
      if (v.resolvedType === "COLOR" && isRGB(val)) {
        e.colorHex = rgbToHex(val);
        e.colorAlpha = roundAlpha(val.a);
        e.colorKey = colorKey(e.colorHex, e.colorAlpha);
      } else if (v.resolvedType === "FLOAT" && typeof val === "number") e.num = val;
      else if (v.resolvedType === "STRING" && typeof val === "string") e.str = val;
      if (tier === 2) addSem(v.name, entryKey(e));
      if (opts.excludeImported && info.imported) continue;
      entries.push(e);
    }
    const infos = entries.map((e) => e.info);
    const gcol = ownedCollection(read.cols, "global");
    const swapIds = new Set(gcol ? entries.filter((e) => e.variable.variableCollectionId === gcol.id).map((e) => e.variable.id) : []);
    return { entries, infos, semNames, byId: new Map(entries.map((e) => [e.variable.id, e])), radiusKeys: userRadiusKeys(infos), swapIds };
  }
  function readStr(v, key) {
    const fn = v.getPluginData;
    try {
      return typeof fn === "function" ? fn.call(v, key) || "" : "";
    } catch (e) {
      return "";
    }
  }
  function readFlag(v, key) {
    const fn = v.getPluginData;
    try {
      return typeof fn === "function" && fn.call(v, key) === "1";
    } catch (e) {
      return false;
    }
  }
  function entryKey(e) {
    if (e.colorKey) return valueKey(e.colorKey);
    if (e.num != null) return valueKey(e.num);
    if (e.str != null) return valueKey(e.str);
    return "";
  }
  async function resolveValue(v, modeOf) {
    let cur = v;
    for (let i = 0; i < 12 && cur; i++) {
      const mode = modeOf.get(cur.variableCollectionId);
      const val = mode ? cur.valuesByMode[mode] : void 0;
      if (val && typeof val === "object" && "type" in val && val.type === "VARIABLE_ALIAS") {
        cur = await figma.variables.getVariableByIdAsync(val.id);
      } else {
        return val;
      }
    }
    return void 0;
  }
  function itemAlpha(x) {
    var _a;
    return roundAlpha(x.type === "SOLID" ? x.opacity : (_a = x.color) == null ? void 0 : _a.a);
  }
  function isRGB(v) {
    return typeof v === "object" && v !== null && "r" in v && "g" in v && "b" in v;
  }
  function scopeOk(scopes, allowed) {
    return scopes.includes("ALL_SCOPES") || allowed.some((s) => scopes.includes(s));
  }
  function addVariableScope(v, scope) {
    var _a;
    const cur = (_a = scopesOf(v)) != null ? _a : ["ALL_SCOPES"];
    if (cur.includes("ALL_SCOPES") || cur.includes(scope)) return;
    setScopes(v, mergeScopes(cur, [scope], v.resolvedType));
  }
  var DROP = "drop";
  var isFrac = (v) => Math.abs(v - Math.round(v)) >= 5e-3;
  var numReason = (v) => round2(v) <= 0 ? DROP : isFrac(v) ? "fraction" : "no-match";
  var byName = (a, b) => a.variable.name < b.variable.name ? -1 : a.variable.name > b.variable.name ? 1 : Number(b.info.user) - Number(a.info.user) || a.info.colIdx - b.info.colIdx;
  var slotKey = (s) => valueKeyOf(s.kind === "color" ? "color" : typeof s.value === "number" ? "num" : "text", s.value);
  var TOKEN_GROUP = { gap: "spacing", radius: "radius", size: "size", stroke: "stroke-width", opacity: "opacity" };
  function placeOf(s, colorBase) {
    const kind = fieldKind(s.field);
    const type = s.kind === "color" ? "COLOR" : typeof s.value === "number" ? "FLOAT" : "STRING";
    const group = TOKEN_GROUP[kind];
    const usage = s.kind === "color" ? colorBase : s.usage;
    return __spreadValues(__spreadValues(__spreadValues(__spreadValues({
      slot: s,
      type,
      key: slotKey(s),
      allowed: s.allowed
    }, usage ? { usage } : {}), s.kind === "num" && group && typeof s.value === "number" ? { tokenName: numberTokenName(group, round2(s.value)) } : {}), s.kind === "text" ? { textGroup: s.usage.split("/")[0] } : {}), s.noMatchReason === "no-match" && s.kind !== "text" ? { make: __spreadValues({ kind, value: s.kind === "color" ? s.display : round2(s.value) }, s.alpha != null ? { alpha: s.alpha } : {}) } : {});
  }
  function resolveSlots(ctx) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const { res, preview } = ctx;
    const emit = (s, e, scopeAdd) => {
      res.bound++;
      const c = candOf(s, e.variable.id, e.variable.name, e.tier, entryDisplay(e, s), entryAlpha(e), e.type);
      if (scopeAdd) c.scopeAdd = scopeAdd;
      const sig = ctx.sigOf(s.node);
      if (sig) c.modeSig = sig;
      preview.candidates.push(c);
    };
    const rawOfEntry = (e) => {
      var _a2;
      return (_a2 = e.info.rawId) != null ? _a2 : e.variable.id;
    };
    const colorBase = /* @__PURE__ */ new Map();
    const byUse = /* @__PURE__ */ new Map();
    const swapByUse = /* @__PURE__ */ new Map();
    for (const s of ctx.slots) {
      if (s.kind !== "color") continue;
      const m = s.fromId ? swapByUse : byUse;
      const arr = m.get(s.usage);
      if (arr) arr.push(s);
      else m.set(s.usage, [s]);
    }
    const countsOf = (list) => {
      const counts = /* @__PURE__ */ new Map();
      for (const sl of list) {
        const k = colorSlotKey(sl.display, sl.bg, sl.alpha);
        const c = counts.get(k);
        if (c) c.count++;
        else counts.set(k, __spreadValues({ hex: sl.display, count: 1, bg: sl.bg }, sl.alpha != null ? { alpha: sl.alpha } : {}));
      }
      return counts;
    };
    const fileBrand = ctx.index.entries.filter((e) => e.tier === 2 && e.variable.name === "color/background/brand" && e.colorHex).sort(byName)[0];
    const brandHue = brandHueOf(fileBrand == null ? void 0 : fileBrand.colorHex, brandPickOf((_a = ctx.brandCounts) != null ? _a : []));
    for (const use of /* @__PURE__ */ new Set([...byUse.keys(), ...swapByUse.keys()])) {
      const list = (_b = byUse.get(use)) != null ? _b : [];
      const swaps = (_c = swapByUse.get(use)) != null ? _c : [];
      const def = ctx.index.entries.filter((e) => e.tier === 2 && e.variable.name === `color/${use}/default` && e.colorHex).sort(byName)[0];
      const counts = countsOf(list);
      const bases = colorRoleBases([...counts.values()], def == null ? void 0 : def.colorHex, use, brandHue);
      const refHex = colorRoleRef([...counts.values()], def == null ? void 0 : def.colorHex, use, brandHue);
      for (const sl of list) colorBase.set(sl, __spreadValues({ base: `color/${use}/${(_d = bases.get(colorSlotKey(sl.display, sl.bg, sl.alpha))) != null ? _d : "default"}` }, refHex ? { refHex } : {}));
      const rest = swaps.filter((sl) => !bases.has(colorSlotKey(sl.display, sl.bg, sl.alpha)));
      for (const sl of swaps) {
        const b = bases.get(colorSlotKey(sl.display, sl.bg, sl.alpha));
        if (b) colorBase.set(sl, __spreadValues({ base: `color/${use}/${b}` }, refHex ? { refHex } : {}));
      }
      if (rest.length) {
        const all = [...countsOf([...list, ...swaps]).values()];
        const bases2 = colorRoleBases(all, def == null ? void 0 : def.colorHex, use, brandHue);
        const ref2 = colorRoleRef(all, def == null ? void 0 : def.colorHex, use, brandHue);
        for (const sl of rest) colorBase.set(sl, __spreadValues({ base: `color/${use}/${(_e = bases2.get(colorSlotKey(sl.display, sl.bg, sl.alpha))) != null ? _e : "default"}` }, ref2 ? { refHex: ref2 } : {}));
      }
    }
    const bySig = /* @__PURE__ */ new Map();
    for (const s of ctx.slots) {
      const sig = ctx.sigOf(s.node);
      const arr = bySig.get(sig);
      if (arr) arr.push(s);
      else bySig.set(sig, [s]);
    }
    const pickOf = /* @__PURE__ */ new Map();
    const makeAll = [];
    for (const list of bySig.values()) {
      const split = splitPlaces(list.map((s) => {
        var _a2;
        return placeOf(s, (_a2 = colorBase.get(s)) == null ? void 0 : _a2.base);
      }), ctx.ixOf(list[0].node).infos);
      for (const { place, pick } of split.link) pickOf.set(place.slot, pick);
      makeAll.push(...split.make);
    }
    if (makeAll.length && !ctx.createNew) res.make = makeAll;
    const pending = [];
    const pendOf = (s, g, scopeAdd, rawOf) => {
      var _a2;
      const cb = colorBase.get(s);
      pending.push(__spreadValues(__spreadValues(__spreadValues({ slot: s, base: s.kind === "color" ? (_a2 = cb == null ? void 0 : cb.base) != null ? _a2 : `color/${s.usage}/default` : s.usage, global: g }, (cb == null ? void 0 : cb.refHex) ? { refHex: cb.refHex } : {}), scopeAdd ? { scopeAdd } : {}), rawOf ? { rawOf } : {}));
    };
    for (const s of ctx.slots) {
      const pick = pickOf.get(s);
      if (s.fromId) {
        const ix = ctx.ixOf(s.node);
        const from = ix.byId.get(s.fromId);
        const fromRaw = rawOfEntry(from);
        const pe = pick ? ix.byId.get(pick.variable.id) : void 0;
        if (!pick || !pe || pick.alias && pick.variable.id === s.fromId) note(res, "already-bound", s.node, preview, s.field);
        else if (rawOfEntry(pe) === fromRaw) {
          if (pick.alias) emit(s, pe, pick.scopeAdd);
          else pendOf(s, pe, pick.scopeAdd);
        } else if (scopeOk(from.scopes, s.allowed)) pendOf(s, from, void 0, fromRaw);
        else note(res, "already-bound", s.node, preview, s.field);
        continue;
      }
      if (!pick) {
        if (ctx.createNew && s.noMatchReason === "no-match" && s.kind !== "text") {
          res.bound++;
          preview.candidates.push(createCandOf(s));
          continue;
        }
        if (s.noMatchReason === DROP) continue;
        if (s.mainId && FIX_SKIP_REASONS.includes(s.noMatchReason)) res.skipped++;
        else skip(res, s.noMatchReason, s.node, preview, s.field);
        continue;
      }
      const e = ctx.ixOf(s.node).byId.get(pick.variable.id);
      if (pick.alias || ctx.noNewRoles) emit(s, e, pick.scopeAdd);
      else pendOf(s, e, pick.scopeAdd);
    }
    if (!pending.length) return;
    const reqOf = (p) => __spreadValues({ base: p.base, value: valueKey(p.slot.value), count: 1 }, p.refHex ? { refHex: p.refHex } : {});
    const keyOfP = (p) => `${p.base}\0${valueKey(p.slot.value)}`;
    const names = assignNames(pending.filter((p) => !p.slot.fromId).map(reqOf), ctx.index.semNames, { reuse: false });
    const swapRest = pending.filter((p) => p.slot.fromId && !names.has(keyOfP(p)));
    if (swapRest.length) {
      const taken = new Map([...ctx.index.semNames].map(([n, v]) => [n, v]));
      for (const [k, n] of names) taken.set(n, [...(_f = taken.get(n)) != null ? _f : [], k.split("\0")[1]]);
      for (const [k, n] of assignNames(swapRest.map(reqOf), taken, { reuse: false })) names.set(k, n);
    }
    const nameOf = (p) => {
      var _a2;
      return (_a2 = names.get(keyOfP(p))) != null ? _a2 : p.base;
    };
    const fallbackName = /* @__PURE__ */ new Map();
    if (pending.some((p) => p.rawOf)) {
      const owner = /* @__PURE__ */ new Map();
      for (const p of pending) if (!p.rawOf && !owner.has(nameOf(p))) owner.set(nameOf(p), rawOfEntry(p.global));
      for (const p of pending) if (p.rawOf && !owner.has(nameOf(p))) owner.set(nameOf(p), p.rawOf);
      const used = /* @__PURE__ */ new Set([...ctx.index.semNames.keys(), ...pending.map(nameOf)]);
      const moved = /* @__PURE__ */ new Map();
      for (const p of pending) {
        if (!p.rawOf) continue;
        const n = nameOf(p);
        if (owner.get(n) === p.rawOf) continue;
        const k = `${n}\0${p.rawOf}`;
        let nn = moved.get(k);
        if (!nn) {
          for (let i = 2; used.has(nn = `${n}-${i}`); i++) ;
          used.add(nn);
          moved.set(k, nn);
        }
        fallbackName.set(p, nn);
      }
    }
    const scopesOfRole = /* @__PURE__ */ new Map();
    for (const p of pending) {
      const name = (_g = fallbackName.get(p)) != null ? _g : nameOf(p);
      const g = p.global;
      let scopes = scopesOfRole.get(name);
      if (!scopes) {
        scopes = (_h = scopeForSemanticRole(name)) != null ? _h : g.scopes;
        scopesOfRole.set(name, scopes);
      }
      res.bound++;
      preview.candidates.push(__spreadValues(__spreadValues(__spreadValues(__spreadProps(__spreadValues({}, candOf(p.slot, `new:${name}`, name, 2, entryDisplay(g, p.slot), entryAlpha(g), g.type)), {
        // 타입 = 가리킬 원시값(TR-18)
        // 가리킬 원시값은 그 자리가 고른 것이다 — 용도 예외의 용도는 이 변수에 더한다(다른 자리의 사용자 변수에 더하지 않게).
        newRole: __spreadValues({ name, globalId: g.variable.id, scopes }, p.rawOf ? { rawOf: p.rawOf } : {}),
        newRoleGlobalName: g.variable.name
      }), p.scopeAdd ? { scopeAdd: p.scopeAdd } : {}), p.slot.fromId ? { fromId: p.slot.fromId } : {}), ctx.sigOf(p.slot.node) ? { modeSig: ctx.sigOf(p.slot.node) } : {}));
    }
  }
  function sourceOf(s) {
    if (s.kind === "color") return s.field === "strokes" ? "stroke" : s.field === "effects" ? "effectColor" : "fill";
    const k = fieldKind(s.field);
    return k === "stroke" ? "strokeWidth" : k === "radius" ? "radius" : k === "size" ? "size" : k === "opacity" ? "opacity" : "gap";
  }
  function createCandOf(s) {
    const kind = fieldKind(s.field);
    const color = s.kind === "color";
    const value = color ? s.display : round2(s.value);
    const group = TOKEN_GROUP[kind];
    const name = color ? `color/${s.display.replace("#", "")}` : numberTokenName(group != null ? group : kind, value);
    const create = __spreadProps(__spreadValues(__spreadProps(__spreadValues({
      kind,
      value
    }, s.alpha != null ? { alpha: s.alpha } : {}), {
      by: s.allowed.join("|"),
      usage: s.usage
    }), s.bg ? { bg: s.bg } : {}), {
      source: sourceOf(s)
    });
    return __spreadProps(__spreadValues({}, candOf(s, `new:${kind}:${slotKey(s)}`, name, 1, String(value), s.alpha, color ? "COLOR" : "FLOAT")), { create });
  }
  function candOf(s, variableId, variableName, tier, variableValue, variableAlpha, resolvedType) {
    return __spreadValues(__spreadValues(__spreadValues(__spreadValues(__spreadValues(__spreadValues(__spreadProps(__spreadValues(__spreadProps(__spreadValues({
      nodeId: s.node.id,
      field: s.field
    }, s.index != null ? { index: s.index } : {}), {
      currentValue: s.display
    }), s.alpha != null ? { currentAlpha: s.alpha } : {}), {
      variableId,
      variableName,
      tier,
      variableValue
    }), resolvedType ? { resolvedType } : {}), variableAlpha != null ? { variableAlpha } : {}), s.mainId ? { mainId: s.mainId } : {}), s.pillFrom != null ? { pillFrom: s.pillFrom } : {}), s.fromId ? { fromId: s.fromId } : {}), s.range ? { range: s.range } : {});
  }
  function entryAlpha(e) {
    return e.colorAlpha != null && e.colorAlpha !== 1 ? e.colorAlpha : void 0;
  }
  function entryDisplay(e, s) {
    var _a;
    if (e.colorHex) return e.colorHex;
    if (e.num != null) return String(round2(e.num));
    return (_a = e.str) != null ? _a : s.display;
  }
  var numAllowed = (field) => {
    const scope = FIELD_SCOPE[field];
    return scope ? [scope] : ["ALL_SCOPES"];
  };
  async function walk(node, ctx, hooks, prog, depth, parentId) {
    var _a, _b, _c, _d;
    const { res, preview } = ctx;
    if (res.cancelled) return;
    if (ctx.visited) {
      if (ctx.visited.has(node.id)) return;
      ctx.visited.add(node.id);
    }
    if (node.visible === false) {
      note(res, "hidden", node, preview);
      return;
    }
    preview.nodeIndex.push({ id: node.id, name: node.name, type: node.type, depth, parentId });
    const slotsBefore = ctx.slots.length;
    const main = node.type === "INSTANCE" ? (_a = ctx.mainOf) == null ? void 0 : _a.get(node.id) : void 0;
    const prevFilter = placeFilter;
    if (main) placeFilter = (n, field) => n === node && !!field && sameAsMain(node, main, field);
    let rangeFontsOk = true;
    if (node.type === "TEXT" && node.fills === figma.mixed) {
      const why = await rangeFontsFail(node, 0, node.characters.length, true);
      rangeFontsOk = !why;
      if (why) {
        note(res, why, node, preview);
        ((_b = ctx.fontNoted) != null ? _b : ctx.fontNoted = /* @__PURE__ */ new Set()).add(node.id);
      }
    }
    try {
      perfSync("bindPaints", () => bindPaints(node, ctx, rangeFontsOk));
      perfSync("bindFrame", () => bindFrame(node, ctx));
      perfSync("bindRadius", () => bindRadius(node, ctx));
      perfSync("bindStroke", () => bindStroke(node, ctx));
      perfSync("bindOpacity", () => bindOpacity(node, ctx));
      perfSync("bindEffects", () => bindEffects(node, ctx));
      await perfAsync("bindText", () => bindText(node, ctx));
    } finally {
      placeFilter = prevFilter;
    }
    if (main) {
      const kept = ctx.slots.slice(slotsBefore).filter((sl) => !sameAsMain(node, main, sl.field, sl.index));
      ctx.slots.length = slotsBefore;
      ctx.slots.push(...kept);
    }
    if (ctx.mainId) for (let i = slotsBefore; i < ctx.slots.length; i++) ctx.slots[i].mainId = ctx.mainId;
    prog.done++;
    if (hooks.onProgress && prog.done % prog.every === 0) {
      hooks.onProgress(prog.done, prog.total);
      if (hooks.yieldToEvents) await perfAsync("yield", hooks.yieldToEvents);
      if ((_c = hooks.shouldCancel) == null ? void 0 : _c.call(hooks)) {
        res.cancelled = true;
        return;
      }
    }
    if (node.type === "INSTANCE") {
      if ((_d = ctx.remote) == null ? void 0 : _d.has(node.id)) note(res, "library-main", node, preview);
      else if (node.children.length) {
        note(res, "instance-children", node, preview);
      }
      return;
    }
    if ("children" in node)
      for (const c of node.children) {
        await walk(c, ctx, hooks, prog, depth + 1, node.id);
        if (res.cancelled) return;
      }
  }
  function bindPaints(node, ctx, rangeFontsOk = true) {
    var _a;
    const { res, preview } = ctx;
    for (const key of ["fills", "strokes"]) {
      if (!(key in node)) continue;
      const paints3 = node[key];
      if (paints3 === figma.mixed && key === "fills" && node.type === "TEXT") {
        bindRangeFills(node, ctx, rangeFontsOk);
        continue;
      }
      if (paints3 === figma.mixed || !Array.isArray(paints3)) continue;
      if (!paints3.some((p) => p.type === "SOLID")) continue;
      if (hasStyleId(node, STYLE_KEY_OF[key])) {
        note(res, "styled", node, preview, key);
        continue;
      }
      const allowed = key === "fills" ? fillScopesFor(node.type) : STROKE_SCOPES;
      let use;
      let bg = null;
      const useBg = () => {
        use != null ? use : use = colorUse(node.type, key, isInsideIconFrame(node));
        if (bg === null) {
          const bgHex = use === "text" || use === "icon" || use === "border" ? backgroundOf(node) : void 0;
          bg = bgHex ? bgKindOf(bgHex) : void 0;
        }
      };
      const main = node.type === "INSTANCE" ? (_a = ctx.mainOf) == null ? void 0 : _a.get(node.id) : void 0;
      paints3.forEach((p, i) => {
        var _a2;
        if (p.type !== "SOLID") return;
        if (p.visible === false) return;
        if (ctx.brandCounts && itemAlpha(p) > 0 && colorState(p, node, key, i) !== "deleted" && !(main && sameAsMain(node, main, key, i))) {
          const h = rgbToHex(p.color);
          ctx.brandCounts.set(h, ((_a2 = ctx.brandCounts.get(h)) != null ? _a2 : 0) + 1);
        }
        const from = swapSource(ctx, colorAliases(p, node, key, i), node);
        if (from) {
          if (itemAlpha(p) === 0) return;
          useBg();
          pushSwap(ctx, from, __spreadValues({ node, field: key, index: i, allowed, usage: use }, bg ? { bg } : {}), "color");
          return;
        }
        const st = stateReason(colorState(p, node, key, i));
        if (st) {
          note(res, st, node, preview, key);
          return;
        }
        const alpha = itemAlpha(p);
        if (alpha === 0) return;
        const hex = rgbToHex(p.color);
        useBg();
        ctx.slots.push(__spreadProps(__spreadValues(__spreadProps(__spreadValues({ node, field: key, index: i, kind: "color", value: colorKey(hex, alpha), display: hex }, alpha !== 1 ? { alpha } : {}), { allowed, usage: use }), bg ? { bg } : {}), { noMatchReason: "no-match" }));
      });
    }
  }
  var FONT_LOAD_MS = 5e3;
  var FONT_RETRY_MS = 6e4;
  var slowFonts = /* @__PURE__ */ new Map();
  var FONT_QUICK_MS = 500;
  var fontsSlowUntil = 0;
  function resetFontWait() {
    slowFonts.clear();
    fontsSlowUntil = 0;
  }
  var fontStats = { count: 0, ms: 0, slow: [] };
  var loadedFonts = /* @__PURE__ */ new Set();
  async function loadFontWithin(f, ms = FONT_LOAD_MS, memo = false) {
    const fontKey = `${f.family}\0${f.style}`;
    if (memo && loadedFonts.has(fontKey)) return;
    const __fs = Date.now();
    try {
      await loadFontWithinInner(f, ms);
      if (memo) loadedFonts.add(fontKey);
    } finally {
      const d = Date.now() - __fs;
      fontStats.count++;
      fontStats.ms += d;
      if (d >= 100) fontStats.slow.push(`${f.family} ${f.style} ${d}ms`);
    }
  }
  async function loadFontWithinInner(f, ms) {
    const key = `${f.family}\0${f.style}`;
    const at = slowFonts.get(key);
    if (at !== void 0 && Date.now() - at < FONT_RETRY_MS) throw new Error("font load timed out");
    let timer;
    const wait = Date.now() < fontsSlowUntil ? Math.min(ms, FONT_QUICK_MS) : ms;
    try {
      await Promise.race([
        figma.loadFontAsync(f),
        new Promise((_, rej) => {
          timer = setTimeout(() => {
            slowFonts.set(key, Date.now());
            fontsSlowUntil = Date.now() + FONT_RETRY_MS;
            rej(new Error("font load timed out"));
          }, wait);
        })
      ]);
      slowFonts.delete(key);
    } finally {
      if (timer !== void 0) clearTimeout(timer);
    }
  }
  var fontTimedOut = (e) => e instanceof Error && e.message === "font load timed out";
  async function rangeFontsFail(node, start, end, memo = false) {
    try {
      if (end <= start) return null;
      for (const f of node.getRangeAllFontNames(start, end)) await loadFontWithin(f, FONT_LOAD_MS, memo);
      return null;
    } catch (e) {
      return fontTimedOut(e) ? "font-offline" : "font";
    }
  }
  async function loadRangeFonts(node, start, end) {
    return await rangeFontsFail(node, start, end) === null;
  }
  function fillSegments(node) {
    try {
      return node.getStyledTextSegments(["fills", "fillStyleId"]);
    } catch (e) {
      return [];
    }
  }
  function bindRangeFills(node, ctx, fontsOk) {
    const { res, preview } = ctx;
    const allowed = fillScopesFor(node.type);
    let use;
    let bg = null;
    const useBg = () => {
      use != null ? use : use = colorUse(node.type, "fills", isInsideIconFrame(node));
      if (bg === null) {
        const bgHex = use === "text" || use === "icon" || use === "border" ? backgroundOf(node) : void 0;
        bg = bgHex ? bgKindOf(bgHex) : void 0;
      }
    };
    for (const sg of fillSegments(node)) {
      const paints3 = sg.fills;
      if (!Array.isArray(paints3) || !paints3.some((p) => p.type === "SOLID")) continue;
      if (sg.fillStyleId) {
        if (fontsOk) note(res, "styled", node, preview, "fills");
        continue;
      }
      const range = { start: sg.start, end: sg.end, text: node.characters.slice(sg.start, sg.end) };
      paints3.forEach((p, i) => {
        var _a;
        if (p.type !== "SOLID" || p.visible === false) return;
        const st = paintState(p);
        if (ctx.brandCounts && itemAlpha(p) > 0 && st !== "deleted") {
          const h = rgbToHex(p.color);
          ctx.brandCounts.set(h, ((_a = ctx.brandCounts.get(h)) != null ? _a : 0) + 1);
        }
        if (!fontsOk || st === "deleted") return;
        if (st === "bound") {
          note(res, "already-bound", node, preview, "fills");
          return;
        }
        const alpha = itemAlpha(p);
        if (alpha === 0) return;
        const hex = rgbToHex(p.color);
        useBg();
        ctx.slots.push(__spreadProps(__spreadValues(__spreadProps(__spreadValues({ node, field: "fills", index: i, kind: "color", value: colorKey(hex, alpha), display: hex }, alpha !== 1 ? { alpha } : {}), { allowed, usage: use }), bg ? { bg } : {}), { noMatchReason: "no-match", range }));
      });
    }
  }
  function bindFrame(node, ctx) {
    const { res, preview } = ctx;
    if (node.type !== "FRAME" && node.type !== "COMPONENT" && node.type !== "INSTANCE") return;
    const kind = iconOrAvatarKind(node);
    if (kind) {
      if (inAutoLayoutFlow(node)) {
        const bindAxis = (sizing, field, v) => {
          if (sizing !== "FIXED") {
            note(res, "hug-fill", node, preview, field);
            return;
          }
          const fraction = Math.abs(v - Math.round(v)) >= 5e-3;
          tryBind(ctx, node, field, v, `size/${kind}`, fraction ? "size-fraction" : void 0);
        };
        if (aspectLocked(node)) {
          const ls = lockedSizeState(node);
          const st = stateReason(ls.state);
          if (st) note(res, st, node, preview, ls.field);
          else {
            const axis = lockedAxis(node);
            if (!axis) note(res, "hug-fill", node, preview, "width");
            else bindAxis("FIXED", axis, axis === "width" ? node.width : node.height);
          }
        } else {
          bindAxis(node.layoutSizingHorizontal, "width", node.width);
          bindAxis(node.layoutSizingVertical, "height", node.height);
        }
      } else {
        note(res, "size-free-layout", node, preview);
      }
    }
    if (node.layoutMode === "NONE") {
      note(res, "no-autolayout", node, preview);
      return;
    }
    if (node.layoutMode === "GRID") {
      tryBind(ctx, node, "gridRowGap", node.gridRowGap, simpleNumericName("gridRowGap"), numReason(node.gridRowGap));
      tryBind(ctx, node, "gridColumnGap", node.gridColumnGap, simpleNumericName("gridColumnGap"), numReason(node.gridColumnGap));
    } else {
      for (const f of ["itemSpacing", "counterAxisSpacing"]) {
        const v = node[f];
        if (typeof v !== "number") continue;
        const gs = gapSkip(node, f);
        if (gs === "no-wrap") continue;
        if (gs === "space-between") {
          if (v > 0) note(res, "space-between", node, preview, f);
        } else tryBind(ctx, node, f, v, simpleNumericName(f), numReason(v));
      }
    }
    const pad = { left: node.paddingLeft, right: node.paddingRight, top: node.paddingTop, bottom: node.paddingBottom };
    for (const f of ["paddingLeft", "paddingRight", "paddingTop", "paddingBottom"]) {
      tryBind(ctx, node, f, node[f], composeName("spacing", paddingProp(f, pad)), numReason(node[f]));
    }
  }
  function bindRadius(node, ctx) {
    if (!("topLeftRadius" in node)) return;
    const r = node.cornerRadius;
    const corners = ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"];
    const values = corners.map((c) => r !== figma.mixed && typeof r === "number" ? r : Number(node[c]) || 0);
    if (r !== figma.mixed && !(typeof r === "number" && r > 0)) return;
    const { width, height } = node;
    const named = pillCorners(values, width, height, ctx.ixOf(node).radiusKeys);
    corners.forEach((c, i) => {
      if (!(values[i] > 0)) return;
      const pill = named[i] !== values[i];
      if (pill) tryBind(ctx, node, c, PILL_RADIUS, radiusName(c, named), "no-match", values[i]);
      else tryBind(ctx, node, c, values[i], radiusName(c, named), numReason(values[i]));
    });
  }
  function bindOpacity(node, ctx) {
    if (!("opacity" in node)) return;
    const o = node.opacity;
    if (typeof o !== "number" || o >= 1 || o <= 0) return;
    tryBind(ctx, node, "opacity", opacityPct(o), simpleNumericName("opacity"));
  }
  function bindStroke(node, ctx) {
    const { res, preview } = ctx;
    if (!("strokes" in node) || !("strokeWeight" in node)) return;
    const strokes = node.strokes;
    if (strokes === figma.mixed || !Array.isArray(strokes) || !strokes.some((p) => p.visible !== false)) return;
    const w = node.strokeWeight;
    const sides = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
    const sideValues = sides.map((sd) => Number(node[sd]) || 0);
    const one = (field, v) => {
      if (!(v > 0)) return;
      const from = swapSource(ctx, fieldAliases(node, field), node);
      if (from) {
        pushSwap(ctx, from, { node, field, allowed: numAllowed(field), usage: strokeName(field, sideValues) }, "num");
        return;
      }
      const st = stateReason(nodeFieldState(node, field));
      if (st) {
        note(res, st, node, preview, field);
        return;
      }
      if (Math.abs(v - Math.round(v)) >= 5e-3) {
        note(res, "fraction", node, preview, field);
        return;
      }
      tryBind(ctx, node, field, v, strokeName(field, sideValues));
    };
    if (w !== figma.mixed && typeof w === "number") {
      one("strokeWeight", w);
      return;
    }
    sides.forEach((sd, i) => one(sd, sideValues[i]));
  }
  function bindEffects(node, ctx) {
    const { res, preview } = ctx;
    if (!("effects" in node)) return;
    const effects = node.effects;
    if (!effects.some((e) => e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW")) return;
    if (hasStyleId(node, "effectStyleId")) {
      note(res, "styled", node, preview, "effects");
      return;
    }
    effects.forEach((e, i) => {
      if (e.type !== "DROP_SHADOW" && e.type !== "INNER_SHADOW") return;
      if (e.visible === false) return;
      const from = swapSource(ctx, colorAliases(e, node, "effects", i), node);
      if (from) {
        if (itemAlpha(e) !== 0) pushSwap(ctx, from, { node, field: "effects", index: i, allowed: EFFECT_SCOPES, usage: "shadow" }, "color");
        return;
      }
      const st = stateReason(colorState(e, node, "effects", i));
      if (st) {
        note(res, st, node, preview, "effects");
        return;
      }
      const alpha = itemAlpha(e);
      if (alpha === 0) return;
      const hex = rgbToHex(e.color);
      ctx.slots.push(__spreadProps(__spreadValues({ node, field: "effects", index: i, kind: "color", value: colorKey(hex, alpha), display: hex }, alpha !== 1 ? { alpha } : {}), { allowed: EFFECT_SCOPES, usage: "shadow", noMatchReason: "no-match" }));
    });
  }
  async function bindText(node, ctx) {
    var _a, _b;
    const { res, preview } = ctx;
    if (node.type !== "TEXT") return;
    if (node.fontName === figma.mixed) return;
    if ((_a = ctx.skipText) == null ? void 0 : _a.call(ctx, node)) return;
    if (hasStyleId(node, "textStyleId")) {
      if (node.fontSize !== figma.mixed) note(res, "styled", node, preview, "fontSize");
      if (node.lineHeight !== figma.mixed && node.lineHeight.unit === "PIXELS" && node.lineHeight.value > 0) note(res, "styled", node, preview, "lineHeight");
      if (node.letterSpacing !== figma.mixed && node.letterSpacing.unit === "PIXELS" && node.letterSpacing.value !== 0) note(res, "styled", node, preview, "letterSpacing");
      const fam2 = node.fontName.family;
      if (ctx.ixOf(node).entries.some((e) => e.str === fam2 && scopeOk(e.scopes, ["FONT_FAMILY"]))) note(res, "styled", node, preview, "fontFamily");
      return;
    }
    try {
      await loadFontWithin(node.fontName, FONT_LOAD_MS, true);
    } catch (e) {
      if (!((_b = ctx.fontNoted) == null ? void 0 : _b.has(node.id))) note(res, fontTimedOut(e) ? "font-offline" : "font", node, preview);
      return;
    }
    if (node.fontSize !== figma.mixed) tryBindText(ctx, node, "fontSize", node.fontSize);
    if (node.lineHeight !== figma.mixed && node.lineHeight.unit === "PIXELS") tryBindText(ctx, node, "lineHeight", node.lineHeight.value);
    if (node.letterSpacing !== figma.mixed && node.letterSpacing.unit === "PIXELS") tryBindText(ctx, node, "letterSpacing", node.letterSpacing.value);
    if (node.characters.length === 0) return;
    const fam = node.fontName.family;
    const from = swapSource(ctx, textAliases(node, "fontFamily"), node);
    if (from) {
      pushSwap(ctx, from, { node, field: "fontFamily", allowed: ["FONT_FAMILY"], usage: textUsageName("fontFamily") }, "text");
      return;
    }
    const st = stateReason(textFieldState(node, "fontFamily"));
    if (st) {
      note(res, st, node, preview, "fontFamily");
      return;
    }
    if (!ctx.ixOf(node).entries.some((e) => e.str === fam && scopeOk(e.scopes, ["FONT_FAMILY"]))) return;
    ctx.slots.push({ node, field: "fontFamily", kind: "text", value: fam, display: fam, allowed: ["FONT_FAMILY"], usage: textUsageName("fontFamily"), noMatchReason: "no-match" });
  }
  function tryBindText(ctx, node, field, value) {
    const { res, preview } = ctx;
    const drop = field === "lineHeight" && value <= 0 || field === "letterSpacing" && value === 0;
    const reason = drop ? DROP : isFrac(value) ? "fraction" : "no-match";
    if (node.characters.length === 0) {
      if (drop) return;
      skip(res, "empty-text", node, preview, field);
      return;
    }
    const from = swapSource(ctx, textAliases(node, field), node);
    if (from) {
      pushSwap(ctx, from, { node, field, allowed: [FIELD_SCOPE[field]], usage: textUsageName(field) }, "text");
      return;
    }
    const st = stateReason(textFieldState(node, field));
    if (st) {
      note(res, st, node, preview, field);
      return;
    }
    ctx.slots.push({ node, field, kind: "text", value, display: String(value), allowed: [FIELD_SCOPE[field]], usage: textUsageName(field), noMatchReason: reason });
  }
  function tryBind(ctx, node, field, value, usage, noMatchReason = "no-match", pillFrom) {
    const allowed = numAllowed(field);
    const from = swapSource(ctx, fieldAliases(node, field), node);
    if (from) {
      pushSwap(ctx, from, { node, field, allowed, usage }, "num");
      return;
    }
    const st = stateReason(nodeFieldState(node, field));
    if (st) {
      note(ctx.res, st, node, ctx.preview, field);
      return;
    }
    ctx.slots.push(__spreadValues({ node, field, kind: "num", value, display: String(pillFrom != null ? pillFrom : value), allowed, usage, noMatchReason }, pillFrom != null ? { pillFrom } : {}));
  }
  var LINK_CHUNK = 300;
  async function bindSelectedItems(items, hooks = {}, known) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
    const res = { bound: 0, skipped: 0, reasons: {} };
    const preview = { candidates: [], nodeIndex: [], skips: [], skipSeen: /* @__PURE__ */ new Set() };
    const fail = (key, node, field) => {
      var _a2;
      if (node) skip(res, key, node, preview, field);
      else {
        res.skipped++;
        res.reasons[key] = ((_a2 = res.reasons[key]) != null ? _a2 : 0) + 1;
      }
    };
    const mainsBound = /* @__PURE__ */ new Set();
    let swapped = 0;
    const created = /* @__PURE__ */ new Map();
    const createdIds = {};
    const distinctIds = /* @__PURE__ */ new Set();
    let chunkList;
    const ensureRole = async (spec, global, combo) => {
      var _a2;
      const k = roleKey(spec.name, comboSig(combo));
      const have = created.get(k);
      if (have) return have;
      const v = await createRole(spec, global, combo, chunkList);
      created.set(k, v);
      createdIds[k] = v.id;
      distinctIds.add(v.id);
      (_a2 = hooks.onCreated) == null ? void 0 : _a2.call(hooks, distinctIds.size);
      return v;
    };
    for (let start = 0; start < items.length; start += LINK_CHUNK) {
      const chunk = items.slice(start, start + LINK_CHUNK);
      const cols = await figma.variables.getLocalVariableCollectionsAsync();
      const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
      const chunkVars = await figma.variables.getLocalVariablesAsync();
      const localIds = new Set(chunkVars.map((v) => v.id));
      chunkList = { cols: [...cols], vars: [...chunkVars] };
      const nodes = /* @__PURE__ */ new Map();
      for (const it of chunk) {
        if (nodes.has(it.nodeId)) continue;
        const k = known == null ? void 0 : known.get(it.nodeId);
        if (k) {
          nodes.set(it.nodeId, k);
          continue;
        }
        const n = await figma.getNodeByIdAsync(it.nodeId);
        nodes.set(it.nodeId, n && "type" in n && n.type !== "PAGE" && n.type !== "DOCUMENT" ? n : null);
      }
      const roots = [...nodes.values()].filter((n) => !!n);
      liveVarIds = await collectLiveVarIds(roots, localIds, false);
      const comboCache = /* @__PURE__ */ new Map();
      const comboOfItem = (n) => {
        var _a2;
        if (!n) return null;
        if (!comboCache.has(n.id)) comboCache.set(n.id, modeComboOf(n, cols));
        return (_a2 = comboCache.get(n.id)) != null ? _a2 : null;
      };
      const valueCache = /* @__PURE__ */ new Map();
      const variableOf = async (id, combo) => {
        var _a2;
        const k = `${id}\0${comboSig(combo)}`;
        if (valueCache.has(k)) return (_a2 = valueCache.get(k)) != null ? _a2 : null;
        const v = await figma.variables.getVariableByIdAsync(id);
        const entry = v ? { variable: v, value: await resolveValue(v, combo ? modesWith(cols, combo) : modeOf) } : null;
        valueCache.set(k, entry);
        return entry;
      };
      const sizeTargetCache = /* @__PURE__ */ new Map();
      const isSizeTarget = (n) => {
        let v = sizeTargetCache.get(n);
        if (v === void 0) sizeTargetCache.set(n, v = isIconOrAvatar(n));
        return v;
      };
      const changedPaints = /* @__PURE__ */ new Map();
      const rangePaints = /* @__PURE__ */ new Map();
      for (const it of chunk) {
        const node = (_a = nodes.get(it.nodeId)) != null ? _a : null;
        const combo = comboOfItem(node);
        const vv = await variableOf(it.newRole ? it.newRole.globalId : it.variableId, combo);
        if (!node || !vv) {
          fail("changed", node, it.field);
          continue;
        }
        const { value } = vv;
        const fromV = it.fromId ? await variableOf(it.fromId, combo) : null;
        const sameAsFrom = () => !!fromV && sameVarValue(fromV.value, value);
        const scopesOf2 = () => {
          var _a2;
          return it.newRole ? it.newRole.scopes : (_a2 = scopesOf(vv.variable)) != null ? _a2 : ["ALL_SCOPES"];
        };
        const target = async () => it.newRole ? ensureRole(it.newRole, vv.variable, combo) : vv.variable;
        try {
          if (it.range) {
            const r = it.range;
            if (node.type !== "TEXT" || it.field !== "fills") {
              fail("changed", node, it.field);
              continue;
            }
            const chars = node.characters;
            const segOk = () => fillSegments(node).some((sg) => sg.start === r.start && sg.end === r.end);
            if (node.fills !== figma.mixed || r.start < 0 || r.end <= r.start || r.end > chars.length || chars.slice(r.start, r.end) !== r.text || !segOk()) {
              fail("changed", node, "fills");
              continue;
            }
            const sid = node.getRangeFillStyleId(r.start, r.end);
            if (sid !== "") {
              fail("styled", node, "fills");
              continue;
            }
            const rk = `${r.start}:${r.end}`;
            const pendR = (_b = rangePaints.get(node)) == null ? void 0 : _b.get(rk);
            const list = pendR ? pendR.arr : node.getRangeFills(r.start, r.end);
            const i = (_c = it.index) != null ? _c : 0;
            const x = Array.isArray(list) ? list[i] : void 0;
            if (!Array.isArray(list) || !x || x.type !== "SOLID") {
              fail("changed", node, "fills");
              continue;
            }
            const st2 = stateReason(paintState(x));
            if (st2) {
              fail(st2, node, "fills");
              continue;
            }
            const hex = rgbToHex(x.color);
            const alpha = itemAlpha(x);
            const scopeAdd = it.scopeAdd ? it.scopeAdd : void 0;
            const valueOk = !!value && isRGB(value) && valueKeyOf("color", rgbToHex(value), roundAlpha(value.a)) === valueKeyOf("color", hex, alpha);
            if (alpha === 0 || vv.variable.resolvedType !== "COLOR" || !valueOk || !(scopeAdd && !it.newRole) && !scopeOk(scopesOf2(), fillScopesFor("TEXT"))) {
              fail("changed", node, "fills");
              continue;
            }
            if (scopeAdd) addVariableScope(vv.variable, scopeAdd);
            const variable = await target();
            const arr = list.slice();
            arr[i] = figma.variables.setBoundVariableForPaint(x, "color", variable);
            let m = rangePaints.get(node);
            if (!m) rangePaints.set(node, m = /* @__PURE__ */ new Map());
            if (pendR) {
              pendR.arr = arr;
              pendR.fields++;
              if (it.mainId) pendR.mains.push(it.mainId);
            } else m.set(rk, { start: r.start, end: r.end, arr, fields: 1, mains: it.mainId ? [it.mainId] : [] });
            continue;
          }
          if (it.field === "fills" || it.field === "strokes" || it.field === "effects") {
            const key = it.field;
            if (hasStyleId(node, STYLE_KEY_OF[key])) {
              fail("styled", node, key);
              continue;
            }
            const pending = (_e = (_d = changedPaints.get(node)) == null ? void 0 : _d.get(key)) == null ? void 0 : _e.arr;
            const list = pending != null ? pending : node[key];
            const i = (_f = it.index) != null ? _f : 0;
            const x = Array.isArray(list) ? list[i] : void 0;
            const isColorItem = !!x && (key === "effects" ? x.type === "DROP_SHADOW" || x.type === "INNER_SHADOW" : x.type === "SOLID");
            if (!Array.isArray(list) || !x || !isColorItem) {
              fail("changed", node, key);
              continue;
            }
            const swap2 = !!it.fromId && soleAliasId(colorAliases(x, node, key, i)) === it.fromId;
            const st2 = swap2 ? null : stateReason(colorState(x, node, key, i));
            if (st2) {
              fail(st2, node, key);
              continue;
            }
            const hex = rgbToHex(x.color);
            const alpha = itemAlpha(x);
            const allowed = key === "fills" ? fillScopesFor(node.type) : key === "strokes" ? STROKE_SCOPES : EFFECT_SCOPES;
            const scopeAdd = it.scopeAdd ? it.scopeAdd : void 0;
            const valueOk = swap2 ? sameAsFrom() : !!value && isRGB(value) && valueKeyOf("color", rgbToHex(value), roundAlpha(value.a)) === valueKeyOf("color", hex, alpha);
            if (alpha === 0 || vv.variable.resolvedType !== "COLOR" || !value || !isRGB(value) || !valueOk || !(scopeAdd && !it.newRole) && !scopeOk(scopesOf2(), allowed)) {
              fail("changed", node, key);
              continue;
            }
            if (scopeAdd) addVariableScope(vv.variable, scopeAdd);
            const variable = await target();
            const arr = list.slice();
            arr[i] = key === "effects" ? figma.variables.setBoundVariableForEffect(x, "color", variable) : figma.variables.setBoundVariableForPaint(x, "color", variable);
            let m = changedPaints.get(node);
            if (!m) changedPaints.set(node, m = /* @__PURE__ */ new Map());
            const w = m.get(key);
            if (w) {
              w.arr = arr;
              w.fields++;
              if (swap2) w.swaps++;
              if (it.mainId) w.mains.push(it.mainId);
            } else m.set(key, { arr, fields: 1, mains: it.mainId ? [it.mainId] : [], swaps: swap2 ? 1 : 0 });
            continue;
          }
          if (TEXT_RANGE_FIELDS.includes(it.field)) {
            const field = it.field;
            if (node.type !== "TEXT") {
              fail("changed", node, field);
              continue;
            }
            if (hasStyleId(node, "textStyleId")) {
              fail("styled", node, field);
              continue;
            }
            const tAllowed = fieldScopes(field);
            if (tAllowed && !scopeOk(scopesOf2(), tAllowed)) {
              fail("changed", node, field);
              continue;
            }
            const swap2 = !!it.fromId && soleAliasId(textAliases(node, field)) === it.fromId;
            const st2 = swap2 ? null : stateReason(textFieldState(node, field));
            if (st2) {
              fail(st2, node, field);
              continue;
            }
            if (node.characters.length === 0 || node.fontName === figma.mixed || !(swap2 ? sameAsFrom() : textValueEqual(node, field, value))) {
              fail("changed", node, field);
              continue;
            }
            await figma.loadFontAsync(node.fontName);
            node.setRangeBoundVariable(0, node.characters.length, field, await target());
            res.bound++;
            if (swap2) swapped++;
            if (it.mainId) mainsBound.add(it.mainId);
            (_g = hooks.onBound) == null ? void 0 : _g.call(hooks, res.bound);
            continue;
          }
          const gap = gapSkip(node, it.field);
          if (gap) {
            fail(gap === "no-wrap" ? "changed" : "space-between", node, it.field);
            continue;
          }
          if ((it.field === "width" || it.field === "height") && !isSizeTarget(node)) {
            fail("changed", node, it.field);
            continue;
          }
          if ((it.field === "width" || it.field === "height") && aspectLocked(node)) {
            const ls = stateReason(lockedSizeState(node).state);
            if (ls) {
              fail(ls, node, it.field);
              continue;
            }
            if (lockedAxis(node) !== it.field) {
              fail("changed", node, it.field);
              continue;
            }
          }
          if (!(it.scopeAdd && !it.newRole) && !scopeOk(scopesOf2(), numAllowed(it.field))) {
            fail("changed", node, it.field);
            continue;
          }
          const swap = !!it.fromId && soleAliasId(fieldAliases(node, it.field)) === it.fromId;
          const st = swap ? null : stateReason(nodeFieldState(node, it.field));
          if (st) {
            fail(st, node, it.field);
            continue;
          }
          const raw = node[it.field];
          const cur = it.field === "opacity" && typeof raw === "number" ? opacityPct(raw) : raw;
          const pillOk = () => {
            const { width, height } = node;
            return it.pillFrom != null && typeof cur === "number" && typeof value === "number" && sameNumber(value, PILL_RADIUS) && sameNumber(cur, it.pillFrom) && isPillRadius(cur, width, height);
          };
          const pill = it.pillFrom != null;
          if (swap ? !sameAsFrom() : pill ? !pillOk() : typeof cur !== "number" || typeof value !== "number" || !sameNumber(cur, value)) {
            fail("changed", node, it.field);
            continue;
          }
          if (it.scopeAdd) addVariableScope(vv.variable, it.scopeAdd);
          const tv = await target();
          if (pill) node[it.field] = PILL_RADIUS;
          node.setBoundVariable(it.field, tv);
          res.bound++;
          if (swap) swapped++;
          if (it.mainId) mainsBound.add(it.mainId);
          (_h = hooks.onBound) == null ? void 0 : _h.call(hooks, res.bound);
        } catch (e) {
          fail("error", node, it.field);
        }
      }
      for (const [node, m] of changedPaints) {
        for (const [key, w] of m) {
          try {
            node[key] = w.arr;
            res.bound += w.fields;
            swapped += w.swaps;
            for (const id of w.mains) mainsBound.add(id);
            (_i = hooks.onBound) == null ? void 0 : _i.call(hooks, res.bound);
          } catch (e) {
            for (let k = 0; k < w.fields; k++) fail("error", node, key);
          }
        }
      }
      changedPaints.clear();
      for (const [node, m] of rangePaints) {
        for (const w of m.values()) {
          if (!await loadRangeFonts(node, w.start, w.end)) {
            for (let k = 0; k < w.fields; k++) fail("error", node, "fills");
            continue;
          }
          try {
            node.setRangeFills(w.start, w.end, w.arr);
            res.bound += w.fields;
            for (const id of w.mains) mainsBound.add(id);
            (_j = hooks.onBound) == null ? void 0 : _j.call(hooks, res.bound);
          } catch (e) {
            for (let k = 0; k < w.fields; k++) fail("error", node, "fills");
          }
        }
      }
      rangePaints.clear();
      const done = Math.min(start + LINK_CHUNK, items.length);
      (_k = hooks.onProgress) == null ? void 0 : _k.call(hooks, done, items.length);
      if (hooks.yieldToEvents) await hooks.yieldToEvents();
    }
    const skips = capSkipsByReason(preview.skips, SKIP_PREVIEW_CAP);
    return { bound: res.bound, skipped: res.skipped, reasons: res.reasons, skips, newRoles: distinctIds.size, swapped, createdIds, mainsBound: [...mainsBound] };
  }
  async function createRole(spec, global, combo = null, list) {
    var _a, _b, _c, _d;
    const read = list ? infosFrom(list.cols, list.vars, combo) : await readVarInfos(combo);
    const { cols, vars: all } = read;
    const tiers = collectionTiers(cols, all);
    const col = ensureOwnedCollection(cols, "semantic");
    if (list && !list.cols.includes(col)) list.cols.push(col);
    const semCols = new Map(cols.filter((c) => tiers.get(c.id) === 2).map((c) => [c.id, c]));
    semCols.set(col.id, col);
    const inCol = all.filter((v2) => semCols.has(v2.variableCollectionId));
    const re = new RegExp(`^${spec.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:-\\d+)?$`);
    const key = (_b = (_a = read.infoById.get(global.id)) == null ? void 0 : _a.key) != null ? _b : null;
    const covers = (v2) => {
      var _a2;
      const sc = (_a2 = v2.scopes) != null ? _a2 : [];
      return sc.includes("ALL_SCOPES") || spec.scopes.every((x) => sc.includes(x));
    };
    const same = all.filter((v2) => {
      var _a2;
      if (v2.variableCollectionId !== col.id || !re.test(v2.name) || v2.resolvedType !== global.resolvedType || !covers(v2)) return false;
      const i = read.infoById.get(v2.id);
      if (spec.rawOf && i && ((_a2 = i.rawId) != null ? _a2 : v2.id) !== spec.rawOf) return false;
      return !!i && key != null && i.hops > 0 && i.key === key && !i.mirror;
    }).sort((a, b) => a.name.length - b.name.length || (a.name < b.name ? -1 : 1))[0];
    if (same) return same;
    const names = new Set(inCol.map((v2) => v2.name));
    let name = spec.name;
    for (let i = 2; names.has(name); i++) name = `${spec.name}-${i}`;
    const v = figma.variables.createVariable(name, col, global.resolvedType);
    for (const m of col.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(global));
    list == null ? void 0 : list.vars.push(v);
    const scopes = scopesForType(spec.scopes, global.resolvedType);
    if (scopes.length) v.scopes = scopes;
    try {
      (_c = v.setPluginData) == null ? void 0 : _c.call(v, AUTO_ROLE_KEY, "1");
      (_d = v.setPluginData) == null ? void 0 : _d.call(v, AUTO_NAME_KEY, name);
    } catch (e) {
    }
    return v;
  }
  function textValueEqual(node, field, value) {
    if (field === "fontFamily") return node.fontName !== figma.mixed && typeof value === "string" && node.fontName.family === value;
    if (typeof value !== "number") return false;
    if (field === "fontSize") return node.fontSize !== figma.mixed && sameNumber(node.fontSize, value);
    if (field === "lineHeight") {
      const lh = node.lineHeight;
      return lh !== figma.mixed && lh.unit === "PIXELS" && sameNumber(lh.value, value);
    }
    if (field === "letterSpacing") {
      const ls = node.letterSpacing;
      return ls !== figma.mixed && ls.unit === "PIXELS" && sameNumber(ls.value, value);
    }
    return false;
  }
  function boundVariableIds(node) {
    var _a, _b, _c, _d, _e;
    const out = [];
    const aliasIds = (raw) => {
      if (!raw) return [];
      const arr = Array.isArray(raw) ? raw : [raw];
      return arr.map((a) => a && typeof a === "object" && "id" in a ? a.id : void 0).filter((x) => !!x);
    };
    for (const key of ["fills", "strokes"]) {
      const ps = node[key];
      if (!Array.isArray(ps)) continue;
      for (const p of ps) {
        const id = (_b = (_a = p.boundVariables) == null ? void 0 : _a.color) == null ? void 0 : _b.id;
        if (id) out.push(id);
      }
    }
    const effects = node.effects;
    if (Array.isArray(effects)) {
      for (const e of effects) {
        const id = (_d = (_c = e.boundVariables) == null ? void 0 : _c.color) == null ? void 0 : _d.id;
        if (id) out.push(id);
      }
    }
    const bv = (_e = node.boundVariables) != null ? _e : {};
    for (const [field, raw] of Object.entries(bv)) {
      if (field === "fills" || field === "strokes" || field === "effects" || field === "componentProperties" || field === "textRangeFills") continue;
      out.push(...aliasIds(raw));
    }
    return out;
  }
  function walkVisibleDeep(roots, visit) {
    let scanned = 0;
    const stack = [];
    for (const r of roots) if (isEffectivelyVisible(r)) stack.push(r);
    while (stack.length) {
      const n = stack.pop();
      if (n.visible === false) continue;
      scanned++;
      visit(n);
      if ("children" in n) for (const c of n.children) stack.push(c);
    }
    return scanned;
  }
  function countUsage(roots) {
    const usage = /* @__PURE__ */ new Map();
    const nodesById = /* @__PURE__ */ new Map();
    const scanned = walkVisibleDeep(roots, (n) => {
      var _a, _b;
      const ids = boundVariableIds(n);
      if (!ids.length) return;
      const seen = /* @__PURE__ */ new Set();
      for (const id of ids) {
        const u = (_a = usage.get(id)) != null ? _a : { places: 0, layers: 0 };
        u.places++;
        if (!seen.has(id)) {
          u.layers++;
          seen.add(id);
          const list = (_b = nodesById.get(id)) != null ? _b : [];
          list.push(n.id);
          nodesById.set(id, list);
        }
        usage.set(id, u);
      }
    });
    return { usage, nodesById, scanned };
  }
  function findUsers(roots, varIds) {
    const nodes = [];
    let places = 0;
    walkVisibleDeep(roots, (n) => {
      const hits = boundVariableIds(n).filter((id) => varIds.has(id)).length;
      if (!hits) return;
      places += hits;
      nodes.push(n);
    });
    return { nodes, places };
  }
  var RANGE_FIELDS = /* @__PURE__ */ new Set(["fontSize", "lineHeight", "letterSpacing", "fontFamily", "fontWeight", "fontStyle", "paragraphSpacing", "paragraphIndent"]);
  var UNBIND_SKIP_FIELDS = /* @__PURE__ */ new Set(["fills", "strokes", "effects", "componentProperties", "textRangeFills", "layoutGrids"]);
  var aliasOf = (raw) => raw && typeof raw === "object" && "id" in raw ? raw.id : void 0;
  function deletedBindings(node, deletedIds) {
    var _a, _b;
    const out = [];
    if (!deletedIds.size) return out;
    for (const field of ["fills", "strokes"]) {
      const ps = node[field];
      if (!Array.isArray(ps)) continue;
      ps.forEach((p, index) => {
        var _a2, _b2;
        const id = (_b2 = (_a2 = p.boundVariables) == null ? void 0 : _a2.color) == null ? void 0 : _b2.id;
        if (id && deletedIds.has(id)) out.push({ kind: "paint", field, index });
      });
    }
    const effects = node.effects;
    if (Array.isArray(effects)) {
      effects.forEach((e, index) => {
        var _a2, _b2;
        const id = (_b2 = (_a2 = e.boundVariables) == null ? void 0 : _a2.color) == null ? void 0 : _b2.id;
        if (id && deletedIds.has(id)) out.push({ kind: "effect", index });
      });
    }
    const bv = (_a = node.boundVariables) != null ? _a : {};
    for (const [field, raw] of Object.entries(bv)) {
      if (UNBIND_SKIP_FIELDS.has(field)) continue;
      if (Array.isArray(raw)) {
        if (!raw.some((a) => {
          const id2 = aliasOf(a);
          return !!id2 && deletedIds.has(id2);
        })) continue;
        if (node.type === "TEXT" && RANGE_FIELDS.has(field)) {
          const segs = node.getStyledTextSegments(["boundVariables"]);
          for (const seg of segs) {
            const id2 = aliasOf((_b = seg.boundVariables) == null ? void 0 : _b[field]);
            if (id2 && deletedIds.has(id2)) out.push({ kind: "range", field, start: seg.start, end: seg.end });
          }
        }
        continue;
      }
      const id = aliasOf(raw);
      if (id && deletedIds.has(id)) out.push({ kind: "field", field });
    }
    return out;
  }
  async function unbindDeleted(roots, deletedIds) {
    var _a, _b;
    let unbound = 0;
    let failed = 0;
    const failReasons = {};
    const fail = (key, n) => {
      var _a2;
      failed += n;
      failReasons[key] = ((_a2 = failReasons[key]) != null ? _a2 : 0) + n;
    };
    const targets = [];
    walkVisibleDeep(roots, (n) => {
      const places = deletedBindings(n, deletedIds);
      if (places.length) targets.push({ node: n, places });
    });
    for (const { node, places } of targets) {
      const needsFont = node.type === "TEXT" && places.some((p) => p.kind === "range" || p.kind === "field" && p.field === "characters");
      if (needsFont) {
        try {
          const t2 = node;
          const fonts = t2.characters.length ? t2.getRangeAllFontNames(0, t2.characters.length) : [t2.fontName];
          for (const f of fonts) await figma.loadFontAsync(f);
        } catch (e) {
          const n = places.filter((p) => p.kind === "range" || p.kind === "field" && p.field === "characters").length;
          fail("font", n);
          places.splice(0, places.length, ...places.filter((p) => !(p.kind === "range" || p.kind === "field" && p.field === "characters")));
        }
      }
      for (const field of ["fills", "strokes"]) {
        const idx = places.filter((p) => p.kind === "paint" && p.field === field).map((p) => p.index);
        if (!idx.length) continue;
        try {
          const paints3 = ((_a = node[field]) != null ? _a : []).slice();
          for (const i of idx) paints3[i] = figma.variables.setBoundVariableForPaint(paints3[i], "color", null);
          node[field] = paints3;
          unbound += idx.length;
        } catch (e) {
          fail("error", idx.length);
        }
      }
      const effIdx = places.filter((p) => p.kind === "effect").map((p) => p.index);
      if (effIdx.length) {
        try {
          const effs = ((_b = node.effects) != null ? _b : []).slice();
          for (const i of effIdx) effs[i] = figma.variables.setBoundVariableForEffect(effs[i], "color", null);
          node.effects = effs;
          unbound += effIdx.length;
        } catch (e) {
          fail("error", effIdx.length);
        }
      }
      for (const p of places) {
        try {
          if (p.kind === "range") {
            node.setRangeBoundVariable(p.start, p.end, p.field, null);
            unbound++;
          } else if (p.kind === "field") {
            node.setBoundVariable(p.field, null);
            unbound++;
          }
        } catch (e) {
          fail("error", 1);
        }
      }
    }
    return { unbound, failed, failReasons };
  }
  function countDeleted(roots, deletedIds) {
    let count = 0;
    const nodeIds = [];
    walkVisibleDeep(roots, (n) => {
      const k = deletedBindings(n, deletedIds).length;
      if (!k) return;
      count += k;
      nodeIds.push(n.id);
    });
    return { count, nodeIds };
  }

  // src/lib/extract.ts
  var SKIP_HIDDEN = t("extract.skipHidden");
  var SKIP_INSTANCE = t("extract.skipInstance");
  var SKIP_GRADIENT = t("extract.skipGradient");
  var round = (n, p = 2) => Math.round(n * 10 ** p) / 10 ** p;
  var SKIP_FRACTION = t("extract.skipFraction");
  function onScale(acc2, v, step = 1) {
    const ok = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    if (!ok) acc2.skipped.add(SKIP_FRACTION);
    return ok;
  }
  function tokenOk(acc2, kind, raw) {
    if (tokenable(kind, raw)) return true;
    if (round(raw) > 0) acc2.skipped.add(SKIP_FRACTION);
    return false;
  }
  function keyOf(category, value, unit, alpha) {
    return `${category}|${value}|${unit != null ? unit : ""}|${alpha != null ? alpha : 1}`;
  }
  function colorToken(category, hex, alpha) {
    return alpha < 1 ? { name: `${colorTokenName(hex)}-a${alphaPct(alpha)}`, category, value: hex, alpha } : { name: colorTokenName(hex), category, value: hex };
  }
  var scopeKey = (allowed) => allowed.join("|");
  var isFree = (st) => st === "none";
  var fieldPlace = (acc2, node, field, places = 1) => ({ key: scopeKey(numAllowed(field)), free: isFree(nodeFieldState(node, field)) && !followsMain(acc2, node, field) ? places : 0 });
  var followsMain = (acc2, node, field, index) => !!acc2.curMain && sameAsMain(node, acc2.curMain, field, index);
  function add(acc2, token, source, nodeId, use, bg, place) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const k = keyOf(token.category, token.value, token.unit, token.alpha);
    let existing = acc2.map.get(k);
    if (existing) {
      if (!existing.sources.includes(source)) existing.sources.push(source);
      if (acc2.lastNode.get(k) !== nodeId) existing.count = ((_a = existing.count) != null ? _a : 1) + 1;
    } else {
      existing = __spreadProps(__spreadValues({}, token), { sources: [source], count: 1 });
      acc2.map.set(k, existing);
    }
    acc2.lastNode.set(k, nodeId);
    if (place) {
      const fb = (_b = existing.freeBy) != null ? _b : existing.freeBy = {};
      if (place.free > 0) fb[place.key] = ((_c = fb[place.key]) != null ? _c : 0) + place.free;
    }
    if (use) {
      const uses = (_d = existing.uses) != null ? _d : existing.uses = [];
      let u = uses.find((x) => x.name === use && x.bg === bg);
      if (u) u.count++;
      else uses.push(u = bg ? { name: use, count: 1, bg } : { name: use, count: 1 });
      if (place) u.free = ((_e = u.free) != null ? _e : 0) + Math.max(0, place.free);
      if (place && place.free > 0) {
        if (!((_f = u.keys) != null ? _f : u.keys = []).includes(place.key)) u.keys.push(place.key);
        const by = (_g = u.by) != null ? _g : u.by = {};
        by[place.key] = ((_h = by[place.key]) != null ? _h : 0) + place.free;
      }
    }
  }
  function backgroundOf(node) {
    var _a;
    let p = node.parent;
    while (p && p.type !== "PAGE" && p.type !== "DOCUMENT") {
      const fills = p.fills;
      if (Array.isArray(fills)) {
        const vis = fills.filter((f) => f.visible !== false && f.opacity !== 0);
        if (vis.length) {
          const top = vis[vis.length - 1];
          if (top.type === "SOLID" && ((_a = top.opacity) != null ? _a : 1) >= 1) return rgbToHex(top.color);
          return void 0;
        }
      }
      p = p.parent;
    }
    return void 0;
  }
  function collectPaints(acc2, node, paints3, source) {
    var _a, _b, _c, _d, _e;
    const nodeId = node.id;
    if (paints3 === figma.mixed && source === "fill" && node.type === "TEXT") {
      collectRangePaints(acc2, node);
      return;
    }
    if (paints3 === figma.mixed || !Array.isArray(paints3)) return;
    const key = scopeKey(source === "fill" ? fillScopesFor(node.type) : STROKE_SCOPES);
    const field = source === "fill" ? "fills" : "strokes";
    const styled = hasStyleId(node, source === "fill" ? "fillStyleId" : "strokeStyleId");
    for (let i = 0; i < paints3.length; i++) {
      const p = paints3[i];
      if (p.visible === false) continue;
      if (p.type !== "SOLID") {
        acc2.skipped.add(SKIP_GRADIENT);
        continue;
      }
      const alpha = roundAlpha(p.opacity);
      if (alpha === 0) continue;
      const hex = rgbToHex(p.color);
      const cu = colorUse(node.type, source === "fill" ? "fills" : "strokes", isInsideIconFrame(node));
      const bgHex = cu === "text" || cu === "icon" || cu === "border" ? backgroundOf(node) : void 0;
      const st = colorState(p, node, field, i, acc2.live);
      const fm = followsMain(acc2, node, field, i);
      const free = !styled && isFree(st) && !fm ? 1 : 0;
      if (!styled && !fm && st !== "deleted") acc2.brandCounts.set(hex, ((_a = acc2.brandCounts.get(hex)) != null ? _a : 0) + 1);
      if (!styled && !fm && st === "bound") {
        const id = soleAliasId(colorAliases(p, node, field, i), acc2.live);
        if (id) {
          const m = (_d = (_b = acc2.boundUses)[_c = `color/${cu}`]) != null ? _d : _b[_c] = {};
          m[id] = ((_e = m[id]) != null ? _e : 0) + 1;
        }
      }
      add(acc2, colorToken("color", hex, alpha), source, nodeId, `color/${cu}`, bgHex ? bgKindOf(bgHex) : void 0, { key, free });
    }
  }
  function collectRangePaints(acc2, node) {
    var _a, _b, _c, _d, _e, _f;
    const key = scopeKey(fillScopesFor(node.type));
    let cu;
    let bgHex = null;
    for (const sg of fillSegments(node)) {
      if (!Array.isArray(sg.fills)) continue;
      const styled = !!sg.fillStyleId;
      for (const p of sg.fills) {
        if (p.visible === false) continue;
        if (p.type !== "SOLID") {
          acc2.skipped.add(SKIP_GRADIENT);
          continue;
        }
        const alpha = roundAlpha(p.opacity);
        if (alpha === 0) continue;
        const hex = rgbToHex(p.color);
        cu != null ? cu : cu = colorUse(node.type, "fills", isInsideIconFrame(node));
        if (bgHex === null) bgHex = cu === "text" || cu === "icon" || cu === "border" ? backgroundOf(node) : void 0;
        const st = paintState(p, acc2.live);
        const free = !styled && isFree(st) ? 1 : 0;
        if (!styled && st !== "deleted") acc2.brandCounts.set(hex, ((_a = acc2.brandCounts.get(hex)) != null ? _a : 0) + 1);
        if (!styled && st === "bound") {
          const id = soleAliasId([(_b = p.boundVariables) == null ? void 0 : _b.color], acc2.live);
          if (id) {
            const m = (_e = (_c = acc2.boundUses)[_d = `color/${cu}`]) != null ? _e : _c[_d] = {};
            m[id] = ((_f = m[id]) != null ? _f : 0) + 1;
          }
        }
        add(acc2, colorToken("color", hex, alpha), "fill", node.id, `color/${cu}`, bgHex ? bgKindOf(bgHex) : void 0, { key, free });
      }
    }
  }
  function collectText(acc2, node) {
    var _a;
    const open = node.fontName !== figma.mixed && node.characters.length > 0 && !hasStyleId(node, "textStyleId") && !((_a = acc2.textStyleNode) == null ? void 0 : _a.call(acc2, node));
    const place = (field) => ({
      key: field === "fontFamily" ? "FONT_FAMILY" : FIELD_SCOPE[field],
      free: open && isFree(textFieldState(node, field)) ? 1 : 0
    });
    if (node.fontSize !== figma.mixed) {
      const v = round(node.fontSize);
      if (onScale(acc2, v)) add(acc2, { name: numberTokenName("font-size", v), category: "fontSize", value: v }, "fontSize", node.id, void 0, void 0, place("fontSize"));
    }
    if (node.fontName !== figma.mixed) {
      const fam = node.fontName.family;
      add(acc2, { name: `font-family/${fam}`, category: "fontFamily", value: fam }, "fontFamily", node.id, void 0, void 0, place("fontFamily"));
    }
    const fw = node.fontWeight;
    if (typeof fw === "number" && fw > 0) {
      const v = round(fw);
      if (onScale(acc2, v)) add(acc2, { name: numberTokenName("font-weight", v), category: "fontWeight", value: v }, "fontWeight", node.id);
    }
    if (node.lineHeight !== figma.mixed && node.lineHeight.unit === "PIXELS") {
      const v = round(node.lineHeight.value);
      const unit = "px";
      if (v > 0 && onScale(acc2, v)) add(acc2, { name: numberTokenName("line-height", v), category: "lineHeight", value: v, unit }, "lineHeight", node.id, void 0, void 0, place("lineHeight"));
    }
    if (node.letterSpacing !== figma.mixed && node.letterSpacing.unit === "PIXELS") {
      const v = round(node.letterSpacing.value);
      const unit = "px";
      if (v !== 0 && onScale(acc2, v)) add(acc2, { name: numberTokenName("letter-spacing", v), category: "letterSpacing", value: v, unit }, "letterSpacing", node.id, void 0, void 0, place("letterSpacing"));
    }
  }
  function gapSkip(node, field) {
    const n = node;
    if (field === "itemSpacing") return n.primaryAxisAlignItems === "SPACE_BETWEEN" ? "space-between" : null;
    if (field === "counterAxisSpacing") {
      if (n.layoutWrap !== "WRAP") return "no-wrap";
      return n.counterAxisAlignContent === "SPACE_BETWEEN" ? "space-between" : null;
    }
    return null;
  }
  function collectSpacing(acc2, node) {
    if (node.layoutMode === "NONE") return;
    const pad = { left: node.paddingLeft, right: node.paddingRight, top: node.paddingTop, bottom: node.paddingBottom };
    const gaps = ["paddingLeft", "paddingRight", "paddingTop", "paddingBottom"].map((f) => [
      node[f],
      composeName("spacing", paddingProp(f, pad)),
      f
    ]);
    if (node.layoutMode === "GRID") {
      gaps.push([node.gridRowGap, simpleNumericName("gridRowGap"), "gridRowGap"], [node.gridColumnGap, simpleNumericName("gridColumnGap"), "gridColumnGap"]);
    } else {
      if (!gapSkip(node, "itemSpacing")) gaps.push([node.itemSpacing, simpleNumericName("itemSpacing"), "itemSpacing"]);
      if (typeof node.counterAxisSpacing === "number" && !gapSkip(node, "counterAxisSpacing")) gaps.push([node.counterAxisSpacing, simpleNumericName("counterAxisSpacing"), "counterAxisSpacing"]);
    }
    for (const [g, use, field] of gaps) {
      if (typeof g === "number" && tokenOk(acc2, "gap", g)) {
        const v = round(g);
        add(acc2, { name: numberTokenName("spacing", v), category: "gap", value: v }, "gap", node.id, use, void 0, fieldPlace(acc2, node, field));
      }
    }
  }
  function iconVectorCount(children, visible = true) {
    let vectors = 0;
    for (const c of children) {
      if (hasImageFill(c)) return -1;
      const shown = visible && c.visible !== false;
      if (VECTOR_TYPES.has(c.type)) {
        if (shown) vectors++;
        continue;
      }
      if (c.type === "ELLIPSE" || c.type === "RECTANGLE") continue;
      if (c.type === "GROUP" || c.type === "FRAME" || c.type === "INSTANCE") {
        const n = iconVectorCount("children" in c ? c.children : [], shown);
        if (n < 0) return -1;
        vectors += n;
        continue;
      }
      return -1;
    }
    return vectors;
  }
  function isSmallSquare(node) {
    if (node.type !== "FRAME" && node.type !== "COMPONENT" && node.type !== "INSTANCE") return false;
    const w = round(node.width);
    return w > 0 && w === round(node.height) && w <= 64;
  }
  function isIconSelf(node) {
    return !hasImageFill(node) && iconVectorCount("children" in node ? node.children : []) > 0;
  }
  function isAvatarSelf(node) {
    const w = round(node.width);
    const r = node.cornerRadius;
    let radii = [];
    if (r === figma.mixed) {
      for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]) {
        const cv = node[corner];
        radii.push(typeof cv === "number" ? cv : 0);
      }
    } else if (typeof r === "number") radii = [r];
    if (radii.length > 0 && radii.every((cv) => round(cv) >= w / 2)) {
      const imageWithin = (n, depth) => {
        if (hasImageFill(n)) return true;
        if (depth >= 2 || !("children" in n)) return false;
        return n.children.some((c) => c.visible !== false && imageWithin(c, depth + 1));
      };
      if (imageWithin(node, 0)) return true;
    }
    const children = "children" in node ? node.children : [];
    return children.some(
      (c) => c.visible !== false && c.type === "ELLIPSE" && hasImageFill(c) && Math.abs(c.width - node.width) <= 0.5 && Math.abs(c.height - node.height) <= 0.5
    );
  }
  function hasIconAncestor(node) {
    for (let p = node.parent; p && p.type !== "PAGE" && p.type !== "DOCUMENT"; p = p.parent) {
      if (isSmallSquare(p) && isIconSelf(p)) return true;
    }
    return false;
  }
  function isIconOrAvatar(node) {
    if (!isSmallSquare(node)) return false;
    if (!isIconSelf(node) && !isAvatarSelf(node)) return false;
    return !hasIconAncestor(node);
  }
  function inAutoLayoutFlow(node) {
    if ("layoutPositioning" in node && node.layoutPositioning === "ABSOLUTE") return false;
    const parent = node.parent;
    return node.layoutMode !== "NONE" || parent != null && "layoutMode" in parent && parent.layoutMode !== "NONE";
  }
  function iconOrAvatarKind(node) {
    if (!isIconOrAvatar(node)) return null;
    return isIconSelf(node) ? "icon" : "avatar";
  }
  function isInsideIconFrame(node) {
    for (let p = node.parent; p && p.type !== "PAGE" && p.type !== "DOCUMENT"; p = p.parent) {
      if (isSmallSquare(p) && isIconSelf(p)) return true;
    }
    return false;
  }
  function collectSize(acc2, node) {
    if (!isIconOrAvatar(node)) return;
    if (!inAutoLayoutFlow(node)) return;
    const locked = aspectLocked(node);
    let lockedTaken = false;
    const addSize = (v, field) => {
      const rv = round(v);
      if (!tokenable("size", v)) return;
      let place;
      if (!locked) place = fieldPlace(acc2, node, field);
      else {
        place = { key: scopeKey(numAllowed(field)), free: !lockedTaken && isFree(lockedSizeState(node).state) && !followsMain(acc2, node, field) ? 1 : 0 };
        lockedTaken = true;
      }
      add(acc2, { name: numberTokenName("size", rv), category: "size", value: rv }, "size", node.id, `size/${isIconSelf(node) ? "icon" : "avatar"}`, void 0, place);
    };
    if (node.layoutSizingHorizontal === "FIXED") addSize(node.width, "width");
    if (node.layoutSizingVertical === "FIXED") addSize(node.height, "height");
  }
  function collectRadius(acc2, node) {
    if (!("topLeftRadius" in node)) return;
    const r = node.cornerRadius;
    const corners = ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"];
    if (r !== figma.mixed && typeof r !== "number") return;
    const values = corners.map((c) => r !== figma.mixed ? r : Number(node[c]) || 0);
    const { width, height } = node;
    const named = pillCorners(values, width, height, acc2.radiusKeys);
    const list = r === figma.mixed ? corners.map((c, i) => [c, named[i]]) : [[corners[0], named[0]]];
    for (const [c, rv] of list) {
      if (tokenOk(acc2, "radius", rv)) {
        const v = round(rv);
        const place = r === figma.mixed ? fieldPlace(acc2, node, c) : { key: scopeKey(numAllowed(c)), free: corners.filter((cc) => isFree(nodeFieldState(node, cc)) && !followsMain(acc2, node, cc)).length };
        add(acc2, { name: numberTokenName("radius", v), category: "radius", value: v }, "radius", node.id, radiusName(c, named), void 0, place);
      }
    }
  }
  function collectStroke(acc2, node) {
    if (!("strokes" in node) || !("strokeWeight" in node)) return;
    const strokes = node.strokes;
    if (strokes === figma.mixed || !Array.isArray(strokes) || !strokes.some((p) => p.visible !== false)) return;
    const w = node.strokeWeight;
    const sides = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
    const sideValues = sides.map((sd) => Number(node[sd]) || 0);
    const widths = [];
    if (w === figma.mixed) sides.forEach((sd, i) => widths.push([sd, sideValues[i]]));
    else if (typeof w === "number") widths.push(["strokeWeight", w]);
    for (const [field, wv] of widths) {
      if (tokenOk(acc2, "stroke", wv)) {
        const v = round(wv);
        add(acc2, { name: numberTokenName("stroke-width", v), category: "strokeWidth", value: v }, "strokeWidth", node.id, strokeName(field, sideValues), void 0, fieldPlace(acc2, node, field));
      }
    }
  }
  function collectOpacity(acc2, node) {
    if (!("opacity" in node)) return;
    const o = node.opacity;
    if (typeof o !== "number" || o >= 1 || o <= 0) return;
    const v = opacityPct(o);
    add(acc2, { name: numberTokenName("opacity", v), category: "opacity", value: v }, "opacity", node.id, simpleNumericName("opacity"), void 0, fieldPlace(acc2, node, "opacity"));
  }
  function collectEffects(acc2, node) {
    var _a;
    if (!("effects" in node)) return;
    const effects = node.effects;
    const styled = hasStyleId(node, "effectStyleId");
    for (let i = 0; i < effects.length; i++) {
      const e = effects[i];
      if (e.visible === false) continue;
      if (e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW") {
        const alpha = roundAlpha(e.color.a);
        if (alpha === 0) continue;
        const hex = rgbToHex(e.color);
        const free = !styled && isFree(colorState(e, node, "effects", i)) && !followsMain(acc2, node, "effects", i) ? 1 : 0;
        add(acc2, colorToken("effectColor", hex, alpha), "effectColor", node.id, "color/shadow", void 0, { key: scopeKey(EFFECT_SCOPES), free });
        for (const [g, val] of [
          ["shadow-blur", e.radius],
          ["shadow-spread", (_a = e.spread) != null ? _a : 0],
          ["shadow-x", e.offset.x],
          ["shadow-y", e.offset.y]
        ]) {
          const v = round(val);
          if (onScale(acc2, v)) add(acc2, { name: numberTokenName(g, v), category: "effectFloat", value: v }, "effectFloat", node.id);
        }
      } else if (e.type === "LAYER_BLUR" || e.type === "BACKGROUND_BLUR") {
        const v = round(e.radius);
        if (onScale(acc2, v)) add(acc2, { name: numberTokenName("blur", v), category: "effectFloat", value: v }, "effectFloat", node.id);
      }
    }
  }
  function walk2(acc2, node) {
    var _a, _b;
    if (node.visible === false) {
      acc2.skipped.add(SKIP_HIDDEN);
      return;
    }
    acc2.curMain = node.type === "INSTANCE" ? (_a = acc2.mainOf) == null ? void 0 : _a.get(node.id) : void 0;
    if ("fills" in node) collectPaints(acc2, node, node.fills, "fill");
    if ("strokes" in node) collectPaints(acc2, node, node.strokes, "stroke");
    if (node.type === "TEXT") collectText(acc2, node);
    if (node.type === "FRAME" || node.type === "COMPONENT" || node.type === "INSTANCE") {
      collectSpacing(acc2, node);
    }
    collectSize(acc2, node);
    collectRadius(acc2, node);
    collectStroke(acc2, node);
    collectOpacity(acc2, node);
    collectEffects(acc2, node);
    if (node.type === "INSTANCE") {
      if ("children" in node && node.children.length && !((_b = acc2.covered) == null ? void 0 : _b.has(node.id))) acc2.skipped.add(SKIP_INSTANCE);
      return;
    }
    if ("children" in node) for (const child of node.children) walk2(acc2, child);
  }
  function isEffectivelyVisible2(node) {
    let p = node;
    while (p) {
      if ("visible" in p && p.visible === false) return false;
      p = p.parent;
    }
    return true;
  }
  function extractFromSelection(selection2, coveredInstances, opts = {}) {
    const acc2 = { map: /* @__PURE__ */ new Map(), warnings: /* @__PURE__ */ new Set(), lastNode: /* @__PURE__ */ new Map(), skipped: /* @__PURE__ */ new Set(), covered: coveredInstances, radiusKeys: opts.userRadiusKeys, mainOf: opts.mainOf, textStyleNode: opts.textStyleNode, live: opts.liveVarIds, brandCounts: /* @__PURE__ */ new Map(), boundUses: {} };
    for (const node of selection2) {
      if (!isEffectivelyVisible2(node)) {
        acc2.skipped.add(SKIP_HIDDEN);
        continue;
      }
      walk2(acc2, node);
    }
    const tokens = [...acc2.map.values()].sort((a, b) => a.name.localeCompare(b.name));
    const warnings = tokens.length ? [...acc2.warnings] : [...acc2.warnings, ...acc2.skipped];
    const brandPick = brandPickOf(acc2.brandCounts);
    return __spreadValues({ tokens, warnings, boundUses: acc2.boundUses }, brandPick ? { brandPick } : {});
  }

  // src/lib/selectNodes.ts
  function dropAncestors(nodes, idOf, parentOf) {
    const ids = new Set(nodes.map(idOf));
    const ancestors2 = /* @__PURE__ */ new Set();
    for (const n of nodes) {
      for (let p = parentOf(n); p; p = parentOf(p)) {
        const id = idOf(p);
        if (ids.has(id)) ancestors2.add(id);
      }
    }
    return ancestors2.size ? nodes.filter((n) => !ancestors2.has(idOf(n))) : nodes.slice();
  }

  // src/lib/createMissing.ts
  function nameCreateCandidates(cands) {
    const colors = cands.filter((c) => c.create && c.resolvedType === "COLOR" && typeof c.create.value === "string");
    if (!colors.length) return;
    const opaqueFirst = [...colors.filter((c) => c.create.alpha == null), ...colors.filter((c) => c.create.alpha != null)];
    const hexOf = (c) => c.create.value.toLowerCase();
    const uniq = [...new Set(opaqueFirst.map(hexOf))];
    const opaqueCount = new Set(colors.filter((c) => c.create.alpha == null).map(hexOf)).size;
    const names = nameColorsByHue(uniq, opaqueCount);
    const nameOf = new Map(uniq.map((h, i) => [h, names[i]]));
    for (const c of colors) {
      const base = nameOf.get(hexOf(c));
      const a = c.create.alpha;
      if (base) c.variableName = a != null && a < 1 ? `${base}-a${alphaPct(a)}` : base;
    }
  }
  var NUM_CATEGORY = { gap: "gap", radius: "radius", size: "size", stroke: "strokeWidth", opacity: "opacity" };
  function createDraftTokens(items) {
    var _a, _b, _c, _d, _e;
    const byName3 = /* @__PURE__ */ new Map();
    for (const it of items) {
      const arr = byName3.get(it.variableName);
      if (arr) arr.push(it);
      else byName3.set(it.variableName, [it]);
    }
    const out = [];
    for (const [name, list] of byName3) {
      const first = list[0].create;
      const color = typeof first.value === "string";
      const sources = [...new Set(list.map((it) => it.create.source))];
      const category = color ? sources.every((s) => s === "effectColor") ? "effectColor" : "color" : (_a = NUM_CATEGORY[first.kind]) != null ? _a : "gap";
      const freeBy = {};
      const uses = /* @__PURE__ */ new Map();
      for (const { create: c } of list) {
        freeBy[c.by] = ((_b = freeBy[c.by]) != null ? _b : 0) + 1;
        const useName = color ? `color/${c.usage}` : c.usage;
        const k = `${useName}\0${(_c = c.bg) != null ? _c : ""}`;
        let u = uses.get(k);
        if (!u) uses.set(k, u = __spreadValues({ name: useName, count: 0, free: 0, keys: [], by: {} }, c.bg ? { bg: c.bg } : {}));
        u.count++;
        u.free = ((_d = u.free) != null ? _d : 0) + 1;
        if (!u.keys.includes(c.by)) u.keys.push(c.by);
        u.by[c.by] = ((_e = u.by[c.by]) != null ? _e : 0) + 1;
      }
      out.push(__spreadProps(__spreadValues({
        name,
        category,
        sources,
        value: first.value
      }, first.alpha != null && first.alpha < 1 ? { alpha: first.alpha } : {}), {
        count: list.length,
        uses: [...uses.values()],
        freeBy
      }));
    }
    return out;
  }

  // src/lib/errors.ts
  function explainError(raw) {
    const s = (raw || "").toLowerCase();
    if (/loadfontasync|unloaded font|has not been loaded|font[^.]*could not be loaded|failed to load font/.test(s))
      return { message: t("err.font"), action: t("err.fontAction"), retryable: true };
    if (/invalid scope|scope/.test(s))
      return { message: t("err.scope"), action: t("err.scopeAction"), retryable: true };
    if (/incompatible|property value/.test(s))
      return { message: t("err.prop"), action: t("err.propAction"), retryable: false };
    if (/read[- ]?only|permission|not allowed|cannot edit/.test(s))
      return { message: t("err.readonly"), action: t("err.readonlyAction"), retryable: false };
    if (/network|fetch|timeout|offline/.test(s))
      return { message: t("err.network"), action: t("err.networkAction"), retryable: true };
    if (/storage|quota|exceeded/.test(s))
      return { message: t("err.storage"), action: t("err.storageAction"), retryable: true };
    return { message: raw || t("err.unknown"), action: t("err.unknownAction"), retryable: true };
  }

  // src/lib/exporters.ts
  var TS_FIELDS = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing"];
  var WEIGHT_NAMES = {
    thin: 100,
    hairline: 100,
    extralight: 200,
    ultralight: 200,
    light: 300,
    regular: 400,
    normal: 400,
    medium: 500,
    semibold: 600,
    demibold: 600,
    bold: 700,
    extrabold: 800,
    ultrabold: 800,
    black: 900,
    heavy: 900
  };
  function splitWeightStyle(value) {
    var _a;
    if (typeof value === "number") return { weight: value, italic: false };
    const s = String(value);
    const italic = /italic|oblique/i.test(s);
    const cleaned = s.replace(/italic|oblique/gi, "").replace(/[\s_-]/g, "").toLowerCase();
    const weight = (_a = WEIGHT_NAMES[cleaned]) != null ? _a : Number(cleaned) || 400;
    return { weight, italic };
  }
  function readWeightStyle(style) {
    const italic = /italic|oblique/i.test(style);
    const cleaned = style.replace(/italic|oblique/gi, "").replace(/[\s_-]/g, "").toLowerCase();
    if (!cleaned) return italic ? { weight: 400, italic } : null;
    if (WEIGHT_NAMES[cleaned] != null) return { weight: WEIGHT_NAMES[cleaned], italic };
    return /^\d+$/.test(cleaned) ? { weight: Number(cleaned), italic } : null;
  }
  var num3 = (n) => Number(n.toFixed(3));
  var opacity01 = (v) => num3(Number(v) / 100);
  function dimension(token, opts) {
    const n = Number(token.value);
    if (token.kind === "fontSize" && opts.fontSizeUnit === "rem") {
      const r = n / opts.base;
      return `${Number(r.toFixed(4))}rem`;
    }
    return `${num3(n)}px`;
  }
  function cssLiteral(token, opts) {
    var _a;
    switch (token.kind) {
      case "color":
        return String(token.value);
      case "fontFamily":
        return String(token.value);
      case "opacity":
        return String(opacity01(token.value));
      case "lineHeight":
      case "letterSpacing":
        return (_a = token.description) != null ? _a : `${num3(Number(token.value))}px`;
      case "fontWeight":
        return String(num3(splitWeightStyle(token.value).weight));
      case "fontSize":
      case "spacing":
      case "radius":
      case "size":
      case "strokeWidth":
      case "effectFloat":
        return dimension(token, opts);
      default:
        return typeof token.value === "number" ? String(num3(token.value)) : String(token.value);
    }
  }
  function cssKebab(input) {
    return input.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/[\s/]+/g, "-").replace(/_/g, (_m, i, s) => /\d/.test(s[i - 1] || "") && /\d/.test(s[i + 1] || "") ? "_" : "-").replace(/[\x00-\x2c\x2e\x2f\x3a-\x40\x5b-\x5e\x60\x7b-\x7f]+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
  }
  var cssVar = (name) => `--${cssKebab(name)}`;
  var varCss = (names, name) => {
    var _a;
    return (_a = names.vars.get(name)) != null ? _a : cssVar(name);
  };
  var STYLE_LINES = ["-font-family", "-font-size", "-font-weight", "-font-style", "-line-height", "-letter-spacing"];
  function cssNamesOf(tokens, sortedStyles) {
    const names = { vars: /* @__PURE__ */ new Map(), styles: [] };
    const units = [];
    for (const tier of ["Global", "Semantic"]) {
      const mine = tokens.filter((t2) => t2.collection === tier);
      for (const g of CSS_GROUP_ORDER) {
        for (const t2 of mine.filter((x) => {
          var _a;
          return ((_a = CSS_GROUP_OF[x.kind]) != null ? _a : "Other") === g;
        }).sort(byName2)) {
          units.push({ base: cssVar(t2.name), tails: t2.kind === "fontWeight" ? ["", "-style"] : [""], set: (b) => names.vars.set(t2.name, b) });
        }
      }
    }
    sortedStyles.forEach((st, i) => {
      units.push({ base: cssVar(`${TYPO_PREFIX}/${st.name}`), tails: STYLE_LINES, set: (b) => {
        names.styles[i] = b;
      } });
    });
    const natural = /* @__PURE__ */ new Set();
    for (const u of units) for (const tl of u.tails) natural.add(u.base + tl);
    const taken = /* @__PURE__ */ new Set();
    for (const u of units) {
      let base = u.base;
      if (u.tails.some((tl) => taken.has(base + tl))) {
        for (let n = 2; ; n++) {
          const b = `${u.base}-${n}`;
          if (u.tails.every((tl) => !taken.has(b + tl) && !natural.has(b + tl))) {
            base = b;
            break;
          }
        }
      }
      for (const tl of u.tails) taken.add(base + tl);
      u.set(base);
    }
    return names;
  }
  function tokenCssLines(t2, opts, names) {
    const me = varCss(names, t2.name);
    if (t2.aliasOf) return [`  ${me}: var(${varCss(names, t2.aliasOf)});`];
    const out = [`  ${me}: ${cssLiteral(t2, opts)};`];
    if (t2.kind === "fontWeight" && splitWeightStyle(t2.value).italic) {
      out.push(`  ${me}-style: italic;`);
    }
    return out;
  }
  var CSS_RULE = "=".repeat(74);
  var cssBlockHead = (title) => [`/* ${CSS_RULE}`, `   ${title}`, `   ${CSS_RULE} */`];
  var CSS_HEAD = {
    Global: "GLOBAL (Primitive) \u2014 raw values. Do not use directly in components.",
    Semantic: "SEMANTIC \u2014 UI roles mapped to Global. Use these in components.",
    textStyles: "TEXT STYLES"
  };
  var CSS_GROUP_ORDER = ["Color", "Typography", "Spacing", "Radius", "Size", "Stroke", "Opacity", "Other"];
  var CSS_GROUP_OF = {
    color: "Color",
    fontSize: "Typography",
    lineHeight: "Typography",
    letterSpacing: "Typography",
    fontFamily: "Typography",
    fontWeight: "Typography",
    spacing: "Spacing",
    radius: "Radius",
    size: "Size",
    strokeWidth: "Stroke",
    opacity: "Opacity",
    effectFloat: "Other",
    other: "Other"
  };
  var isDigit = (c) => c >= 48 && c <= 57;
  function compareNameNum(a, b) {
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      const ca = a.charCodeAt(i);
      const cb = b.charCodeAt(j);
      if (isDigit(ca) && isDigit(cb)) {
        let ie = i;
        while (ie < a.length && isDigit(a.charCodeAt(ie))) ie++;
        let je = j;
        while (je < b.length && isDigit(b.charCodeAt(je))) je++;
        let is = i;
        while (is < ie - 1 && a.charCodeAt(is) === 48) is++;
        let js = j;
        while (js < je - 1 && b.charCodeAt(js) === 48) js++;
        const na = a.slice(is, ie);
        const nb = b.slice(js, je);
        if (na.length !== nb.length) return na.length - nb.length;
        if (na !== nb) return na < nb ? -1 : 1;
        i = ie;
        j = je;
        continue;
      }
      if (ca !== cb) return ca - cb;
      i++;
      j++;
    }
    if (i < a.length) return 1;
    if (j < b.length) return -1;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  var byName2 = (a, b) => compareNameNum(a.name, b.name);
  function groupBody(mine, opts, names) {
    const body = [];
    for (const g of CSS_GROUP_ORDER) {
      const inGroup = mine.filter((t2) => {
        var _a;
        return ((_a = CSS_GROUP_OF[t2.kind]) != null ? _a : "Other") === g;
      }).sort(byName2);
      if (!inGroup.length) continue;
      if (body.length) body.push("");
      body.push(`  /* ${g} */`);
      for (const t2 of inGroup) body.push(...tokenCssLines(t2, opts, names));
    }
    return body;
  }
  function tierBlock(tokens, tier, opts, names) {
    const mine = tokens.filter((t2) => t2.collection === tier);
    if (!mine.length) return null;
    return [...cssBlockHead(CSS_HEAD[tier]), ":root {", ...groupBody(mine, opts, names), "}"];
  }
  var TIER_UPPER = { Global: "GLOBAL", Semantic: "SEMANTIC" };
  function modeChanged(base, mode, tier, sig) {
    const byId = new Map(mode.tokens.filter((t2) => t2.id !== void 0).map((t2) => [t2.id, t2]));
    const changed = [];
    for (const b of base) {
      if (b.collection !== tier || b.id === void 0) continue;
      const m = byId.get(b.id);
      if (!m) continue;
      if (sig(m) !== sig(b)) changed.push(m);
    }
    return changed;
  }
  var cssAttr = (v) => v.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  function modeBlock(base, mode, tier, opts, names) {
    const changed = modeChanged(base, mode, tier, (t2) => tokenCssLines(t2, opts, names).join("\n"));
    if (!changed.length) return null;
    const title = `${TIER_UPPER[tier]} \u2014 ${mode.titles[tier].replace(/\*\//g, "*\\/")} mode (only values that differ)`;
    return [...cssBlockHead(title), `[data-theme="${cssAttr(mode.key)}"] {`, ...groupBody(changed, opts, names), "}"];
  }
  function toCss(tokens, opts, textStyles, modes) {
    const blocks = [];
    const sorted = [...textStyles].sort(byName2);
    const names = cssNamesOf(tokens, sorted);
    for (const tier of ["Global", "Semantic"]) {
      const b = tierBlock(tokens, tier, opts, names);
      if (!b) continue;
      blocks.push(b);
      for (const m of modes) {
        const mb = modeBlock(tokens, m, tier, opts, names);
        if (mb) blocks.push(mb);
      }
    }
    if (sorted.length) {
      blocks.push([...cssBlockHead(CSS_HEAD.textStyles), ":root {", ...textStylesToCss(sorted, opts, names, tokens), "}"]);
    }
    if (!blocks.length) return ":root {\n}";
    return blocks.map((b) => b.join("\n")).join("\n\n");
  }
  var W3C_TYPE = {
    color: "color",
    fontSize: "dimension",
    spacing: "dimension",
    radius: "dimension",
    size: "dimension",
    strokeWidth: "dimension",
    effectFloat: "dimension",
    fontFamily: "fontFamily",
    fontWeight: "fontWeight",
    opacity: "number",
    lineHeight: "lineHeight",
    // 비표준(DTCG 미정의) — 단위 보존 위해 문자열 값
    letterSpacing: "letterSpacing"
    // 비표준
  };
  var segsOf = (name) => name.split("/").filter(Boolean);
  function rootedNames(names) {
    const all = /* @__PURE__ */ new Set();
    const prefixes = /* @__PURE__ */ new Set();
    for (const n of names) {
      const segs = segsOf(n);
      all.add(segs.join("/"));
      for (let i = 1; i < segs.length; i++) prefixes.add(segs.slice(0, i).join("/"));
    }
    return new Set([...all].filter((n) => prefixes.has(n)));
  }
  var w3cPath = (name, rooted) => {
    const segs = segsOf(name);
    return rooted.has(segs.join("/")) ? [...segs, "$root"] : segs;
  };
  var w3cRef = (name, rooted) => `{${w3cPath(name, rooted).join(".")}}`;
  function w3cValue(token, opts, rooted) {
    var _a, _b;
    if (token.aliasOf) return w3cRef(token.aliasOf, rooted);
    switch (token.kind) {
      case "color":
      case "fontFamily":
        return String(token.value);
      case "lineHeight":
      case "letterSpacing":
        return (_a = token.description) != null ? _a : `${num3(Number(token.value))}px`;
      case "opacity":
        return opacity01(token.value);
      case "fontWeight":
        return num3(splitWeightStyle(token.value).weight);
      case "fontSize":
      case "spacing":
      case "radius":
      case "size":
      case "strokeWidth":
      case "effectFloat":
        return dimension(token, opts);
      default:
        return typeof token.value === "number" ? num3(token.value) : (_b = token.value) != null ? _b : "";
    }
  }
  function w3cLeaves(t2, opts, rooted) {
    const leaf = { $value: w3cValue(t2, opts, rooted) };
    const ty = W3C_TYPE[t2.kind];
    if (ty) leaf.$type = ty;
    const italic = !t2.aliasOf && t2.kind === "fontWeight" && splitWeightStyle(t2.value).italic;
    return italic ? { leaf, style: { $type: "fontStyle", $value: "italic" } } : { leaf };
  }
  function w3cPut(root, name, rooted, leaf, sibling) {
    const segs = segsOf(name);
    const path = w3cPath(name, rooted);
    let node = root;
    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i];
      const cur = node[key];
      if (!cur) node[key] = {};
      else if ("$value" in cur) node[key] = { $root: cur };
      node = node[key];
    }
    node[path[path.length - 1]] = leaf;
    if (sibling) {
      let parent = root;
      for (let i = 0; i < segs.length - 1; i++) parent = parent[segs[i]];
      parent[`${segs[segs.length - 1]}-style`] = sibling;
    }
  }
  function w3cTree(tokens, opts, rooted) {
    const root = {};
    for (const t2 of tokens) {
      const { leaf, style } = w3cLeaves(t2, opts, rooted);
      w3cPut(root, t2.name, rooted, leaf, style);
    }
    return root;
  }
  function toW3C(tokens, opts, textStyles, modes) {
    const root = {};
    const order = [];
    const put = (name, node) => {
      if (!Object.keys(node).length) return;
      root[name] = node;
      order.push(name);
    };
    const rooted = rootedNames([
      ...tokens.map((t2) => t2.name),
      ...modes.flatMap((m) => m.tokens.map((t2) => t2.name)),
      ...textStyles.map((st) => `${TYPO_PREFIX}/${st.name}`)
    ]);
    const TIERS = [["Global", "global"], ["Semantic", "semantic"]];
    for (const [tier, set] of TIERS) put(set, w3cTree(tokens.filter((t2) => t2.collection === tier), opts, rooted));
    const typo = {};
    textStylesToW3C([...textStyles].sort(byName2), opts, typo, tokens, rooted);
    put("typography", typo);
    const sig = (t2) => JSON.stringify(w3cLeaves(t2, opts, rooted));
    for (const m of modes) {
      for (const [tier, set] of TIERS) put(`${set}-${m.key}`, w3cTree(modeChanged(tokens, m, tier, sig), opts, rooted));
    }
    if (order.length) root.$metadata = { tokenSetOrder: order };
    return JSON.stringify(root, null, 2);
  }
  function dedupeByName(tokens) {
    const seen = /* @__PURE__ */ new Map();
    for (const t2 of tokens) {
      const prev = seen.get(t2.name);
      if (!prev || prev.collection === "Semantic" && t2.collection === "Global") seen.set(t2.name, t2);
    }
    return [...seen.values()];
  }
  var ALIAS_READ_LIMIT = 12;
  function resolveExportTokens(vars) {
    return resolveWith(vars, (v) => v);
  }
  function exportModeKey(name) {
    return name.trim().toLowerCase().replace(/\s+/g, "-");
  }
  function resolveExportModes(vars, cols) {
    var _a;
    const modeOfKey = /* @__PURE__ */ new Map();
    const keys = [];
    const titles = /* @__PURE__ */ new Map();
    for (const c of cols) {
      const def = c.modes.find((m) => m.modeId === c.defaultModeId);
      const defKey = def ? exportModeKey(def.name) : "";
      const mine = /* @__PURE__ */ new Map();
      for (const m of c.modes) {
        if (m.modeId === c.defaultModeId) continue;
        const k = exportModeKey(m.name);
        if (!k || k === defKey || mine.has(k)) continue;
        mine.set(k, m.modeId);
        if (!keys.includes(k)) keys.push(k);
        const ti = (_a = titles.get(k)) != null ? _a : {};
        if (ti.any === void 0) ti.any = m.name;
        if (c.tier === 1 && ti.Global === void 0) ti.Global = m.name;
        if (c.tier === 2 && ti.Semantic === void 0) ti.Semantic = m.name;
        titles.set(k, ti);
      }
      modeOfKey.set(c.id, mine);
    }
    keys.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    return keys.map((k) => {
      var _a2, _b, _c, _d, _e;
      const ti = (_a2 = titles.get(k)) != null ? _a2 : {};
      const tokens = resolveWith(vars, (v) => {
        var _a3, _b2;
        const mid = v.collectionId !== void 0 ? (_a3 = modeOfKey.get(v.collectionId)) == null ? void 0 : _a3.get(k) : void 0;
        const mv = mid !== void 0 ? (_b2 = v.modeValues) == null ? void 0 : _b2[mid] : void 0;
        return mv ? __spreadProps(__spreadValues({}, v), { alias: mv.alias, value: mv.value }) : v;
      });
      return { key: k, titles: { Global: (_c = (_b = ti.Global) != null ? _b : ti.any) != null ? _c : k, Semantic: (_e = (_d = ti.Semantic) != null ? _d : ti.any) != null ? _e : k }, tokens };
    });
  }
  function resolveWith(vars, read) {
    const byId = new Map(vars.map((v) => [v.id, v]));
    const ok = passing(vars, byId);
    const winner = winnersOf(ok);
    const survivors = new Set([...winner.values()].map((v) => v.id));
    const resolveOne = (v, prime) => {
      const tok = { id: v.id, name: v.name, collection: v.tier === 1 ? "Global" : "Semantic", type: v.type, kind: v.kind };
      let cur = read(v);
      while (cur.alias !== void 0) {
        const next = byId.get(cur.alias);
        let point = survivors.has(next.id);
        if (!point && prime && next.tier === 1) {
          const s = winner.get(next.name);
          if (s && s.id !== next.id && s.tier === 1 && reaches(s, read, byId)) point = sameOutput(resolveOne(next, false), resolveOne(s, false));
        }
        if (point) {
          tok.aliasOf = next.name;
          if (v.description) tok.description = v.description;
          return tok;
        }
        cur = read(next);
      }
      tok.value = cur.value;
      if (cur.description) tok.description = cur.description;
      return tok;
    };
    const out = [];
    const primed = /* @__PURE__ */ new Map();
    for (const v of ok) {
      if (!reaches(v, read, byId)) continue;
      const tok = resolveOne(v, true);
      const plain = resolveOne(v, false);
      if (tok.aliasOf !== void 0 && plain.aliasOf !== tok.aliasOf) primed.set(tok, v);
      out.push(tok);
    }
    const outOf = /* @__PURE__ */ new Map();
    for (const tk of out) {
      const w = winner.get(tk.name);
      if (w && w.id === tk.id) outOf.set(tk.name, tk);
    }
    for (const start of out) {
      const path = [];
      let cur = start;
      while (cur && cur.aliasOf !== void 0 && !path.includes(cur)) {
        path.push(cur);
        cur = outOf.get(cur.aliasOf);
      }
      if (!cur || !path.includes(cur)) continue;
      for (const tk of path.slice(path.indexOf(cur))) {
        const v = primed.get(tk);
        if (!v) continue;
        const plain = resolveOne(v, false);
        delete tk.aliasOf;
        delete tk.description;
        Object.assign(tk, plain);
        primed.delete(tk);
      }
    }
    return out;
  }
  function sameOutput(a, b) {
    if (a.aliasOf !== void 0 || b.aliasOf !== void 0) return a.aliasOf !== void 0 && a.aliasOf === b.aliasOf;
    return a.value === b.value && a.description === b.description && a.kind === b.kind;
  }
  function reaches(start, rd, byId) {
    const seen = /* @__PURE__ */ new Set([start.id]);
    let cur = rd(start);
    for (let reads = 1; cur.alias !== void 0; reads++) {
      if (reads >= ALIAS_READ_LIMIT) return false;
      const next = byId.get(cur.alias);
      if (!next || seen.has(next.id)) return false;
      seen.add(next.id);
      cur = rd(next);
    }
    return true;
  }
  function passing(vars, byId) {
    return vars.filter((v) => (v.tier === 1 || v.tier === 2) && reaches(v, (x) => x, byId));
  }
  function winnersOf(ok) {
    const winner = /* @__PURE__ */ new Map();
    for (const v of ok) {
      const prev = winner.get(v.name);
      if (!prev || prev.tier === 2 && v.tier === 1) winner.set(v.name, v);
    }
    return winner;
  }
  var byCode = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function exportGlobalDupes(vars) {
    const byId = new Map(vars.map((v) => [v.id, v]));
    const first = /* @__PURE__ */ new Map();
    const dup = /* @__PURE__ */ new Set();
    for (const v of passing(vars, byId)) {
      if (v.tier !== 1) continue;
      const prev = first.get(v.name);
      if (!prev) first.set(v.name, v);
      else if (prev.id !== v.id) dup.add(v.name);
    }
    const names = [...dup].sort(byCode);
    const cols = new Set(names.map((n) => {
      var _a;
      return (_a = first.get(n)) == null ? void 0 : _a.collectionName;
    }));
    const only = cols.size === 1 ? [...cols][0] : void 0;
    return only ? { names, from: only } : { names };
  }
  function exportClashes(tokens, modes = []) {
    if (modes.length) return [...new Set([tokens, ...modes.map((m) => m.tokens)].flatMap((l) => exportClashes(l)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    const globalOf = /* @__PURE__ */ new Map();
    for (const tk of tokens) if (tk.collection === "Global" && !globalOf.has(tk.name)) globalOf.set(tk.name, tk);
    const out = /* @__PURE__ */ new Set();
    for (const s of tokens) {
      if (s.collection !== "Semantic") continue;
      const g = globalOf.get(s.name);
      if (!g) continue;
      const mirror = s.aliasOf === s.name || (s.aliasOf !== void 0 && g.aliasOf !== void 0 ? s.aliasOf === g.aliasOf : s.aliasOf === void 0 && g.aliasOf === void 0 && s.value === g.value && s.description === g.description && s.kind === g.kind);
      if (!mirror) out.add(s.name);
    }
    return [...out].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  }
  function resolveTextStyleRefs(styles, vars) {
    const byId = new Map(vars.map((v) => [v.id, v]));
    const survivors = new Set([...winnersOf(passing(vars, byId)).values()].map((v) => v.id));
    const walk3 = (id) => {
      const seen = /* @__PURE__ */ new Set();
      let cur = byId.get(id);
      for (let reads = 1; cur; reads++) {
        if (reads > ALIAS_READ_LIMIT || seen.has(cur.id)) return void 0;
        seen.add(cur.id);
        if (survivors.has(cur.id)) return cur.name;
        if (cur.alias === void 0) return void 0;
        cur = byId.get(cur.alias);
      }
      return void 0;
    };
    return styles.map((st) => {
      if (!st.refs) return st;
      const refNames = {};
      for (const f of TS_FIELDS) {
        const id = st.refs[f];
        const name = id === void 0 ? void 0 : walk3(id);
        if (name !== void 0) refNames[f] = name;
      }
      return Object.keys(refNames).length ? __spreadProps(__spreadValues({}, st), { refNames }) : st;
    });
  }
  function styleRef(st, f, own, byTok, lit) {
    var _a;
    const name = (_a = st.refNames) == null ? void 0 : _a[f];
    if (name === void 0) return void 0;
    const t2 = byTok.get(name);
    if (!t2 || t2.kind !== f) return void 0;
    let cur = t2;
    const seen = /* @__PURE__ */ new Set();
    while (cur && cur.aliasOf !== void 0 && !seen.has(cur)) {
      seen.add(cur);
      cur = byTok.get(cur.aliasOf);
    }
    if (!cur || cur.aliasOf !== void 0) return void 0;
    return lit(cur) === own ? name : void 0;
  }
  var TYPO_PREFIX = "typography";
  var pct = (n) => `${num3(n)}%`;
  var lineHeightStr = (lh) => lh.unit === "auto" ? "normal" : lh.unit === "percent" ? pct(lh.value) : `${num3(lh.value)}px`;
  var letterSpacingStr = (ls) => ls.unit === "percent" ? pct(ls.value) : `${num3(ls.value)}px`;
  var fontSizeStr = (px, opts) => opts.fontSizeUnit === "rem" ? `${Number((px / opts.base).toFixed(4))}rem` : `${num3(px)}px`;
  function styleOwn(st, opts) {
    const { weight, italic } = splitWeightStyle(st.fontStyle);
    return {
      fontFamily: st.fontFamily,
      fontSize: fontSizeStr(st.fontSize, opts),
      fontWeight: String(num3(weight)),
      lineHeight: lineHeightStr(st.lineHeight),
      letterSpacing: letterSpacingStr(st.letterSpacing),
      weightNum: num3(weight),
      italic
    };
  }
  function textStylesToCss(styles, opts, names, tokens) {
    var _a;
    const lines = [];
    const byTok = new Map(tokens.map((t2) => [t2.name, t2]));
    for (const [i, st] of styles.entries()) {
      const base = (_a = names.styles[i]) != null ? _a : cssVar(`${TYPO_PREFIX}/${st.name}`);
      const own = styleOwn(st, opts);
      const v = (f) => {
        const ref = styleRef(st, f, own[f], byTok, (t2) => cssLiteral(t2, opts));
        return ref === void 0 ? own[f] : `var(${varCss(names, ref)})`;
      };
      lines.push(`  ${base}-font-family: ${v("fontFamily")};`);
      lines.push(`  ${base}-font-size: ${v("fontSize")};`);
      lines.push(`  ${base}-font-weight: ${v("fontWeight")};`);
      if (own.italic) lines.push(`  ${base}-font-style: italic;`);
      lines.push(`  ${base}-line-height: ${v("lineHeight")};`);
      lines.push(`  ${base}-letter-spacing: ${v("letterSpacing")};`);
    }
    return lines;
  }
  function textStylesToW3C(styles, opts, root, tokens, rooted) {
    const byTok = new Map(tokens.map((t2) => [t2.name, t2]));
    for (const st of styles) {
      const own = styleOwn(st, opts);
      const v = (f) => {
        const mine = f === "fontWeight" ? own.weightNum : own[f];
        const ref = styleRef(st, f, mine, byTok, (t2) => w3cValue(t2, opts, rooted));
        return ref === void 0 ? mine : w3cRef(ref, rooted);
      };
      const value = {
        fontFamily: v("fontFamily"),
        fontSize: v("fontSize"),
        fontWeight: v("fontWeight"),
        lineHeight: v("lineHeight"),
        // DTCG는 number(배율)를 권하지만 원본 %를 그대로 보존(2026-10-28 결정)
        letterSpacing: v("letterSpacing")
      };
      if (own.italic) value.fontStyle = "italic";
      w3cPut(root, `${TYPO_PREFIX}/${st.name}`, rooted, { $type: "typography", $value: value });
    }
  }
  function exportTokens(tokens, opts, textStyles = [], modes = []) {
    const list = dedupeByName(tokens);
    if (opts.format === "css") return toCss(list, opts, textStyles, modes);
    return toW3C(list, opts, textStyles, modes);
  }

  // src/lib/krdsType.ts
  var KRDS_STEPS = {
    display: [
      { step: "large", ref: 60, min: 52 },
      { step: "medium", ref: 44, min: -Infinity }
    ],
    heading: [
      { step: "xlarge", ref: 40, min: 36 },
      { step: "large", ref: 32, min: 28 },
      { step: "medium", ref: 24, min: 21.5 },
      { step: "small", ref: 19, min: 18 },
      // 16 미만은 heading이 되지 않는다(§3.2 — 2026-11-19 T4) — KRDS xxsmall(15)은 단계로 두지 않는다.
      { step: "xsmall", ref: 17, min: -Infinity }
    ],
    body: [
      { step: "large", ref: 19, min: 18 },
      { step: "medium", ref: 17, min: 16 },
      { step: "small", ref: 15, min: 14 },
      { step: "xsmall", ref: 13, min: -Infinity }
    ],
    label: [
      { step: "large", ref: 19, min: 18 },
      { step: "medium", ref: 17, min: 16 },
      { step: "small", ref: 15, min: 14 },
      { step: "xsmall", ref: 13, min: -Infinity }
    ]
  };
  function round1(n) {
    const r = Math.sign(n) * Math.round(Math.abs(n) * 10) / 10;
    return r === 0 ? 0 : r;
  }
  function krdsNum(n) {
    return String(round1(n)).replace("-", "m").replace(".", "_");
  }
  var WIDTH_OPTICAL_RE = /(?:semi|extra|ultra)?[\s_-]*(?:condensed|narrow|compressed|expanded|extended|wide|display|text|caption|micro)/gi;
  function weightOf(style) {
    const stripped = String(style != null ? style : "").replace(WIDTH_OPTICAL_RE, " ");
    const r = splitWeightStyle(stripped);
    const weight = Number.isFinite(r.weight) && r.weight >= 1 && r.weight <= 1e3 ? r.weight : 400;
    return { weight, italic: r.italic };
  }
  function lineHeightPct(i) {
    if (!i.lineHeight) return "auto";
    const p = i.lineHeightPercent ? i.lineHeightPercent : i.fontSize ? i.lineHeight / i.fontSize * 100 : 0;
    return Math.round(p);
  }
  var LABEL_TOKENS = /* @__PURE__ */ new Set(["label", "button", "btn", "chip", "input", "field"]);
  var HEADING_BY_SIZE = 21.5;
  var HEADING_BOLD_MIN = 16;
  function krdsCategory(input, path = "scan") {
    var _a, _b, _c;
    if (path === "scan") {
      const ui = (_a = input.uiCount) != null ? _a : 0;
      if (ui > 0 && ui * 2 >= ((_b = input.count) != null ? _b : 0)) return "label";
    } else {
      const tokens = String((_c = input.name) != null ? _c : "").split(/[/\-_\s]+/).map((t2) => t2.toLowerCase());
      if (tokens.some((t2) => LABEL_TOKENS.has(t2))) return "label";
    }
    const { weight } = weightOf(input.style);
    const size = round1(input.fontSize);
    if (weight >= 600 && size >= 42) return "display";
    if (size >= HEADING_BY_SIZE) return "heading";
    if (weight >= 600 && size >= HEADING_BOLD_MIN) return "heading";
    return "body";
  }
  function krdsStepDef(category, size) {
    var _a;
    const d = round1(size);
    const steps = KRDS_STEPS[category];
    return (_a = steps.find((s) => d >= s.min)) != null ? _a : steps[steps.length - 1];
  }
  var cmpStr2 = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  var slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  var sigOf = (i) => `${i.fontSize}|${i.lineHeight}|${i.letterSpacing}|${i.family}|${i.style}`;
  function groupBy(items, key) {
    const m = /* @__PURE__ */ new Map();
    for (const it of items) {
      const k = key(it);
      const l = m.get(k);
      if (l) l.push(it);
      else m.set(k, [it]);
    }
    return [...m.values()];
  }
  var cmpLast = (a, b) => {
    var _a, _b, _c, _d;
    return b.count - a.count || cmpStr2(sigOf(a.input), sigOf(b.input)) || cmpStr2((_a = a.input.name) != null ? _a : "", (_b = b.input.name) != null ? _b : "") || cmpStr2((_c = a.input.id) != null ? _c : "", (_d = b.input.id) != null ? _d : "") || a.idx - b.idx;
  };
  var weightKey = (w) => `${w.weight}${w.italic ? "i" : ""}`;
  var lhTail = (lh) => lh === "auto" ? "-auto" : lh === 150 ? "" : `-${lh}`;
  function nameKrdsStyles(inputs, opts = {}) {
    var _a, _b, _c, _d;
    const path = (_a = opts.path) != null ? _a : "scan";
    const anchored = (_b = opts.anchored) != null ? _b : /* @__PURE__ */ new Map();
    const out = inputs.map((_, i) => {
      var _a2;
      return (_a2 = anchored.get(i)) != null ? _a2 : "";
    });
    const works = [];
    inputs.forEach((input, idx) => {
      if (anchored.has(idx)) return;
      const cat = krdsCategory(input, path);
      const size = round1(input.fontSize);
      const w = weightOf(input.style);
      works.push({
        idx,
        input,
        cat,
        step: krdsStepDef(cat, size),
        size,
        weight: w.weight,
        italic: w.italic,
        lh: lineHeightPct(input),
        ls: round1(input.letterSpacing || 0),
        count: input.count || 0,
        base: "",
        lastTail: "",
        name: ""
      });
    });
    const sizeKey = /* @__PURE__ */ new Map();
    for (const g of groupBy(works, (w) => `${w.cat}/${w.step.step}`)) {
      const sizes = groupBy(g, (w) => String(w.size));
      const ref = g[0].step.ref;
      const ranked = sizes.map((ws) => ({ size: ws[0].size, ws, used: ws.reduce((s, w) => s + w.count, 0) })).sort((a, b) => Math.abs(a.size - ref) - Math.abs(b.size - ref) || b.used - a.used || b.size - a.size);
      ranked.forEach((r, i) => {
        for (const w of r.ws) sizeKey.set(w, `${w.cat}/${w.step.step}${i === 0 ? "" : `-${krdsNum(w.size)}`}`);
      });
    }
    for (const g of groupBy(works, (w) => sizeKey.get(w))) {
      const heavy = g[0].cat === "display" || g[0].cat === "heading";
      const def = heavy ? 700 : 400;
      const inDefault = (w) => heavy ? w.weight >= 600 : w.weight <= 500;
      const weights = groupBy(g, weightKey).filter((ws) => inDefault(ws[0])).map((ws) => ({ w: ws[0], used: ws.reduce((s, x) => s + x.count, 0) })).sort(
        (a, b) => b.used - a.used || Math.abs(a.w.weight - def) - Math.abs(b.w.weight - def) || Number(a.w.italic) - Number(b.w.italic) || a.w.weight - b.w.weight
      );
      const winner = weights.length ? weightKey(weights[0].w) : null;
      for (const w of g) {
        const wt = weightKey(w) === winner ? "" : `-w${weightKey(w)}`;
        w.base = `${sizeKey.get(w)}${wt}${lhTail(w.lh)}`;
        w.name = w.base;
      }
    }
    for (const g of groupBy(works, (w) => w.name)) {
      const byLs = groupBy(g, (w) => String(w.ls));
      if (byLs.length < 2) continue;
      const ranked = byLs.map((ws) => ({ ls: ws[0].ls, ws, used: ws.reduce((s, w) => s + w.count, 0) })).sort(
        (a, b) => Number(b.ls === 0) - Number(a.ls === 0) || b.used - a.used || Math.abs(a.ls) - Math.abs(b.ls) || a.ls - b.ls
      );
      ranked.forEach((r, i) => {
        if (i === 0) return;
        for (const w of r.ws) {
          w.lastTail += `-ls${krdsNum(w.ls)}`;
          w.name = w.base + w.lastTail;
        }
      });
    }
    for (const g of groupBy(works, (w) => w.name)) {
      const byFam = groupBy(g, (w) => w.input.family);
      if (byFam.length < 2) continue;
      const ranked = byFam.map((ws) => ({ fam: ws[0].input.family, ws, used: ws.reduce((s, w) => s + w.count, 0) })).sort((a, b) => b.used - a.used || cmpStr2(a.fam, b.fam));
      ranked.forEach((r, i) => {
        if (i === 0) return;
        for (const w of r.ws) {
          w.lastTail += `-${slug(w.input.family) || "font"}`;
          w.name = w.base + w.lastTail;
        }
      });
    }
    for (const g of groupBy(works, (w) => w.name)) {
      if (g.length < 2) continue;
      [...g].sort(cmpLast).forEach((w, i) => {
        if (i > 0) w.name = `${w.name}-${i + 1}`;
      });
    }
    const taken = new Set((_c = opts.reserved) != null ? _c : []);
    for (const n of anchored.values()) taken.add(n);
    const forced = [];
    const claimed = /* @__PURE__ */ new Set();
    for (const w of works) {
      if (taken.has(w.name) || claimed.has(w.name)) forced.push(w);
      else claimed.add(w.name);
    }
    for (const n of claimed) taken.add(n);
    for (const w of [...forced].sort(cmpLast)) {
      const wt = `-w${weightKey(w)}`;
      const lh = w.lh === "auto" ? "-auto" : `-${w.lh}`;
      const name = `${w.cat}/${w.step.step}-${krdsNum(w.size)}${wt}${lh}${w.lastTail}`;
      let final = name;
      for (let k = 2; taken.has(final); k++) final = `${name}-${k}`;
      taken.add(final);
      w.name = final;
    }
    for (const w of works) out[w.idx] = w.name;
    if (opts.steps) {
      opts.steps.length = inputs.length;
      for (let i = 0; i < inputs.length; i++) opts.steps[i] = "";
      for (const w of works) opts.steps[w.idx] = (_d = sizeKey.get(w)) != null ? _d : "";
    }
    return out;
  }

  // src/lib/textStyles.ts
  function tsSig(s) {
    return `${s.fontSize}|${s.lineHeight}|${s.letterSpacing}|${s.family}|${s.style}`;
  }
  var sigKey = tsSig;
  function clusterTextStyles(samples) {
    var _a;
    const map = /* @__PURE__ */ new Map();
    const ids = /* @__PURE__ */ new Map();
    for (const s of samples) {
      const k = sigKey(s);
      const ex = map.get(k);
      if (ex) {
        ex.count++;
        if (s.uiRole === true) ex.uiCount++;
        if (!ex.lineHeightPercent && s.lineHeightPercent) ex.lineHeightPercent = s.lineHeightPercent;
        if (!ex.letterSpacingPercent && s.letterSpacingPercent) ex.letterSpacingPercent = s.letterSpacingPercent;
        if (ex.fontWeight == null && s.fontWeight != null) ex.fontWeight = s.fontWeight;
      } else {
        map.set(k, __spreadProps(__spreadValues({
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          lineHeightPercent: s.lineHeightPercent,
          letterSpacing: s.letterSpacing,
          letterSpacingPercent: (_a = s.letterSpacingPercent) != null ? _a : 0,
          family: s.family,
          style: s.style
        }, s.fontWeight != null ? { fontWeight: s.fontWeight } : {}), {
          count: 1,
          uiCount: s.uiRole === true ? 1 : 0,
          sample: s.layerName,
          nodeIds: [],
          styleIds: []
        }));
        ids.set(k, /* @__PURE__ */ new Set());
      }
      if (s.id) map.get(k).nodeIds.push(s.id);
      if (s.styleId) ids.get(k).add(s.styleId);
    }
    for (const [k, c] of map) c.styleIds = [...ids.get(k)];
    return [...map.values()];
  }
  function isIntegerSize(v) {
    const r = Math.round(v * 100) / 100;
    return Math.abs(r - Math.round(r)) < 1e-6;
  }
  function anchorOfFor(existing) {
    const nameById = /* @__PURE__ */ new Map();
    const sigById = /* @__PURE__ */ new Map();
    const idBySig = /* @__PURE__ */ new Map();
    for (const e of existing != null ? existing : []) {
      nameById.set(e.id, e.name);
      const k = sigKey(e);
      sigById.set(e.id, k);
      idBySig.set(k, idBySig.has(k) ? null : e.id);
    }
    return (c) => {
      if (!existing) return void 0;
      if (c.styleIds.length === 1) {
        const id = c.styleIds[0];
        if (nameById.has(id) && sigById.get(id) === sigKey(c)) return id;
      }
      const sigId = idBySig.get(sigKey(c));
      return sigId && nameById.has(sigId) ? sigId : void 0;
    };
  }
  function splitDecimalClusters(clusters, existing) {
    const anchorOf = anchorOfFor(existing);
    const rest = [];
    const decimalRows = [];
    for (const c of clusters) (isIntegerSize(c.fontSize) || anchorOf(c) ? rest : decimalRows).push(c);
    decimalRows.sort((a, b) => b.fontSize - a.fontSize || b.count - a.count || b.lineHeight - a.lineHeight);
    return { rest, decimalRows };
  }
  function nameTextStyles(clusters, existing) {
    const nameById = /* @__PURE__ */ new Map();
    for (const e of existing != null ? existing : []) nameById.set(e.id, e.name);
    const existingById = new Map((existing != null ? existing : []).map((e) => [e.id, e]));
    const boundIdOf = anchorOfFor(existing);
    const ordered = [...clusters].sort(
      (a, b) => b.fontSize - a.fontSize || b.count - a.count || b.lineHeight - a.lineHeight
    );
    const boundIds = ordered.map(boundIdOf);
    const anchored = /* @__PURE__ */ new Map();
    boundIds.forEach((id, i) => {
      if (id) anchored.set(i, nameById.get(id));
    });
    const anchoredNames = new Set(anchored.values());
    const reserved = new Set((existing != null ? existing : []).map((e) => e.name).filter((n) => !anchoredNames.has(n)));
    const inputs = ordered.map((c) => {
      var _a;
      return {
        fontSize: c.fontSize,
        lineHeight: c.lineHeight,
        lineHeightPercent: c.lineHeightPercent,
        letterSpacing: c.letterSpacing,
        family: c.family,
        style: c.style,
        count: c.count,
        uiCount: (_a = c.uiCount) != null ? _a : 0
      };
    });
    const steps = [];
    const names = nameKrdsStyles(inputs, { reserved, anchored, path: "scan", steps });
    return ordered.map((c, i) => {
      var _a, _b, _c;
      const boundId = boundIds[i];
      const ex = boundId ? existingById.get(boundId) : void 0;
      const lineHeightPercent = c.lineHeightPercent || (ex == null ? void 0 : ex.lineHeightPercent) || 0;
      const letterSpacingPercent = ((_a = c.letterSpacingPercent) != null ? _a : 0) !== 0 ? c.letterSpacingPercent : (_b = ex == null ? void 0 : ex.letterSpacingPercent) != null ? _b : 0;
      return __spreadValues(__spreadProps(__spreadValues(__spreadValues(__spreadValues(__spreadValues(__spreadValues({
        name: names[i],
        fontSize: c.fontSize,
        lineHeight: c.lineHeight,
        letterSpacing: c.letterSpacing,
        family: c.family,
        style: c.style
      }, c.fontWeight != null ? { fontWeight: c.fontWeight } : {}), lineHeightPercent ? { lineHeightPercent } : {}), letterSpacingPercent !== 0 ? { letterSpacingPercent } : {}), boundId ? { boundStyleId: boundId } : {}), !boundId && steps[i] ? { step: steps[i] } : {}), {
        count: c.count
      }), ((_c = c.nodeIds) == null ? void 0 : _c.length) ? { nodeIds: c.nodeIds } : {});
    });
  }
  var STYLE_BY_WEIGHT = {
    100: "Thin",
    200: "ExtraLight",
    300: "Light",
    400: "Regular",
    500: "Medium",
    600: "SemiBold",
    700: "Bold",
    800: "ExtraBold",
    900: "Black"
  };
  function fontStyleForWeight(weight, italic = false) {
    var _a;
    const base = (_a = STYLE_BY_WEIGHT[weight]) != null ? _a : "Regular";
    if (!italic) return base;
    return base === "Regular" ? "Italic" : `${base} Italic`;
  }

  // src/lib/variables.ts
  function isManualVar(v) {
    try {
      const fn = v.getPluginData;
      return typeof fn === "function" && fn.call(v, MANUAL_KEY) === "1";
    } catch (e) {
      return false;
    }
  }
  var vkey = (collectionId, name) => `${collectionId}\0${name}`;
  async function buildVarIndex() {
    const idx = /* @__PURE__ */ new Map();
    for (const v of await figma.variables.getLocalVariablesAsync()) {
      idx.set(vkey(v.variableCollectionId, v.name), v);
    }
    return idx;
  }
  function upsertVariable(name, collection, type, idx) {
    const k = vkey(collection.id, name);
    const existing = idx.get(k);
    if (existing) return { variable: existing, created: false };
    const variable = figma.variables.createVariable(name, collection, type);
    idx.set(k, variable);
    return { variable, created: true };
  }
  var REUSE_MAP_KEY = "dsl.reuseMap";
  function literalOf(t2, type, base) {
    var _a;
    if (type === "COLOR") return colorKey(String(t2.value), t2.alpha);
    if (type === "STRING") return String(t2.value);
    return t2.unit && t2.unit !== "px" && typeof t2.value === "number" ? toPx(t2.value, t2.unit, { base, fontSize: (_a = t2.fontSize) != null ? _a : base }) : Number(t2.value);
  }
  function directValue(v, modeOf) {
    var _a;
    const raw = v.valuesByMode[(_a = modeOf.get(v.variableCollectionId)) != null ? _a : ""];
    if (raw == null || typeof raw === "object" && raw.type === "VARIABLE_ALIAS") return void 0;
    return raw;
  }
  function sameLiteral(raw, lit, type) {
    if (raw == null) return false;
    if (type === "COLOR") {
      if (typeof raw !== "object" || !("r" in raw)) return false;
      return colorKey(rgbToHex(raw), raw.a) === lit;
    }
    if (type === "STRING") return typeof raw === "string" && raw === lit;
    return typeof raw === "number" && Math.round(raw * 100) === Math.round(Number(lit) * 100);
  }
  async function pickReusable(tokens, base, brandPick, excludeImported = false) {
    var _a, _b, _c, _d;
    const out = /* @__PURE__ */ new Map();
    const withUses = tokens.filter((t2) => {
      var _a2;
      return (_a2 = t2.uses) == null ? void 0 : _a2.length;
    });
    if (!withUses.length) return out;
    const read = await readVarInfos();
    const infos = read.infos.filter((i) => i.key != null && !(excludeImported && i.imported));
    const { bases } = colorBasesOf(withUses, semanticIndex(await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getLocalVariablesAsync()).existing, brandPick);
    const byName3 = /* @__PURE__ */ new Map();
    for (const t2 of withUses) byName3.set(t2.name, [...(_a = byName3.get(t2.name)) != null ? _a : [], t2]);
    for (const [name, list] of byName3) {
      const places = [];
      for (const t2 of list) {
        const type = resolvedTypeForToken(t2);
        const lit = literalOf(t2, type, base);
        const key = type === "FLOAT" ? valueKeyOf("num", Number(lit)) : String(lit);
        const family = (u) => {
          var _a2;
          return u.name.startsWith("color/") ? (_a2 = bases.get(colorBaseKey(u.name, String(t2.value), u.bg, t2.alpha))) != null ? _a2 : `${u.name}/default` : u.name;
        };
        const okFor = (f) => (n) => familyRe(f, nameKindOf(f, key)).test(n);
        const tokenName = type === "FLOAT" ? { tokenName: t2.name } : {};
        const uses = (_b = t2.uses) != null ? _b : [];
        if (uses.some((u) => u.keys)) {
          const seen = /* @__PURE__ */ new Set();
          for (const u of uses) {
            const f = family(u);
            for (const g of (_c = u.keys) != null ? _c : []) {
              if (seen.has(`${f}\0${g}`)) continue;
              seen.add(`${f}\0${g}`);
              const lu = statusBaseUse(f);
              places.push(__spreadValues(__spreadValues({ type, key, allowed: g.split("|"), roleOk: okFor(f) }, tokenName), lu ? { legacyUse: lu } : {}));
            }
          }
        } else {
          const fams = uses.map(family);
          const roleOk = (n) => fams.some((f) => okFor(f)(n));
          const lu = fams.map(statusBaseUse).find(Boolean);
          for (const g of tokenGroups(t2)) places.push(__spreadValues(__spreadValues({ type, key, allowed: g.split("|"), roleOk }, tokenName), lu ? { legacyUse: lu } : {}));
        }
      }
      const picks = tokenReuse(places, infos);
      if (!picks) continue;
      const first = read.byId.get(picks[0].variable.id);
      if (!first) continue;
      const adds = [...new Set(picks.filter((p) => p.scopeAdd).map((p) => read.byId.get(p.variable.id)).filter((v) => !!v))];
      out.set(name, { variable: first, rawId: (_d = picks[0].variable.rawId) != null ? _d : first.id, adds });
    }
    return out;
  }
  function readReuseMap() {
    var _a, _b;
    try {
      const raw = (_b = (_a = figma.root) == null ? void 0 : _a.getPluginData) == null ? void 0 : _b.call(_a, REUSE_MAP_KEY);
      const o = raw ? JSON.parse(raw) : {};
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch (e) {
      return {};
    }
  }
  function writeReuseMap(map) {
    var _a, _b;
    try {
      (_b = (_a = figma.root) == null ? void 0 : _a.setPluginData) == null ? void 0 : _b.call(_a, REUSE_MAP_KEY, JSON.stringify(map));
    } catch (e) {
    }
  }
  function fileGlobalsOf(col, vars) {
    const out = /* @__PURE__ */ new Map();
    if (!col) return out;
    const mode = col.defaultModeId;
    for (const v of vars) {
      if (v.variableCollectionId !== col.id) continue;
      const raw = v.valuesByMode[mode];
      if (raw && typeof raw === "object" && "r" in raw) {
        const hex = rgbToHex(raw);
        out.set(v.name, { key: colorKey(hex, raw.a), hex });
      } else if (typeof raw === "number") out.set(v.name, { key: valueKey(raw) });
      else if (typeof raw === "string") out.set(v.name, { key: raw });
      else out.set(v.name, { key: null, hex: null });
    }
    return out;
  }
  function resolveUsesNames(tokens, skip2, base, file) {
    var _a;
    const reqs = [];
    for (const t2 of tokens) {
      if (!((_a = t2.uses) == null ? void 0 : _a.length) || skip2.has(t2.name)) continue;
      const type = resolvedTypeForToken(t2);
      const lit = literalOf(t2, type, base);
      if (type === "COLOR") {
        const hex = String(t2.value).toLowerCase();
        reqs.push(__spreadValues({ name: t2.name, key: String(lit), hex }, t2.alpha != null && t2.alpha < 1 ? { alphaPct: alphaPct(t2.alpha) } : {}));
      } else reqs.push({ name: t2.name, key: typeof lit === "number" ? valueKey(lit) : String(lit) });
    }
    return resolveGlobalNames(reqs, file);
  }
  function creationOrder(tokens, base) {
    const groups = /* @__PURE__ */ new Map();
    for (const t2 of tokens) {
      const g = t2.name.split("/")[0];
      const arr = groups.get(g);
      if (arr) arr.push(t2);
      else groups.set(g, [t2]);
    }
    const out = [];
    for (const arr of groups.values()) {
      const isNum = arr.map((t2) => resolvedTypeForToken(t2) === "FLOAT");
      const nums = arr.map((t2, i) => ({ t: t2, i, v: Number(literalOf(t2, "FLOAT", base)) })).filter((x) => isNum[x.i]).sort((a, b) => (Number.isFinite(a.v) && Number.isFinite(b.v) ? a.v - b.v : 0) || a.i - b.i);
      let k = 0;
      arr.forEach((t2, i) => out.push(isNum[i] ? nums[k++].t : t2));
    }
    return out;
  }
  async function createTokens(tokens, base, brandPick, excludeImported = false) {
    const reuse = await pickReusable(tokens, base, brandPick, excludeImported);
    const summary = { created: 0, updated: 0, changedCount: 0, globals: 0, semantics: 0, conversions: pxConversions(tokens, base), globalOf: /* @__PURE__ */ new Map(), skippedManual: 0, skippedManualNames: /* @__PURE__ */ new Set(), finalName: /* @__PURE__ */ new Map() };
    const reuseMap = readReuseMap();
    const toCreate = tokens.filter((t2) => !reuse.has(t2.name));
    for (const [name, r] of reuse) {
      summary.globalOf.set(name, r.rawId);
      reuseMap[name] = r.rawId;
      for (const v of r.adds) {
        const type = v.resolvedType;
        const scopes = scopesForType(scopesForSources(tokens.filter((t2) => t2.name === name).flatMap((t2) => t2.sources)), type);
        setScopes(v, mergeScopes(scopesOf(v), scopes, type));
      }
    }
    if (toCreate.length) {
      const globalCol = ensureOwnedCollection(await figma.variables.getLocalVariableCollectionsAsync(), "global");
      const gMode = globalCol.defaultModeId;
      const idx = await buildVarIndex();
      const named = resolveUsesNames(toCreate, reuse, base, fileGlobalsOf(globalCol, [...idx.values()]));
      const touched = /* @__PURE__ */ new Set();
      for (const t2 of creationOrder(toCreate, base)) {
        const type = resolvedTypeForToken(t2);
        const nm = named.get(t2.name);
        if (nm) {
          summary.finalName.set(t2.name, nm.name);
          const g2 = upsertVariable(nm.name, globalCol, type, idx);
          const key2 = vkey(globalCol.id, nm.name);
          const scopes2 = scopesForType(scopesForSources(t2.sources), type);
          summary.globalOf.set(t2.name, g2.variable.id);
          delete reuseMap[t2.name];
          if (nm.reuse) {
            setScopes(g2.variable, mergeScopes(scopesOf(g2.variable), scopes2, type));
            touched.add(key2);
            continue;
          }
          if (g2.created) {
            summary.created++;
            summary.globals++;
            setGlobalLiteral(g2.variable, globalCol, true, t2, type, base);
            g2.variable.hiddenFromPublishing = true;
            const desc2 = unitDescription(t2);
            if (desc2) g2.variable.description = desc2;
          }
          setScopes(g2.variable, touched.has(key2) ? scopesForType([.../* @__PURE__ */ new Set([...scopesOf(g2.variable), ...scopes2])], type) : scopes2);
          touched.add(key2);
          continue;
        }
        const mine = idx.get(vkey(globalCol.id, t2.name));
        if (mine && isManualVar(mine)) {
          if (!summary.skippedManualNames.has(t2.name) && mine.resolvedType === type && sameLiteral(mine.valuesByMode[gMode], literalOf(t2, type, base), type)) {
            summary.globalOf.set(t2.name, mine.id);
            delete reuseMap[t2.name];
          } else if (!summary.skippedManualNames.has(t2.name)) {
            summary.globalOf.delete(t2.name);
            summary.skippedManualNames.add(t2.name);
            summary.skippedManual++;
          }
          continue;
        }
        const g = upsertVariable(t2.name, globalCol, type, idx);
        summary[g.created ? "created" : "updated"]++;
        if (!g.created && !sameLiteral(g.variable.valuesByMode[gMode], literalOf(t2, type, base), type)) summary.changedCount++;
        summary.globals++;
        summary.globalOf.set(t2.name, g.variable.id);
        delete reuseMap[t2.name];
        setGlobalLiteral(g.variable, globalCol, g.created, t2, type, base);
        const scopes = scopesForType(scopesForSources(t2.sources), type);
        const key = vkey(globalCol.id, t2.name);
        const merged = touched.has(key) ? scopesForType([.../* @__PURE__ */ new Set([...scopesOf(g.variable), ...scopes])], type) : scopes;
        touched.add(key);
        setScopes(g.variable, merged);
        g.variable.hiddenFromPublishing = true;
        const desc = unitDescription(t2);
        if (desc) g.variable.description = desc;
      }
    }
    writeReuseMap(reuseMap);
    return summary;
  }
  async function previewCreateTokens(tokens, base, brandPick, excludeImported = false) {
    var _a, _b;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const gId = (_b = (_a = ownedCollection(cols, "global")) == null ? void 0 : _a.id) != null ? _b : "#G";
    const reuse = await pickReusable(tokens, base, brandPick, excludeImported);
    const existing = /* @__PURE__ */ new Set();
    const byKey = /* @__PURE__ */ new Map();
    for (const v of await figma.variables.getLocalVariablesAsync()) {
      const k = vkey(v.variableCollectionId, v.name);
      existing.add(k);
      if (!byKey.has(k)) byKey.set(k, v);
    }
    const states = /* @__PURE__ */ new Map();
    const summary = { created: 0, updated: 0, changedCount: 0, globals: 0, semantics: 0, conversions: pxConversions(tokens, base), globalOf: /* @__PURE__ */ new Map(), skippedManual: 0, skippedManualNames: /* @__PURE__ */ new Set(), tokenStates: states, finalName: /* @__PURE__ */ new Map() };
    const setState = (name, st) => {
      if (!states.has(name)) states.set(name, st);
    };
    const seen = /* @__PURE__ */ new Set();
    const tally = (colId, name, kind) => {
      const k = vkey(colId, name);
      summary[kind]++;
      if (seen.has(k)) {
        summary.updated++;
        return;
      }
      seen.add(k);
      summary[existing.has(k) ? "updated" : "created"]++;
    };
    const gCol = cols.find((c) => c.id === gId);
    const manualByName = /* @__PURE__ */ new Map();
    if (gCol) {
      for (const v of await figma.variables.getLocalVariablesAsync()) if (v.variableCollectionId === gId && isManualVar(v)) manualByName.set(v.name, v);
    }
    const allVars = await figma.variables.getLocalVariablesAsync();
    const named = resolveUsesNames(tokens, reuse, base, fileGlobalsOf(gCol, allVars));
    for (const t2 of tokens) {
      const r = reuse.get(t2.name);
      if (r) {
        summary.globalOf.set(t2.name, r.rawId);
        setState(t2.name, { state: "reuse", varName: r.variable.name });
        continue;
      }
      const nm = named.get(t2.name);
      if (nm) {
        summary.finalName.set(t2.name, nm.name);
        if (nm.reuse) {
          const v = allVars.find((x) => x.variableCollectionId === gId && x.name === nm.name);
          if (v) summary.globalOf.set(t2.name, v.id);
          setState(t2.name, { state: "reuse", varName: nm.name });
          continue;
        }
        setState(t2.name, nm.name !== t2.name ? { state: "new", varName: nm.name } : { state: "new" });
        tally(gId, nm.name, "globals");
        continue;
      }
      const mine = manualByName.get(t2.name);
      if (mine && gCol) {
        const type = resolvedTypeForToken(t2);
        if (!summary.skippedManualNames.has(t2.name) && mine.resolvedType === type && sameLiteral(mine.valuesByMode[gCol.defaultModeId], literalOf(t2, type, base), type)) {
          summary.globalOf.set(t2.name, mine.id);
          setState(t2.name, { state: "reuse", varName: mine.name });
        } else if (!summary.skippedManualNames.has(t2.name)) {
          summary.globalOf.delete(t2.name);
          summary.skippedManualNames.add(t2.name);
          summary.skippedManual++;
          states.set(t2.name, { state: "manual" });
        }
        continue;
      }
      const cur = byKey.get(vkey(gId, t2.name));
      if (cur && gCol) {
        const type = resolvedTypeForToken(t2);
        const differs = cur.resolvedType !== type || !sameLiteral(cur.valuesByMode[gCol.defaultModeId], literalOf(t2, type, base), type);
        setState(t2.name, differs ? { state: "update", valueDiffers: true } : { state: "update" });
      } else setState(t2.name, { state: existing.has(vkey(gId, t2.name)) ? "update" : "new" });
      tally(gId, t2.name, "globals");
    }
    return summary;
  }
  async function plannedGlobalNames(tokens, base = 16, excludeImported = false) {
    var _a, _b, _c, _d;
    const s = await previewCreateTokens(tokens, base, void 0, excludeImported);
    const out = /* @__PURE__ */ new Map();
    for (const t2 of tokens) out.set(t2.name, (_d = (_c = (_b = (_a = s.tokenStates) == null ? void 0 : _a.get(t2.name)) == null ? void 0 : _b.varName) != null ? _c : s.finalName.get(t2.name)) != null ? _d : t2.name);
    return out;
  }
  function semanticIndex(cols, vars) {
    var _a;
    const tiers = collectionTiers(cols, vars);
    const owned = ownedIds(cols);
    const byId = new Map(vars.map((v) => [v.id, v]));
    const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const resolve = (v) => {
      var _a2;
      let cur = v;
      for (let i = 0; i < 12 && cur; i++) {
        const val = cur.valuesByMode[(_a2 = modeOf.get(cur.variableCollectionId)) != null ? _a2 : ""];
        if (val && typeof val === "object" && val.type === "VARIABLE_ALIAS") cur = byId.get(val.id);
        else return val;
      }
      return void 0;
    };
    const keyOfValue2 = (val) => {
      if (val == null) return "";
      if (typeof val === "object" && "r" in val) return colorKey(rgbToHex(val), val.a);
      return typeof val === "number" || typeof val === "string" ? valueKey(val) : "";
    };
    const colIdx = new Map(cols.map((c, i) => [c.id, i]));
    const rank = (id) => {
      var _a2;
      return (owned.has(id) ? 1e6 : 0) + ((_a2 = colIdx.get(id)) != null ? _a2 : 0);
    };
    const existing = /* @__PURE__ */ new Map();
    const semByName = /* @__PURE__ */ new Map();
    for (const v of vars.filter((x) => tiers.get(x.variableCollectionId) === 2).sort((a, b) => rank(a.variableCollectionId) - rank(b.variableCollectionId))) {
      const k = keyOfValue2(resolve(v));
      const arr = existing.get(v.name);
      if (!arr) existing.set(v.name, k ? [k] : []);
      else if (k && !arr.includes(k)) arr.push(k);
      semByName.set(v.name, [...(_a = semByName.get(v.name)) != null ? _a : [], { key: k, v }]);
    }
    return { existing, semByName };
  }
  var usePlaces = (t2, u) => {
    var _a, _b;
    return ((_a = t2.uses) != null ? _a : []).some((x) => x.free != null) ? (_b = u.free) != null ? _b : 0 : u.count;
  };
  var colorBaseKey = (use, hex, bg, alpha) => `${use}\0${colorSlotKey(String(hex).toLowerCase(), bg, alpha)}`;
  function brandHueFor(withUses, existing, brandPick) {
    var _a, _b, _c;
    let pick = brandPick;
    if (!pick) {
      const counts = /* @__PURE__ */ new Map();
      for (const t2 of withUses) for (const u of (_a = t2.uses) != null ? _a : []) if (u.name.startsWith("color/") && u.name !== "color/shadow") counts.set(String(t2.value).toLowerCase(), ((_b = counts.get(String(t2.value).toLowerCase())) != null ? _b : 0) + (usePlaces(t2, u) || 0));
      pick = brandPickOf(counts);
    }
    return brandHueOf(((_c = existing.get("color/background/brand")) == null ? void 0 : _c[0]) || void 0, pick);
  }
  function colorBasesOf(withUses, existing, brandPick) {
    var _a, _b, _c, _d;
    const colorUses = /* @__PURE__ */ new Map();
    for (const t2 of withUses) {
      for (const u of (_a = t2.uses) != null ? _a : []) {
        if (!u.name.startsWith("color/")) continue;
        const n = usePlaces(t2, u);
        if (!(n > 0)) continue;
        const arr = (_b = colorUses.get(u.name)) != null ? _b : [];
        arr.push({ token: t2, count: n, bg: u.bg });
        colorUses.set(u.name, arr);
      }
    }
    const bases = /* @__PURE__ */ new Map();
    const refs = /* @__PURE__ */ new Map();
    const brandHue = brandHueFor(withUses, existing, brandPick);
    for (const [use, list] of colorUses) {
      const defKey = (_c = existing.get(`${use}/default`)) == null ? void 0 : _c[0];
      const input = list.map((x) => ({ hex: String(x.token.value), count: x.count, bg: x.bg, alpha: x.token.alpha }));
      const b = colorRoleBases(input, defKey || void 0, use.slice("color/".length), brandHue);
      refs.set(use, colorRoleRef(input, defKey || void 0, use.slice("color/".length), brandHue));
      for (const x of list) bases.set(colorBaseKey(use, String(x.token.value), x.bg, x.token.alpha), `${use}/${(_d = b.get(colorSlotKey(String(x.token.value).toLowerCase(), x.bg, x.token.alpha))) != null ? _d : "default"}`);
    }
    return __spreadValues({ bases, refs }, brandHue ? { brandHue } : {});
  }
  async function createUsageRoles(tokens, preview = false, globalOf, rowsOut, finalName, extras = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
    const withUses = tokens.filter((t2) => {
      var _a2;
      return (_a2 = t2.uses) == null ? void 0 : _a2.length;
    });
    const boundUses = (_a = extras.boundUses) != null ? _a : {};
    if (!withUses.length && !Object.keys(boundUses).length) return 0;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    const byId = new Map(vars.map((v) => [v.id, v]));
    const { existing, semByName } = semanticIndex(cols, vars);
    const globalNames = pluginGlobalNames(cols, vars);
    const covers = (v, need) => {
      var _a2;
      if (!need) return true;
      const sc = (_a2 = v.scopes) != null ? _a2 : [];
      return sc.includes("ALL_SCOPES") || need.every((x) => sc.includes(x));
    };
    const canReuse = (name, value, base) => {
      var _a2;
      if (globalNames.has(name)) return false;
      const need = scopeForSemanticRole(base);
      return ((_a2 = semByName.get(name)) != null ? _a2 : []).some(({ key, v }) => key === value && covers(v, need));
    };
    const pluginGlobal = ownedCollection(cols, "global");
    const globalFor = (t2) => {
      var _a2;
      const id = globalOf == null ? void 0 : globalOf.get(t2.name);
      if (id) return byId.get(id);
      const nm = (_a2 = finalName == null ? void 0 : finalName.get(t2.name)) != null ? _a2 : t2.name;
      return pluginGlobal ? vars.find((v) => v.variableCollectionId === pluginGlobal.id && v.name === nm) : void 0;
    };
    const reqs = [];
    const { bases, refs, brandHue } = colorBasesOf(withUses, existing, extras.brandPick);
    const colorUses = /* @__PURE__ */ new Map();
    for (const t2 of withUses) {
      for (const u of (_b = t2.uses) != null ? _b : []) {
        const n = usePlaces(t2, u);
        if (!(n > 0)) continue;
        if (u.name.startsWith("color/")) {
          const arr = (_c = colorUses.get(u.name)) != null ? _c : [];
          arr.push({ token: t2, count: n, bg: u.bg });
          colorUses.set(u.name, arr);
        } else reqs.push({ base: u.name, value: valueKey(t2.value), count: n, token: t2 });
      }
    }
    for (const [use, list] of colorUses) {
      const refHex = refs.get(use);
      for (const x of list) {
        reqs.push(__spreadValues({ base: (_d = bases.get(colorBaseKey(use, String(x.token.value), x.bg, x.token.alpha))) != null ? _d : `${use}/default`, value: colorKey(String(x.token.value).toLowerCase(), x.token.alpha), count: x.count, token: x.token }, refHex ? { refHex } : {}));
      }
    }
    const semCol = ownedCollection(cols, "semantic");
    const flag = (v, k) => {
      try {
        const fn = v.getPluginData;
        return typeof fn === "function" ? fn.call(v, k) || "" : "";
      } catch (e) {
        return "";
      }
    };
    const keyOfVar = (v) => {
      var _a2, _b2, _c2;
      return (_c2 = (_b2 = ((_a2 = semByName.get(v.name)) != null ? _a2 : []).find((x) => x.v.id === v.id)) == null ? void 0 : _b2.key) != null ? _c2 : "";
    };
    const movableOf = (v) => {
      if (!v || !semCol || v.variableCollectionId !== semCol.id || v.resolvedType !== "COLOR") return void 0;
      if (flag(v, AUTO_ROLE_KEY) !== "1" || flag(v, MANUAL_KEY) === "1" || !autoNameKept(v.name, flag(v, AUTO_NAME_KEY))) return void 0;
      if (globalNames.has(v.name)) return void 0;
      const use = v.name.split("/")[1];
      if (!use || use === "shadow" || legacyStatusGroup(v.name, use) < 0) return void 0;
      const key = keyOfVar(v);
      if (!key) return void 0;
      const st = statusOf(key, brandHue);
      return st ? { v, use, key, base: `color/${use}/${st}` } : void 0;
    };
    const movables = semCol ? vars.map(movableOf).filter((m) => !!m) : [];
    const boundMov = /* @__PURE__ */ new Set();
    for (const [useName, ids] of Object.entries(boundUses)) {
      const use = useName.startsWith("color/") ? useName.slice("color/".length) : "";
      for (const [id, n] of Object.entries(ids)) {
        const m = movables.find((x) => x.v.id === id);
        if (!m || m.use !== use || !(n > 0)) continue;
        boundMov.add(id);
        const same = reqs.find((r) => r.base === m.base && r.value === m.key);
        if (same) same.count += n;
        else reqs.push({ base: m.base, value: m.key, count: n });
      }
    }
    const names = assignNames(reqs, existing, { canReuse });
    const infos = (await readVarInfos()).infos;
    const toMake = /* @__PURE__ */ new Map();
    const toMove = /* @__PURE__ */ new Map();
    const moved = /* @__PURE__ */ new Set();
    for (const r of reqs) {
      const name = (_e = names.get(`${r.base}\0${r.value}`)) != null ? _e : r.base;
      if (existing.has(name) || toMake.has(name) || [...toMove.values()].includes(name)) continue;
      const type = r.token ? resolvedTypeForToken(r.token) : "COLOR";
      const gScopes = (gv) => gv ? scopesOf(gv) : void 0;
      const need = (_g = scopeForSemanticRole(name)) != null ? _g : r.token ? (_f = gScopes(globalFor(r.token))) != null ? _f : scopesForType(scopesForSources(r.token.sources), type) : [];
      const key = r.token ? type === "COLOR" ? colorKey(String(r.token.value), r.token.alpha) : type === "FLOAT" ? valueKeyOf("num", Number(r.token.value)) : String(r.token.value) : r.value;
      if (aliasCovers(infos, { type, key, need, base: r.base })) continue;
      const lu = statusBaseUse(r.base);
      if (lu) {
        const need2 = scopeForSemanticRole(r.base);
        const cand = movables.filter((m) => !moved.has(m.v.id) && m.base === r.base && m.key === r.value && (boundMov.has(m.v.id) || covers(m.v, need2))).sort((a, b) => byLegacyOrder(lu)(a.v.name, b.v.name))[0];
        if (cand) {
          moved.add(cand.v.id);
          toMove.set(cand.v, name);
          continue;
        }
      }
      if (r.token) toMake.set(name, r.token);
    }
    if (!preview) {
      for (const [v, name] of toMove) {
        try {
          v.name = name;
          (_h = v.setPluginData) == null ? void 0 : _h.call(v, AUTO_NAME_KEY, name);
        } catch (e) {
        }
      }
    }
    if (preview) {
      if (rowsOut) {
        for (const [name, t2] of toMake) {
          const id = globalOf == null ? void 0 : globalOf.get(t2.name);
          rowsOut.push({ name, global: id && ((_i = byId.get(id)) == null ? void 0 : _i.name) || (finalName == null ? void 0 : finalName.get(t2.name)) || t2.name, token: t2.name });
        }
      }
      return toMake.size;
    }
    if (!toMake.size) return 0;
    const col = ensureOwnedCollection(cols, "semantic");
    let made = 0;
    for (const [name, t2] of toMake) {
      const g = globalFor(t2);
      if (!g) continue;
      const v = figma.variables.createVariable(name, col, g.resolvedType);
      for (const m of col.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(g));
      v.scopes = scopesForType((_j = scopeForSemanticRole(name)) != null ? _j : scopesOf(g), g.resolvedType);
      try {
        (_k = v.setPluginData) == null ? void 0 : _k.call(v, AUTO_ROLE_KEY, "1");
        (_l = v.setPluginData) == null ? void 0 : _l.call(v, AUTO_NAME_KEY, name);
      } catch (e) {
      }
      made++;
    }
    return made;
  }
  function setGlobalLiteral(v, col, created, t2, type, base) {
    const modeIds = created ? col.modes.map((m) => m.modeId) : [col.defaultModeId];
    for (const modeId of modeIds) setGlobalLiteralFor(v, modeId, t2, type, base);
  }
  function setGlobalLiteralFor(v, modeId, t2, type, base) {
    var _a, _b;
    if (type === "COLOR") {
      const { r, g, b } = hexToRgb(String(t2.value));
      v.setValueForMode(modeId, { r, g, b, a: (_a = t2.alpha) != null ? _a : 1 });
    } else if (type === "STRING") {
      v.setValueForMode(modeId, String(t2.value));
    } else {
      const num = t2.unit && t2.unit !== "px" && typeof t2.value === "number" ? toPx(t2.value, t2.unit, { base, fontSize: (_b = t2.fontSize) != null ? _b : base }) : Number(t2.value);
      v.setValueForMode(modeId, num);
    }
  }
  async function prunePaletteColors(keep, opts = {}) {
    var _a;
    const keepSet = new Set(keep);
    const keepFamilies = new Set(keep.map(paletteFamilyOf).filter((f) => f !== null));
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const palIds = opts.globalOnly ? new Set([(_a = ownedCollection(cols, "global")) == null ? void 0 : _a.id].filter((x) => !!x)) : ownedIds(cols);
    let removed = 0;
    for (const v of await figma.variables.getLocalVariablesAsync()) {
      if (!palIds.has(v.variableCollectionId)) continue;
      if (isManualVar(v)) continue;
      const fam = paletteFamilyOf(v.name);
      if (fam && keepFamilies.has(fam) && !keepSet.has(v.name)) {
        v.remove();
        removed++;
      }
    }
    return removed;
  }
  var roundN = (n, p = 2) => Math.round(n * 10 ** p) / 10 ** p;
  function walkText(node, out, instanceOut) {
    if (node.visible === false) return;
    if (node.type === "TEXT") out.push(node);
    else if (instanceOut && node.type === "INSTANCE") walkText(node, instanceOut);
    else if ("children" in node) for (const c of node.children) walkText(c, out, instanceOut);
  }
  function measureLineHeight(fontSize, lh) {
    if (lh === figma.mixed || !lh || lh.unit === "AUTO") return { px: 0, pct: 0 };
    const unit = String(lh.unit).toUpperCase();
    if (unit === "PERCENT") {
      return { px: roundN(fontSize * lh.value / 100), pct: roundN(lh.value) };
    }
    const v = roundN(lh.value);
    if (unit === "PIXELS" && fontSize > 0) {
      const pxRatio = v / fontSize;
      const plausibleAsPx = pxRatio >= 0.8 && pxRatio <= 3;
      const plausibleAsPct = v >= 100 && v <= 300;
      if (!plausibleAsPx && plausibleAsPct) return { px: roundN(fontSize * v / 100), pct: v };
    }
    return { px: v, pct: 0 };
  }
  function measureLetterSpacing(fontSize, ls) {
    if (ls === figma.mixed || !ls) return { px: 0, pct: 0 };
    const unit = String(ls.unit).toUpperCase();
    if (unit === "PERCENT") {
      return { px: roundN(fontSize * ls.value / 100), pct: roundN(ls.value) };
    }
    const px = roundN(ls.value);
    if (unit === "PIXELS" && fontSize > 0 && px !== 0) {
      const authoredPx = Math.abs(px * 2 - Math.round(px * 2)) < 1e-9;
      const pct2 = roundN(px / fontSize * 100);
      const back = roundN(fontSize * pct2 / 100);
      const common = pct2 === Math.trunc(pct2) && Math.abs(pct2) >= 1 && Math.abs(pct2) <= 10;
      if (!authoredPx && common && Math.abs(back - px) <= 0.011) return { px: back, pct: pct2 };
    }
    return { px, pct: 0 };
  }
  function readNodeTypography(t2) {
    if (t2.fontSize === figma.mixed || t2.fontName === figma.mixed) return null;
    return {
      fontSize: t2.fontSize,
      family: t2.fontName.family,
      style: t2.fontName.style,
      lineHeight: t2.lineHeight,
      letterSpacing: t2.letterSpacing
    };
  }
  async function percentFromVariableDescription(varId, cache2) {
    var _a;
    let id = varId;
    const seen = /* @__PURE__ */ new Set();
    while (id && !seen.has(id)) {
      seen.add(id);
      let v = cache2.get(id);
      if (v === void 0) {
        v = await figma.variables.getVariableByIdAsync(id);
        cache2.set(id, v);
      }
      if (!v) return void 0;
      const desc = ((_a = v.description) != null ? _a : "").trim();
      const m = /^(-?\d+(?:\.\d+)?)%$/.exec(desc);
      if (m) return roundN(Number(m[1]));
      const modeIds = Object.keys(v.valuesByMode);
      const raw = modeIds.length ? v.valuesByMode[modeIds[0]] : void 0;
      if (raw && typeof raw === "object" && raw.type === "VARIABLE_ALIAS") {
        id = raw.id;
        continue;
      }
      return void 0;
    }
    return void 0;
  }
  async function percentFromNodeBinding(t2, field, cache2) {
    var _a;
    const entry = (_a = t2.boundVariables) == null ? void 0 : _a[field];
    if (!entry) return void 0;
    const alias = Array.isArray(entry) ? entry[0] : entry;
    if (!(alias == null ? void 0 : alias.id)) return void 0;
    return percentFromVariableDescription(alias.id, cache2);
  }
  var UI_ROLES = /* @__PURE__ */ new Set(["button", "chip", "input", "field", "tab", "checkbox", "radio", "toggle", "search-bar", "select", "textarea", "slider", "label", "segment"]);
  function inUiRole(node, cache2) {
    const own = dsRoleOwner(node);
    if (own === "tab" || own === "segment") return true;
    let cur = node.parent;
    while (cur && cur.type !== "PAGE" && cur.type !== "DOCUMENT") {
      let role;
      if (cache2.has(cur)) role = cache2.get(cur);
      else {
        role = dsRoleOwner(cur);
        cache2.set(cur, role);
      }
      if (role) return UI_ROLES.has(role);
      cur = cur.parent;
    }
    return false;
  }
  async function scanTextStyles(nodes) {
    const texts = [];
    for (const n of nodes) walkText(n, texts);
    const samples = [];
    const warnings = /* @__PURE__ */ new Set();
    const styleCache = /* @__PURE__ */ new Map();
    const varCache = /* @__PURE__ */ new Map();
    const styleOf = async (id) => {
      var _a;
      if (styleCache.has(id)) return (_a = styleCache.get(id)) != null ? _a : null;
      const raw = await figma.getStyleByIdAsync(id);
      const st = raw && raw.type === "TEXT" ? raw : null;
      styleCache.set(id, st);
      return st;
    };
    const ownerCache = /* @__PURE__ */ new Map();
    for (const node of texts) {
      const typo = readNodeTypography(node);
      if (!typo) {
        warnings.add(t("textStyle.warnMixed"));
        continue;
      }
      const fontSize = roundN(typo.fontSize);
      const { family, style } = { family: typo.family, style: typo.style };
      const lhMeas = measureLineHeight(fontSize, typo.lineHeight);
      let lineHeight = lhMeas.px;
      let lineHeightPercent = lhMeas.pct;
      const lsMeas = measureLetterSpacing(fontSize, typo.letterSpacing);
      let letterSpacing = lsMeas.px;
      let letterSpacingPercent = lsMeas.pct;
      if (lineHeightPercent === 0) {
        const fromVar = await percentFromNodeBinding(node, "lineHeight", varCache);
        if (fromVar !== void 0 && fromVar > 0) {
          lineHeightPercent = fromVar;
          lineHeight = roundN(fontSize * fromVar / 100);
        }
      }
      if (letterSpacingPercent === 0) {
        const fromVar = await percentFromNodeBinding(node, "letterSpacing", varCache);
        if (fromVar !== void 0 && fromVar !== 0) {
          letterSpacingPercent = fromVar;
          letterSpacing = roundN(fontSize * fromVar / 100);
        }
      }
      const sid = node.textStyleId;
      const styleId = sid === figma.mixed ? "" : sid;
      if (styleId) {
        const st = await styleOf(styleId);
        if (st) {
          const stLh = measureLineHeight(fontSize, st.lineHeight);
          const stLs = measureLetterSpacing(fontSize, st.letterSpacing);
          if (lineHeightPercent === 0 && stLh.pct > 0) {
            lineHeightPercent = stLh.pct;
            lineHeight = stLh.px;
          }
          if (letterSpacingPercent === 0 && stLs.pct !== 0) {
            letterSpacingPercent = stLs.pct;
            letterSpacing = stLs.px;
          }
        }
      }
      let characters = "";
      try {
        characters = node.characters;
      } catch (e) {
        characters = "";
      }
      let rowId;
      let indexInParent;
      const parent = node.parent;
      if (parent && "layoutMode" in parent && parent.layoutMode === "HORIZONTAL" && "children" in parent) {
        rowId = parent.id;
        indexInParent = parent.children.indexOf(node);
        if (indexInParent < 0) indexInParent = void 0;
      }
      const fwRaw = node.fontWeight;
      const fontWeight = typeof fwRaw === "number" && fwRaw > 0 && Number.isInteger(roundN(fwRaw)) ? roundN(fwRaw) : void 0;
      samples.push(__spreadProps(__spreadValues({
        fontSize,
        lineHeight,
        lineHeightPercent,
        letterSpacing,
        letterSpacingPercent,
        family,
        style
      }, fontWeight != null ? { fontWeight } : {}), {
        layerName: node.name,
        styleId,
        characters,
        id: node.id,
        rowId,
        indexInParent,
        uiRole: inUiRole(node, ownerCache)
      }));
    }
    return { samples, warnings: [...warnings], nodeById: new Map(texts.map((t2) => [t2.id, t2])) };
  }
  function lhPxOf(fontSize, lh) {
    if (lh === figma.mixed || lh.unit === "AUTO") return 0;
    return lh.unit === "PERCENT" ? roundN(fontSize * lh.value / 100) : roundN(lh.value);
  }
  function lhPctOf(lh) {
    if (lh === figma.mixed || lh.unit !== "PERCENT") return 0;
    return roundN(lh.value);
  }
  function lsPxOf(fontSize, ls) {
    if (ls === figma.mixed) return 0;
    return ls.unit === "PERCENT" ? roundN(fontSize * ls.value / 100) : roundN(ls.value);
  }
  function lsPctOf(ls) {
    if (ls === figma.mixed || ls.unit !== "PERCENT") return 0;
    return roundN(ls.value);
  }
  async function scanExistingTextStyles() {
    return (await figma.getLocalTextStylesAsync()).map(existingOf);
  }
  function existingOf(s) {
    const fontSize = roundN(s.fontSize);
    const lineHeightPercent = lhPctOf(s.lineHeight);
    const letterSpacingPercent = lsPctOf(s.letterSpacing);
    return __spreadValues(__spreadValues({
      id: s.id,
      name: s.name,
      fontSize,
      // 등록된 스타일은 사실이라 원값으로 잰다(applyExistingTextStyles의 인덱스와 같은 이유).
      // 스캔이 %로 등록해 둔 스타일은 lhPxOf가 %→px로 환산하므로 클러스터 측정값과 그대로 만난다.
      lineHeight: lhPxOf(fontSize, s.lineHeight),
      letterSpacing: lsPxOf(fontSize, s.letterSpacing),
      family: s.fontName.family,
      style: s.fontName.style
    }, lineHeightPercent ? { lineHeightPercent } : {}), letterSpacingPercent !== 0 ? { letterSpacingPercent } : {});
  }
  async function globalFamilyVars() {
    var _a;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    const tiers = collectionTiers(cols, vars);
    const pluginGlobalId = (_a = ownedCollection(cols, "global")) == null ? void 0 : _a.id;
    const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const list = vars.filter((v) => v.resolvedType === "STRING" && tiers.get(v.variableCollectionId) === 1).sort((a, b) => {
      const pa = a.variableCollectionId === pluginGlobalId ? 0 : 1;
      const pb = b.variableCollectionId === pluginGlobalId ? 0 : 1;
      return pa - pb || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });
    return (family) => list.find((v) => directValue(v, modeOf) === family);
  }
  function textStepOf(v) {
    const fn = v == null ? void 0 : v.getPluginData;
    try {
      return typeof fn === "function" ? fn.call(v, TEXT_STEP_KEY) || "" : "";
    } catch (e) {
      return "";
    }
  }
  async function styleBoundVar(st, field) {
    var _a;
    const a = (_a = st.boundVariables) == null ? void 0 : _a[field];
    if (!a || typeof a !== "object" || !a.id) return null;
    try {
      return await figma.variables.getVariableByIdAsync(a.id);
    } catch (e) {
      return null;
    }
  }
  async function readSemanticIndex() {
    var _a;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    const tiers = collectionTiers(cols, vars);
    const owned = ownedIds(cols);
    const varById = new Map(vars.map((v) => [v.id, v]));
    const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const resolve = (v) => {
      var _a2;
      let cur = v;
      for (let i = 0; i < 12 && cur; i++) {
        const val = cur.valuesByMode[(_a2 = modeOf.get(cur.variableCollectionId)) != null ? _a2 : ""];
        if (val && typeof val === "object" && val.type === "VARIABLE_ALIAS") cur = varById.get(val.id);
        else return val;
      }
      return void 0;
    };
    const colIdx = new Map(cols.map((c, i) => [c.id, i]));
    const rank = (id) => {
      var _a2;
      return (owned.has(id) ? 1e6 : 0) + ((_a2 = colIdx.get(id)) != null ? _a2 : 0);
    };
    const existing = /* @__PURE__ */ new Map();
    const byName3 = /* @__PURE__ */ new Map();
    for (const v of vars.filter((x) => tiers.get(x.variableCollectionId) === 2).sort((a, b) => rank(a.variableCollectionId) - rank(b.variableCollectionId))) {
      const val = resolve(v);
      const k = typeof val === "number" || typeof val === "string" ? valueKey(val) : "";
      const arr = existing.get(v.name);
      if (!arr) existing.set(v.name, k ? [k] : []);
      else if (k && !arr.includes(k)) arr.push(k);
      byName3.set(v.name, [...(_a = byName3.get(v.name)) != null ? _a : [], { key: k, v }]);
    }
    const globalNames = pluginGlobalNames(cols, vars);
    return { cols, existing, byName: byName3, globalNames };
  }
  async function placeTextRoleVars(reqs, globalOf) {
    if (!reqs.length) return [];
    const idx = await readSemanticIndex();
    const stepBases = new Set(reqs.filter((r) => r.step).map((r) => r.base));
    const canReuse = (name, value, base) => {
      var _a;
      if (idx.globalNames.has(name)) return false;
      const step = stepBases.has(base);
      if (!step && name !== base) return false;
      const need = scopeForSemanticRole(base);
      return ((_a = idx.byName.get(name)) != null ? _a : []).some(({ key, v }) => {
        var _a2;
        return key === value && (!step || !!textStepOf(v)) && (!need || ((_a2 = v.scopes) != null ? _a2 : []).includes("ALL_SCOPES") || need.every((x) => {
          var _a3;
          return ((_a3 = v.scopes) != null ? _a3 : []).includes(x);
        }));
      });
    };
    const names = assignNames(reqs.map((r) => ({ base: r.base, value: valueKey(r.value), count: 1 })), idx.existing, { canReuse });
    let col;
    const made = /* @__PURE__ */ new Map();
    return reqs.map((r) => {
      var _a, _b, _c, _d, _e, _f;
      const value = valueKey(r.value);
      const name = (_a = names.get(`${r.base}\0${value}`)) != null ? _a : r.base;
      if (idx.existing.has(name)) {
        const hit = ((_b = idx.byName.get(name)) != null ? _b : []).find(({ key, v: v2 }) => key === value && (!r.step || !!textStepOf(v2)));
        return { name, v: (_c = hit == null ? void 0 : hit.v) != null ? _c : null };
      }
      if (made.has(name)) return { name, v: (_d = made.get(name)) != null ? _d : null };
      const g = globalOf(r.token);
      if (!g) {
        made.set(name, null);
        return { name, v: null };
      }
      col != null ? col : col = ensureOwnedCollection(idx.cols, "semantic");
      const v = figma.variables.createVariable(name, col, g.resolvedType);
      for (const m of col.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(g));
      v.scopes = scopesForType((_e = scopeForSemanticRole(name)) != null ? _e : scopesOf(g), g.resolvedType);
      if (r.step) {
        try {
          (_f = v.setPluginData) == null ? void 0 : _f.call(v, TEXT_STEP_KEY, r.step);
        } catch (e) {
        }
      }
      made.set(name, v);
      return { name, v };
    });
  }
  async function createSemanticTextStyles(allSpecs, opts = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r;
    const noVars = opts.noVars === true;
    const varSet = !noVars && opts.varTokens ? new Set(opts.varTokens) : null;
    const rowSet = !noVars && opts.rowTokens ? new Set(opts.rowTokens) : null;
    const on = (tok) => !noVars && tok != null && (!varSet || varSet.has(tok));
    const fsTokOf = (v) => numberTokenName("font-size", v);
    const lhTokOf = (v) => numberTokenName("line-height", v);
    const lsTokOf = (v) => numberTokenName("letter-spacing", v);
    const famTokOf = (family) => `font-family/${family}`;
    const fwTokOf = (spec) => spec.fontWeight != null ? numberTokenName("font-weight", spec.fontWeight) : null;
    const res = { created: 0, updated: 0, bound: 0, applied: 0, missing: [], notes: [], styleIds: [] };
    if (!allSpecs.length) return res;
    const existing = await figma.getLocalTextStylesAsync();
    const styleById = new Map(existing.map((s) => [s.id, s]));
    const styleByName = new Map(existing.map((s) => [s.name, s]));
    const anchoredStyle = (spec) => spec.boundStyleId ? styleById.get(spec.boundStyleId) : void 0;
    const specs = [];
    for (const spec of allSpecs) {
      if (!anchoredStyle(spec) && !isIntegerSize(spec.fontSize)) {
        res.missing.push(t("textStyle.missDecimal", { name: spec.name, size: roundN(spec.fontSize) }));
        continue;
      }
      specs.push(spec);
    }
    const decimalAnchor = (st) => !!st && !isIntegerSize(roundN(st.fontSize));
    const renameBlocked = /* @__PURE__ */ new Set();
    const roleRenames = [];
    const roleSpecs = [];
    for (const spec of specs) {
      const st = anchoredStyle(spec);
      if (!st || st.name === spec.name) continue;
      const occupant = styleByName.get(spec.name);
      if (occupant && occupant.id !== st.id) {
        renameBlocked.add(spec.boundStyleId);
        res.missing.push(t("textStyle.missRename", { from: st.name, to: spec.name }));
        continue;
      }
      if (noVars) continue;
      const fsBound = await styleBoundVar(st, "fontSize");
      if (!fsBound || textStepOf(fsBound) || fsBound.name !== `font-size/${st.name}`) continue;
      roleRenames.push({ from: st.name, to: spec.name });
      roleSpecs.push(spec);
    }
    const roleMoved = roleRenames.length ? (await renameTextRoleVars(roleRenames)).moved : [];
    const tokens = [];
    const seen = /* @__PURE__ */ new Set();
    const pushTok = (t2) => {
      if (!seen.has(t2.name)) {
        seen.add(t2.name);
        tokens.push(t2);
      }
    };
    const lhTokens = /* @__PURE__ */ new Map();
    const pushLineHeightTok = (name, px, pct2, fontSize) => {
      const prev = lhTokens.get(name);
      if (!prev) {
        const t2 = pct2 > 0 ? { name, category: "lineHeight", value: pct2, unit: "percent", fontSize, sources: ["lineHeight"] } : { name, category: "lineHeight", value: px, unit: "px", sources: ["lineHeight"] };
        lhTokens.set(name, t2);
        pushTok(t2);
        return;
      }
      const prevPct = prev.unit === "percent" ? Number(prev.value) : 0;
      if (prevPct === pct2 && (pct2 === 0 || prev.fontSize === fontSize)) return;
      prev.value = px;
      prev.unit = "px";
      prev.fontSize = void 0;
      res.notes.push(t("textStyle.noteLhPx", { name }));
    };
    const lsTokens = /* @__PURE__ */ new Map();
    const pushLetterSpacingTok = (name, px, pct2, fontSize) => {
      const prev = lsTokens.get(name);
      if (!prev) {
        const t2 = pct2 !== 0 ? { name, category: "letterSpacing", value: pct2, unit: "percent", fontSize, sources: ["letterSpacing"] } : { name, category: "letterSpacing", value: px, unit: "px", sources: ["letterSpacing"] };
        lsTokens.set(name, t2);
        pushTok(t2);
        return;
      }
      const prevPct = prev.unit === "percent" ? Number(prev.value) : 0;
      if (prevPct === pct2 && (pct2 === 0 || prev.fontSize === fontSize)) return;
      prev.value = px;
      prev.unit = "px";
      prev.fontSize = void 0;
      res.notes.push(t("textStyle.noteLsPx", { name }));
    };
    const roleReqs = [];
    const pushAlias = (spec, role, step, fontSize, lineHeight, letterSpacing, lineHeightPercent = 0, letterSpacingPercent = 0) => {
      const fsTok = fsTokOf(fontSize);
      if (on(fsTok)) {
        pushTok({ name: fsTok, category: "fontSize", value: fontSize, sources: ["fontSize"] });
        roleReqs.push({ spec, cat: "font-size", req: __spreadValues({ base: `font-size/${role}`, value: fontSize, token: fsTok }, step ? { step } : {}) });
      }
      if (lineHeight > 0 && lineHeightPercent === 0 && Number.isInteger(lineHeight) && on(lhTokOf(lineHeight))) {
        const lhName = lhTokOf(lineHeight);
        pushLineHeightTok(lhName, lineHeight, 0, fontSize);
        roleReqs.push({ spec, cat: "line-height", req: __spreadValues({ base: `line-height/${role}`, value: lineHeight, token: lhName }, step ? { step } : {}) });
      }
      if (letterSpacing !== 0 && letterSpacingPercent === 0 && Number.isInteger(letterSpacing) && on(lsTokOf(letterSpacing))) {
        const lsName = lsTokOf(letterSpacing);
        pushLetterSpacingTok(lsName, letterSpacing, 0, fontSize);
        roleReqs.push({ spec, cat: "letter-spacing", req: __spreadValues({ base: `letter-spacing/${role}`, value: letterSpacing, token: lsName }, step ? { step } : {}) });
      }
    };
    const finalOf = /* @__PURE__ */ new Map();
    for (const s of noVars ? [] : specs) {
      if (anchoredStyle(s)) continue;
      pushAlias(s, (_a = s.step) != null ? _a : s.name, s.step, s.fontSize, s.lineHeight, s.letterSpacing, (_b = s.lineHeightPercent) != null ? _b : 0, (_c = s.letterSpacingPercent) != null ? _c : 0);
    }
    {
      const cols0 = await figma.variables.getLocalVariableCollectionsAsync();
      const semId0 = (_d = ownedCollection(cols0, "semantic")) == null ? void 0 : _d.id;
      const semNames = /* @__PURE__ */ new Set();
      if (semId0) {
        for (const v of await figma.variables.getLocalVariablesAsync())
          if (v.variableCollectionId === semId0) semNames.add(v.name);
      }
      for (const s of noVars ? [] : specs) {
        const st = anchoredStyle(s);
        if (!st) continue;
        const fsBound = await styleBoundVar(st, "fontSize");
        if (fsBound && textStepOf(fsBound)) {
          const lhBound = await styleBoundVar(st, "lineHeight");
          const lsBound = await styleBoundVar(st, "letterSpacing");
          finalOf.set(s, __spreadValues(__spreadValues({ "font-size": fsBound.name }, lhBound ? { "line-height": lhBound.name } : {}), lsBound ? { "letter-spacing": lsBound.name } : {}));
          continue;
        }
        if (semNames.has(`font-size/${s.name}`)) continue;
        if (decimalAnchor(st)) continue;
        const fontSize = roundN(st.fontSize);
        pushAlias(s, s.name, void 0, fontSize, lhPxOf(fontSize, st.lineHeight), lsPxOf(fontSize, st.letterSpacing), lhPctOf(st.lineHeight), lsPctOf(st.letterSpacing));
      }
    }
    for (const s of noVars ? [] : specs) {
      const fwTok = fwTokOf(s);
      if (fwTok && on(fwTok)) pushTok({ name: fwTok, category: "fontWeight", value: s.fontWeight, sources: ["fontWeight"] });
    }
    const made = tokens.length ? await createTokens(tokens, 16) : null;
    const varOfName = /* @__PURE__ */ new Map();
    if (roleReqs.length) {
      const allVars = new Map((await figma.variables.getLocalVariablesAsync()).map((v) => [v.id, v]));
      const placed = await placeTextRoleVars(
        roleReqs.map((r) => r.req),
        (token) => {
          const id = made == null ? void 0 : made.globalOf.get(token);
          return id ? allVars.get(id) : void 0;
        }
      );
      roleReqs.forEach((r, i) => {
        var _a2;
        const p = placed[i];
        finalOf.set(r.spec, __spreadProps(__spreadValues({}, (_a2 = finalOf.get(r.spec)) != null ? _a2 : {}), { [r.cat]: p.name }));
        if (p.v) varOfName.set(p.name, p.v);
      });
    }
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const semId = (_e = ownedCollection(cols, "semantic")) == null ? void 0 : _e.id;
    const semByName = /* @__PURE__ */ new Map();
    if (semId) {
      for (const v of await figma.variables.getLocalVariablesAsync())
        if (v.variableCollectionId === semId) semByName.set(v.name, v);
    }
    const familyVarFor = await globalFamilyVars();
    const roleVar = (name) => {
      var _a2;
      return (_a2 = varOfName.get(name)) != null ? _a2 : semByName.get(name);
    };
    for (const spec of specs) {
      const anchored = anchoredStyle(spec);
      if (anchored && spec.boundStyleId && renameBlocked.has(spec.boundStyleId)) {
        continue;
      }
      let style = anchored != null ? anchored : styleByName.get(spec.name);
      const created = !style;
      const isRename = !!anchored;
      const setName = (st) => {
        if (st.name === spec.name) return;
        styleByName.delete(st.name);
        st.name = spec.name;
      };
      try {
        let loaded = null;
        let regularFallback = false;
        if (!isRename) {
          const wanted = { family: spec.family, style: spec.style };
          try {
            await figma.loadFontAsync(wanted);
            loaded = wanted;
          } catch (e) {
            try {
              const fb = { family: spec.family, style: "Regular" };
              await figma.loadFontAsync(fb);
              loaded = fb;
              regularFallback = true;
              res.missing.push(t("textStyle.missStyle", { name: spec.name, style: spec.style }));
            } catch (e2) {
              res.missing.push(t("textStyle.missFamily", { name: spec.name, family: spec.family }));
              continue;
            }
          }
        } else {
          const fn = style.fontName;
          try {
            await figma.loadFontAsync(fn);
          } catch (e) {
            setName(style);
            res.missing.push(t("textStyle.missFontKeep", { name: spec.name, font: `${fn.family} ${fn.style}` }));
            styleByName.set(spec.name, style);
            continue;
          }
        }
        if (!style) style = figma.createTextStyle();
        setName(style);
        const lhPct = (_f = spec.lineHeightPercent) != null ? _f : 0;
        const lsPct = (_g = spec.letterSpacingPercent) != null ? _g : 0;
        const fwTok = fwTokOf(spec);
        const fwOn = on(fwTok);
        let wroteFontName = false;
        if (!isRename && loaded) {
          const bv = !created ? (_h = style.boundVariables) != null ? _h : {} : {};
          const keep = (field, isOn) => !!bv[field] && !isOn;
          if (!keep("fontFamily", on(famTokOf(spec.family))) && !keep("fontWeight", fwOn) && !bv.fontStyle) {
            style.fontName = loaded;
            wroteFontName = true;
          }
          if (!keep("fontSize", on(fsTokOf(spec.fontSize)))) style.fontSize = spec.fontSize;
          if (!keep("lineHeight", on(lhTokOf(spec.lineHeight))))
            style.lineHeight = spec.lineHeight > 0 ? lhPct > 0 ? { value: lhPct, unit: "PERCENT" } : { value: spec.lineHeight, unit: "PIXELS" } : { unit: "AUTO" };
          if (!keep("letterSpacing", on(lsTokOf(spec.letterSpacing))))
            style.letterSpacing = lsPct !== 0 ? { value: lsPct, unit: "PERCENT" } : { value: spec.letterSpacing, unit: "PIXELS" };
        } else if (lhPct > 0 || lsPct !== 0) {
          if (lhPct > 0) {
            if ((_i = style.boundVariables) == null ? void 0 : _i.lineHeight) res.notes.push(t("textStyle.noteKeepLh", { name: spec.name, n: lhPct }));
            else style.lineHeight = { value: lhPct, unit: "PERCENT" };
          }
          if (lsPct !== 0) {
            if ((_j = style.boundVariables) == null ? void 0 : _j.letterSpacing) res.notes.push(t("textStyle.noteKeepLs", { name: spec.name, n: lsPct }));
            else style.letterSpacing = { value: lsPct, unit: "PERCENT" };
          }
        }
        if (!noVars) {
          const bindRole = style.name;
          const fin = (_k = finalOf.get(spec)) != null ? _k : {};
          const fsNow = isRename ? roundN(style.fontSize) : spec.fontSize;
          const lhNow = isRename ? lhPxOf(fsNow, style.lineHeight) : spec.lineHeight;
          const lsNow = isRename ? lsPxOf(fsNow, style.letterSpacing) : spec.letterSpacing;
          const famNow = isRename ? style.fontName.family : spec.family;
          let noRowHit = false;
          const target = (tok) => {
            if (rowSet && !rowSet.has(tok)) noRowHit = true;
          };
          if (!(isRename && decimalAnchor(style))) target(fsTokOf(fsNow));
          if (on(fsTokOf(fsNow))) {
            const fsName = (_l = fin["font-size"]) != null ? _l : `font-size/${bindRole}`;
            const fsVar = roleVar(fsName);
            if (fsVar) {
              style.setBoundVariable("fontSize", fsVar);
              res.bound++;
            } else if (!(isRename && decimalAnchor(style))) res.missing.push(t("textStyle.missVar", { name: bindRole, var: fsName }));
          }
          if (lhNow > 0 && Number.isInteger(lhNow) && lhPctOf(style.lineHeight) === 0) target(lhTokOf(lhNow));
          if ((spec.lineHeight > 0 || isRename) && on(lhTokOf(lhNow))) {
            const pctNow = lhPctOf(style.lineHeight);
            if (pctNow > 0) {
              if ((_m = style.boundVariables) == null ? void 0 : _m.lineHeight) style.setBoundVariable("lineHeight", null);
              res.notes.push(t("textStyle.noteLhPct", { role: bindRole, n: pctNow }));
            } else {
              const lhName = (_n = fin["line-height"]) != null ? _n : `line-height/${bindRole}`;
              const lhVar = roleVar(lhName);
              if (lhVar) {
                style.setBoundVariable("lineHeight", lhVar);
                res.bound++;
              } else if (spec.lineHeight > 0 && Number.isInteger(spec.lineHeight) && !(isRename && decimalAnchor(style))) res.missing.push(t("textStyle.missVar", { name: bindRole, var: lhName }));
            }
          }
          if (lsNow !== 0 && Number.isInteger(lsNow) && lsPctOf(style.letterSpacing) === 0) target(lsTokOf(lsNow));
          if ((spec.letterSpacing !== 0 || isRename) && on(lsTokOf(lsNow))) {
            const lsPctNow = lsPctOf(style.letterSpacing);
            if (lsPctNow !== 0) {
              if ((_o = style.boundVariables) == null ? void 0 : _o.letterSpacing) style.setBoundVariable("letterSpacing", null);
              res.notes.push(t("textStyle.noteLsPct", { role: bindRole, n: lsPctNow }));
            } else {
              const lsName = (_p = fin["letter-spacing"]) != null ? _p : `letter-spacing/${bindRole}`;
              const lsVar = roleVar(lsName);
              if (lsVar) {
                style.setBoundVariable("letterSpacing", lsVar);
                res.bound++;
              } else if (spec.letterSpacing !== 0 && Number.isInteger(spec.letterSpacing) && !(isRename && decimalAnchor(style))) res.missing.push(t("textStyle.missVar", { name: bindRole, var: lsName }));
            }
          }
          target(famTokOf(famNow));
          if (on(famTokOf(famNow))) {
            const famVar = familyVarFor(style.fontName.family);
            if (famVar) {
              style.setBoundVariable("fontFamily", famVar);
              res.bound++;
            }
          }
          const fwAllowed = fwTok != null && !regularFallback && (isRename ? !((_q = style.boundVariables) == null ? void 0 : _q.fontStyle) : wroteFontName);
          if (fwAllowed) {
            target(fwTok);
            if (fwOn) {
              const id = made == null ? void 0 : made.globalOf.get(fwTok);
              const fwVar = id ? await figma.variables.getVariableByIdAsync(id) : null;
              let ok = false;
              if (fwVar) {
                try {
                  style.setBoundVariable("fontWeight", fwVar);
                  res.bound++;
                  ok = true;
                } catch (e) {
                }
              }
              if (!ok) res.missing.push(t("textStyle.missVar", { name: bindRole, var: fwTok }));
            }
          }
          if (noRowHit) res.noRow = ((_r = res.noRow) != null ? _r : 0) + 1;
        }
        res[created ? "created" : "updated"]++;
        if (!res.styleIds.includes(style.id)) res.styleIds.push(style.id);
        styleByName.set(style.name, style);
      } catch (e) {
        res.missing.push(t("textStyle.missError", { name: spec.name, error: explainError(e instanceof Error ? e.message : String(e)).message }));
        if (style) styleByName.set(style.name, style);
      }
    }
    for (let i = 0; i < roleSpecs.length; i++) {
      const spec = roleSpecs[i];
      const st = anchoredStyle(spec);
      const ids = new Set(roleMoved.filter((m) => m.pair === i).map((m) => m.id));
      if (!st || !ids.size || st.name === spec.name) continue;
      const orig = roleRenames[i].from;
      await renameTextRoleVars([{ from: spec.name, to: orig }], { onlyIds: ids });
      const want = new Set(ROLE_VAR_CATS.map((c) => `${c}/${orig}`));
      const stuck = [];
      for (const id of ids) {
        const v = await figma.variables.getVariableByIdAsync(id);
        if (v && !want.has(v.name)) stuck.push(v.name);
      }
      if (stuck.length) res.missing.push(t("textStyle.missRoleStuck", { name: st.name, vars: stuck.join(", ") }));
    }
    return res;
  }
  var ROLE_VAR_CATS = ["font-size", "line-height", "letter-spacing"];
  function finalNameTaken(cands, others) {
    var _a;
    const out = /* @__PURE__ */ new Set();
    for (; ; ) {
      const count = /* @__PURE__ */ new Map();
      const add2 = (n) => {
        var _a2;
        return void count.set(n, ((_a2 = count.get(n)) != null ? _a2 : 0) + 1);
      };
      for (const n of others) add2(n);
      for (const c of cands) add2(out.has(c.key) ? c.from : c.to);
      let grew = false;
      for (const c of cands)
        if (!out.has(c.key) && ((_a = count.get(c.to)) != null ? _a : 0) > 1) {
          out.add(c.key);
          grew = true;
        }
      if (!grew) return out;
    }
  }
  function twoPhaseRename(jobs) {
    const trySet = (j, name) => {
      try {
        j.set(name);
        return true;
      } catch (e) {
        return false;
      }
    };
    const status = /* @__PURE__ */ new Map();
    const failed = /* @__PURE__ */ new Set();
    for (const j of jobs) if (!trySet(j, j.tmp)) failed.add(j.key);
    for (const j of jobs) if (!failed.has(j.key) && !trySet(j, j.to)) failed.add(j.key);
    for (const j of jobs) status.set(j.key, "renamed");
    if (!failed.size) return status;
    const back = new Set(failed);
    for (let grew = true; grew; ) {
      grew = false;
      const reclaim = new Set(jobs.filter((j) => back.has(j.key)).map((j) => j.from));
      for (const j of jobs)
        if (!back.has(j.key) && reclaim.has(j.to)) {
          back.add(j.key);
          grew = true;
        }
    }
    const backJobs = jobs.filter((j) => back.has(j.key));
    const cur = (j) => {
      try {
        return j.get();
      } catch (e) {
        return "";
      }
    };
    for (const j of backJobs) if (cur(j) !== j.from) trySet(j, j.tmp);
    for (const j of backJobs) if (cur(j) !== j.from) trySet(j, j.from);
    for (const j of backJobs) status.set(j.key, cur(j) !== j.from ? "error-stuck" : failed.has(j.key) ? "error" : "error-chain");
    return status;
  }
  var varTmpName = (id) => `__dsl_tmp_${id.replace(/[^A-Za-z0-9_-]/g, "_")}`;
  async function renameTextRoleVars(pairs, opts = {}) {
    var _a;
    const res = { renamed: 0, taken: 0, error: 0, stuck: [], moved: [] };
    if (!pairs.length) return res;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const semId = (_a = ownedCollection(cols, "semantic")) == null ? void 0 : _a.id;
    if (!semId) return res;
    const vars = (await figma.variables.getLocalVariablesAsync()).filter((v) => v.variableCollectionId === semId);
    const byName3 = /* @__PURE__ */ new Map();
    for (const v of vars) if (!byName3.has(v.name)) byName3.set(v.name, v);
    const cands = [];
    const picked = /* @__PURE__ */ new Set();
    pairs.forEach((p, pair) => {
      if (p.from === p.to) return;
      for (const cat of ROLE_VAR_CATS) {
        const v = byName3.get(`${cat}/${p.from}`);
        if (!v || picked.has(v.id) || isManualVar(v) || textStepOf(v) || opts.onlyIds && !opts.onlyIds.has(v.id)) continue;
        picked.add(v.id);
        cands.push({ key: v.id, from: v.name, to: `${cat}/${p.to}`, v, pair });
      }
    });
    if (!cands.length) return res;
    const taken = finalNameTaken(cands, vars.filter((v) => !picked.has(v.id)).map((v) => v.name));
    res.taken = taken.size;
    const live = cands.filter((c) => !taken.has(c.key));
    const status = twoPhaseRename(
      live.map((c) => ({
        key: c.key,
        from: c.from,
        to: c.to,
        tmp: varTmpName(c.v.id),
        get: () => c.v.name,
        set: (n) => {
          c.v.name = n;
        }
      }))
    );
    for (const c of live) {
      const st = status.get(c.key);
      if (st === "renamed") {
        res.renamed++;
        res.moved.push({ id: c.v.id, pair: c.pair });
      } else {
        res.error++;
        if (st === "error-stuck") res.stuck.push(c.v.name);
      }
    }
    return res;
  }
  function typoKey(t2) {
    var _a, _b, _c, _d;
    const fontSize = roundN(t2.fontSize);
    const lh = t2.lineHeight !== figma.mixed && t2.lineHeight && t2.lineHeight.unit === "AUTO" ? "auto" : String(lhPxOf(fontSize, t2.lineHeight));
    return [
      fontSize,
      lh,
      lsPxOf(fontSize, t2.letterSpacing),
      t2.fontName.family,
      t2.fontName.style,
      (_a = t2.textCase) != null ? _a : "ORIGINAL",
      (_b = t2.textDecoration) != null ? _b : "NONE",
      roundN((_c = t2.paragraphSpacing) != null ? _c : 0),
      roundN((_d = t2.paragraphIndent) != null ? _d : 0)
    ].join("|");
  }
  function isMixedTypography(t2) {
    return t2.fontSize === figma.mixed || t2.fontName === figma.mixed || t2.lineHeight === figma.mixed || t2.letterSpacing === figma.mixed || t2.textCase === figma.mixed || t2.textDecoration === figma.mixed;
  }
  var STYLE_TEXT_VAR_FIELDS = ["fontFamily", "fontSize", "fontStyle", "fontWeight", "letterSpacing", "lineHeight", "paragraphSpacing", "paragraphIndent"];
  function unbindStyleTextVars(t2) {
    var _a;
    const bv = t2.boundVariables;
    if (!bv) return;
    const len = typeof t2.characters === "string" ? t2.characters.length : 0;
    const node = t2;
    for (const f of STYLE_TEXT_VAR_FIELDS) {
      const e = bv[f];
      if (!(Array.isArray(e) ? e.length > 0 : !!e)) continue;
      if (len > 0 && node.setRangeBoundVariable) node.setRangeBoundVariable(0, len, f, null);
      try {
        (_a = node.setBoundVariable) == null ? void 0 : _a.call(node, f, null);
      } catch (e2) {
      }
    }
  }
  async function loadTextFonts(t2, loaded) {
    const len = typeof t2.characters === "string" ? t2.characters.length : 0;
    const fonts = len > 0 && typeof t2.getRangeAllFontNames === "function" ? t2.getRangeAllFontNames(0, len) : t2.fontName !== figma.mixed ? [t2.fontName] : [];
    for (const fn of fonts) {
      const k = `${fn.family} ${fn.style}`;
      if (loaded.has(k)) continue;
      await figma.loadFontAsync(fn);
      loaded.add(k);
    }
  }
  async function attachTextStyle(t2, styleId, loaded) {
    await loadTextFonts(t2, loaded);
    unbindStyleTextVars(t2);
    await t2.setTextStyleIdAsync(styleId);
  }
  function hasTextStyle(t2) {
    const id = t2.textStyleId;
    return id === figma.mixed || typeof id === "string" && id !== "";
  }
  function insideInstance(node) {
    for (let p = node.parent; p; p = p.parent) if (p.type === "INSTANCE") return true;
    return false;
  }
  function pageOfNode(n) {
    let p = n;
    while (p && p.type !== "PAGE") p = p.parent;
    return p != null ? p : null;
  }
  async function remoteTextStyles(roots, extraIds = []) {
    const cur = figma.currentPage;
    const pages = /* @__PURE__ */ new Set();
    if (cur) pages.add(cur);
    for (const r of roots) {
      const pg = pageOfNode(r);
      if (pg) pages.add(pg);
    }
    const ids = new Set(extraIds.filter((x) => typeof x === "string" && x !== ""));
    for (const pg of pages) {
      if (typeof pg.findAllWithCriteria !== "function") continue;
      if (pg !== cur) {
        try {
          await pg.loadAsync();
        } catch (e) {
        }
      }
      for (const t2 of pg.findAllWithCriteria({ types: ["TEXT"] })) {
        const id = t2.textStyleId;
        if (typeof id === "string" && id !== "") ids.add(id);
      }
    }
    const out = [];
    for (const id of ids) {
      try {
        const st = await figma.getStyleByIdAsync(id);
        if (st && st.type === "TEXT" && st.remote) out.push(st);
      } catch (e) {
      }
    }
    return out;
  }
  async function textStyleIndex(remote = []) {
    const styleByKey = /* @__PURE__ */ new Map();
    for (const s of await figma.getLocalTextStylesAsync()) {
      const k = typoKey(s);
      styleByKey.set(k, styleByKey.has(k) ? null : s);
    }
    const localKeys = new Set(styleByKey.keys());
    for (const s of remote) {
      const k = typoKey(s);
      if (localKeys.has(k)) continue;
      const ex = styleByKey.get(k);
      if (ex === void 0) styleByKey.set(k, s);
      else if (ex && ex.id !== s.id) styleByKey.set(k, null);
    }
    return styleByKey;
  }
  function planTexts(nodes) {
    const texts = [];
    const inInstance = [];
    for (const n of nodes) {
      if (insideInstance(n)) walkText(n, inInstance);
      else walkText(n, texts, inInstance);
    }
    return { texts, inInstance };
  }
  function textStyleFor(t2, styleByKey) {
    if (hasTextStyle(t2)) return "hasStyle";
    if (isMixedTypography(t2)) return "mixed";
    const hit = styleByKey.get(typoKey(t2));
    if (hit === void 0) return "noStyle";
    if (hit === null) return "ambiguous";
    return hit;
  }
  async function planExistingTextStyles(nodes) {
    var _a;
    const skipReasons = { hasStyle: 0, noStyle: 0, ambiguous: 0, mixed: 0, instance: 0 };
    let __t = Date.now();
    const __lap = (n) => {
      const x = Date.now();
      perfLog(`planExistingTextStyles \xB7 ${n}`, x - __t);
      __t = x;
    };
    const __remote = await remoteTextStyles(nodes);
    __lap(`remoteTextStyles n=${__remote.length}`);
    const styleByKey = await textStyleIndex(__remote);
    __lap("textStyleIndex");
    const { texts, inInstance } = planTexts(nodes);
    __lap(`planTexts texts=${texts.length}`);
    skipReasons.instance += inInstance.length;
    const rows = /* @__PURE__ */ new Map();
    const noStyle = [];
    for (const t2 of texts) {
      const r = textStyleFor(t2, styleByKey);
      if (typeof r === "string") {
        skipReasons[r]++;
        if (r === "noStyle") noStyle.push(t2);
        continue;
      }
      const row = (_a = rows.get(r.id)) != null ? _a : { styleId: r.id, name: r.name, nodeIds: [] };
      row.nodeIds.push(t2.id);
      rows.set(r.id, row);
    }
    __lap("textStyleFor loop");
    const __nk = await newTextStyleKeys(noStyle);
    __lap(`newTextStyleKeys noStyle=${noStyle.length}`);
    return { rows: [...rows.values()], skipReasons, newKeys: __nk };
  }
  async function newTextStyleKeys(texts) {
    if (!texts.length) return 0;
    const local = new Set((await figma.getLocalTextStylesAsync()).map((s) => tsSig(existingOf(s))));
    const varCache = /* @__PURE__ */ new Map();
    const keys = /* @__PURE__ */ new Set();
    for (const node of texts) {
      const typo = readNodeTypography(node);
      if (!typo) continue;
      const fontSize = roundN(typo.fontSize);
      if (!isIntegerSize(fontSize)) continue;
      const lhMeas = measureLineHeight(fontSize, typo.lineHeight);
      let lineHeight = lhMeas.px;
      if (lhMeas.pct === 0) {
        const fromVar = await percentFromNodeBinding(node, "lineHeight", varCache);
        if (fromVar !== void 0 && fromVar > 0) lineHeight = roundN(fontSize * fromVar / 100);
      }
      const lsMeas = measureLetterSpacing(fontSize, typo.letterSpacing);
      let letterSpacing = lsMeas.px;
      if (lsMeas.pct === 0) {
        const fromVar = await percentFromNodeBinding(node, "letterSpacing", varCache);
        if (fromVar !== void 0 && fromVar !== 0) letterSpacing = roundN(fontSize * fromVar / 100);
      }
      const sig = tsSig({ fontSize, lineHeight, letterSpacing, family: typo.family, style: typo.style });
      if (!local.has(sig)) keys.add(sig);
    }
    return keys.size;
  }
  async function applyTextStyleRows(rows, index) {
    var _a, _b;
    const skipReasons = { hasStyle: 0, noStyle: 0, ambiguous: 0, mixed: 0, instance: 0 };
    const res = { applied: 0, skipped: 0, skipReasons };
    const nodeById = /* @__PURE__ */ new Map();
    for (const row of rows) for (const id of row.nodeIds) if (!nodeById.has(id)) nodeById.set(id, await figma.getNodeByIdAsync(id).catch(() => null));
    const styleByKey = index != null ? index : await textStyleIndex(await remoteTextStyles([...nodeById.values()].filter((n) => !!n), rows.map((r) => r.styleId)));
    const loaded = /* @__PURE__ */ new Set();
    for (const row of rows) {
      for (const id of row.nodeIds) {
        const t2 = (_a = nodeById.get(id)) != null ? _a : null;
        if (!t2 || t2.type !== "TEXT") {
          skipReasons.noStyle++;
          res.skipped++;
          continue;
        }
        const r = textStyleFor(t2, styleByKey);
        if (typeof r === "string" || r.id !== row.styleId) {
          skipReasons[typeof r === "string" ? r : "noStyle"]++;
          res.skipped++;
          continue;
        }
        try {
          await attachTextStyle(t2, r.id, loaded);
          res.applied++;
          ((_b = res.appliedIds) != null ? _b : res.appliedIds = []).push(id);
        } catch (e) {
        }
      }
    }
    return res;
  }
  async function dropRemoteClusters(clusters, nodeById, roots, anchored) {
    const remote = await remoteTextStyles(roots);
    if (!remote.length) return clusters;
    const index = await textStyleIndex(remote);
    const keyOfRemote = new Map(remote.map((r) => [r.id, typoKey(r)]));
    const resolved = (t2) => {
      if (insideInstance(t2)) return null;
      const sid = t2.textStyleId;
      if (typeof sid === "string" && sid !== "") {
        if (!keyOfRemote.has(sid) || isMixedTypography(t2)) return null;
        return typoKey(t2) === keyOfRemote.get(sid) ? sid : null;
      }
      const r = textStyleFor(t2, index);
      return typeof r !== "string" && keyOfRemote.has(r.id) ? r.id : null;
    };
    return clusters.filter((c) => {
      var _a;
      if (anchored(c)) return true;
      const ids = (_a = c.nodeIds) != null ? _a : [];
      if (!ids.length) return true;
      let one = null;
      for (const id of ids) {
        const t2 = nodeById.get(id);
        const got = t2 ? resolved(t2) : null;
        if (!got || one && one !== got) return true;
        one = got;
      }
      return false;
    });
  }
  async function textStyleCandidateTest(roots = []) {
    const hasText = roots.some((r) => r.type === "TEXT" || (typeof r.findAllWithCriteria === "function" ? r.findAllWithCriteria({ types: ["TEXT"] }).length > 0 : "children" in r));
    if (roots.length && !hasText) return () => false;
    const styleByKey = await textStyleIndex(await remoteTextStyles(roots));
    return (t2) => !insideInstance(t2) && typeof textStyleFor(t2, styleByKey) !== "string";
  }
  async function applyRegisteredTextStyles(roots, styleIds) {
    var _a, _b, _c;
    const applyReasons = { hasStyle: 0, instance: 0, ambiguous: 0 };
    const out = { applied: 0, applySkipped: 0, applyReasons };
    if (!styleIds.length) return out;
    const ids = new Set(styleIds);
    const idByKey = /* @__PURE__ */ new Map();
    for (const st of await figma.getLocalTextStylesAsync()) if (ids.has(st.id)) idByKey.set(typoKey(st), st.id);
    if (!idByKey.size) return out;
    const keyOf2 = (t2) => isMixedTypography(t2) ? void 0 : typoKey(t2);
    const plan = planTexts(roots);
    const skipped = (k) => {
      applyReasons[k]++;
      out.applySkipped++;
    };
    for (const t2 of plan.inInstance) if (idByKey.has((_a = keyOf2(t2)) != null ? _a : "\0")) skipped("instance");
    const rows = /* @__PURE__ */ new Map();
    const styleByKey = await textStyleIndex(await remoteTextStyles(roots));
    for (const t2 of plan.texts) {
      const k = keyOf2(t2);
      if (k === void 0 || !idByKey.has(k)) continue;
      const r = textStyleFor(t2, styleByKey);
      if (r === "hasStyle") {
        if (t2.textStyleId !== idByKey.get(k)) skipped("hasStyle");
        continue;
      }
      if (r === "ambiguous") {
        skipped("ambiguous");
        continue;
      }
      if (typeof r === "string" || !ids.has(r.id)) continue;
      const arr = (_b = rows.get(r.id)) != null ? _b : [];
      arr.push(t2.id);
      rows.set(r.id, arr);
    }
    if (rows.size) {
      const r = await applyTextStyleRows([...rows].map(([styleId, nodeIds]) => ({ styleId, nodeIds })), styleByKey);
      out.applied = r.applied;
      if ((_c = r.appliedIds) == null ? void 0 : _c.length) out.appliedIds = r.appliedIds;
    }
    return out;
  }
  var VarNameError = class extends Error {
  };
  var VarGoneError = class extends Error {
  };
  var USER_COLLECTION_NAME = "Variables";
  async function editValueToFigma(ev) {
    if (ev.kind === "color") return __spreadProps(__spreadValues({}, hexToRgb(ev.hex)), { a: Math.max(0, Math.min(1, ev.alpha)) });
    if (ev.kind === "number") return ev.value;
    if (ev.kind === "string") return ev.text;
    if (ev.kind === "bool") return ev.value;
    const target = await figma.variables.getVariableByIdAsync(ev.targetId).catch(() => null);
    if (!target) throw new Error("alias target not found");
    return figma.variables.createVariableAlias(target);
  }
  function markManual(v) {
    var _a;
    try {
      (_a = v.setPluginData) == null ? void 0 : _a.call(v, MANUAL_KEY, "1");
    } catch (e) {
    }
  }
  function dropQuietly(x) {
    var _a;
    try {
      (_a = x == null ? void 0 : x.remove) == null ? void 0 : _a.call(x);
    } catch (e) {
    }
  }
  async function createManualVariable(input) {
    var _a, _b;
    let col;
    let newCollection = false;
    if (input.collectionId) {
      col = (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.id === input.collectionId);
      if (!col) throw new VarGoneError("collection not found");
    } else {
      col = figma.variables.createVariableCollection(USER_COLLECTION_NAME);
      newCollection = true;
    }
    let v;
    try {
      v = figma.variables.createVariable(input.name, col, input.varType);
    } catch (e) {
      if (newCollection) dropQuietly(col);
      throw new VarNameError(e instanceof Error ? e.message : String(e));
    }
    try {
      const def = col.defaultModeId;
      const defVal = (_a = input.values[def]) != null ? _a : input.values["*"];
      if (!defVal) throw new Error("default mode value required");
      for (const m of col.modes) {
        const ev = m.modeId === def ? defVal : (_b = input.values[m.modeId]) != null ? _b : defVal;
        v.setValueForMode(m.modeId, await editValueToFigma(ev));
      }
      if (input.scopes) v.scopes = input.scopes;
      markManual(v);
    } catch (e) {
      dropQuietly(v);
      if (newCollection) dropQuietly(col);
      throw e;
    }
    return { variable: v, newCollection };
  }
  async function duplicateVariable(id) {
    var _a, _b, _c;
    const src = await figma.variables.getVariableByIdAsync(id).catch(() => null);
    if (!src || src.remote) throw new VarGoneError("variable not found");
    const col = (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.id === src.variableCollectionId);
    if (!col) throw new VarGoneError("collection not found");
    const taken = new Set((await figma.variables.getLocalVariablesAsync()).filter((v) => v.variableCollectionId === col.id).map((v) => v.name));
    const nv = figma.variables.createVariable(duplicateName(src.name, taken), col, src.resolvedType);
    try {
      for (const [modeId, raw] of Object.entries(src.valuesByMode)) {
        if (raw === void 0 || raw === null) continue;
        const val = typeof raw === "object" && raw.type === "VARIABLE_ALIAS" ? { type: "VARIABLE_ALIAS", id: raw.id } : raw;
        nv.setValueForMode(modeId, val);
      }
      nv.scopes = [...(_a = scopesOf(src)) != null ? _a : []];
      nv.description = (_b = src.description) != null ? _b : "";
      nv.hiddenFromPublishing = !!src.hiddenFromPublishing;
      const cs = (_c = src.codeSyntax) != null ? _c : {};
      for (const [platform, value] of Object.entries(cs)) {
        if (value) nv.setVariableCodeSyntax(platform, value);
      }
      markManual(nv);
    } catch (e) {
      dropQuietly(nv);
      throw e;
    }
    return nv;
  }
  async function deleteVariable(id) {
    const v = await figma.variables.getVariableByIdAsync(id).catch(() => null);
    if (!v || v.remote) throw new VarGoneError("variable not found");
    const name = v.name;
    v.remove();
    return name;
  }

  // src/lib/applyVar.ts
  var ALWAYS = "always";
  function colorKeyOf(c, alpha) {
    const o = c;
    if (!o || typeof o !== "object" || typeof o.r !== "number" || typeof o.g !== "number" || typeof o.b !== "number") return null;
    const a = typeof alpha === "number" ? alpha : typeof o.a === "number" ? o.a : 1;
    return valueKeyOf("color", rgbToHex({ r: o.r, g: o.g, b: o.b }), a);
  }
  var numKeyOf = (x) => typeof x === "number" && Number.isFinite(x) ? valueKeyOf("num", x) : null;
  var isMixed = (x) => typeof figma !== "undefined" && x === figma.mixed;
  async function colorAfter(node, v) {
    return [colorKeyOf(await valueFor(v, node))];
  }
  function paintBefore(list) {
    if (!Array.isArray(list)) return [ALWAYS];
    const i = visibleSolidIdx(list);
    if (i < 0) return [ALWAYS];
    const p = list[i];
    return [colorKeyOf(p.color, typeof p.opacity === "number" ? p.opacity : 1)];
  }
  function fieldsBefore(node, fields) {
    const n = node;
    return fields.map((f) => isMixed(n[f]) ? ALWAYS : numKeyOf(n[f]));
  }
  async function fieldsAfter(node, fields, v) {
    const n = node;
    let fallback;
    const out = [];
    for (const f of fields) {
      const k = numKeyOf(n[f]);
      if (k != null) out.push(k);
      else {
        if (fallback === void 0) fallback = numKeyOf(await valueFor(v, node));
        out.push(fallback);
      }
    }
    return out;
  }
  var allows = (scopes, need) => scopes.includes("ALL_SCOPES") || need.some((s) => scopes.includes(s));
  var visibleSolidIdx = (list) => {
    if (!Array.isArray(list)) return -1;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (p && p.type === "SOLID" && p.visible !== false) return i;
    }
    return -1;
  };
  var hasVisible = (list) => Array.isArray(list) && list.some((p) => p && p.visible !== false);
  var newSolid = () => ({ type: "SOLID", color: { r: 0, g: 0, b: 0 }, opacity: 1, visible: true, blendMode: "NORMAL" });
  async function detachStyle(node, field) {
    const n = node;
    if (!(field in n) || !n[field] || typeof n[field] !== "string") return;
    const setter = `set${field[0].toUpperCase()}${field.slice(1)}Async`;
    try {
      const fn = n[setter];
      if (typeof fn === "function") await fn.call(n, "");
      else n[field] = "";
    } catch (e) {
    }
  }
  function fillProp(textOnly) {
    return {
      scopeOk: (scopes, node) => allows(scopes, fillScopesFor(node.type)),
      check(node, create) {
        if (textOnly ? node.type !== "TEXT" : node.type === "TEXT") return "no-prop";
        if (node.type === "GROUP" || node.type === "SLICE" || !("fills" in node)) return "no-prop";
        if (create) return null;
        const fills = node.fills;
        return visibleSolidIdx(fills) >= 0 ? null : "no-prop";
      },
      async run(node, v) {
        const n = node;
        await detachStyle(node, "fillStyleId");
        const fills = n.fills;
        if (!Array.isArray(fills)) {
          n.fills = [figma.variables.setBoundVariableForPaint(newSolid(), "color", v)];
          return null;
        }
        const arr = fills.slice();
        const i = visibleSolidIdx(arr);
        if (i >= 0) arr[i] = figma.variables.setBoundVariableForPaint(arr[i], "color", v);
        else arr.push(figma.variables.setBoundVariableForPaint(newSolid(), "color", v));
        n.fills = arr;
        return null;
      },
      before: (node) => paintBefore(node.fills),
      after: colorAfter
    };
  }
  var strokeColorProp = {
    scopeOk: (scopes) => allows(scopes, ["STROKE_COLOR"]),
    check(node, create) {
      if (node.type === "GROUP" || node.type === "SLICE" || !("strokes" in node)) return "no-prop";
      if (create) return null;
      return visibleSolidIdx(node.strokes) >= 0 ? null : "no-stroke";
    },
    async run(node, v) {
      const n = node;
      await detachStyle(node, "strokeStyleId");
      const strokes = Array.isArray(n.strokes) ? n.strokes.slice() : [];
      const hadVisible = hasVisible(strokes);
      const i = visibleSolidIdx(strokes);
      if (i >= 0) strokes[i] = figma.variables.setBoundVariableForPaint(strokes[i], "color", v);
      else strokes.push(figma.variables.setBoundVariableForPaint(newSolid(), "color", v));
      n.strokes = strokes;
      if (!hadVisible) {
        try {
          n.strokeWeight = 1;
          n.strokeAlign = "INSIDE";
        } catch (e) {
        }
      }
      return null;
    },
    before: (node) => paintBefore(node.strokes),
    after: colorAfter
  };
  var shadowProp = {
    scopeOk: (scopes) => allows(scopes, ["EFFECT_COLOR"]),
    check(node) {
      if (!("effects" in node)) return "no-shadow";
      return shadowIdx(node.effects) >= 0 ? null : "no-shadow";
    },
    async run(node, v) {
      const n = node;
      await detachStyle(node, "effectStyleId");
      const effs = n.effects.slice();
      const i = shadowIdx(effs);
      effs[i] = figma.variables.setBoundVariableForEffect(effs[i], "color", v);
      n.effects = effs;
      return null;
    },
    before(node) {
      const effs = node.effects;
      const i = shadowIdx(effs);
      return [i >= 0 ? colorKeyOf(effs[i].color) : null];
    },
    after: colorAfter
  };
  function shadowIdx(list) {
    if (!Array.isArray(list)) return -1;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (e && (e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW") && e.visible !== false) return i;
    }
    return -1;
  }
  function bindFields(node, fields, v) {
    const n = node;
    for (const f of fields) n.setBoundVariable(f, v);
  }
  var isAutoLayout = (node) => {
    const m = node.layoutMode;
    return m === "HORIZONTAL" || m === "VERTICAL";
  };
  function gapProp(fields) {
    return {
      scopeOk: (scopes) => allows(scopes, ["GAP"]),
      check: (node) => isAutoLayout(node) ? null : "not-autolayout",
      async run(node, v) {
        bindFields(node, fields(node), v);
        return null;
      },
      before: (node) => fieldsBefore(node, fields(node)),
      after: (node, v) => fieldsAfter(node, fields(node), v)
    };
  }
  var CORNER_FIELD = { "top-left": "topLeftRadius", "top-right": "topRightRadius", "bottom-left": "bottomLeftRadius", "bottom-right": "bottomRightRadius" };
  var ALL_CORNERS = ["topLeftRadius", "topRightRadius", "bottomRightRadius", "bottomLeftRadius"];
  function radiusProp(fields) {
    return {
      scopeOk: (scopes) => allows(scopes, ["CORNER_RADIUS"]),
      check: (node) => node.type !== "TEXT" && "topLeftRadius" in node ? null : "no-prop",
      async run(node, v) {
        bindFields(node, fields, v);
        return null;
      },
      before: (node) => fieldsBefore(node, fields),
      after: (node, v) => fieldsAfter(node, fields, v)
    };
  }
  function sizeProp(fields) {
    return {
      scopeOk: (scopes) => allows(scopes, ["WIDTH_HEIGHT"]),
      check: (node) => node.type === "TEXT" || node.type === "GROUP" || !("width" in node) ? "no-prop" : null,
      async run(node, v) {
        const n = node;
        for (const f of fields) {
          const key = f === "width" ? "layoutSizingHorizontal" : "layoutSizingVertical";
          if (key in n && (n[key] === "HUG" || n[key] === "FILL")) {
            try {
              n[key] = "FIXED";
            } catch (e) {
            }
          }
        }
        bindFields(node, fields, v);
        return null;
      },
      before: (node) => fieldsBefore(node, fields),
      after: (node, v) => fieldsAfter(node, fields, v)
    };
  }
  var SIDE_WEIGHT = { top: "strokeTopWeight", right: "strokeRightWeight", bottom: "strokeBottomWeight", left: "strokeLeftWeight" };
  function strokeWeightProp(field) {
    return {
      scopeOk: (scopes) => allows(scopes, ["STROKE_FLOAT"]),
      check(node) {
        if (!(field in node)) return "no-prop";
        return hasVisible(node.strokes) ? null : "no-stroke";
      },
      async run(node, v) {
        bindFields(node, [field], v);
        return null;
      },
      before: (node) => fieldsBefore(node, [field]),
      after: (node, v) => fieldsAfter(node, [field], v)
    };
  }
  var opacityProp = {
    scopeOk: (scopes) => allows(scopes, ["OPACITY"]),
    check: (node) => "opacity" in node ? null : "no-prop",
    async run(node, v) {
      bindFields(node, ["opacity"], v);
      return null;
    },
    before: (node) => fieldsBefore(node, ["opacity"]),
    after: (node, v) => fieldsAfter(node, ["opacity"], v)
  };
  var TEXT_FIELD_SCOPE = { fontSize: "FONT_SIZE", lineHeight: "LINE_HEIGHT", letterSpacing: "LETTER_SPACING", fontFamily: "FONT_FAMILY", fontWeight: "FONT_WEIGHT" };
  var fontListOnce = null;
  var fontList = () => fontListOnce != null ? fontListOnce : fontListOnce = figma.listAvailableFontsAsync().catch(() => []);
  function pickWeightStyle(list, cur, weight) {
    const now = readWeightStyle(cur.style);
    if (!now) return null;
    for (const f of list) {
      if (f.fontName.family !== cur.family) continue;
      const w = readWeightStyle(f.fontName.style);
      if (w && w.weight === weight && w.italic === now.italic) return f.fontName;
    }
    return null;
  }
  async function valueFor(v, node) {
    var _a;
    try {
      const fn = v.resolveForConsumer;
      if (typeof fn === "function") return fn.call(v, node).value;
    } catch (e) {
    }
    let cur = v;
    for (let i = 0; i < 12 && cur; i++) {
      const raw = Object.values((_a = cur.valuesByMode) != null ? _a : {})[0];
      if (raw && typeof raw === "object" && raw.type === "VARIABLE_ALIAS") {
        cur = await figma.variables.getVariableByIdAsync(raw.id).catch(() => null);
      } else return raw;
    }
    return void 0;
  }
  function textProp(field) {
    return {
      scopeOk: (scopes) => allows(scopes, [TEXT_FIELD_SCOPE[field]]),
      check(node) {
        if (node.type !== "TEXT") return "no-prop";
        return node.characters.length ? null : "empty-text";
      },
      async run(node, v) {
        const tn = node;
        const len = tn.characters.length;
        let fonts;
        try {
          fonts = typeof tn.getRangeAllFontNames === "function" ? tn.getRangeAllFontNames(0, len) : [tn.fontName];
          for (const f of fonts) await figma.loadFontAsync(f);
        } catch (e) {
          return "font";
        }
        if (field === "fontFamily") {
          const family = await valueFor(v, node);
          if (typeof family !== "string") return "font";
          try {
            for (const f of fonts) await figma.loadFontAsync({ family, style: f.style });
          } catch (e) {
            return "font";
          }
        }
        if (field === "fontWeight") {
          const weight = await valueFor(v, node);
          if (typeof weight !== "number") return "font";
          const list = await fontList();
          try {
            for (const f of fonts) {
              const next = pickWeightStyle(list, f, weight);
              if (!next) return "font";
              await figma.loadFontAsync(next);
            }
          } catch (e) {
            return "font";
          }
        }
        tn.setRangeBoundVariable(0, len, field, v);
        return null;
      },
      before(node) {
        const n = node;
        if (field === "fontFamily") {
          const fn = n.fontName;
          if (isMixed(fn)) return [ALWAYS];
          return [fn && typeof fn.family === "string" ? valueKeyOf("text", fn.family) : null];
        }
        const raw = n[field];
        if (isMixed(raw)) return [ALWAYS];
        if (field === "fontSize" || field === "fontWeight") return [numKeyOf(raw)];
        const u = raw;
        if (!u || typeof u !== "object" || typeof u.unit !== "string") return [null];
        return [u.unit === "PIXELS" ? numKeyOf(u.value) : ALWAYS];
      },
      // 글꼴 이름 · 글자 숫자 속성(setRangeBoundVariable)의 뒤 값은 그 레이어에서 변수가 풀리는 값이다.
      async after(node, v) {
        const val = await valueFor(v, node);
        return [field === "fontFamily" ? typeof val === "string" ? valueKeyOf("text", val) : null : numKeyOf(val)];
      }
    };
  }
  var PADDING2 = {
    padding: ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
    "padding-x": ["paddingLeft", "paddingRight"],
    "padding-y": ["paddingTop", "paddingBottom"],
    "padding-top": ["paddingTop"],
    "padding-right": ["paddingRight"],
    "padding-bottom": ["paddingBottom"],
    "padding-left": ["paddingLeft"]
  };
  var wraps = (node) => node.layoutWrap === "WRAP";
  var GAP_WORDS = [...Object.keys(PADDING2), "gap", "row-gap", "column-gap"];
  var RADIUS_WORDS = Object.keys(CORNER_FIELD).flatMap((c) => [c, `radius-${c}`]);
  function lastSeg(name) {
    var _a;
    const segs = name.split("/").map((s) => s.trim().toLowerCase());
    return (_a = segs[segs.length - 1]) != null ? _a : "";
  }
  function propsFor(kind, v, node) {
    var _a;
    const last = lastSeg(v.name);
    switch (kind) {
      case "color":
        return [fillProp(node.type === "TEXT"), strokeColorProp, shadowProp];
      case "gap": {
        const w = nameWord(last, GAP_WORDS);
        if (w && PADDING2[w]) {
          const f = PADDING2[w];
          return [gapProp(() => f)];
        }
        if (w === "row-gap") return [gapProp((n) => [wraps(n) ? "counterAxisSpacing" : "itemSpacing"])];
        return [gapProp(() => ["itemSpacing"])];
      }
      case "radius": {
        const w = nameWord(last, RADIUS_WORDS);
        const corner = w ? w.replace(/^radius-/, "") : null;
        return [radiusProp(corner ? [CORNER_FIELD[corner]] : ALL_CORNERS)];
      }
      case "size": {
        const w = nameWord(last, ["width", "height"]);
        return [sizeProp(w === "width" ? ["width"] : w === "height" ? ["height"] : ["width", "height"])];
      }
      case "stroke": {
        const dir = strokeDirOf(last);
        return [strokeWeightProp(dir ? SIDE_WEIGHT[dir] : "strokeWeight")];
      }
      case "opacity":
        return [opacityProp];
      case "text": {
        const f = textFieldOf(v.name, (_a = scopesOf(v)) != null ? _a : []);
        return f ? [textProp(f)] : [];
      }
      default:
        return [];
    }
  }
  function propForTarget(kind, target) {
    var _a;
    if (!((_a = APPLY_TARGETS[kind]) != null ? _a : []).includes(target)) return null;
    switch (target) {
      case "fill":
        return fillProp(false);
      case "text":
        return fillProp(true);
      case "stroke":
        return strokeColorProp;
      case "shadow":
        return shadowProp;
      case "gap":
        return gapProp(() => ["itemSpacing"]);
      case "radius":
        return radiusProp(ALL_CORNERS);
      case "radius-tl":
        return radiusProp(["topLeftRadius"]);
      case "radius-tr":
        return radiusProp(["topRightRadius"]);
      case "radius-bl":
        return radiusProp(["bottomLeftRadius"]);
      case "radius-br":
        return radiusProp(["bottomRightRadius"]);
      default:
        return PADDING2[target] ? gapProp(() => PADDING2[target]) : null;
    }
  }
  async function applyVariableToNodes(nodes, variable, target) {
    var _a;
    const res = { applied: 0, skipped: 0, skipReasons: {}, changed: 0 };
    fontListOnce = null;
    const runProp = async (p, node, create) => {
      let prev = [];
      try {
        prev = p.before(node);
      } catch (e) {
        prev = [];
      }
      const r = await p.run(node, variable, create);
      if (r) {
        skip2(r);
        return;
      }
      res.applied++;
      try {
        const next = await p.after(node, variable);
        if (prev.some((b, i) => b != null && next[i] != null && (b === ALWAYS || b !== next[i]))) res.changed++;
      } catch (e) {
      }
    };
    const skip2 = (r) => {
      var _a2;
      res.skipped++;
      res.skipReasons[r] = ((_a2 = res.skipReasons[r]) != null ? _a2 : 0) + 1;
    };
    const scopes = (_a = scopesOf(variable)) != null ? _a : [];
    const kind = varKind({ name: variable.name, type: variable.resolvedType, scopes });
    for (const node of nodes) {
      try {
        if (kind === "other") {
          skip2("other-kind");
          continue;
        }
        if (target) {
          const p = propForTarget(kind, target);
          if (!p) {
            skip2("no-prop");
            continue;
          }
          if (!targetAllowed(scopes, target)) {
            skip2("no-scope");
            continue;
          }
          const why = p.check(node, true);
          if (why) {
            skip2(why);
            continue;
          }
          if (!p.scopeOk(scopes, node)) {
            skip2("no-scope");
            continue;
          }
          await runProp(p, node, true);
          continue;
        }
        const list = propsFor(kind, variable, node);
        let firstWhy = null;
        let chosen = null;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (!p.scopeOk(scopes, node)) continue;
          const create = i === 0;
          const why = p.check(node, create);
          if (!why) {
            chosen = { p, create };
            break;
          }
          firstWhy != null ? firstWhy : firstWhy = why;
        }
        if (!chosen) {
          skip2(firstWhy != null ? firstWhy : "no-scope");
          continue;
        }
        await runProp(chosen.p, node, chosen.create);
      } catch (e) {
        skip2("error");
      }
    }
    return res;
  }

  // src/lib/unusedVars.ts
  function judgeUnused(vars, roots) {
    var _a, _b;
    const byId = new Map(vars.map((v) => [v.id, v]));
    const used = /* @__PURE__ */ new Set();
    const stack = [...roots].filter((id) => byId.has(id));
    while (stack.length) {
      const id = stack.pop();
      if (used.has(id)) continue;
      used.add(id);
      for (const t2 of (_b = (_a = byId.get(id)) == null ? void 0 : _a.targets) != null ? _b : []) if (byId.has(t2) && !used.has(t2)) stack.push(t2);
    }
    const pointed = /* @__PURE__ */ new Set();
    for (const v of vars) for (const t2 of v.targets) if (t2 !== v.id) pointed.add(t2);
    const out = /* @__PURE__ */ new Map();
    for (const v of vars) if (!used.has(v.id)) out.set(v.id, pointed.has(v.id) ? "chain" : "none");
    return out;
  }
  function collectAliasIds(value, into, seen = /* @__PURE__ */ new Set()) {
    if (!value || typeof value !== "object") return;
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      for (const x of value) collectAliasIds(x, into, seen);
      return;
    }
    const o = value;
    if (o.type === "VARIABLE_ALIAS" && typeof o.id === "string") into.add(o.id);
    if (typeof o.variableId === "string") into.add(o.variableId);
    for (const k of Object.keys(o)) {
      let v;
      try {
        v = o[k];
      } catch (e) {
        continue;
      }
      if (v && typeof v === "object") collectAliasIds(v, into, seen);
    }
  }
  var NODE_PROPS = ["boundVariables", "fills", "strokes", "effects", "layoutGrids", "reactions", "componentProperties"];
  function readProp(node, key) {
    try {
      const v = node[key];
      return typeof v === "symbol" ? void 0 : v;
    } catch (e) {
      return void 0;
    }
  }
  function collectNodeIds(node, into) {
    var _a;
    for (const k of NODE_PROPS) collectAliasIds(readProp(node, k), into);
    const isSet = node.type === "COMPONENT_SET";
    const isLoneComp = node.type === "COMPONENT" && ((_a = node.parent) == null ? void 0 : _a.type) !== "COMPONENT_SET";
    if (isSet || isLoneComp) collectAliasIds(readProp(node, "componentPropertyDefinitions"), into);
  }
  var YIELD_EVERY = 2e3;
  var yieldNow = () => new Promise((r) => setTimeout(r, 0));
  function varNodesOf(vars) {
    return vars.map((v) => {
      const t2 = /* @__PURE__ */ new Set();
      collectAliasIds(v.valuesByMode, t2);
      return { id: v.id, targets: [...t2] };
    });
  }
  async function scanUnusedVariables(hooks = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m;
    (_a = hooks.onProgress) == null ? void 0 : _a.call(hooks, 0, 0);
    await figma.loadAllPagesAsync();
    if ((_b = hooks.cancelled) == null ? void 0 : _b.call(hooks)) return { items: [], pages: 0, layers: 0, cancelled: true };
    const roots = /* @__PURE__ */ new Set();
    const pages = figma.root.children;
    let layers = 0;
    let sinceYield = 0;
    for (let i = 0; i < pages.length; i++) {
      const stack = [...pages[i].children];
      while (stack.length) {
        const n = stack.pop();
        layers++;
        collectNodeIds(n, roots);
        const kids = readProp(n, "children");
        if (Array.isArray(kids)) for (const c of kids) stack.push(c);
        if (++sinceYield >= YIELD_EVERY) {
          sinceYield = 0;
          await yieldNow();
          if ((_c = hooks.cancelled) == null ? void 0 : _c.call(hooks)) return { items: [], pages: i, layers, cancelled: true };
        }
      }
      (_d = hooks.onProgress) == null ? void 0 : _d.call(hooks, i + 1, pages.length);
      await yieldNow();
      if ((_e = hooks.cancelled) == null ? void 0 : _e.call(hooks)) return { items: [], pages: i + 1, layers, cancelled: true };
    }
    const styleLists = await Promise.all([
      (_g = (_f = figma.getLocalPaintStylesAsync) == null ? void 0 : _f.call(figma)) != null ? _g : [],
      (_i = (_h = figma.getLocalTextStylesAsync) == null ? void 0 : _h.call(figma)) != null ? _i : [],
      (_k = (_j = figma.getLocalEffectStylesAsync) == null ? void 0 : _j.call(figma)) != null ? _k : [],
      (_m = (_l = figma.getLocalGridStylesAsync) == null ? void 0 : _l.call(figma)) != null ? _m : []
    ]);
    for (const list of styleLists) {
      for (const st of list) {
        for (const k of ["boundVariables", "paints", "effects", "layoutGrids"]) collectAliasIds(readProp(st, k), roots);
      }
    }
    const vars = await figma.variables.getLocalVariablesAsync();
    const kinds = judgeUnused(varNodesOf(vars), roots);
    const items = vars.filter((v) => kinds.has(v.id)).map((v) => ({ id: v.id, kind: kinds.get(v.id) }));
    return { items, pages: pages.length, layers, cancelled: false };
  }
  async function deleteUnusedVariables(ids, hooks = {}) {
    const again = await scanUnusedVariables(hooks);
    if (again.cancelled) return { deleted: 0, skipped: 0, failed: 0, cancelled: true };
    const still = new Set(again.items.map((x) => x.id));
    let deleted = 0;
    let skipped = 0;
    let failed = 0;
    for (const id of new Set(ids)) {
      if (!still.has(id)) {
        skipped++;
        continue;
      }
      try {
        const v = await figma.variables.getVariableByIdAsync(id);
        if (!v) {
          skipped++;
          continue;
        }
        v.remove();
        deleted++;
      } catch (e) {
        failed++;
      }
    }
    return { deleted, skipped, failed, cancelled: false };
  }

  // src/lib/componentLike.ts
  function dims(node) {
    const w = node.width;
    const h = node.height;
    if (typeof w !== "number" || typeof h !== "number") return null;
    return { w, h };
  }
  function isIconLike(n) {
    if (VECTOR_TYPES.has(n.type) || n.iconFrame) return true;
    if (n.type !== "FRAME" && n.type !== "GROUP") return false;
    const d = dims(n);
    if (!d || d.w > 96 || d.h > 96) return false;
    let vectors = 0;
    const ok = (x) => {
      var _a;
      return ((_a = x.children) != null ? _a : []).every((c) => {
        if (VECTOR_TYPES.has(c.type)) {
          vectors++;
          return true;
        }
        if (c.type === "ELLIPSE" || c.type === "RECTANGLE") return !hasImageFill(c);
        if (c.type === "FRAME" || c.type === "GROUP") return !hasImageFill(c) && ok(c);
        return false;
      });
    };
    return ok(n) && vectors > 0;
  }
  function isIconFrame(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return false;
    if (n.iconFrame) return true;
    if (hasImageFill(n)) return false;
    return isIconLike(n);
  }
  function shortOneLine(t2) {
    const c = t2.characters;
    if (typeof c !== "string") return false;
    return !/[\n\r\u2028]/.test(c) && c.trim().length > 0 && c.trim().length <= 24;
  }

  // src/lib/rename.ts
  async function renameSelection(selection2, opts) {
    var _a;
    REPEAT_CACHE = /* @__PURE__ */ new WeakMap();
    const col = __spreadValues({ changes: [], nodes: [], writes: 0 }, opts.strategy === "legacy" ? {} : { layerIdx: /* @__PURE__ */ new Map() });
    SEL_ROOTS = new Set(selection2);
    const safeOpts = __spreadProps(__spreadValues({}, opts), {
      maxDepth: normalizeMaxDepth(opts.maxDepth),
      strategy: (_a = opts.strategy) != null ? _a : "layer-renamer"
    });
    await recurse(
      safeOpts.strategy === "layer-renamer" ? sortLayerChildren(selection2, null) : selection2,
      null,
      safeOpts,
      col,
      0,
      null,
      null,
      null,
      null,
      0,
      null,
      null
    );
    if (safeOpts.strategy === "layer-renamer") panelOrder(col, selection2);
    return { changes: col.changes, nodes: col.nodes, applied: opts.apply, recordWrites: col.writes };
  }
  function ancestorKeep(node) {
    var _a;
    const start = node.type === "COMPONENT" && ((_a = node.parent) == null ? void 0 : _a.type) === "COMPONENT_SET" ? node.parent.parent : node.parent;
    for (let p = start; p && p.type !== "PAGE" && p.type !== "DOCUMENT"; p = p.parent) {
      const n = p;
      if (n.type === "COMPONENT" || n.type === "COMPONENT_SET") return "component";
      if (n.type === "INSTANCE") return "instance";
      if (n.locked) return "locked";
      if (!isVisible(n)) return "hidden";
    }
    return null;
  }
  var SEL_ROOTS = /* @__PURE__ */ new Set();
  function normalizeMaxDepth(v) {
    return Number.isFinite(v) ? Math.max(1, Math.round(v)) : 8;
  }
  var LR_ROLE_NAMES = {
    header: "Header",
    footer: "Footer",
    nav: "Nav",
    section: "Section",
    hero: "SubHero",
    article: "Article",
    figure: "Figure",
    toast: "Toast",
    "text-group": "Title",
    title: "Title",
    body: "Body",
    caption: "Caption",
    controls: "Controls",
    media: "Media",
    breadcrumb: "Breadcrumb",
    tabs: "Tabs",
    tab: "Tab",
    button: "Button",
    "button-group": "ButtonGroup",
    // LR-D13
    // 폼 컨트롤 · 안쪽 부품(LR-D22)
    checkbox: "Checkbox",
    radio: "Radio",
    toggle: "Toggle",
    "search-bar": "SearchBar",
    select: "Select",
    textarea: "Textarea",
    slider: "Slider",
    label: "Label",
    box: "Box",
    track: "Track",
    thumb: "Thumb",
    range: "Range",
    // 탐색 역할 · 부품(LR-D30)
    pagination: "Pagination",
    links: "Links",
    "icon-group": "IconGroup",
    menu: "Menu",
    ellipsis: "Ellipsis",
    prev: "Prev",
    next: "Next",
    // 탐색 역할 2 · 부품(LR-D38) — Logo는 헤더 첫 자리 logo(A4)도 같은 이름
    "segmented-control": "SegmentedControl",
    stepper: "Stepper",
    segment: "Segment",
    step: "Step",
    connector: "Connector",
    logo: "Logo",
    chip: "Chip",
    table: "Table",
    // 데이터 표시 역할 · 부품(LR-D59) — Row · Cell · Slide · Dot은 번호 갈래(layerRenamerName)
    accordion: "Accordion",
    carousel: "Carousel",
    "header-row": "HeaderRow",
    "table-column": "Column",
    "header-cell": "HeaderCell",
    trigger: "Trigger",
    panel: "Panel",
    field: "Field",
    input: "Input",
    modal: "Modal",
    overlay: "Overlay",
    progress: "Progress",
    indicator: "Indicator",
    icon: "Icon",
    image: "Image",
    thumbnail: "Thumbnail",
    background: "Background",
    swatch: "Swatch",
    border: "Border",
    divider: "Divider",
    badge: "Badge",
    profile: "Profile",
    status: "Status",
    initials: "Initials",
    // B.92 AV-D6 — 아바타 묶음 안 이니셜(이름 표에만 · naming.ts 어휘 아님)
    avatar: "Avatar",
    more: "More",
    // B.92 보강 AV-D10 — 아바타 곁 수 칸("+42")
    count: "Count",
    // AV-D10 — More 안 수 글자 감싸개
    "avatar-group": "AvatarGroup"
    // AV-D11 — 아바타 줄
  };
  function layerRenamerRoot(node) {
    var _a, _b, _c;
    const name = node.name.toLowerCase();
    const children = "children" in node ? node.children : [];
    const childNames = children.map((child) => child.name.toLowerCase());
    const hasSidebar = childNames.some((n) => n.includes("sidebar") || n.includes("guide") || n === "nav");
    const hasCategoryWrap = childNames.some((n) => n === "wrap" || n === "categorywrap" || n.includes("categorywrap"));
    const width = (_b = (_a = dims2(node)) == null ? void 0 : _a.w) != null ? _b : 0;
    const isFullPage = isCanvasScreen(node) && width >= 320;
    if (isFullPage) {
      if (hasSidebar || name.includes("doc") || name.includes("guide")) return { name: "Documentation" };
      if (hasCategoryWrap || name.includes("category")) return { name: "CategoryIndex" };
      if (name.includes("editorial") || name.includes("feed")) return { name: "EditorialFeed" };
      if (name.includes("dashboard") || name.includes("table")) return { name: "DashboardTable" };
      if (name.includes("split")) return { name: "Detail" };
      if (name.includes("home") || name.includes("main") || name.includes("landing") || name.includes("index")) {
        return { name: "HomeIndex" };
      }
      return { name: "SubPage" };
    }
    const rootHint = isContainerType(node) && !isIconFrameNode(node) ? hintRole(node, null) : null;
    const form = markForm(node, rootHint, null, null);
    if (form) return { name: LR_ROLE_NAMES[form], role: form };
    if (name.includes("gallery")) return { name: "CardGallery", role: "list" };
    if (name.includes("cardgrid") || name.includes("card-grid")) return { name: "CardGrid", role: "list" };
    if (name.includes("scroll") || name.includes("track")) return { name: "ScrollSection", role: "section" };
    const hc = highConfidenceRole(node);
    const nav = markNav(node, hc != null ? hc : "", null, rootHint);
    if (nav) return { name: LR_ROLE_NAMES[nav], role: nav };
    STRUCT_DATA.delete(node);
    const data = markData(node, hc != null ? hc : "", rootHint, null, null);
    if (data) return { name: LR_ROLE_NAMES[data], role: data };
    if (isToastLike(node)) return { name: "Toast", role: "toast" };
    const tabs = markTabs(node, null, rootHint, null);
    if (tabs) return { name: LR_ROLE_NAMES[tabs], role: tabs };
    if (isButtonGroupLike(node, null, null, rootHint)) return { name: "ButtonGroup", role: "button-group" };
    if (isLrIconFrame(node)) return { name: "Icon", role: "icon" };
    if (hc !== "button" && hc !== "chip" && isBadgeLike(node)) return { name: "Badge", role: "badge" };
    if (hc === "button" && isSmallTextChip(node)) return { name: "Chip", role: "chip" };
    if (hc && hc !== "list") return { name: hc === "card" ? "Card" : (_c = LR_ROLE_NAMES[hc]) != null ? _c : "Section", role: hc };
    const isArticleLayout = name.includes("article") || name.includes("editorial") || name.includes("media") || name.includes("profile") || children.length >= 2 && isListLike(node, children);
    if (isArticleLayout) return { name: "Article", role: "article" };
    return { name: "Section", role: "section" };
  }
  function isLayerSubCommonCandidate(node) {
    if (!isContainerType(node) || !("children" in node)) return false;
    const name = node.name.toLowerCase();
    if (/(scroll|track|list|grid|card)/.test(name)) return false;
    const children = sortLayerChildren(node.children, node);
    if (!children.length || children.length > 4) return false;
    const firstHeading = children.findIndex(
      (child) => child.type === "TEXT" && (typeof child.fontSize === "number" && child.fontSize >= 20 || /(^|[\s_-])(title|heading|h[1-4])([\s_-]|$)/i.test(child.name))
    );
    if (firstHeading < 0 || firstHeading > 3) return false;
    return children.slice(0, firstHeading).every((child) => {
      const n = child.name.toLowerCase();
      return child.type === "INSTANCE" || /(button|btn|control|icon|arrow|tab)/.test(n);
    });
  }
  function layerRenamerName(node, role, pos, parentRole, ancestorName) {
    if (ancestorName === "CardGallery" && (role === "card" || role === "article" || role === "item")) {
      return "GalleryItem #";
    }
    if (ancestorName === "Article" && (role === "card" || role === "article" || role === "item")) {
      return "ArticleCard #";
    }
    if (parentRole === "list" && role === "article") return "Card #";
    if (role === "card") return "Card #";
    if (role === "item") return "Item #";
    if (role === "tab") return "Tab #";
    if (role === "segment") return "Segment #";
    if (role === "step") return "Step #";
    if (role === "table-row") return "Row #";
    if (role === "cell") return "Cell #";
    if (role === "table-column") return "Column #";
    if (role === "slide") return "Slide #";
    if (role === "dot") return "Dot #";
    if (ancestorName === "SubCommon") {
      if (role === "text-group" || role === "title") return "Title";
      if (role === "body") return "Body";
      if (role === "button") return "Button";
      if (role === "chip") return "Chip";
      if (role === "toast") return "Toast";
      if (FORM_ROLES.has(role)) return LR_ROLE_NAMES[role];
      if (NAV_ROLES.has(role) || NAV_PARTS.has(role)) return LR_ROLE_NAMES[role];
      if (isSideStruct(node, role)) return LR_ROLE_NAMES[role];
      if (DATA_ROLES.has(role) || DATA_PARTS.has(role)) return LR_ROLE_NAMES[role];
      if (!["header", "footer", "section", "article"].includes(role)) return "Controls";
    }
    if (pos.depth === 1 && role === "hero" && ancestorName) {
      return ancestorName === "HomeIndex" ? "Hero" : "SubHero";
    }
    if (role === "main") return "Content";
    if (role === "aside") return "Sidebar";
    if (role === "list") {
      return ancestorName === "ScrollSection" || node.name.toLowerCase().includes("scroll") ? "Scroll-CardList" : "CardList";
    }
    if (role === "swatch" && node.type === "ELLIPSE") return "Dot";
    if (role === "row") return "Row #";
    if (LR_ROLE_NAMES[role]) return LR_ROLE_NAMES[role];
    return `${lrShapeName(node)} #`;
  }
  function lrShapeName(node) {
    if (!isContainerType(node)) return "Shape";
    const kids = "children" in node ? node.children.filter(isVisible) : [];
    if (!kids.length && !hasVisibleFill(node) && !hasVisibleStroke(node)) return "Spacer";
    const lm = node.layoutMode;
    return lm === "HORIZONTAL" ? "Row" : lm === "VERTICAL" ? "Stack" : "Group";
  }
  var LR_PASS_BASES = /* @__PURE__ */ new Set(["Row", "Stack", "Group", "Spacer", "Shape"]);
  var LR_KEEP_WORDS = /* @__PURE__ */ new Set([
    "head",
    "header",
    "body",
    "content",
    "main",
    "foot",
    "footer",
    "cols",
    "columns",
    "row",
    "rows",
    "list",
    "grid",
    "nav",
    "tabs",
    "tab",
    "toolbar",
    "actions",
    "title",
    "copy",
    "spacer",
    "divider",
    "sidebar",
    "section",
    "hero",
    "dot"
  ]);
  function isToastLike(node) {
    if (node.type !== "FRAME" || node.layoutMode !== "HORIZONTAL") return false;
    if (!hasDropShadow(node) || !(cornerRadiusOf(node) > 0) || !hasVisibleFill(node)) return false;
    const d = dims2(node);
    if (!d || d.h > 96) return false;
    const kids = node.children.filter(isVisible);
    if (kids.length < 2 || kids.length > 3) return false;
    const [first, ...rest] = sortLayerChildren(kids, node);
    if (!isIconish(first)) return false;
    return rest.every(
      (k) => k.type === "TEXT" || (k.type === "FRAME" || k.type === "GROUP") && k.children.some(isVisible) && k.children.filter(isVisible).every((c) => c.type === "TEXT")
    );
  }
  function isSmallTextChip(node, maxH = 28) {
    if (!("children" in node)) return false;
    const kids = node.children.filter(isVisible);
    const d = dims2(node);
    return kids.length === 1 && kids[0].type === "TEXT" && !!d && d.h <= maxH;
  }
  function isChip28Only(node) {
    return isSmallTextChip(node) && !isSmallTextChip(node, 24) && !isChipLike(node);
  }
  var SHAPE_ICON_TYPES = /* @__PURE__ */ new Set(["ELLIPSE", "RECTANGLE", ...VECTOR_TYPES]);
  function isShapeIcon(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.w > 24 || d.h > 24 || hasImageFill(node)) return false;
    let shapes = 0;
    const ok = (x) => {
      for (const c of x.children) {
        if (hasImageFill(c)) return false;
        if (SHAPE_ICON_TYPES.has(c.type)) shapes++;
        else if (c.type === "FRAME" || c.type === "GROUP") {
          if (!ok(c)) return false;
        } else return false;
      }
      return true;
    };
    return ok(node) && shapes >= 2;
  }
  function isLrIconFrame(node) {
    return isIconFrameNode(node) || isShapeIcon(node);
  }
  function isLrIconish(node, maxInst) {
    if (ICONISH_VECTORS.has(node.type) || isLrIconFrame(node)) return true;
    if (node.type !== "INSTANCE") return false;
    if (maxInst === void 0) return true;
    const d = dims2(node);
    return !!d && d.w <= maxInst && d.h <= maxInst;
  }
  function isTextOnlyBox(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const kids = node.children.filter(isVisible);
    return kids.length > 0 && kids.every((c) => c.type === "TEXT");
  }
  function isBadgeLike(node) {
    if (node.type !== "FRAME") return false;
    const d = dims2(node);
    if (!d || d.h > 28 || d.w > 160 || !(cornerRadiusOf(node) > 0)) return false;
    if (!hasVisibleFill(node) && !hasVisibleStroke(node) || hasImageFill(node)) return false;
    const kids = node.children.filter(isVisible);
    if (kids.length < 2 || kids.length > 3) return false;
    let texts = 0;
    for (const k of kids) {
      if (k.type === "TEXT" || isTextOnlyBox(k)) texts++;
      else if (!isLrIconish(k, 48)) return false;
    }
    return texts >= 1;
  }
  function isTitleLike(node, role) {
    if (role !== "container" && role !== "stack-x" && role !== "stack-y") return false;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const kids = node.children.filter(isVisible);
    const texts = kids.filter((k) => k.type === "TEXT");
    const others = kids.filter((k) => k.type !== "TEXT");
    if (texts.length < 2 || others.length !== 1) return false;
    const d = dims2(others[0]);
    if (!d || d.w > 24 || d.h > 24 || !isLrIconish(others[0])) return false;
    return isTextGroupLike(node, texts);
  }
  function isTextish(node) {
    return node.type === "TEXT" || isTextOnlyBox(node);
  }
  function textishChars(node) {
    var _a;
    if (node.type === "TEXT") return (_a = node.characters) != null ? _a : "";
    return "children" in node ? node.children.filter(isVisible).map(textishChars).join("") : "";
  }
  function isAvatarLike(node) {
    const d = dims2(node);
    if (!d || d.w > 48 || d.h > 48) return false;
    if (node.type === "RECTANGLE" || node.type === "ELLIPSE") return hasImageFill(node);
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const kids = node.children.filter(isVisible);
    if (kids.length !== 2) return false;
    const shape = kids.find((k) => (k.type === "RECTANGLE" || k.type === "ELLIPSE") && hasVisibleFill(k));
    const label = kids.find((k) => k !== shape && isTextish(k));
    return !!shape && !!label && textishChars(label).trim().length <= 2;
  }
  function isProfileLike(node, role) {
    if (role !== "container" && role !== "stack-x" && role !== "stack-y") return false;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const kids = node.children.filter(isVisible);
    if (kids.length !== 3) return false;
    const avatars = kids.filter(isAvatarLike);
    return avatars.length === 1 && kids.filter((k) => k !== avatars[0]).every(isTextish);
  }
  function lrItemKey(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return null;
    const lm = node.layoutMode;
    if (lm === "HORIZONTAL" || lm === "VERTICAL" || !node.children.length) return null;
    return `${node.type}:${node.children.map((c) => c.type).join(",")}`;
  }
  var REPEAT_CACHE = /* @__PURE__ */ new WeakMap();
  function lrRepeatItems(siblings) {
    const hit = REPEAT_CACHE.get(siblings);
    if (hit) return hit;
    const byKey = /* @__PURE__ */ new Map();
    for (const n of siblings) {
      const k = lrItemKey(n);
      if (!k) continue;
      const list = byKey.get(k);
      if (list) list.push(n);
      else byKey.set(k, [n]);
    }
    const out = /* @__PURE__ */ new Set();
    for (const list of byKey.values()) if (list.length >= 3) for (const n of list) out.add(n);
    REPEAT_CACHE.set(siblings, out);
    return out;
  }
  function isLrListParent(node) {
    if (!("children" in node)) return false;
    const items = lrRepeatItems(node.children);
    return items.size >= 3 && node.children.filter((c) => !items.has(c) && isVisible(c)).length <= 1;
  }
  function refineLayerRole(node, role, ctxScope, hinted, siblings, parentNode = null, parentRole = null, pos = null) {
    var _a, _b;
    STRUCT_NAV.delete(node);
    STRUCT_HEADER_NAV.delete(node);
    STRUCT_DATA.delete(node);
    DATA_GROUP_NAME.delete(node);
    const form = markForm(node, hinted, parentNode, parentRole);
    if (form) return form;
    if (FORM_ROLES.has(role)) return role;
    if (isInlineFieldLike(node, parentNode, parentRole, ctxScope)) return "field";
    if (isWrappedFieldBox(node, parentNode)) return "input";
    const inSide = inSidebarCtx(ctxScope, pos);
    const nav = markNav(node, role, ctxScope, hinted, !inSide);
    if (nav) return nav;
    if (role === "segmented-control") {
      if (markTabs(node, ctxScope, hinted, (_a = pos == null ? void 0 : pos.rootPrefix) != null ? _a : null) !== "segmented-control") STRUCT_NAV.delete(node);
      return role;
    }
    if (NAV_ROLES.has(role)) return role;
    const side2 = markSidebar(node, role, ctxScope, pos);
    if (side2) return side2;
    if (markHeaderNav(node, role, ctxScope, hinted, pos)) return "nav";
    if (inSide && isMenuLike(node, role, hinted)) return "menu";
    const data = markData(node, role, hinted, parentNode, parentRole);
    if (data) return data;
    if (isToastLike(node)) return "toast";
    const tabs = markTabs(node, ctxScope, hinted, (_b = pos == null ? void 0 : pos.rootPrefix) != null ? _b : null);
    if (tabs) return tabs;
    if (isButtonGroupLike(node, role, ctxScope, hinted)) return "button-group";
    if (isLrIconFrame(node) && role !== "button") return "icon";
    if (role === "button" && isSmallTextChip(node)) return "chip";
    if (!["button", "chip", "toast", "icon"].includes(role) && isBadgeLike(node)) return "badge";
    if (isTitleLike(node, role)) return "text-group";
    if (isProfileLike(node, role)) return "profile";
    if (isTallFieldLike(node, role)) return "field";
    if (role === "container" && siblings && lrRepeatItems(siblings).has(node)) return "item";
    if (role === "container" && isLrListParent(node)) return "list";
    if (role === "background" && (node.type === "ELLIPSE" || node.type === "RECTANGLE") && !hasImageFill(node)) {
      const d = dims2(node);
      if (d && d.w <= 24 && d.h <= 24) return "swatch";
    }
    return role;
  }
  function numberLayerSiblings(decided, depth) {
    var _a, _b, _c;
    const count = /* @__PURE__ */ new Map();
    const base = (d) => {
      var _a2;
      return !d.skip && !d.keepName && ((_a2 = d.name) == null ? void 0 : _a2.endsWith(" #")) ? d.name.slice(0, -2) : null;
    };
    for (const d of decided) {
      const b = base(d);
      if (b) count.set(b, ((_a = count.get(b)) != null ? _a : 0) + 1);
    }
    const seen = /* @__PURE__ */ new Map();
    for (const d of decided) {
      const b = base(d);
      if (!b) continue;
      if (depth === 0 || ((_b = count.get(b)) != null ? _b : 0) < 2) d.name = b;
      else {
        const n = ((_c = seen.get(b)) != null ? _c : 0) + 1;
        seen.set(b, n);
        d.name = `${b} ${n}`;
      }
    }
  }
  async function decideLayerRenamer(node, ancestorName, pos, parentRole) {
    var _a, _b;
    AVATAR_UNIT.delete(node);
    AVATAR_PIC.delete(node);
    AVATAR_WRAP.delete(node);
    clearColTableInfo(node);
    if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") return withMainRole(node, { skip: true, keep: "component" });
    if (node.type === "TEXT") {
      if (!node.locked && parentRole === "tabs" && pos.parentNode && isVisible(node) && isFlatTabsLike(pos.parentNode)) {
        return { skip: false, name: "Tab #", role: "tab" };
      }
      if (!node.locked && parentRole === "segmented-control" && pos.parentNode && STRUCT_NAV.has(pos.parentNode) && isVisible(node) && isFlatTabsLike(pos.parentNode)) {
        return { skip: false, name: "Segment #", role: "segment" };
      }
      if (isFormLabel(node, parentRole, pos.parentNode)) return { skip: false, name: "Label", role: "label" };
      return { skip: true, keep: "text" };
    }
    if (node.type === "INSTANCE") return withMainRole(node, { skip: true, keep: "instance" });
    if (node.locked) return { skip: true, keep: "locked" };
    if (!isVisible(node)) return { skip: true, keep: "hidden" };
    if (node.type === "SECTION") return { skip: false, name: node.name, keepName: true, ctxPass: true };
    if ((pos.depth === 0 || pos.canvasScreen) && isContainerType(node)) {
      const col = pos.depth === 0 && !pos.canvasScreen ? inheritColumn(node) : null;
      if (col) return __spreadValues({ skip: false, name: col.name, role: "table-column", ctxName: col.ctx }, col.keepName ? { keepName: true } : {});
      const root = layerRenamerRoot(node);
      const keepWord2 = LR_KEEP_WORDS.has(kebab(node.name));
      const ctx = keepWord2 && kebab(node.name) === "sidebar" ? "Sidebar" : keepWord2 && kebab(node.name) === "header" ? "Header" : root.name === "CardGallery" || root.name === "CardGrid" || keepWord2 ? root.name : void 0;
      return __spreadValues(__spreadValues(__spreadValues({
        skip: false,
        name: keepWord2 ? node.name : root.name
      }, keepWord2 ? { keepName: true } : {}), root.role ? { role: root.role } : {}), ctx ? { ctxName: ctx } : {});
    }
    const token = await primaryToken(node);
    const ctxScope = (_a = ancestorName ? pickScope(ancestorName) : null) != null ? _a : (token == null ? void 0 : token.context) ? pickScope(token.context) : null;
    let role = resolveRole(node, token, pos, parentRole, ctxScope);
    const iconFrame = isIconFrameNode(node);
    const hintedRole = isContainerType(node) ? hintRole(node, pos.rootPrefix) : null;
    if (hintedRole && hintedRole !== "menu" && !DATA_ROLES.has(hintedRole) && !iconFrame && (role === hintedRole || HINT_WEAK_ROLES.has(role))) role = hintedRole;
    if (role === "icon" && hintedRole === "button" && isIconButtonShape(node)) role = "button";
    if (STRUCT_FALLBACK_ROLES.has(role) && isFreeAside(node, pos, ctxScope)) role = "aside";
    const preRefine = role;
    role = refineLayerRole(node, role, ctxScope, hintedRole, pos.siblings, pos.parentNode, parentRole, pos);
    const inWrap = !!pos.parentNode && AVATAR_WRAP.has(pos.parentNode);
    const inAvatarGroup = !!pos.parentNode && (AVATAR_UNIT.has(pos.parentNode) || AVATAR_PIC.has(pos.parentNode) || inWrap);
    if (!inAvatarGroup && !AVATAR_SKIP_PARENT.has(parentRole != null ? parentRole : "") && AVATAR_ROW_FROM.has(role) && isAvatarRow(node)) role = "avatar-group";
    else if (parentRole === "profile" && isAvatarLike(node)) {
      role = "avatar";
      markProfileAvatar(node);
    } else if (parentRole === "profile" && pos.parentNode && STRUCT_NAV.has(pos.parentNode) && isAvatarSpot(node)) {
      role = "avatar";
      markProfileAvatar(node);
    } else if (inWrap) {
      if (isPhotoFrame(node)) {
        role = "image";
        AVATAR_PIC.add(node);
      } else if (isPhotoLeaf(node)) role = "image";
      else if (avatarParts(node, true)) AVATAR_UNIT.add(node);
    } else if (inAvatarGroup) {
      if (pos.parentNode && AVATAR_PIC.has(pos.parentNode) && isPhotoLeaf(node)) role = "image";
    } else if (parentRole === "cell") {
      if (markCellAvatar(node) || markBigAvatar(node)) role = "avatar";
      else if (avatarWrapChild(node, role, true)) {
        role = "avatar";
        AVATAR_WRAP.add(node);
      }
    } else if (!AVATAR_SKIP_PARENT.has(parentRole != null ? parentRole : "") && AVATAR_FROM.has(role) && markOuterAvatar(node, AVATAR_BACK_PARENT.has(parentRole != null ? parentRole : "") ? pos.siblings : void 0)) role = "avatar";
    else if (!AVATAR_SKIP_PARENT.has(parentRole != null ? parentRole : "") && (AVATAR_FROM.has(role) || role === "card") && markBigAvatar(node)) role = "avatar";
    else if (!AVATAR_SKIP_PARENT.has(parentRole != null ? parentRole : "") && (AVATAR_FROM.has(role) || role === "button" || role === "chip") && isCountCell(node) && ((_b = pos.siblings) != null ? _b : []).some((k) => k !== node && isVisible(k) && isAvatarShape(k))) role = "more";
    else if (!AVATAR_SKIP_PARENT.has(parentRole != null ? parentRole : "") && avatarWrapChild(node, role, false)) {
      role = "avatar";
      AVATAR_WRAP.add(node);
    }
    const parentNode = pos.parentNode;
    const formPart = parentNode && STRUCT_FORM.has(parentNode) ? isFormLabel(node, parentRole, parentNode) ? "label" : formPartRole(node, parentRole, parentNode, pos.siblings) : null;
    const colInfo = colTableInfoOf(parentNode);
    const dataPart = colInfo ? colPartRole(node, role, colInfo) : parentNode && STRUCT_DATA.has(parentNode) ? dataPartRole(node, role, parentNode, parentRole) : null;
    if (dataPart) role = dataPart;
    else if (formPart) role = formPart;
    else if (parentRole === "tabs") {
      if (parentNode && isFlatTabsLike(parentNode)) {
        if (isVisible(node)) role = "background";
      } else if (isUnderlineStrip(node)) role = "divider";
      else if (isTabCell(node)) {
        role = "tab";
        STRUCT_TAB_CELLS.add(node);
      }
    } else if (parentNode && STRUCT_TAB_CELLS.has(parentNode)) {
      if (isUnderlineStrip(node)) role = "divider";
      else if (node === cellBackgroundOf(parentNode)) role = "background";
    } else if (parentRole === "button-group" && !FORM_ROLES.has(role) && (role !== "chip" || isChip28Only(node)) && isGroupButton(node)) role = "button";
    else if (parentNode && (parentRole === "pagination" || parentRole === "links") && STRUCT_NAV.has(parentNode)) {
      const part = navPartRole(node, parentRole, parentNode);
      if (part) role = part;
    } else if (parentRole === "menu" && isMenuItem(node, role)) role = "item";
    else if (parentNode && STRUCT_NAV.has(parentNode) && parentRole === "segmented-control") {
      if (isFlatTabsLike(parentNode)) {
        if (isVisible(node)) role = "background";
      } else if (isUnderlineStrip(node)) role = "divider";
      else if (isTabCell(node)) {
        role = "segment";
        STRUCT_TAB_CELLS.add(node);
      }
    } else if (parentNode && STRUCT_NAV.has(parentNode) && parentRole === "stepper") {
      const part = stepPartRole(node);
      if (part) role = part;
    } else if (parentNode && STRUCT_HEADER_NAV.has(parentNode) && parentRole === "nav") {
      if (SIDE_ITEM_FROM.has(role) && isSideMenuRow(node, 2, 80)) role = "item";
    } else if (parentNode && STRUCT_NAV.has(parentNode) && parentRole === "nav" && SIDE_ITEM_FROM.has(role) && isSideMenuItem(node)) role = "item";
    else if (parentNode && AVATAR_UNIT.has(parentNode)) {
      const part = avatarPartRole(node, parentNode);
      if (part) role = part;
    } else if (parentRole === "more" && (node.type === "FRAME" || node.type === "GROUP") && isCountText(node)) role = "count";
    if (role !== "avatar" && !inWrap) AVATAR_UNIT.delete(node);
    const lrList = preRefine === "container" && role === "list";
    const dataGroup = DATA_GROUP_NAME.get(node);
    let name = dataGroup != null ? dataGroup : lrList ? "List" : layerRenamerName(node, role, pos, parentRole, ancestorName);
    const refinedName = name;
    const originalName = node.name.toLowerCase();
    const formRole = FORM_ROLES.has(role);
    const dataStruct = STRUCT_DATA.has(node);
    const dataRole = DATA_ROLES.has(role) || DATA_PARTS.has(role) || dataStruct && (role === "item" || !!dataGroup);
    const navRole = NAV_ROLES.has(role) || NAV_PARTS.has(role) || isSideStruct(node, role) || dataRole;
    const newGroupRole = role === "tabs" || role === "tab" || role === "button-group" || role === "avatar-group" || formRole || navRole;
    if (newGroupRole || lrList) {
    } else if (isContainerType(node) && /(scroll|track)/.test(originalName)) {
      name = "Scroll";
      role = "section";
    } else if (isContainerType(node) && /(list|grid)/.test(originalName) && role !== "card") {
      name = ancestorName === "ScrollSection" ? "Scroll-CardList" : "CardList";
      role = "list";
    }
    if (!formRole && !navRole && ["Section", "Article", "ScrollSection", "Content"].includes(ancestorName != null ? ancestorName : "") && isLayerSubCommonCandidate(node)) {
      name = "SubCommon";
      role = "header";
    }
    if (newGroupRole) {
    } else if (ancestorName === "CategoryIndex" && pos.depth === 1 && isContainerType(node) && (node.name.toLowerCase().includes("wrap") || pos.total === 1)) {
      name = "CategoryWrap";
    } else if (ancestorName === "EditorialFeed" && pos.depth === 1 && pos.index === 1) {
      name = "SubInfo";
    }
    const judged = name.endsWith(" #") ? name.slice(0, -2) : name;
    const lrPass = !dataStruct && ["container", "stack-x", "stack-y"].includes(preRefine) && ["item", "list", "profile"].includes(role) && name === refinedName && judged !== "Controls";
    const keepWord = LR_KEEP_WORDS.has(kebab(node.name));
    const sideCtx = judged === "Sidebar" || keepWord && kebab(node.name) === "sidebar";
    const headCtx = !sideCtx && keepWord && kebab(node.name) === "header" && isPageHeaderBand(node, pos, ctxScope);
    const rowCtx = role === "header-row" || role === "table-row";
    const colCtx = role === "table-column" || role === "header-cell";
    const passthrough = !sideCtx && !headCtx && !rowCtx && !colCtx && (LR_PASS_BASES.has(judged) || lrPass || !!dataGroup || role === "avatar-group");
    const articleCardList = judged === "CardList" && ancestorName === "Article";
    const ctxName = articleCardList ? "Article" : sideCtx ? "Sidebar" : headCtx ? "Header" : colCtx || rowCtx && !keepWord ? "Table" : passthrough ? ancestorName != null ? ancestorName : void 0 : keepWord ? judged : void 0;
    return __spreadValues(__spreadValues(__spreadValues(__spreadValues({
      skip: false,
      name: keepWord ? node.name : name,
      role
    }, lrList && role === "list" ? { childParentRole: "container" } : {}), keepWord ? { keepName: true } : {}), ctxName ? { ctxName } : {}), passthrough ? { passthrough: true } : {});
  }
  var PANEL_MISS = -Number.MAX_SAFE_INTEGER;
  function isAutoLayoutParent(p) {
    const m = p && "layoutMode" in p ? p.layoutMode : void 0;
    return m === "HORIZONTAL" || m === "VERTICAL" || m === "GRID";
  }
  function panelKey(i, parent) {
    if (i < 0) return PANEL_MISS;
    return isAutoLayoutParent(parent) ? -i : i;
  }
  function panelChain(n) {
    if (!n.parent) return null;
    const chain = [];
    let cur = n;
    while (cur.parent && "children" in cur.parent && Array.isArray(cur.parent.children)) {
      const id = cur.id;
      chain.unshift(panelKey(cur.parent.children.findIndex((k) => k.id === id), cur.parent));
      cur = cur.parent;
    }
    return chain;
  }
  function panelOrder(col, selection2) {
    var _a;
    const roots = [];
    const stack = [];
    for (const n of col.nodes) {
      const e = { n, kids: [] };
      while (stack.length && stack[stack.length - 1].n.depth >= n.depth) stack.pop();
      if (stack.length) stack[stack.length - 1].kids.push(e);
      else roots.push(e);
      stack.push(e);
    }
    const idx = (_a = col.layerIdx) != null ? _a : /* @__PURE__ */ new Map();
    const byLayer = (a, b) => {
      var _a2, _b;
      return ((_a2 = idx.get(b.n.id)) != null ? _a2 : PANEL_MISS) - ((_b = idx.get(a.n.id)) != null ? _b : PANEL_MISS);
    };
    const sortKids = (e) => {
      e.kids.sort(byLayer);
      e.kids.forEach(sortKids);
    };
    roots.forEach(sortKids);
    const sel = new Map(selection2.map((s) => [s.id, s]));
    const chains = new Map(roots.map((r) => {
      const s = sel.get(r.n.id);
      return [r, s ? panelChain(s) : null];
    }));
    roots.sort((a, b) => {
      var _a2, _b;
      const ca = (_a2 = chains.get(a)) != null ? _a2 : null, cb = (_b = chains.get(b)) != null ? _b : null;
      if (!ca || !cb) return ca ? -1 : cb ? 1 : 0;
      for (let i = 0; i < Math.min(ca.length, cb.length); i++) if (ca[i] !== cb[i]) return cb[i] - ca[i];
      return ca.length - cb.length;
    });
    const out = [];
    const flat = (e) => {
      out.push(e.n);
      e.kids.forEach(flat);
    };
    roots.forEach(flat);
    col.nodes = out;
    const pos = /* @__PURE__ */ new Map();
    out.forEach((n, i) => {
      if (!pos.has(n.id)) pos.set(n.id, i);
    });
    col.changes.sort((a, b) => {
      var _a2, _b;
      return ((_a2 = pos.get(a.id)) != null ? _a2 : Infinity) - ((_b = pos.get(b.id)) != null ? _b : Infinity);
    });
  }
  function sortLayerChildren(nodes, parent) {
    const lm = parent ? parent.layoutMode : void 0;
    if (lm === "HORIZONTAL" || lm === "VERTICAL") return nodes;
    const box = (n) => {
      const r = n;
      return typeof r.x === "number" && typeof r.y === "number" && Number.isFinite(r.x) && Number.isFinite(r.y) ? { x: r.x, y: r.y, h: typeof r.height === "number" && Number.isFinite(r.height) ? r.height : 0 } : null;
    };
    const sortable = nodes.map((node, index) => ({ node, index, b: box(node) })).filter((e) => e.b !== null);
    if (sortable.length < 2) return nodes;
    const byTop = [...sortable].sort((a, b) => a.b.y - b.b.y || a.b.x - b.b.x || a.index - b.index);
    const rows = [];
    let bottom = -Infinity;
    for (const e of byTop) {
      if (rows.length && e.b.y < bottom) {
        rows[rows.length - 1].push(e);
        bottom = Math.max(bottom, e.b.y + e.b.h);
      } else {
        rows.push([e]);
        bottom = e.b.y + e.b.h;
      }
    }
    const visuallySorted = rows.flatMap((row) => [...row].sort((a, b) => a.b.x - b.b.x || a.index - b.index).map((e) => e.node));
    const result = [...nodes];
    sortable.forEach(({ index }, i) => {
      result[index] = visuallySorted[i];
    });
    return result;
  }
  async function recurse(nodes, ancestorName, opts, col, depth, parentLayout, parentId, parentRole, parentDims, ctxDepth, rootPrefix, parentNode, judgeBase = 0) {
    var _a, _b, _c, _d, _e, _f;
    const orderedNodes = opts.strategy === "layer-renamer" ? sortLayerChildren(nodes, parentNode) : nodes;
    const layerIndex = col.layerIdx && depth > 0 ? new Map(nodes.map((k, i) => [k.id, i])) : null;
    const total = orderedNodes.length;
    const slotOf = /* @__PURE__ */ new Map();
    let slots = 0;
    for (let i = 0; i < total; i++) if (isLandmarkCandidate(orderedNodes[i])) slotOf.set(i, slots++);
    const overlayAt = findOverlayIndex(orderedNodes, parentDims);
    const hasAvatarSibling = orderedNodes.some((n) => n.type === "ELLIPSE" && hasImageFill(n));
    const posOf = (i) => {
      var _a2;
      const node = orderedNodes[i];
      const d = dims2(node);
      const widthFrac = d != null && parentDims && parentDims.w > 0 ? d.w / parentDims.w : null;
      const heightFrac = d != null && parentDims && parentDims.h > 0 ? d.h / parentDims.h : null;
      return __spreadValues(__spreadValues({
        index: i,
        total,
        parentLayout,
        depth: depth - judgeBase,
        widthFrac,
        heightFrac,
        parentDims,
        regionIndex: (_a2 = slotOf.get(i)) != null ? _a2 : -1,
        regionTotal: slots,
        isOverlay: i === overlayAt,
        afterOverlay: overlayAt >= 0 && i > overlayAt,
        hasAvatarSibling,
        ctxDepth,
        parentNode,
        siblings: orderedNodes,
        rootPrefix
      }, opts.strategy === "layer-renamer" && isCanvasScreen(node) ? { canvasScreen: true } : {}), opts.strategy === "layer-renamer" ? { lrThumb: true } : {});
    };
    const blocked = orderedNodes.map((n) => depth === 0 ? ancestorKeep(n) : null);
    const decideAt = async (i) => {
      const b = blocked[i];
      return b ? { skip: true, keep: b } : decide(orderedNodes[i], ancestorName, posOf(i), opts, parentRole);
    };
    const pre = [];
    if (opts.strategy === "layer-renamer") {
      for (let i = 0; i < total; i++) pre[i] = await decideAt(i);
      numberLayerSiblings(pre, depth);
    }
    for (let i = 0; i < total; i++) {
      const node = orderedNodes[i];
      const before = node.name;
      const pos = posOf(i);
      const decided = (_a = pre[i]) != null ? _a : await decideAt(i);
      let contextForChildren = before;
      let ctxDepthForChildren = 0;
      let after;
      let nameKey;
      let prefixForChildren = rootPrefix;
      if (depth === 0) {
        const sc = decided.keep === "root" ? pickScope(before) : null;
        prefixForChildren = sc && !isScopeRole(sc) ? sc : null;
      }
      if (!decided.skip && decided.name !== void 0) {
        const visible = decided.keepName ? decided.name : stripRootPrefix(decided.name, rootPrefix, decided.role);
        if (visible !== decided.name) nameKey = decided.name;
        if (decided.keepKey) nameKey = nameKeyFor(before, readPluginKey(node, NAME_KEY));
        if (visible !== before) {
          after = visible;
          col.changes.push(__spreadValues({ id: node.id, before, after }, nameKey ? { nameKey } : {}));
          if (opts.apply) node.name = after;
        }
        if (opts.apply && decided.role && writeRole(node, decided.role)) col.writes++;
        if (opts.apply && writeNameKey(node, nameKey != null ? nameKey : null)) col.writes++;
        if (opts.apply && writeKept(node, decided.kept ? before : null)) col.writes++;
        contextForChildren = decided.ctxPass ? ancestorName : (_b = decided.ctxName) != null ? _b : decided.passthrough ? ancestorName : decided.name;
        if (decided.passthrough) ctxDepthForChildren = ctxDepth + 1;
      }
      if (opts.apply && decided.skip && (decided.keep === "instance" || decided.keep === "component")) {
        if (decided.role ? writeRole(node, decided.role) : decided.clearRole && clearRole(node)) col.writes++;
      }
      if (col.layerIdx && depth > 0) col.layerIdx.set(node.id, panelKey((_c = layerIndex == null ? void 0 : layerIndex.get(node.id)) != null ? _c : -1, parentNode));
      col.nodes.push(__spreadValues(__spreadValues(__spreadValues({ id: node.id, name: before, type: node.type, depth, parentId, after, keep: decided.keep, role: decided.role }, nameKey ? { nameKey } : {}), decided.kept ? { kept: true } : {}), decided.clearRole ? { clearRole: true } : {}));
      if ("children" in node && !blocked[i] && !isSkippedSubtree(node) && // 아이콘 프레임은 안을 짓지 않는다 — LR은 도형 아이콘도(LR-D18), 아이콘 프레임 크기의 탭 · 버튼 묶음은 자식을 처리(LR-D12 보강).
      (opts.strategy === "layer-renamer" ? !isLrIconFrame(node) || decided.role === "tabs" || decided.role === "button-group" || STRUCT_FORM.has(node) || decided.role === "box" || decided.role === "track" || STRUCT_NAV.has(node) && NAV_ROLES.has((_d = decided.role) != null ? _d : "") || STRUCT_DATA.has(node) || AVATAR_UNIT.has(node) : !isIconFrameNode(node)) && (opts.strategy !== "layer-renamer" || depth - judgeBase < opts.maxDepth)) {
        const childDims = decided.passthrough ? parentDims : dims2(node);
        const childBase = pos.canvasScreen && depth - judgeBase > 0 ? depth : judgeBase;
        await recurse(node.children, contextForChildren, opts, col, depth + 1, layoutOf(node), node.id, (_f = (_e = decided.childParentRole) != null ? _e : decided.role) != null ? _f : null, childDims, ctxDepthForChildren, prefixForChildren, node, childBase);
      }
    }
  }
  async function mainNameOf(node) {
    try {
      let comp = node;
      if (node.type === "INSTANCE") {
        const get3 = node.getMainComponentAsync;
        if (typeof get3 !== "function") return null;
        comp = await get3.call(node);
      }
      if (!comp) return null;
      if (comp.type === "COMPONENT_SET") return comp.name;
      if (comp.type !== "COMPONENT") return null;
      if (comp.variantProperties == null) return comp.name;
      const set = comp.parent;
      return set && set.type === "COMPONENT_SET" ? set.name : null;
    } catch (e) {
      return null;
    }
  }
  function mainNameRole(name) {
    const k = kebab(name);
    if (!k || k.includes("-")) return null;
    return EMITTED.has(k) && !STRUCTURAL.has(k) ? k : null;
  }
  async function withMainRole(node, d) {
    if (node.locked || !isVisible(node)) return d;
    const name = await mainNameOf(node);
    if (name === null) return d;
    const role = mainNameRole(name);
    if (role) return __spreadProps(__spreadValues({}, d), { role });
    return readPluginKey(node, ROLE_KEY) ? __spreadProps(__spreadValues({}, d), { clearRole: true }) : d;
  }
  async function decide(node, ancestorName, pos, opts, parentRole) {
    var _a;
    if (opts.strategy === "layer-renamer") {
      return decideLayerRenamer(node, ancestorName, pos, parentRole);
    }
    if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") return { skip: true, keep: "component" };
    if (node.type === "TEXT") return { skip: true, keep: "text" };
    if (node.type === "INSTANCE") return { skip: true, keep: "instance" };
    if (node.locked) return { skip: true, keep: "locked" };
    if (!isVisible(node)) return { skip: true, keep: "hidden" };
    if (pos.depth === 0 && isContainerType(node)) {
      const hc = highConfidenceRole(node);
      if (!hc) return { skip: true, keep: "root" };
      let hcScope = ancestorName ? pickScope(ancestorName) : null;
      if (hcScope === hc) hcScope = null;
      const hcName = layerNameFromRole(hcScope, hc, { maxDepth: opts.maxDepth });
      if (await nameKindOf2(node, pos.rootPrefix) === "human") return { skip: false, role: hc, name: node.name, keepName: true, ctxName: hcName, kept: true };
      return { skip: false, role: hc, name: hcName };
    }
    const token = await primaryToken(node);
    const ctxScope = (_a = ancestorName ? pickScope(ancestorName) : null) != null ? _a : (token == null ? void 0 : token.context) ? pickScope(token.context) : null;
    const role = resolveRole(node, token, pos, parentRole, ctxScope);
    if (isContainerType(node) && !isIconFrameNode(node)) {
      const h = hintRole(node, pos.rootPrefix);
      if (h && (role === h || HINT_WEAK_ROLES.has(role))) {
        return { skip: false, role: h, name: node.name, keepName: true, keepKey: true, ctxName: h, kept: true };
      }
    }
    if (PASSTHROUGH_ROLES.has(role)) return __spreadValues({ skip: false, role, name: node.name, keepName: true, passthrough: true }, await nameKindOf2(node, pos.rootPrefix) === "human" ? { kept: true } : {});
    if (role === "icon" && isIconFrameNode(node) && !isMeaninglessIconName(node, pos.rootPrefix)) {
      return { skip: false, role, name: node.name, keepName: true, kept: true };
    }
    const scope = ctxScope === role ? null : ctxScope;
    const name = layerNameFromRole(scope, role, { maxDepth: opts.maxDepth });
    if (await nameKindOf2(node, pos.rootPrefix) === "human") {
      return __spreadValues({ skip: false, role, name: node.name, keepName: true, kept: true }, REFINED_PASSTHROUGH.has(role) ? { passthrough: true } : { ctxName: name });
    }
    if (REFINED_PASSTHROUGH.has(role)) return { skip: false, role, name, passthrough: true };
    return { skip: false, role, name };
  }
  function writeRole(node, role) {
    const fn = node.setPluginData;
    if (typeof fn !== "function") return false;
    try {
      const read = node.getPluginData;
      if (typeof read === "function" && read.call(node, ROLE_KEY) === role) return false;
      fn.call(node, ROLE_KEY, role);
      return true;
    } catch (e) {
      return false;
    }
  }
  function stripRootPrefix(name, prefix, role) {
    if (role && name === role) return name;
    return prefix && name.startsWith(prefix + "-") && name.length > prefix.length + 1 ? name.slice(prefix.length + 1) : name;
  }
  function writeNameKey(node, key) {
    const n = node;
    if (typeof n.setPluginData !== "function") return false;
    try {
      const cur = typeof n.getPluginData === "function" ? n.getPluginData.call(node, NAME_KEY) : "";
      const next = key != null ? key : "";
      if (cur === next) return false;
      n.setPluginData.call(node, NAME_KEY, next);
      return true;
    } catch (e) {
      return false;
    }
  }
  function writeKept(node, name) {
    const n = node;
    if (typeof n.setPluginData !== "function") return false;
    try {
      const cur = typeof n.getPluginData === "function" ? n.getPluginData.call(node, KEPT_KEY) : "";
      const next = name != null ? name : "";
      if (cur === next) return false;
      n.setPluginData.call(node, KEPT_KEY, next);
      return true;
    } catch (e) {
      return false;
    }
  }
  async function boundVariableNames(node) {
    var _a;
    const ids = /* @__PURE__ */ new Set();
    const add2 = (e) => {
      if (!e) return;
      if (Array.isArray(e)) for (const a of e) add2(a);
      else if (typeof e.id === "string") ids.add(e.id);
    };
    const bv = node.boundVariables;
    if (bv && typeof bv === "object") for (const v of Object.values(bv)) add2(v);
    for (const f of ["fills", "strokes"]) {
      const ps = node[f];
      if (Array.isArray(ps)) for (const p of ps) add2((_a = p.boundVariables) == null ? void 0 : _a.color);
    }
    const out = [];
    for (const id of ids) {
      try {
        const v = await figma.variables.getVariableByIdAsync(id);
        if (v) out.push(v.name);
      } catch (e) {
      }
    }
    return out;
  }
  var NON_ASCII = /[^\x00-\x7F]/;
  var NUM_WORD = /^[\d_]+$/;
  var EMITTED_SEQS = [...EMITTED_ROLES].map((r) => r.split("-")).sort((a, b) => b.length - a.length);
  function allEmitted(toks) {
    if (!toks.length) return false;
    const ok = (i) => i === toks.length || EMITTED_SEQS.some((seq) => seq.every((w, k) => toks[i + k] === w) && ok(i + seq.length));
    return ok(0);
  }
  async function nameKindOf2(node, rootPrefix) {
    const name = node.name;
    if (isDefaultName(name)) return "default";
    if (NON_ASCII.test(name)) return "human";
    const toks = kebab(name).split("-").filter(Boolean);
    if (!toks.length) return "human";
    const role = readPluginKey(node, ROLE_KEY);
    const kept = readPluginKey(node, KEPT_KEY);
    if (role && !(kept && kebab(kept) === toks.join("-"))) {
      const rt = kebab(role).split("-").filter(Boolean);
      if (rt.length && toks.length >= rt.length && toks.slice(toks.length - rt.length).join("-") === rt.join("-")) {
        const head = toks.slice(0, toks.length - rt.length);
        if (!head.length || head.length === 1 && !NUM_WORD.test(head[0]) || namedByPlugin(name, role, rootPrefix)) return "plugin";
      }
    }
    if (allEmitted(toks)) return "plugin";
    if (rootPrefix && toks.length > 1 && toks[0] === rootPrefix && allEmitted(toks.slice(1))) return "plugin";
    if ((await boundVariableNames(node)).some((v) => kebab(v) === toks.join("-"))) return "plugin";
    return "human";
  }
  function clearRole(node) {
    const fn = node.setPluginData;
    const read = node.getPluginData;
    if (typeof fn !== "function" || typeof read !== "function") return false;
    try {
      if (!read.call(node, ROLE_KEY)) return false;
      fn.call(node, ROLE_KEY, "");
      return true;
    } catch (e) {
      return false;
    }
  }
  function writeRoleFromName(node, name) {
    const toks = kebab(name).split("-").filter(Boolean);
    const two = toks.length >= 2 ? toks.slice(-2).join("-") : "";
    if (two && isKnownRole(two)) return writeRole(node, two);
    const role = toks[toks.length - 1];
    return role && isKnownRole(role) ? writeRole(node, role) : false;
  }
  var PASSTHROUGH_ROLES = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y"]);
  var REFINED_PASSTHROUGH = /* @__PURE__ */ new Set(["row", "text-group", "media"]);
  var PAINT_ROLES = /* @__PURE__ */ new Set(["background", "border", "surface"]);
  var hasChildren = (node) => "children" in node && node.children.length > 0;
  function resolveRole(node, token, pos, parentRole, ctxScope) {
    if (pos.isOverlay) return "overlay";
    if (isModalLike(node, pos, ctxScope)) return "modal";
    if (ctxScope === "progress" && isBarFill(node)) return "indicator";
    if (ctxScope === "tab" && (node.type === "FRAME" || node.type === "RECTANGLE") && isThinColorStrip(node)) return "indicator";
    if (ctxScope === "field" && isInputBox(node)) return "input";
    if (isButtonLike(node)) return isChipLike(node) ? "chip" : "button";
    if (isNavLike(node, pos.depth, ctxScope)) return "nav";
    if (isLogoLike(node, pos, ctxScope)) return "logo";
    if (isActionsLike(node, pos, ctxScope)) return "actions";
    if (isStatusDot(node, pos)) return "status";
    if (isThumbnail(node, pos, ctxScope)) return "thumbnail";
    if (parentRole !== "list" && parentRole !== "nav" && !atRegionSlot(node, pos, ctxScope, parentRole) && isTextButtonLike(node)) return "button";
    if (isIconFrameNode(node)) return "icon";
    if ((token == null ? void 0 : token.roleLeaf) && !(hasChildren(node) && PAINT_ROLES.has(token.roleLeaf))) return token.roleLeaf;
    switch (node.type) {
      case "VECTOR":
      case "BOOLEAN_OPERATION":
      case "STAR":
      case "POLYGON":
        return "icon";
      case "LINE":
        return "divider";
      case "RECTANGLE":
      case "ELLIPSE": {
        if (isThin(node)) return "divider";
        if (hasImageFill(node)) return node.type === "ELLIPSE" ? "avatar" : "image";
        if (hasVisibleFill(node)) return "background";
        if (hasVisibleStroke(node)) return "border";
        return "shape";
      }
      case "FRAME":
      case "GROUP":
      case "SECTION": {
        const kids = "children" in node ? node.children : [];
        if (kids.length === 0) {
          if (hasImageFill(node)) return "image";
          if (hasColorFill(node)) return node.type === "FRAME" && isThinStrip(node) ? "divider" : "swatch";
          const emptyRegion = regionRole(node, pos, ctxScope, parentRole);
          if (emptyRegion) return emptyRegion;
          return "container";
        }
        if (isProgressLike(node, kids)) return "progress";
        if (isCardLike(node, kids)) return parentRole === "list" ? "article" : "card";
        if (isFigureLike(node, kids)) return "figure";
        if (isFieldLike(node, kids)) return "field";
        if (isListLike(node, kids)) return "list";
        if (parentRole === "list" || parentRole === "nav") return "item";
        if (parentRole === "main" && pos.regionIndex === 0 && pos.parentLayout === "vertical") return "hero";
        const region = regionRole(node, pos, ctxScope, parentRole);
        if (region) return region;
        if (isPageSection(pos, ctxScope)) return "section";
        if (node.type !== "SECTION") {
          if (isRowLike(node, kids)) return "row";
          if (isTextGroupLike(node, kids)) return "text-group";
          if (isMediaLike(kids)) return "media";
        }
        if (kids.length === 1) return "wrapper";
        const lm = node.layoutMode;
        return lm === "HORIZONTAL" ? "stack-x" : lm === "VERTICAL" ? "stack-y" : "container";
      }
      default:
        return kebab(node.type);
    }
  }
  function highConfidenceRole(node) {
    if (isButtonLike(node)) return isChipLike(node) ? "chip" : "button";
    if (isNavLike(node, 0)) return "nav";
    if ("children" in node && isContainerType(node)) {
      const kids = node.children;
      if (kids.length) {
        if (isProgressLike(node, kids)) return "progress";
        if (isCardLike(node, kids)) return "card";
        if (isFigureLike(node, kids)) return "figure";
        if (isFieldLike(node, kids)) return "field";
        if (isListLike(node, kids)) return "list";
      }
    }
    return null;
  }
  var FIELD_ORDER = [
    "fills",
    "strokes",
    "width",
    "height",
    "topLeftRadius",
    "itemSpacing",
    "paddingLeft",
    "paddingTop"
  ];
  async function primaryToken(node) {
    const bv = node.boundVariables;
    if (!bv) return null;
    for (const field of FIELD_ORDER) {
      const id = firstAliasId(bv[field]);
      if (id) {
        const v = await figma.variables.getVariableByIdAsync(id);
        if (v) {
          const token = parseTokenName(v.name);
          if (!token.primitive) return token;
        }
      }
    }
    return null;
  }
  function firstAliasId(entry) {
    var _a;
    if (!entry) return void 0;
    if (Array.isArray(entry)) return (_a = entry[0]) == null ? void 0 : _a.id;
    return entry.id;
  }
  function dims2(node) {
    if (!("width" in node) || !("height" in node)) return null;
    const w = node.width;
    const h = node.height;
    if (typeof w !== "number" || typeof h !== "number") return null;
    return { w, h };
  }
  function isThin(node) {
    const d = dims2(node);
    if (!d) return false;
    const min = Math.min(d.w, d.h);
    const max = Math.max(d.w, d.h);
    if (min <= 0) return false;
    return min <= 2 || max / min >= 25;
  }
  function isThinStrip(node) {
    const d = dims2(node);
    return !!d && isThin(node) && Math.min(d.w, d.h) <= 4;
  }
  function isThinColorStrip(node) {
    if ("children" in node && node.children.length > 0) return false;
    if (hasImageFill(node) || !hasColorFill(node)) return false;
    return isThinStrip(node);
  }
  function paints(node, field) {
    if (!(field in node)) return null;
    const p = node[field];
    return Array.isArray(p) ? p : null;
  }
  function layoutOf(node) {
    if (!("layoutMode" in node)) return null;
    const m = node.layoutMode;
    return m === "VERTICAL" ? "vertical" : m === "HORIZONTAL" ? "horizontal" : null;
  }
  function isContainerType(node) {
    return node.type === "FRAME" || node.type === "GROUP" || node.type === "SECTION";
  }
  function isCanvasScreen(node) {
    var _a, _b, _c;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const pt = (_a = node.parent) == null ? void 0 : _a.type;
    if (pt !== "PAGE" && pt !== "SECTION") return false;
    return ((_c = (_b = dims2(node)) == null ? void 0 : _b.w) != null ? _c : 0) >= 320;
  }
  function isSkippedSubtree(node) {
    return node.type === "INSTANCE" || node.type === "COMPONENT" || node.type === "COMPONENT_SET" || node.locked || !isVisible(node);
  }
  function isLandmarkCandidate(node) {
    if (!isContainerType(node)) return false;
    if (node.locked) return false;
    return node.visible !== false;
  }
  function isPageSplit(pos) {
    const p = pos.parentDims;
    return !!p && p.w >= 768 && p.h >= 400;
  }
  function isPageParent(pos, ctxScope) {
    if (ctxScope && isScopeRole(ctxScope)) return false;
    const p = pos.parentDims;
    if (!p || p.w <= 0 || p.h <= 0) return true;
    return isPageSized(p);
  }
  function isPageSized(p) {
    if (!p || p.w <= 0 || p.h <= 0) return false;
    if (p.w < 768) return p.h >= 700 && p.h >= p.w;
    return p.h >= 800;
  }
  function regionRole(node, pos, ctxScope, parentRole) {
    const underMain = parentRole === "main";
    if (pos.depth !== 1 && !underMain || !isContainerType(node)) return null;
    if (pos.regionIndex < 0) return null;
    if (pos.parentLayout === "horizontal") {
      if (!isPageParent(pos, ctxScope)) return null;
      if (!isPageSplit(pos)) return null;
      return pos.widthFrac != null && pos.widthFrac <= 0.35 ? "aside" : null;
    }
    if (pos.parentLayout !== "vertical" || pos.regionTotal < 2) return null;
    if (!isPageParent(pos, ctxScope)) return null;
    const tall = pos.heightFrac != null && pos.heightFrac > 0.5;
    if (pos.regionIndex === 0 && !underMain) return tall ? "main" : "header";
    if (pos.regionIndex === pos.regionTotal - 1) return tall ? "main" : "footer";
    if (underMain) return "section";
    if (pos.regionTotal === 3) return "main";
    return null;
  }
  function isPageSection(pos, ctxScope) {
    return pos.depth === 1 && pos.parentLayout === "vertical" && pos.regionIndex > 0 && pos.regionTotal > 3 && pos.regionIndex < pos.regionTotal - 1 && isPageParent(pos, ctxScope);
  }
  function isButtonLike(node) {
    if (node.type !== "FRAME") return false;
    if (layoutOf(node) === null) return false;
    if (!(cornerRadiusOf(node) > 0)) return false;
    if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
    if (!hasDirectText(node)) return false;
    const d = dims2(node);
    if (d && d.h > 80) return false;
    return true;
  }
  function cornerRadiusOf(node) {
    const r = node.cornerRadius;
    if (typeof r === "number") return r;
    const tl = node.topLeftRadius;
    return typeof tl === "number" ? tl : 0;
  }
  function hasDirectText(node) {
    return "children" in node && node.children.some((c) => c.type === "TEXT");
  }
  function isChipLike(node) {
    const d = dims2(node);
    if (!d || d.h > 28) return false;
    return cornerRadiusOf(node) >= d.h / 2 - 1;
  }
  function hasDropShadow(node) {
    const eff = node.effects;
    return Array.isArray(eff) && eff.some((e) => e.visible !== false && e.type === "DROP_SHADOW");
  }
  function isCardLike(node, kids) {
    if (node.type !== "FRAME") return false;
    if (kids.length < 2) return false;
    if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
    return cornerRadiusOf(node) > 0 || hasDropShadow(node);
  }
  var LIST_ITEM_TYPES = /* @__PURE__ */ new Set(["FRAME", "GROUP", "INSTANCE", "COMPONENT", "RECTANGLE", "ELLIPSE"]);
  function isListLike(node, kids) {
    var _a;
    if (node.type !== "FRAME") return false;
    if (layoutOf(node) === null) return false;
    if (kids.length < 3) return false;
    const counts = /* @__PURE__ */ new Map();
    for (const k of kids) counts.set(k.type, ((_a = counts.get(k.type)) != null ? _a : 0) + 1);
    let domType = null;
    let domCount = 0;
    for (const [t2, c] of counts) if (c > domCount) {
      domCount = c;
      domType = t2;
    }
    if (!domType || domCount / kids.length < 0.8) return false;
    if (!LIST_ITEM_TYPES.has(domType)) return false;
    if (isSectionStack(kids)) return false;
    return dimsSimilar(kids);
  }
  function isSectionStack(kids) {
    return kids.every((k) => {
      const d = dims2(k);
      return !!d && d.w >= 768 && d.h >= 400;
    });
  }
  function dimsSimilar(kids) {
    const ws = [];
    const hs = [];
    for (const k of kids) {
      const d = dims2(k);
      if (!d) return false;
      ws.push(d.w);
      hs.push(d.h);
    }
    return ratioWithin(ws, 1.5) && ratioWithin(hs, 1.25);
  }
  function ratioWithin(xs, max) {
    const mn = Math.min(...xs);
    const mx = Math.max(...xs);
    if (mn <= 0) return false;
    return mx / mn <= max;
  }
  function isVisible(node) {
    return node.visible !== false;
  }
  function isFieldLike(node, kids) {
    if (node.type !== "FRAME") return false;
    if (layoutOf(node) !== "vertical") return false;
    const shown = kids.filter(isVisible);
    if (shown.length < 2 || shown.length > 4) return false;
    const hasLabel = shown.some((k) => k.type === "TEXT" && shortOneLine(k));
    const hasInput = shown.some(isInputBox);
    const shortBlocks = shown.every((k) => {
      var _a, _b;
      return k.type === "TEXT" || ((_b = (_a = dims2(k)) == null ? void 0 : _a.h) != null ? _b : Infinity) <= 72;
    });
    return hasLabel && hasInput && shortBlocks;
  }
  function isInputBox(node) {
    if (node.type !== "FRAME" && node.type !== "RECTANGLE") return false;
    if (hasImageFill(node)) return false;
    if (!hasVisibleStroke(node) && !hasColorFill(node)) return false;
    const d = dims2(node);
    if (!d || d.h <= 0 || d.h > 72) return false;
    return d.w >= d.h * 2;
  }
  function isNavLike(node, depth, ctxScope = null) {
    if (node.type !== "FRAME") return false;
    if (layoutOf(node) !== "horizontal") return false;
    if (depth > 1 && ctxScope !== "header") return false;
    if (cornerRadiusOf(node) > 0 && (hasVisibleFill(node) || hasVisibleStroke(node))) return false;
    const kids = node.children;
    if (kids.length < 3) return false;
    const d = dims2(node);
    if (d && d.h > 80) return false;
    return kids.every((k) => k.type === "TEXT" || k.type === "FRAME" && hasDirectText(k));
  }
  function isLogoLike(node, pos, ctxScope) {
    if (ctxScope !== "header" || pos.ctxDepth > 1) return false;
    if (!isContainerType(node) || !("children" in node) || node.children.length === 0) return false;
    if (pos.parentLayout === "vertical") return false;
    const d = dims2(node);
    if (!d || d.h > 80 || d.w > 320) return false;
    const box = boxIn(node, pos);
    const pw = parentWidth(pos);
    if (!box || pw == null) return false;
    for (const s of pos.siblings) {
      if (s === node || !isVisible(s)) continue;
      const sb = boxIn(s, pos);
      if (!sb) return false;
      if (sb.x < box.x - 1) return false;
    }
    if (box.x + box.w / 2 > pw / 3) return false;
    return countVisibleTexts(node, 2) < 2;
  }
  function parentWidth(pos) {
    const w = pos.parentNode ? pos.parentNode.width : void 0;
    return typeof w === "number" && w > 0 ? w : null;
  }
  function boxIn(node, pos) {
    const x = node.x;
    const w = node.width;
    if (typeof x !== "number" || typeof w !== "number") return null;
    let ox = 0;
    if (pos.parentNode && pos.parentNode.type === "GROUP") {
      const px = pos.parentNode.x;
      if (typeof px !== "number") return null;
      ox = px;
    }
    return { x: x - ox, w };
  }
  function countVisibleTexts(node, limit) {
    let n = 0;
    const walk3 = (x) => {
      if (n >= limit || !isVisible(x)) return;
      if (x.type === "TEXT") {
        n++;
        return;
      }
      if ("children" in x) for (const c of x.children) walk3(c);
    };
    if ("children" in node) for (const c of node.children) walk3(c);
    return n;
  }
  function isActionsLike(node, pos, ctxScope) {
    if (ctxScope !== "header" || pos.ctxDepth > 1) return false;
    if (node.type !== "FRAME" || layoutOf(node) !== "horizontal") return false;
    if (pos.total < 2) return false;
    const box = boxIn(node, pos);
    if (!box || parentWidth(pos) == null) return false;
    for (const s of pos.siblings) {
      if (s === node || !isVisible(s)) continue;
      const sb = boxIn(s, pos);
      if (!sb) return false;
      if (sb.x + sb.w > box.x + box.w + 1) return false;
    }
    const kids = node.children;
    if (kids.length < 2 || kids.length > 3) return false;
    const d = dims2(node);
    if (d && d.h > 80) return false;
    return kids.every((k) => k.type === "TEXT" || k.type === "FRAME" && (isButtonLike(k) || hasDirectText(k)));
  }
  function isFigureLike(node, kids) {
    if (node.type !== "FRAME") return false;
    if (kids.length < 2 || kids.length > 3) return false;
    const hasImg = kids.some((k) => hasImageFill(k));
    const hasCaption = kids.some((k) => k.type === "TEXT");
    return hasImg && hasCaption;
  }
  function isScrimPaint(node) {
    const f = paints(node, "fills");
    if (!f) return false;
    const solid = f.filter((p) => p.visible !== false && p.type === "SOLID");
    if (!solid.length) return false;
    const o = node.opacity;
    if (typeof o === "number" && o < 1) return true;
    return solid.some((p) => typeof p.opacity === "number" && p.opacity < 1);
  }
  function coversParent(node, parentDims) {
    if (!parentDims || parentDims.w <= 0 || parentDims.h <= 0) return false;
    const d = dims2(node);
    if (!d) return false;
    return d.w / parentDims.w >= 0.95 && d.h / parentDims.h >= 0.95;
  }
  function isScrimLike(node, parentDims) {
    if (node.type !== "FRAME" && node.type !== "RECTANGLE") return false;
    if (!coversParent(node, parentDims)) return false;
    return isScrimPaint(node);
  }
  function isInsetPanel(node, parentDims) {
    if (!parentDims || parentDims.w <= 0 || parentDims.h <= 0) return false;
    const d = dims2(node);
    return !!d && d.w / parentDims.w <= 0.9 && d.h / parentDims.h <= 0.9;
  }
  function isPanelLike(node, parentDims) {
    if (!isContainerType(node)) return false;
    if (!("children" in node) || node.children.length === 0) return false;
    if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
    return isInsetPanel(node, parentDims);
  }
  function findOverlayIndex(nodes, parentDims) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!isScrimLike(n, parentDims)) continue;
      for (let j = i + 1; j < nodes.length; j++) if (isPanelLike(nodes[j], parentDims)) return i;
      if ("children" in n && n.children.some((k) => isPanelLike(k, dims2(n)))) return i;
    }
    return -1;
  }
  function isModalLike(node, pos, ctxScope) {
    if (!pos.afterOverlay && ctxScope !== "overlay") return false;
    return isPanelLike(node, pos.parentDims);
  }
  function isProgressLike(node, kids) {
    if (node.type !== "FRAME") return false;
    if (kids.length < 1 || kids.length > 2) return false;
    if (kids.some((k) => k.type === "TEXT")) return false;
    const d = dims2(node);
    if (!d || d.h < 4 || d.h > 24) return false;
    if (d.w < d.h * 4) return false;
    if (cornerRadiusOf(node) * 2 < d.h) return false;
    if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
    return kids.some((k) => {
      const kd = dims2(k);
      return !!kd && kd.w > 0 && kd.w < d.w && kd.h <= d.h + 1 && hasColorFill(k);
    });
  }
  function isBarFill(node) {
    if (node.type !== "RECTANGLE" && node.type !== "FRAME") return false;
    if ("children" in node && node.children.length > 0) return false;
    if (hasImageFill(node) || !hasColorFill(node)) return false;
    const d = dims2(node);
    return !!d && d.h > 0 && d.h <= 24 && d.w >= d.h * 2;
  }
  var THUMB_CONTEXTS = /* @__PURE__ */ new Set(["card", "article", "item", "list", "figure"]);
  var LR_THUMB_CONTEXTS = /* @__PURE__ */ new Set(["cell", "slide"]);
  function isThumbnail(node, pos, ctxScope) {
    if (!ctxScope || !(THUMB_CONTEXTS.has(ctxScope) || pos.lrThumb && LR_THUMB_CONTEXTS.has(ctxScope))) return false;
    if (node.type === "ELLIPSE") return false;
    if (!hasImageFill(node)) return false;
    const d = dims2(node);
    if (!d) return false;
    if (Math.max(d.w, d.h) <= 96) return true;
    const p = pos.parentDims;
    return !!p && p.w > 0 && p.h > 0 && d.w * d.h / (p.w * p.h) <= 0.35;
  }
  function isStatusDot(node, pos) {
    if (!pos.hasAvatarSibling) return false;
    if (node.type !== "ELLIPSE" && node.type !== "RECTANGLE" && node.type !== "FRAME") return false;
    if (hasImageFill(node) || !hasColorFill(node)) return false;
    const d = dims2(node);
    if (!d || d.w <= 0 || d.h <= 0) return false;
    if (Math.max(d.w, d.h) > 16) return false;
    return node.type === "ELLIPSE" || cornerRadiusOf(node) >= Math.min(d.w, d.h) / 2 - 1;
  }
  var ICONISH_VECTORS = /* @__PURE__ */ new Set(["VECTOR", "BOOLEAN_OPERATION", "STAR", "POLYGON"]);
  function isIconFrameNode(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    if (!isIconFrame(node)) return false;
    const hasRealVector = (x) => "children" in x && x.children.some((c) => VECTOR_TYPES.has(c.type) && c.type !== "LINE" || hasRealVector(c));
    return hasRealVector(node);
  }
  function isIconish(node) {
    if (ICONISH_VECTORS.has(node.type)) return true;
    if (isIconFrameNode(node)) return true;
    if (node.type === "INSTANCE") {
      const d = dims2(node);
      return !!d && d.w <= 48 && d.h <= 48;
    }
    return false;
  }
  var EMITTED = new Set(EMITTED_ROLES);
  var STRUCT_FALLBACK_NAMES = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "shape"]);
  function isMeaninglessIconName(node, rootPrefix) {
    const name = node.name;
    if (isDefaultName(name)) return true;
    if (STRUCT_FALLBACK_NAMES.has(name)) return true;
    const toks = kebab(name).split("-").filter(Boolean);
    if (toks.length === 1 && toks[0] === "icon") return true;
    const role = readPluginKey(node, ROLE_KEY);
    return !!role && namedByPlugin(name, role, rootPrefix);
  }
  function readPluginKey(node, key) {
    try {
      const fn = node.getPluginData;
      return typeof fn === "function" ? fn.call(node, key) || "" : "";
    } catch (e) {
      return "";
    }
  }
  function namedByPlugin(name, role, rootPrefix) {
    const toks = kebab(name).split("-").filter(Boolean);
    const rt = kebab(role).split("-").filter(Boolean);
    if (!rt.length || toks.length < rt.length) return false;
    if (toks.slice(toks.length - rt.length).join("-") !== rt.join("-")) return false;
    const head = toks.slice(0, toks.length - rt.length);
    return head.every((t2, i) => EMITTED.has(t2) || i === 0 && rootPrefix != null && t2 === rootPrefix);
  }
  var HINT_EN = {
    gnb: "nav",
    lnb: "nav",
    snb: "nav",
    nav: "nav",
    navigation: "nav",
    navbar: "nav",
    menubar: "nav",
    breadcrumb: "breadcrumb",
    breadcrumbs: "breadcrumb",
    tabs: "tabs",
    tabbar: "tabs",
    tablist: "tabs",
    tabmenu: "tabs",
    tabgroup: "tabs",
    tab: "tab",
    divider: "divider",
    separator: "divider",
    button: "button",
    btn: "button",
    cta: "button",
    // 폼 컨트롤(LR-D29) — 뜻이 넓은 slider · range · switch · dropdown은 넣지 않는다(FC-D4).
    checkbox: "checkbox",
    checkboxes: "checkbox",
    radio: "radio",
    radiobutton: "radio",
    toggle: "toggle",
    searchbar: "search-bar",
    searchbox: "search-bar",
    searchfield: "search-bar",
    select: "select",
    selectbox: "select",
    combobox: "select",
    textarea: "textarea",
    label: "label",
    // 탐색 역할(LR-D37) — `menu` 낱말은 여기 넣지 않는다(꼬리 규칙 뒤 2′ — N3).
    pagination: "pagination",
    paginator: "pagination",
    pager: "pagination",
    paging: "pagination",
    links: "links",
    linklist: "links",
    icons: "icon-group",
    icongroup: "icon-group",
    iconset: "icon-group",
    // 탐색 역할 2(LR-D44) — `segment` · `step` 단독은 넣지 않는다(뜻이 넓음).
    segmented: "segmented-control",
    segmentedcontrol: "segmented-control",
    stepper: "stepper",
    steps: "stepper",
    stepindicator: "stepper",
    // 데이터 표시(LR-D59) — 뜻이 넓은 grid · slider · slides는 넣지 않는다. 셋은 Layer Renamer ①에서 반영하지 않음(판정 신호로만).
    table: "table",
    datatable: "table",
    accordion: "accordion",
    collapse: "accordion",
    faq: "accordion",
    carousel: "carousel",
    slideshow: "carousel"
  };
  var HINT_PAIRS = [
    ["check", ["box"], "checkbox"],
    ["radio", ["button", "btn"], "radio"],
    ["toggle", ["switch", "button", "btn"], "toggle"],
    ["search", ["bar", "box", "field", "input"], "search-bar"],
    ["select", ["box", "field", "input"], "select"],
    ["combo", ["box"], "select"],
    ["link", ["group", "list", "row"], "links"],
    // LR-D37
    ["icon", ["group", "list", "set", "row"], "icon-group"],
    ["segmented", ["control", "button", "picker"], "segmented-control"],
    // LR-D44
    ["segment", ["control", "group"], "segmented-control"],
    ["step", ["indicator", "bar", "list"], "stepper"]
  ];
  var MENU_EN = /* @__PURE__ */ new Set(["menu", "submenu", "dropdownmenu", "contextmenu"]);
  var MENU_PAIR_TAILS = /* @__PURE__ */ new Set(["list", "group", "panel"]);
  var ko = (hex) => hex.split(" ").map((c) => String.fromCharCode(parseInt(c, 16))).join("");
  var TAB_KO = ko("D0ED");
  var HINT_KO = [
    [ko("B0B4 BE44"), "nav"],
    // 내비
    [ko("B124 BE44"), "nav"],
    // 네비
    [ko("B124 BE44 AC8C C774 C158"), "nav"],
    // 네비게이션
    [ko("B0B4 BE44 AC8C C774 C158"), "nav"],
    // 내비게이션
    [ko("ACBD B85C"), "breadcrumb"],
    // 경로
    [ko("D0ED BA54 B274"), "tabs"],
    // 탭메뉴
    [ko("D0ED"), "tab"],
    // 탭
    [ko("AD6C BD84 C120"), "divider"],
    // 구분선
    [ko("BC84 D2BC"), "button"],
    // 버튼
    [ko("CCB4 D06C BC15 C2A4"), "checkbox"],
    // 체크박스
    [ko("B77C B514 C624"), "radio"],
    // 라디오
    [ko("B77C B514 C624 BC84 D2BC"), "radio"],
    // 라디오버튼
    [ko("D1A0 AE00"), "toggle"],
    // 토글
    [ko("AC80 C0C9 CC3D"), "search-bar"],
    // 검색창
    [ko("AC80 C0C9 BC14"), "search-bar"],
    // 검색바
    [ko("C140 B809 D2B8"), "select"],
    // 셀렉트
    [ko("C140 B809 D2B8 BC15 C2A4"), "select"],
    // 셀렉트박스
    [ko("B77C BCA8"), "label"],
    // 라벨
    [ko("B808 C774 BE14"), "label"],
    // 레이블
    [ko("D398 C774 C9C0 B124 C774 C158"), "pagination"],
    // 페이지네이션(LR-D37)
    [ko("D398 C774 C9D5"), "pagination"],
    // 페이징
    [ko("C138 ADF8 BA3C D2B8"), "segmented-control"],
    // 세그먼트(LR-D44)
    [ko("C2A4 D14C D37C"), "stepper"],
    // 스테퍼
    [ko("D14C C774 BE14"), "table"],
    // 테이블(LR-D59)
    [ko("C544 CF54 B514 C5B8"), "accordion"],
    // 아코디언
    [ko("CE90 B7EC C140"), "carousel"],
    // 캐러셀
    [ko("C2AC B77C C774 B4DC C1FC"), "carousel"]
    // 슬라이드쇼
  ].sort((a, b) => b[0].length - a[0].length);
  var NAV_EN = new Set(Object.keys(HINT_EN).filter((k) => HINT_EN[k] === "nav"));
  var NAV_KO = HINT_KO.filter(([, r]) => r === "nav").map(([w]) => w);
  var NEUTRAL_TAILS = /* @__PURE__ */ new Set(["menu", "bar", "area", "wrap", "box"]);
  var MENU_KO = ko("BA54 B274");
  var KO_TAILS = /* @__PURE__ */ new Set([MENU_KO, ko("C601 C5ED"), ko("BC14")]);
  var HANGUL = /[\u1100-\u11FF\u3131-\u318E\uAC00-\uD7A3]/;
  var NON_WORD = /[^0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u1100-\u11FF\u3040-\u30FF\u3131-\u318E\u4E00-\u9FFF\uAC00-\uD7A3]+/;
  var HINT_WEAK_ROLES = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "section", "row", "text-group", "media", "swatch", "item"]);
  function nameHintRole(name) {
    var _a;
    const segs = name.split(NON_WORD).filter(Boolean);
    const lastSeg3 = (_a = segs[segs.length - 1]) != null ? _a : "";
    if (!HANGUL.test(lastSeg3)) {
      const w = kebab(name).split("-").filter(Boolean);
      while (w.length && /^[\d_]+$/.test(w[w.length - 1])) w.pop();
      const last = w[w.length - 1];
      if (last) {
        const before = w[w.length - 2];
        for (const [head, tails, role] of HINT_PAIRS) if (before === head && tails.includes(last)) return role;
        if (Object.prototype.hasOwnProperty.call(HINT_EN, last)) return HINT_EN[last];
        const prev = w[w.length - 2];
        if (prev && NEUTRAL_TAILS.has(last) && NAV_EN.has(prev)) return "nav";
        if (prev === "tab" && (NEUTRAL_TAILS.has(last) || last === "list" || last === "group")) return "tabs";
        if (before === "menu" && MENU_PAIR_TAILS.has(last) || MENU_EN.has(last)) return "menu";
      }
    }
    return koreanHint(segs);
  }
  function koreanHint(segs) {
    const last = segs[segs.length - 1];
    if (!last) return null;
    for (const [word, role] of HINT_KO) if (last.endsWith(word)) return role;
    if (KO_TAILS.has(last) && segs.length >= 2) {
      const prev = segs[segs.length - 2];
      if (HANGUL.test(prev)) {
        if (NAV_KO.some((k) => prev.endsWith(k))) return "nav";
        if (prev.endsWith(TAB_KO)) return "tabs";
      } else {
        const p = prev.toLowerCase();
        if (NAV_EN.has(p)) return "nav";
        if (p === "tab") return "tabs";
      }
    }
    if (last.endsWith(MENU_KO)) {
      const head = last.slice(0, -MENU_KO.length);
      const navHead = NAV_KO.some((k) => head.endsWith(k)) || NAV_EN.has(head.toLowerCase());
      return head && navHead ? "nav" : "menu";
    }
    return null;
  }
  function hintRole(node, rootPrefix) {
    const h = nameHintRole(node.name);
    if (!h) return null;
    const stored = readPluginKey(node, ROLE_KEY);
    if (stored && stored !== h && namedByPlugin(node.name, stored, rootPrefix)) return null;
    return h;
  }
  var FORM_ROLES = /* @__PURE__ */ new Set([
    "checkbox",
    "radio",
    "toggle",
    "search-bar",
    "select",
    "textarea",
    "slider",
    "label",
    "box",
    "track",
    "thumb",
    "range"
  ]);
  var STRUCT_FORM = /* @__PURE__ */ new WeakSet();
  var KO_CHECK = ko("CCB4 D06C");
  var KO_SEARCH = ko("AC80 C0C9");
  var KO_LOUPE = ko("B3CB BCF4 AE30");
  var KO_EXPAND = ko("D3BC CE68");
  var visKids = (n) => "children" in n ? n.children.filter(isVisible) : [];
  var nameWords = (n) => kebab(n.name).split("-").filter(Boolean);
  var minSide = (d) => Math.min(d.w, d.h);
  var formPaint = (n) => !hasImageFill(n) && (hasVisibleStroke(n) || hasColorFill(n));
  var isShort = (t2) => t2.type === "TEXT" && shortOneLine(t2);
  var roundEnough = (n, d) => n.type === "ELLIPSE" || (n.type === "FRAME" || n.type === "RECTANGLE") && cornerRadiusOf(n) >= minSide(d) / 2 - 1;
  function soleVector(n) {
    const found = [];
    const walk3 = (x) => {
      for (const c of visKids(x)) {
        if (VECTOR_TYPES.has(c.type)) found.push(c);
        else walk3(c);
      }
    };
    walk3(n);
    return found.length === 1 ? found[0] : null;
  }
  function cellSize(n) {
    const d = dims2(n);
    return d && d.w >= 12 && d.w <= 28 && d.h >= 12 && d.h <= 28 && Math.abs(d.w - d.h) <= 1 ? d : null;
  }
  function isCheckMark(k, box) {
    const d = dims2(k);
    const markType = VECTOR_TYPES.has(k.type) || isLrIconFrame(k) || k.type === "INSTANCE" && !!d && d.w <= 28 && d.h <= 28;
    if (!markType) return false;
    if (nameWords(k).some((w) => ["check", "checkmark", "tick", "minus", "done"].includes(w)) || k.name.includes(KO_CHECK)) return true;
    const v = VECTOR_TYPES.has(k.type) ? k : isLrIconFrame(k) ? soleVector(k) : null;
    const vd = v ? dims2(v) : null;
    return !!vd && vd.w >= vd.h * 1.15 && vd.h <= box.h * 0.6 && vd.w <= box.w * 0.85;
  }
  function isRadioDot(k, box) {
    const d = dims2(k);
    if (!d || !roundEnough(k, d) || !hasColorFill(k)) return false;
    if (Math.max(d.w, d.h) > box.w * 0.7) return false;
    return Math.abs(xOf(k) + d.w / 2 - (box.x + box.w / 2)) <= 2 && Math.abs(yOf(k) + d.h / 2 - (box.y + box.h / 2)) <= 2;
  }
  function cellShape(n) {
    if (n.type !== "FRAME" && n.type !== "RECTANGLE" && n.type !== "ELLIPSE") return null;
    const d = cellSize(n);
    if (!d || !formPaint(n)) return null;
    const kids = visKids(n);
    if (kids.length > 1) return null;
    if (roundEnough(n, d)) {
      return kids.every((k) => isRadioDot(k, { x: 0, y: 0, w: d.w, h: d.h })) ? "circle" : null;
    }
    if (n.type === "ELLIPSE" || cornerRadiusOf(n) >= minSide(d) * 0.35) return null;
    return kids.every((k) => isCheckMark(k, d)) ? "box" : null;
  }
  function cellKind(n) {
    const shape = cellShape(n);
    if (shape) {
      const kind = shape === "box" ? "checkbox" : "radio";
      if (visKids(n).length === 1) return { kind, on: true };
      return hasVisibleStroke(n) ? { kind, on: false } : null;
    }
    if (n.type !== "GROUP") return null;
    const gd = dims2(n);
    const kids = visKids(n);
    if (!gd || kids.length !== 2) return null;
    for (const s of kids) {
      const sd = dims2(s);
      if (!sd || "children" in s && visKids(s).length || Math.abs(sd.w - gd.w) > 1 || Math.abs(sd.h - gd.h) > 1) continue;
      const sh = cellShape(s);
      if (!sh) continue;
      const other = kids[0] === s ? kids[1] : kids[0];
      if (sh === "box" && isCheckMark(other, sd)) return { kind: "checkbox", on: true };
      if (sh === "circle" && isRadioDot(other, { x: xOf(s), y: yOf(s), w: sd.w, h: sd.h })) return { kind: "radio", on: true };
    }
    return null;
  }
  function isPill(n) {
    if (n.type !== "FRAME" && n.type !== "RECTANGLE") return false;
    const d = dims2(n);
    if (!d || d.h < 12 || d.h > 40 || d.w / d.h < 1.5 || d.w / d.h > 2.6) return false;
    return cornerRadiusOf(n) >= d.h / 2 - 1 && formPaint(n);
  }
  function isThumb(n) {
    const d = dims2(n);
    return !!d && Math.abs(d.w - d.h) <= 1 && roundEnough(n, d) && hasColorFill(n) && !hasImageFill(n);
  }
  function thumbOnPill(t2, p) {
    const d = dims2(t2);
    if (!d || !isThumb(t2)) return false;
    const dia = d.w;
    if (dia < p.h * 0.5 || dia > p.h) return false;
    if (Math.abs(yOf(t2) + d.h / 2 - (p.y + p.h / 2)) > 2) return false;
    const gap = (p.h - dia) / 2 + 2;
    return xOf(t2) - p.x <= gap || p.x + p.w - (xOf(t2) + dia) <= gap;
  }
  function isToggleShape(n) {
    const kids = visKids(n);
    if (n.type === "FRAME" && isPill(n)) {
      const d = dims2(n);
      return kids.length === 1 && thumbOnPill(kids[0], { x: 0, y: 0, w: d.w, h: d.h });
    }
    if (n.type !== "GROUP" || kids.length !== 2) return false;
    const gd = dims2(n);
    if (!gd) return false;
    for (const p of kids) {
      const pd2 = dims2(p);
      if (!pd2 || !isPill(p) || Math.abs(pd2.w - gd.w) > 1 || Math.abs(pd2.h - gd.h) > 1) continue;
      const t2 = kids[0] === p ? kids[1] : kids[0];
      if (thumbOnPill(t2, { x: xOf(p), y: yOf(p), w: pd2.w, h: pd2.h })) return true;
    }
    return false;
  }
  function isFormBar(n) {
    const d = dims2(n);
    if (!d || Math.min(d.w, d.h) > 8 || d.w < 48 || d.w < d.h * 6) return false;
    if (n.type === "FRAME" && n.children.length) {
      const kids = visKids(n);
      return n.children.length === 1 && kids.length === 1 && isFormBar(kids[0]);
    }
    if (n.type !== "RECTANGLE" && n.type !== "FRAME" && n.type !== "LINE") return false;
    return hasColorFill(n) || hasVisibleStroke(n);
  }
  function isSliderShape(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return false;
    const kids = visKids(n);
    const bars = kids.filter(isFormBar);
    const thumbs = kids.filter((k) => !bars.includes(k) && isThumb(k));
    if (bars.length < 1 || bars.length > 2 || thumbs.length < 1 || thumbs.length > 2 || bars.length + thumbs.length !== kids.length) return false;
    const long = [...bars].sort((a, b) => {
      var _a, _b, _c, _d;
      return ((_b = (_a = dims2(b)) == null ? void 0 : _a.w) != null ? _b : 0) - ((_d = (_c = dims2(a)) == null ? void 0 : _c.w) != null ? _d : 0);
    })[0];
    const ld = dims2(long);
    const lx = xOf(long), cy = yOf(long) + ld.h / 2;
    for (const t2 of thumbs) {
      const td = dims2(t2);
      if (td.w < 12 || td.w > 32 || td.w <= ld.h * 1.5) return false;
      if (Math.abs(yOf(t2) + td.h / 2 - cy) > 3) return false;
      const cx = xOf(t2) + td.w / 2;
      if (cx < lx || cx > lx + ld.w) return false;
    }
    if (bars.length === 2) {
      const s = bars[0] === long ? bars[1] : bars[0];
      const sd = dims2(s);
      if (xOf(s) < lx || xOf(s) + sd.w > lx + ld.w) return false;
    }
    return true;
  }
  function isInputShape(n, kind) {
    if (n.type !== "FRAME" || !formPaint(n)) return false;
    const d = dims2(n);
    if (!d) return false;
    return kind === "short" ? d.h >= 24 && d.h <= 72 && d.w >= d.h * 3 : d.h >= 80 && d.h <= 320 && d.w >= 120;
  }
  function textareaBox(n) {
    if (!isInputShape(n, "tall")) return null;
    const d = dims2(n);
    const kids = visKids(n);
    if (!kids.length) return { grip: false };
    const texts = kids.filter((k) => k.type === "TEXT");
    const rest = kids.filter((k) => k.type !== "TEXT");
    if (texts.length !== 1 || rest.length > 1 || yOf(texts[0]) >= d.h * 0.4) return null;
    if (!rest.length) return { grip: false };
    const g = rest[0], gd = dims2(g);
    if (!gd || gd.w > 16 || gd.h > 16 || !isLrIconish(g)) return null;
    return xOf(g) + gd.w >= d.w - 12 && yOf(g) + gd.h >= d.h - 12 ? { grip: true } : null;
  }
  function isLabelText(k) {
    if (k.type === "TEXT") return isShort(k);
    if (k.type !== "FRAME" && k.type !== "GROUP") return false;
    const kids = visKids(k);
    return kids.length === 1 && isShort(kids[0]);
  }
  function isSearchBarLike(n, hinted) {
    var _a;
    if (!isInputShape(n, "short")) return false;
    const d = dims2(n);
    if (d.w < d.h * 5) return false;
    const kids = visKids(n);
    const texts = kids.filter((k) => k.type === "TEXT");
    const icons = kids.filter((k) => k.type !== "TEXT");
    if (texts.length !== 1 || !isShort(texts[0]) || icons.length < 1 || icons.length > 2 || !icons.every((k) => isLrIconish(k, 32))) return false;
    if (xOf(texts[0]) > d.w * 0.3) return false;
    const chars = (_a = texts[0].characters) != null ? _a : "";
    if (/search/i.test(chars) || chars.includes(KO_SEARCH)) return true;
    if (icons.some((k) => /search|magnif|loupe/i.test(k.name) || k.name.includes(KO_LOUPE) || k.name.includes(KO_SEARCH))) return true;
    return hinted === "search-bar";
  }
  function isExpandIcon(k) {
    const w = nameWords(k);
    if (w.includes("dropdown") || w.includes("expand") || k.name.includes(KO_EXPAND)) return true;
    if (w.includes("down") && ["chevron", "caret", "arrow", "angle"].some((x) => w.includes(x))) return true;
    const v = VECTOR_TYPES.has(k.type) ? k : isLrIconFrame(k) ? soleVector(k) : null;
    const vd = v ? dims2(v) : null;
    return !!vd && vd.h <= 10 && vd.h <= vd.w * 0.7;
  }
  function isSelectLike(n, hinted, parentRole = null) {
    if (!isInputShape(n, "short")) return false;
    const d = dims2(n);
    const kids = visKids(n);
    if (kids.length !== 2) return false;
    const glyph = parentRole === "field" ? kids.find(isCaretGlyph) : void 0;
    const text = glyph ? kids.find((k) => k !== glyph && isLabelText(k)) : kids.find(isLabelText);
    const icon = glyph != null ? glyph : kids.find((k) => k !== text);
    if (!text || !icon || !glyph && !isLrIconish(icon, 32)) return false;
    const id = dims2(icon);
    if (xOf(text) > 24 || xOf(icon) <= xOf(text) || xOf(icon) + id.w < d.w - 24) return false;
    return !!glyph || isExpandIcon(icon) || hinted === "select";
  }
  var CARET_GLYPHS = /* @__PURE__ */ new Set(["\u25BE", "\u25BC", "\u2304", "\u2228"]);
  function isCaretGlyph(k) {
    if (k.type !== "TEXT") return false;
    const c = k.characters;
    if (typeof c !== "string" || !CARET_GLYPHS.has(c.trim())) return false;
    const d = dims2(k);
    return !!d && d.w <= 16 && d.h <= 32;
  }
  function isFieldBox(n) {
    if (!isInputShape(n, "short") || !hasVisibleStroke(n)) return false;
    const d = dims2(n);
    if (cornerRadiusOf(n) >= d.h / 2 - 1) return false;
    return lightFill(n);
  }
  function lightFill(n) {
    const fills = n.fills;
    if (!Array.isArray(fills)) return false;
    return fills.every((f) => {
      if (f.visible === false) return true;
      const op = typeof f.opacity === "number" ? f.opacity : 1;
      if (op <= 0) return true;
      if (f.type !== "SOLID" || !f.color) return false;
      return op < 0.3 || relativeLuminance(f.color) >= 0.7;
    });
  }
  var INLINE_FIELD_SKIP_PARENT = /* @__PURE__ */ new Set(["table-row", "header-row", "table-column", "cell", "header-cell", "button-group"]);
  function isInlineFieldLike(n, parentNode, parentRole, ctxScope) {
    if (n.type !== "FRAME" || layoutOf(n) !== "horizontal") return false;
    if (INLINE_FIELD_SKIP_PARENT.has(parentRole != null ? parentRole : "")) return false;
    if (parentNode && STRUCT_HEADER_NAV.has(parentNode)) return false;
    if (parentRole === "nav" && ctxScope === "header") return false;
    return inlineFieldShape(n);
  }
  function inlineFieldShape(n) {
    if (n.type !== "FRAME" || layoutOf(n) !== "horizontal") return false;
    const d = dims2(n);
    if (!d || d.h > 72) return false;
    if (hasVisibleFill(n) || hasVisibleStroke(n)) return false;
    const kids = visKids(n);
    if (kids.length !== 2) return false;
    const label = kids.find(isShort);
    const box = kids.find((k) => k !== label);
    if (!label || !box || !isFieldBox(box)) return false;
    const ld = dims2(label), bd = dims2(box);
    if (!ld || !bd) return false;
    return xOf(label) < xOf(box) && ld.w < bd.w;
  }
  function isWrappedFieldBox(n, parentNode) {
    if (!parentNode || parentNode.type !== "FRAME" || SEL_ROOTS.has(parentNode)) return false;
    if (!isFieldBox(n) || isSelectLike(n, null, "field") || isSearchBarLike(n, null)) return false;
    const pk = visKids(parentNode);
    if (pk.length !== 1 || pk[0] !== n) return false;
    const gp = parentNode.parent;
    if (!gp || !Array.isArray(gp.children)) return false;
    return gp.children.some((k) => k !== parentNode && isVisible(k) && !k.locked && inlineFieldShape(k));
  }
  function isTextareaLike(n, hinted, parentNode) {
    const box = textareaBox(n);
    if (!box) return false;
    if (box.grip || hinted === "textarea") return true;
    if (!parentNode || layoutOf(parentNode) !== "vertical") return false;
    const order = sortLayerChildren(visKids(parentNode), parentNode);
    const i = order.indexOf(n);
    return i > 0 && isLabelText(order[i - 1]);
  }
  function controlPair(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return null;
    const d = dims2(n);
    if (!d || d.h > 64 || isToastLike(n)) return null;
    const kids = visKids(n);
    if (kids.length < 2 || kids.length > 3) return null;
    const order = sortLayerChildren(kids, n);
    for (const control of [order[0], order[order.length - 1]]) {
      const cell = cellKind(control);
      const kind = cell ? cell.kind : isToggleShape(control) ? "toggle" : null;
      if (!kind) continue;
      const rest = order.filter((k) => k !== control);
      const [label, desc] = rest;
      if (!isLabelText(label) || desc && !isTextish(desc)) continue;
      if (!sameLine(control, label)) continue;
      return { kind, control, label };
    }
    return null;
  }
  function formRoleOf(n, hinted, parentNode, parentRole) {
    if (isSearchBarLike(n, hinted)) return "search-bar";
    if (isSelectLike(n, hinted, parentRole)) return "select";
    if (isTextareaLike(n, hinted, parentNode)) return "textarea";
    if (isSliderShape(n)) return "slider";
    if (isToggleShape(n)) return "toggle";
    const pair = controlPair(n);
    if (pair) return pair.kind;
    if (parentRole !== "toast") {
      const cell = cellKind(n);
      if (cell == null ? void 0 : cell.on) return cell.kind;
    }
    return null;
  }
  function markForm(n, hinted, parentNode, parentRole) {
    const f = formRoleOf(n, hinted, parentNode, parentRole);
    if (f) STRUCT_FORM.add(n);
    else STRUCT_FORM.delete(n);
    return f;
  }
  function isTallFieldLike(n, role) {
    if (role !== "stack-y" || n.type !== "FRAME" || layoutOf(n) !== "vertical") return false;
    const kids = visKids(n);
    if (kids.length < 2 || kids.length > 4) return false;
    const boxes = kids.filter((k) => textareaBox(k));
    return boxes.length === 1 && kids.some(isShort) && kids.every((k) => boxes.includes(k) || k.type === "TEXT");
  }
  function formPartRole(n, parentRole, parentNode, siblings) {
    if (parentRole === "checkbox" || parentRole === "radio") {
      return cellKind(n) || cellShape(n) ? "box" : null;
    }
    if (parentRole === "toggle") {
      if (isToggleShape(n) || isPill(n)) {
        STRUCT_FORM.add(n);
        return "track";
      }
      return isThumb(n) ? "thumb" : null;
    }
    if (parentRole === "track") {
      if (isThumb(n)) return "thumb";
      return isFormBar(n) ? "range" : null;
    }
    if (parentRole === "slider") {
      if (isFormBar(n)) {
        const bars = siblings.filter((k) => isVisible(k) && isFormBar(k));
        const longest = [...bars].sort((a, b) => {
          var _a, _b, _c, _d;
          return ((_b = (_a = dims2(b)) == null ? void 0 : _a.w) != null ? _b : 0) - ((_d = (_c = dims2(a)) == null ? void 0 : _c.w) != null ? _d : 0);
        })[0];
        const track = bars.length >= 2 ? n === longest : !(hasVisibleFill(parentNode) || hasVisibleStroke(parentNode));
        if (track && n.type === "FRAME" && n.children.length) STRUCT_FORM.add(n);
        return track ? "track" : "range";
      }
      return isThumb(n) ? "thumb" : null;
    }
    return null;
  }
  function isFormLabel(n, parentRole, parentNode) {
    var _a;
    if (!parentNode || n.locked || !isVisible(n)) return false;
    if ((parentRole === "checkbox" || parentRole === "radio" || parentRole === "toggle") && STRUCT_FORM.has(parentNode)) {
      return ((_a = controlPair(parentNode)) == null ? void 0 : _a.label) === n;
    }
    if (parentRole === "field" && n.type === "TEXT") {
      const order = sortLayerChildren(visKids(parentNode), parentNode);
      const at = order.findIndex((k) => isInputBox(k) || isInputShape(k, "short") || !!textareaBox(k));
      if (at <= 0) return false;
      return order.slice(0, at).find(isShort) === n;
    }
    return false;
  }
  function atRegionSlot(node, pos, ctxScope, parentRole) {
    if (!isContainerType(node)) return false;
    if (parentRole === "main" && pos.regionIndex === 0 && pos.parentLayout === "vertical") return true;
    if (regionRole(node, pos, ctxScope, parentRole)) return true;
    return isPageSection(pos, ctxScope);
  }
  function isTextButtonLike(node) {
    if (node.type !== "FRAME" || layoutOf(node) === null) return false;
    const d = dims2(node);
    if (!d || d.h > 64 || d.w > 400) return false;
    const kids = node.children;
    const texts = kids.filter((k) => k.type === "TEXT" && isVisible(k));
    if (texts.length !== 1 || !shortOneLine(texts[0])) return false;
    const others = kids.filter((k) => k !== texts[0]);
    if (!others.every((k) => isIconish(k))) return false;
    if (others.length > 0) return true;
    if (hasVisibleFill(node) || hasVisibleStroke(node)) return true;
    const pl = node.paddingLeft;
    const pr = node.paddingRight;
    return typeof pl === "number" && typeof pr === "number" && pl >= 4 && pr >= 4;
  }
  var DIGITS_ONLY = /^[\d\s/]+$/;
  var isDigitsText = (t2) => typeof t2.characters === "string" && DIGITS_ONLY.test(t2.characters);
  function sameLine(a, b) {
    const ay = a.y, by = b.y;
    const da = dims2(a), db = dims2(b);
    if (typeof ay !== "number" || typeof by !== "number" || !da || !db) return false;
    return Math.max(ay, by) < Math.min(ay + da.h, by + db.h);
  }
  function xOf(n) {
    const x = n.x;
    return typeof x === "number" ? x : 0;
  }
  function sideBySide(node, items) {
    if (layoutOf(node) === "horizontal") return true;
    if (layoutOf(node) === "vertical") return false;
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (!sameLine(items[i], items[j])) return false;
    return true;
  }
  function isRowLike(node, kids) {
    const shown = kids.filter(isVisible);
    if (shown.length !== 2) return false;
    const d = dims2(node);
    if (!d || d.h > 64 || d.w < d.h * 2.5) return false;
    if (!sideBySide(node, shown)) return false;
    const [left, right] = xOf(shown[0]) <= xOf(shown[1]) ? [shown[0], shown[1]] : [shown[1], shown[0]];
    if (left.type !== "TEXT" || !shortOneLine(left)) return false;
    if (right.type === "TEXT") {
      if (isDigitsText(left) && isDigitsText(right)) return false;
      return true;
    }
    if (right.type !== "INSTANCE" && right.type !== "FRAME" && right.type !== "GROUP") return false;
    const n = countVisibleTexts(right, 3);
    return n >= 1 && n <= 2;
  }
  function isTextGroupLike(node, kids) {
    const shown = kids.filter(isVisible);
    if (shown.length < 2 || !shown.every((k) => k.type === "TEXT")) return false;
    if (shown.length >= 3 && sideBySide(node, shown)) return false;
    if (shown.every(isDigitsText)) return false;
    return true;
  }
  function isMediaLike(kids) {
    const shown = kids.filter(isVisible);
    const isPhoto2 = (k) => hasImageFill(k) && (k.type === "RECTANGLE" || k.type === "FRAME" && !k.children.some(isVisible));
    if (!shown.some(isPhoto2)) return false;
    return shown.every((k) => isPhoto2(k) || isIconish(k));
  }
  var STRUCT_TAB_CELLS = /* @__PURE__ */ new WeakSet();
  function stripDims(node) {
    const d = dims2(node);
    if (!d) return null;
    const r = node.rotation;
    const rotated = typeof r === "number" && Math.abs(Math.sin(r * Math.PI / 180)) > 0.5;
    return rotated ? { w: d.h, h: d.w, rotated } : { w: d.w, h: d.h, rotated };
  }
  function isUnderlineStrip(node) {
    if (node.type !== "FRAME" && node.type !== "RECTANGLE" && node.type !== "LINE") return false;
    if ("children" in node && node.children.length > 0) return false;
    if (hasImageFill(node)) return false;
    if (!hasColorFill(node) && !hasVisibleStroke(node)) return false;
    const d = stripDims(node);
    if (!d) return false;
    const short = Math.min(d.w, d.h);
    const long = Math.max(d.w, d.h);
    return short <= 4 && long >= 8 && long >= short * 4;
  }
  function isHorizontalStrip(node) {
    if (!isUnderlineStrip(node)) return false;
    const d = stripDims(node);
    return !!d && !d.rotated && d.w >= d.h;
  }
  var CELL_BG_TYPES = /* @__PURE__ */ new Set(["RECTANGLE", "ELLIPSE", "VECTOR", "FRAME"]);
  function isCellBackground(shape, cell) {
    if (!CELL_BG_TYPES.has(shape.type)) return false;
    if ("children" in shape && shape.children.length > 0) return false;
    if (!hasColorFill(shape)) return false;
    const d = dims2(shape);
    const c = dims2(cell);
    return !!d && !!c && c.w > 0 && c.h > 0 && d.w >= c.w * 0.9 && d.h >= c.h * 0.9;
  }
  function cellBackgroundOf(cell) {
    var _a;
    if (!("children" in cell)) return null;
    return (_a = cell.children.find((k) => isVisible(k) && isCellBackground(k, cell))) != null ? _a : null;
  }
  function isRoundCellBackground(cell) {
    const bg = cellBackgroundOf(cell);
    if (!bg) return null;
    if (bg.type === "ELLIPSE") return bg;
    return (bg.type === "RECTANGLE" || bg.type === "FRAME") && cornerRadiusOf(bg) > 0 ? bg : null;
  }
  function isTabCell(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const bg = cellBackgroundOf(node);
    const rest = node.children.filter((k) => isVisible(k) && k !== bg);
    const texts = rest.filter((k) => k.type === "TEXT");
    if (texts.length === 0) return rest.length === 1 && isIconish(rest[0]);
    if (texts.length !== 1 || !shortOneLine(texts[0])) return false;
    return rest.every((k) => k === texts[0] || isIconish(k) || isUnderlineStrip(k));
  }
  function yOf(n) {
    const y = n.y;
    return typeof y === "number" ? y : 0;
  }
  function isFlatTabsLike(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.h > 64) return false;
    const shown = node.children.filter(isVisible);
    const texts = shown.filter((k) => k.type === "TEXT");
    const others = shown.filter((k) => k.type !== "TEXT");
    if (texts.length < 3 || texts.length > 8 || others.length !== 1) return false;
    if (!texts.every((t2) => shortOneLine(t2))) return false;
    if (texts.every(isDigitsText)) return false;
    if (!sideBySide(node, texts)) return false;
    const bg = others[0];
    if (!CELL_BG_TYPES.has(bg.type) || "children" in bg && bg.children.length > 0 || !hasColorFill(bg)) return false;
    const bd = dims2(bg);
    if (!bd || bd.w >= d.w * 0.6) return false;
    const bx = xOf(bg), by = yOf(bg);
    const inside = texts.filter((t2) => {
      const td = dims2(t2);
      if (!td) return false;
      const cx = xOf(t2) + td.w / 2, cy = yOf(t2) + td.h / 2;
      return bx <= cx && cx <= bx + bd.w && by <= cy && cy <= by + bd.h;
    });
    return inside.length === 1;
  }
  function surfaceKey(cell) {
    const solid = (n) => {
      var _a;
      const f = n.fills;
      if (!Array.isArray(f)) return null;
      return (_a = f.find((p2) => p2.type === "SOLID" && p2.visible !== false)) != null ? _a : null;
    };
    let surface = cell;
    let p = solid(cell);
    if (!p) {
      surface = cellBackgroundOf(cell);
      p = surface ? solid(surface) : null;
    }
    if (!p || !surface || !p.color) return null;
    const nodeOp = surface.opacity;
    const op = (typeof p.opacity === "number" ? p.opacity : 1) * (typeof nodeOp === "number" ? nodeOp : 1);
    const r25 = (v) => (Math.round(v * 100) / 100).toFixed(2);
    return [p.color.r, p.color.g, p.color.b, op].map(r25).join(",");
  }
  function oneCellColorDiffers(cells) {
    var _a;
    if (cells.length < 3) return false;
    const keys = cells.map(surfaceKey);
    if (keys.some((k) => k === null)) return false;
    const count = /* @__PURE__ */ new Map();
    for (const k of keys) count.set(k, ((_a = count.get(k)) != null ? _a : 0) + 1);
    if (count.size !== 2) return false;
    return [...count.values()].includes(1);
  }
  function isBgButtonLike(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.h > 64) return false;
    const bg = isRoundCellBackground(node);
    if (!bg) return false;
    const rest = node.children.filter((k) => isVisible(k) && k !== bg);
    const texts = rest.filter((k) => k.type === "TEXT");
    if (texts.length !== 1 || !shortOneLine(texts[0])) return false;
    return rest.every((k) => k === texts[0] || isIconish(k));
  }
  function isIconButtonShape(node) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.w < 16 || d.h < 16 || d.w > 48 || d.h > 48) return false;
    if (Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.25) return false;
    const bg = isRoundCellBackground(node);
    if (!bg) return false;
    const rest = node.children.filter((k) => isVisible(k) && k !== bg);
    return rest.length === 1 && isIconish(rest[0]);
  }
  function inNavContext(ctxScope, hinted) {
    return ctxScope === "header" || ctxScope === "nav" || hinted === "nav" || hinted === "breadcrumb";
  }
  function tabsKind(node, ctxScope, hinted) {
    var _a, _b;
    if (node.type !== "FRAME" && node.type !== "GROUP") return null;
    if (hinted !== "tabs" && inNavContext(ctxScope, hinted)) return null;
    const d = dims2(node);
    if (!d || d.h > 96) return null;
    if (isFlatTabsLike(node)) return "flat";
    const tall = d.h > 64;
    const shown = node.children.filter(isVisible);
    const strips = shown.filter(isUnderlineStrip);
    const cells = shown.filter((k) => !isUnderlineStrip(k));
    if (cells.length < 2 || cells.length > 8 || !cells.every(isTabCell)) return null;
    const cellTexts2 = cells.map((c) => "children" in c ? c.children.find((k) => k.type === "TEXT" && isVisible(k)) : void 0).filter((t2) => !!t2);
    if (cellTexts2.length > 0 && cellTexts2.every(isDigitsText)) return null;
    if (!sideBySide(node, cells)) return null;
    const hs = [];
    for (const c of cells) {
      const cd = dims2(c);
      if (!cd) return null;
      hs.push(cd.h);
    }
    if (!ratioWithin(hs, 1.25)) return null;
    if (cells.every((c) => isButtonLike(c) || isBgButtonLike(c) || isIconButtonShape(c))) return null;
    if (oneCellColorDiffers(cells)) return "color";
    if (tall) return null;
    const marked = cells.filter((c) => "children" in c && c.children.some((k) => isVisible(k) && isHorizontalStrip(k)));
    if (marked.length === 1) return "underline";
    if (marked.length === 0) {
      const short = strips.filter((st) => {
        var _a2, _b2;
        return isHorizontalStrip(st) && ((_b2 = (_a2 = dims2(st)) == null ? void 0 : _a2.w) != null ? _b2 : Infinity) < d.w * 0.6;
      });
      if (short.length === 1) {
        const st = short[0];
        const cx = xOf(st) + ((_b = (_a = dims2(st)) == null ? void 0 : _a.w) != null ? _b : 0) / 2;
        const under = cells.filter((c) => {
          var _a2, _b2;
          return xOf(c) <= cx && cx <= xOf(c) + ((_b2 = (_a2 = dims2(c)) == null ? void 0 : _a2.w) != null ? _b2 : 0);
        });
        if (under.length === 1) return "underline";
      }
    }
    if (!hasVisibleFill(node) && !hasVisibleStroke(node)) return null;
    return cells.filter((c) => hasVisibleFill(c) || hasVisibleStroke(c)).length === 1 ? "segment" : null;
  }
  var isButtonInstance = (k) => k.type === "INSTANCE" && nameHintRole(k.name) === "button";
  function isButtonGroupLike(node, role, ctxScope, hinted) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    if (role === "actions" || role === "tabs" || role === "tab") return false;
    if (inNavContext(ctxScope, hinted)) return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 2 || shown.length > 4) return false;
    const auto = node.type === "FRAME" && layoutOf(node) !== null;
    if (!auto && !evenRowOrColumn(node, shown)) return false;
    if (!shown.every(isGroupButton)) return false;
    if (shown.some((k) => formRoleOf(k, null, null, null))) return false;
    return shown.some(
      (k) => isButtonLike(k) && !isChipLike(k) && !isSmallTextChip(k, 24) || isButtonInstance(k) || isBgButtonLike(k) || isIconButtonShape(k)
    );
  }
  function isGroupButton(k) {
    return isButtonLike(k) || isTextButtonLike(k) || isButtonInstance(k) || isBgButtonLike(k) || isIconButtonShape(k);
  }
  function evenRowOrColumn(node, items) {
    const boxes = items.map((k) => ({ x: xOf(k), y: yOf(k), d: dims2(k) }));
    if (boxes.some((b) => !b.d)) return false;
    const evenGaps = (gaps) => gaps.every((g) => g >= 0 && g <= 16) && Math.max(...gaps) - Math.min(...gaps) <= 2;
    if (sideBySide(node, items)) {
      const s2 = [...boxes].sort((a, b) => a.x - b.x);
      return evenGaps(s2.slice(1).map((b, i) => b.x - (s2[i].x + s2[i].d.w)));
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (Math.max(a.x, b.x) >= Math.min(a.x + a.d.w, b.x + b.d.w)) return false;
      }
    const s = [...boxes].sort((a, b) => a.y - b.y);
    return evenGaps(s.slice(1).map((b, i) => b.y - (s[i].y + s[i].d.h)));
  }
  var NAV_ROLES = /* @__PURE__ */ new Set(["pagination", "icon-group", "links", "menu", "segmented-control", "stepper"]);
  var NAV_PARTS = /* @__PURE__ */ new Set(["ellipsis", "prev", "next", "segment", "step", "connector"]);
  var STRUCT_NAV = /* @__PURE__ */ new WeakSet();
  var STRUCT_HEADER_NAV = /* @__PURE__ */ new WeakSet();
  var SIDE_ITEM_FROM = /* @__PURE__ */ new Set(["button", "item", "row", "container", "wrapper", "stack-x", "stack-y"]);
  var MENU_EXCLUDED = /* @__PURE__ */ new Set(["header", "footer", "main", "aside", "nav", "hero", "button", "chip", "toast", "modal", "overlay"]);
  var NUM_TEXT = /^\d{1,4}$/;
  var ELLIPSIS_TEXTS = /* @__PURE__ */ new Set(["\u2026", "...", "..", "\u22EF", "\xB7\xB7\xB7"]);
  var ARROW_TEXTS = /* @__PURE__ */ new Set(["<", ">", "\u2039", "\u203A", "\xAB", "\xBB", "<<", ">>", "\u2190", "\u2192"]);
  var ARROW_WORDS = /* @__PURE__ */ new Set(["prev", "previous", "next", ko("C774 C804"), ko("B2E4 C74C")]);
  var SEP_TEXTS = /* @__PURE__ */ new Set(["\xB7", "\u2022", "|"]);
  function trimmedChars(n) {
    if (n.type !== "TEXT") return null;
    const c = n.characters;
    return typeof c === "string" ? c.trim() : null;
  }
  var isNumText = (n) => {
    var _a;
    return NUM_TEXT.test((_a = trimmedChars(n)) != null ? _a : "");
  };
  var isEllipsisText = (n) => {
    var _a;
    return ELLIPSIS_TEXTS.has((_a = trimmedChars(n)) != null ? _a : "");
  };
  var isArrowText = (n) => {
    const c = trimmedChars(n);
    return c !== null && (ARROW_TEXTS.has(c) || ARROW_WORDS.has(c.toLowerCase()));
  };
  var isSepText = (n) => {
    var _a;
    return SEP_TEXTS.has((_a = trimmedChars(n)) != null ? _a : "");
  };
  function within(n, max) {
    const d = dims2(n);
    return !!d && d.w <= max && d.h <= max;
  }
  function inColumn(node, items) {
    if (layoutOf(node) === "vertical") return true;
    if (layoutOf(node) === "horizontal") return false;
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const da = dims2(a), db = dims2(b);
        if (!da || !db) return false;
        if (Math.max(xOf(a), xOf(b)) >= Math.min(xOf(a) + da.w, xOf(b) + db.w)) return false;
      }
    return true;
  }
  function navCell(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP" || !within(n, Infinity) || dims2(n).h > 48) return null;
    const bg = cellBackgroundOf(n);
    const rest = n.children.filter((k) => isVisible(k) && k !== bg);
    const texts = rest.filter((k) => k.type === "TEXT");
    if (texts.length !== 1) return null;
    const others = rest.filter((k) => k !== texts[0]);
    if (!others.every((k) => isLrIconish(k, 24) && within(k, 24))) return null;
    const t2 = texts[0];
    if (isNumText(t2)) return others.length ? null : "num";
    if (isEllipsisText(t2)) return others.length ? null : "ellipsis";
    if (isArrowText(t2)) return "arrow";
    return null;
  }
  function isArrowUnit(n) {
    var _a, _b;
    if (isLrIconish(n, 32)) return true;
    if (isIconButtonShape(n)) return true;
    if ((n.type === "FRAME" || n.type === "GROUP") && ((_b = (_a = dims2(n)) == null ? void 0 : _a.h) != null ? _b : Infinity) <= 48) {
      const bg = cellBackgroundOf(n);
      const rest = n.children.filter((k) => isVisible(k) && k !== bg);
      if (rest.length === 1 && isLrIconish(rest[0])) return true;
    }
    return isArrowText(n) || navCell(n) === "arrow";
  }
  function pageUnitOf(k) {
    var _a;
    const cell = navCell(k);
    if (isNumText(k) || cell === "num") {
      const t2 = k.type === "TEXT" ? k : k.children.find((c) => c.type === "TEXT" && isVisible(c));
      return { kind: "page", n: parseInt((_a = trimmedChars(t2)) != null ? _a : "", 10) };
    }
    if (isEllipsisText(k) || cell === "ellipsis") return { kind: "ellipsis" };
    if (isArrowUnit(k)) return { kind: "arrow" };
    return null;
  }
  function isPaginationLike(node, hinted) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.h > 64) return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 3 || shown.length > 15 || !sideBySide(node, shown)) return false;
    const units = sortLayerChildren(shown, node).map(pageUnitOf);
    if (units.some((u) => u === null)) return false;
    const us = units;
    const pages = us.map((u, i) => u.kind === "page" ? i : -1).filter((i) => i >= 0);
    if (pages.length < 2) return false;
    const first = pages[0], last = pages[pages.length - 1];
    let before = 0, after = 0, ellipses = 0;
    for (let i = 0; i < us.length; i++) {
      if (us[i].kind === "ellipsis") ellipses++;
      if (us[i].kind !== "arrow") continue;
      if (i < first) before++;
      else if (i > last) after++;
      else return false;
    }
    if (before > 2 || after > 2) return false;
    for (let j = 1; j < pages.length; j++) {
      const a = us[pages[j - 1]].n, b = us[pages[j]].n;
      const gap = us.slice(pages[j - 1] + 1, pages[j]).some((u) => u.kind === "ellipsis");
      if (gap ? !(b > a) : b !== a + 1) return false;
    }
    return before + after > 0 || ellipses > 0 || hinted === "pagination";
  }
  var isIconUnit = (k) => isLrIconFrame(k) || k.type === "INSTANCE" && within(k, 48);
  function isIconGroupLike(node, role) {
    if (role === "button" || role === "chip" || role === "tab") return false;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 2 || shown.length > 8 || !shown.every(isIconUnit)) return false;
    const row = sideBySide(node, shown);
    if (!row && !inColumn(node, shown)) return false;
    const ds = shown.map((k) => dims2(k));
    if (ds.some((x) => !x || x.w < 12 || x.h < 12)) return false;
    if (!ratioWithin(ds.map((x) => Math.max(x.w, x.h)), 1.25)) return false;
    const boxes = shown.map((k, i) => ({ s: row ? xOf(k) : yOf(k), len: row ? ds[i].w : ds[i].h })).sort((a, b) => a.s - b.s);
    const gaps = boxes.slice(1).map((b, i) => b.s - (boxes[i].s + boxes[i].len));
    if (!gaps.every((g) => g >= 4 && g <= 48) || Math.max(...gaps) - Math.min(...gaps) > 2) return false;
    if (shown.length <= 4 && shown.some(isIconButtonShape)) return false;
    if (shown.length <= 4 && cornerRadiusOf(node) > 0 && (hasVisibleFill(node) || hasVisibleStroke(node))) return false;
    return true;
  }
  function linkTextOf(k) {
    if (k.type === "TEXT") {
      return isShort(k) && !isNumText(k) && !isArrowText(k) && !isSepText(k) ? k : null;
    }
    if (k.type !== "FRAME" && k.type !== "GROUP") return null;
    if (hasVisibleFill(k) || hasVisibleStroke(k) || isButtonLike(k) || isChipLike(k)) return null;
    const kids = k.children.filter(isVisible);
    const texts = kids.filter(isShort);
    if (texts.length !== 1 || kids.length > 2) return null;
    const other = kids.find((c) => c !== texts[0]);
    if (other && !(isLrIconish(other, 24) && within(other, 24))) return null;
    return texts[0];
  }
  function isLinkSeparator(k) {
    if (isSepText(k)) return true;
    if (!isUnderlineStrip(k)) return false;
    const d = stripDims(k);
    return !!d && d.h > d.w && d.h <= 24;
  }
  function isLinksLike(node, role, ctxScope, hinted) {
    if (role === "nav" || inNavContext(ctxScope, hinted)) return false;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.h > 48) return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 2 || !sideBySide(node, shown)) return false;
    const seq = sortLayerChildren(shown, node);
    const texts = [];
    let seps = 0;
    for (let i = 0; i < seq.length; i++) {
      const k = seq[i];
      if (isLinkSeparator(k)) {
        if (i === 0 || i === seq.length - 1 || isLinkSeparator(seq[i - 1])) return false;
        seps++;
        continue;
      }
      const t2 = linkTextOf(k);
      if (!t2) return false;
      texts.push(t2);
    }
    if (texts.length < 2 || texts.length > 8) return false;
    if (seps === texts.length - 1) return true;
    if (texts.every((t2) => t2.textDecoration === "UNDERLINE")) return true;
    if (ctxScope === "footer" && texts.length >= 3) return true;
    return hinted === "links";
  }
  function isMenuLike(node, role, hinted) {
    if (hinted !== "menu" || MENU_EXCLUDED.has(role) || !("children" in node)) return false;
    const shown = node.children.filter(isVisible);
    return shown.length >= 2 && inColumn(node, shown);
  }
  function markNav(n, role, ctxScope, hinted, withMenu = true) {
    const r = isPaginationLike(n, hinted) ? "pagination" : isStepperLike(n, hinted) ? "stepper" : isIconGroupLike(n, role) ? "icon-group" : isLinksLike(n, role, ctxScope, hinted) ? "links" : null;
    if (r) {
      STRUCT_NAV.add(n);
      return r;
    }
    STRUCT_NAV.delete(n);
    return withMenu && isMenuLike(n, role, hinted) ? "menu" : null;
  }
  function navPartRole(n, parentRole, parentNode) {
    if (n.type === "TEXT" || !isVisible(n)) return null;
    if (parentRole === "links") return (n.type === "FRAME" || n.type === "GROUP") && linkTextOf(n) ? "item" : null;
    const cell = navCell(n);
    if (cell === "num") return "item";
    if (cell === "ellipsis") return "ellipsis";
    if (!isArrowUnit(n)) return null;
    const seq = sortLayerChildren(parentNode.children.filter(isVisible), parentNode);
    const i = seq.indexOf(n);
    const firstPage = seq.findIndex((k) => {
      var _a;
      return ((_a = pageUnitOf(k)) == null ? void 0 : _a.kind) === "page";
    });
    return i >= 0 && firstPage >= 0 && i < firstPage ? "prev" : "next";
  }
  function isMenuItem(n, role) {
    if (n.type !== "FRAME" && n.type !== "GROUP" || !isVisible(n) || !n.children.some(isVisible)) return false;
    return role !== "icon" && role !== "divider" && !FORM_ROLES.has(role) && !NAV_ROLES.has(role);
  }
  function isSegmented(node, kind, hinted, rootPrefix) {
    if (kind === "underline" || !("children" in node)) return false;
    if (hinted === "tabs" && !(readPluginKey(node, ROLE_KEY) === "tabs" && namedByPlugin(node.name, "tabs", rootPrefix))) return false;
    if (hinted === "segmented-control") return true;
    if (!(cornerRadiusOf(node) > 0) || !hasVisibleFill(node) && !hasVisibleStroke(node)) return false;
    const shown = node.children.filter(isVisible);
    const cells = kind === "flat" ? shown.filter((k) => k.type === "TEXT") : shown.filter((k) => !isUnderlineStrip(k));
    if (cells.length < 2 || cells.length > 5) return false;
    return ratioWithin(cells.map((c) => {
      var _a, _b;
      return (_b = (_a = dims2(c)) == null ? void 0 : _a.w) != null ? _b : 0;
    }), 1.25);
  }
  function markTabs(node, ctxScope, hinted, rootPrefix) {
    const kind = tabsKind(node, ctxScope, hinted);
    if (!kind) return null;
    if (isSegmented(node, kind, hinted, rootPrefix)) {
      STRUCT_NAV.add(node);
      return "segmented-control";
    }
    STRUCT_NAV.delete(node);
    return "tabs";
  }
  function stepMarker(n) {
    var _a;
    if (n.type !== "FRAME" && n.type !== "GROUP") return null;
    const d = dims2(n);
    if (!d || d.w < 16 || d.h < 16 || d.w > 48 || d.h > 48 || Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.25) return null;
    const bg = cellBackgroundOf(n);
    const rest = n.children.filter((k) => isVisible(k) && k !== bg);
    if (rest.length !== 1) return null;
    if (isNumText(rest[0])) return parseInt((_a = trimmedChars(rest[0])) != null ? _a : "", 10);
    return isLrIconish(rest[0], 24) ? 0 : null;
  }
  function stepGroup(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return null;
    const d = dims2(n);
    if (!d || d.h > 96) return null;
    const kids = n.children.filter(isVisible);
    const markers = kids.filter((k) => stepMarker(k) !== null);
    if (markers.length !== 1) return null;
    const rest = kids.filter((k) => k !== markers[0]);
    if (rest.length < 1 || rest.length > 2) return null;
    if (!rest.every((k) => k.type === "TEXT" && shortOneLine(k))) return null;
    return stepMarker(markers[0]);
  }
  function isStepperLike(node, hinted) {
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    if (!d || d.h > 120) return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 2 || !sideBySide(node, shown)) return false;
    const seq = sortLayerChildren(shown, node);
    let units = 0, numeric = 0, groups = 0, connectors = 0;
    for (let i = 0; i < seq.length; i++) {
      const k = seq[i];
      const m = stepMarker(k);
      const g = m === null ? stepGroup(k) : null;
      if (m !== null || g !== null) {
        units++;
        const n = m != null ? m : g;
        if (g !== null) groups++;
        if (n > 0) {
          if (n !== units) return false;
          numeric++;
        }
        continue;
      }
      if (!isHorizontalStrip(k)) return false;
      if (i === 0 || i === seq.length - 1 || isHorizontalStrip(seq[i - 1])) return false;
      connectors++;
    }
    if (units < 2 || units > 8 || numeric < 1) return false;
    return connectors === units - 1 || groups === units || hinted === "stepper";
  }
  function stepPartRole(n) {
    if (!isVisible(n)) return null;
    if (stepMarker(n) !== null || stepGroup(n) !== null) return "step";
    return isHorizontalStrip(n) ? "connector" : null;
  }
  function isSideStruct(n, role) {
    return (role === "logo" || role === "nav" || role === "profile") && STRUCT_NAV.has(n);
  }
  function boxYIn(node, pos) {
    const y = node.y;
    const h = node.height;
    if (typeof y !== "number" || typeof h !== "number") return null;
    let oy = 0;
    if (pos.parentNode && pos.parentNode.type === "GROUP") {
      const py = pos.parentNode.y;
      if (typeof py !== "number") return null;
      oy = py;
    }
    return { y: y - oy, h };
  }
  function atEdge(node, pos, edge) {
    const me = boxYIn(node, pos);
    if (!me) return false;
    for (const s of pos.siblings) {
      if (s === node || !isVisible(s)) continue;
      if (pos.parentNode && isCellBackground(s, pos.parentNode)) continue;
      const b = boxYIn(s, pos);
      if (!b) return false;
      if (edge === "top" ? b.y < me.y - 1 : b.y + b.h > me.y + me.h + 1) return false;
    }
    return true;
  }
  function hasMark(node) {
    const walk3 = (x) => {
      if (!isVisible(x)) return false;
      if (isLrIconish(x) || VECTOR_TYPES.has(x.type) || hasImageFill(x)) return true;
      return "children" in x && x.children.some(walk3);
    };
    return "children" in node && node.children.some(walk3);
  }
  function sideBlocked(node, role) {
    return role === "button" && isButtonLike(node) || FORM_ROLES.has(role) || NAV_ROLES.has(role);
  }
  function isSideLogo(node, role, pos) {
    if (role === "chip" || sideBlocked(node, role) || isAvatarSpot(node)) return false;
    const d = dims2(node);
    const pw = parentWidth(pos);
    if (!d || d.h > 80 || pw == null || d.w > pw || pos.parentLayout === "horizontal") return false;
    if (!atEdge(node, pos, "top")) return false;
    const texts = countVisibleTexts(node, 2);
    if (texts >= 2 || !hasMark(node)) return false;
    return texts === 1 || d.w >= 28 && d.h >= 28;
  }
  function isBulletDot(n) {
    if (n.type !== "ELLIPSE" && n.type !== "RECTANGLE") return false;
    const d = dims2(n);
    return !!d && d.w <= 8 && d.h <= 8 && hasVisibleFill(n);
  }
  function isSideMenuRow(n, wraps2 = 2, maxH = 56) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return false;
    const d = dims2(n);
    if (!d || d.h > maxH) return false;
    const bg = cellBackgroundOf(n);
    const rest = n.children.filter((k) => isVisible(k) && k !== bg);
    if (rest.length === 1 && (rest[0].type === "FRAME" || rest[0].type === "GROUP") && wraps2 > 0) return isSideMenuRow(rest[0], wraps2 - 1, maxH);
    const texts = rest.filter((k) => k.type === "TEXT");
    if (texts.length !== 1 || !shortOneLine(texts[0])) return false;
    const others = rest.filter((k) => k !== texts[0]);
    const icons = others.filter((k) => isIconish(k) || isBulletDot(k));
    const badges = others.filter((k) => !icons.includes(k) && isBadgeLike(k));
    return icons.length <= 2 && badges.length <= 1 && icons.length + badges.length === others.length;
  }
  function isSideMenuExpanded(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return false;
    const bg = cellBackgroundOf(n);
    const rest = n.children.filter((k) => isVisible(k) && k !== bg);
    if (rest.length < 2) return false;
    const ys = rest.map((k) => k.y);
    if (ys.some((y) => typeof y !== "number")) return false;
    const top = Math.min(...ys);
    const heads = rest.filter((_, i) => ys[i] <= top + 1);
    if (heads.length !== 1 || !isSideMenuRow(heads[0])) return false;
    const head = heads[0];
    const hd = dims2(head);
    if (!hd) return false;
    const headBottom = top + hd.h;
    let host = n;
    let subs = rest.filter((k) => k !== head);
    if (subs.length === 1 && (subs[0].type === "FRAME" || subs[0].type === "GROUP")) {
      if (subs[0].y < headBottom - 1) return false;
      host = subs[0];
      subs = subs[0].children.filter(isVisible);
    } else if (subs.some((k) => k.y < headBottom - 1)) return false;
    if (subs.length < 2 || subs.length > 20 || !inColumn(host, subs)) return false;
    return subs.every((k) => isSideMenuRow(k));
  }
  function isSideMenuItem(n) {
    return isSideMenuRow(n) || isSideMenuExpanded(n);
  }
  function isSideNav(node, role) {
    if (sideBlocked(node, role) || !("children" in node)) return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 3 || shown.length > 20 || !inColumn(node, shown)) return false;
    let items = 0;
    for (const k of shown) {
      if (isSideMenuItem(k)) items++;
      else if (!(k.type === "TEXT" && shortOneLine(k)) && !isHorizontalStrip(k)) return false;
    }
    return items >= 2;
  }
  var AVATAR_UNIT = /* @__PURE__ */ new WeakSet();
  var AVATAR_PIC = /* @__PURE__ */ new WeakSet();
  var AVATAR_WRAP = /* @__PURE__ */ new WeakSet();
  function isPhotoLeaf(n) {
    if (n.type === "RECTANGLE" || n.type === "ELLIPSE") return hasImageFill(n);
    return n.type === "FRAME" && !n.children.some(isVisible) && hasImageFill(n);
  }
  function isPhotoFrame(n) {
    if (n.type !== "FRAME" || hasImageFill(n)) return false;
    const kids = n.children.filter(isVisible);
    if (kids.length !== 1) return false;
    const k = kids[0];
    return (k.type === "RECTANGLE" || k.type === "ELLIPSE") && hasImageFill(k) && coversAtLeast(k, n, 0.95);
  }
  var isPhoto = (n) => isPhotoLeaf(n) || isPhotoFrame(n);
  function isIllustration(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP" || !isIconFrameNode(n)) return false;
    let pieces = 0;
    const colors = /* @__PURE__ */ new Set();
    const walk3 = (x) => {
      for (const c of x.children) {
        if (!isVisible(c)) continue;
        if (ICONISH_VECTORS.has(c.type)) {
          pieces++;
          const fills = c.fills;
          if (Array.isArray(fills)) {
            for (const f of fills) {
              if (f.type === "SOLID" && f.visible !== false && f.color) colors.add([f.color.r, f.color.g, f.color.b].map((v) => Math.round(v * 255)).join(","));
            }
          }
        } else if ("children" in c) walk3(c);
      }
    };
    walk3(n);
    return pieces >= 6 && colors.size >= 3;
  }
  function isSquareSpot(n) {
    const d = dims2(n);
    return !!d && d.w >= 24 && d.h >= 24 && d.w <= 64 && d.h <= 64 && Math.max(d.w, d.h) / Math.min(d.w, d.h) <= 1.1;
  }
  function coversAtLeast(k, n, ratio) {
    const a = dims2(k);
    const b = dims2(n);
    return !!a && !!b && a.w >= b.w * ratio && a.h >= b.h * ratio;
  }
  function isInitials(k) {
    var _a;
    let t2 = k;
    if (k.type === "FRAME" || k.type === "GROUP") {
      if (hasImageFill(k)) return false;
      const vs = k.children.filter(isVisible);
      if (vs.length !== 1) return false;
      t2 = vs[0];
    }
    if (t2.type !== "TEXT") return false;
    const str = ((_a = t2.characters) != null ? _a : "").trim().normalize("NFC");
    return new RegExp("^\\p{L}{1,2}$", "u").test(str);
  }
  function isDotShape(k) {
    const shape = k.type === "RECTANGLE" || k.type === "ELLIPSE" || k.type === "FRAME" && !k.children.some(isVisible);
    return shape && hasVisibleFill(k) && !hasImageFill(k);
  }
  function withinRatio(k, n, ratio) {
    const a = dims2(k);
    const b = dims2(n);
    return !!a && !!b && a.w <= b.w * ratio && a.h <= b.h * ratio;
  }
  function avatarParts(n, illo) {
    if (n.type !== "FRAME" && n.type !== "GROUP" || hasImageFill(n)) return null;
    const kids = n.children.filter(isVisible);
    if (kids.length < 1 || kids.length > 4) return null;
    const isPic = (k) => (isPhoto(k) || illo && isIllustration(k)) && coversAtLeast(k, n, 0.5);
    const isBack = (k) => (k.type === "RECTANGLE" || k.type === "ELLIPSE") && hasVisibleFill(k) && !hasImageFill(k) && coversAtLeast(k, n, 0.95);
    const isDot = (k) => {
      if (isDotShape(k)) return withinRatio(k, n, 0.4);
      if (k.type !== "FRAME" && k.type !== "GROUP") return false;
      return k.children.length > 0 && k.children.every((c) => isDotShape(c) && withinRatio(c, n, 0.4)) && withinRatio(k, n, 0.4);
    };
    const out = { pic: null, back: null, ini: null, dot: null, count: kids.length };
    for (const k of kids) {
      const slot = isPic(k) ? "pic" : isBack(k) ? "back" : isInitials(k) ? "ini" : isDot(k) ? "dot" : null;
      if (!slot || out[slot]) return null;
      out[slot] = k;
    }
    if (!out.pic && !out.ini) return null;
    if (kids.length === 1 && !(out.pic && isPhoto(out.pic))) return null;
    return out;
  }
  function markCellAvatar(n) {
    if (!isSquareSpot(n)) return false;
    if (avatarParts(n, true)) {
      AVATAR_UNIT.add(n);
      return true;
    }
    return isIllustration(n) || isPhotoLeaf(n);
  }
  function isRound(n) {
    if (n.type === "ELLIPSE") return true;
    if (n.type === "GROUP") return false;
    const d = dims2(n);
    return !!d && cornerRadiusOf(n) >= Math.min(d.w, d.h) / 2 - 1;
  }
  var AVATAR_FROM = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "row", "figure", "media", "image", "thumbnail", "icon", "avatar", "item"]);
  var AVATAR_SKIP_PARENT = /* @__PURE__ */ new Set(["header-row", "table-row", "table-column"]);
  var AVATAR_BACK_PARENT = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "item", "row", "list", "card", "article"]);
  function isRoundBackFor(k, pic) {
    if (k.type !== "RECTANGLE" && k.type !== "ELLIPSE") return false;
    if (!hasVisibleFill(k) || hasImageFill(k) || !isSquareSpot(k)) return false;
    if (k.type === "RECTANGLE" && !(cornerRadiusOf(k) > 0)) return false;
    const a = dims2(pic);
    const b = dims2(k);
    if (!a || !b) return false;
    const ix = Math.max(0, Math.min(pic.x + a.w, k.x + b.w) - Math.max(pic.x, k.x));
    const iy = Math.max(0, Math.min(pic.y + a.h, k.y + b.h) - Math.max(pic.y, k.y));
    return ix * iy >= a.w * a.h * 0.95 && coversAtLeast(pic, k, 0.5);
  }
  function markOuterAvatar(n, siblings) {
    if (!isAvatarShape(n)) return !!siblings && isSquareSpot(n) && isPhotoLeaf(n) && siblings.some((k) => k !== n && isVisible(k) && isRoundBackFor(k, n));
    if (avatarParts(n, false)) AVATAR_UNIT.add(n);
    return true;
  }
  function isAvatarName(name) {
    if (name.includes(ko("C544 BC14 D0C0"))) return true;
    return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s/_.\-]+/).some((w) => w.toLowerCase() === "avatar");
  }
  function bigAvatarParts(n, name) {
    const parts = isPhotoLeaf(n) ? null : avatarParts(n, false);
    const pic = parts ? parts.pic : isPhotoLeaf(n) ? n : null;
    if (!pic || !isPhoto(pic)) return null;
    const pd2 = dims2(pic);
    const nd = dims2(n);
    if (!pd2 || !nd || pd2.w < 24 || pd2.h < 24 || pd2.w > 240 || pd2.h > 240 || Math.max(pd2.w, pd2.h) / Math.min(pd2.w, pd2.h) > 1.1) return null;
    if (nd.w > pd2.w * 1.25 || nd.h > pd2.h * 1.25) return null;
    const dot = (parts == null ? void 0 : parts.dot) ? dims2(parts.dot) : null;
    if (dot && dot.w <= 24 && dot.h <= 24) return { parts };
    if (parts == null ? void 0 : parts.ini) return { parts };
    if (!isAvatarName(name)) return null;
    const single = !parts || parts.count === 1;
    return !single || isRound(n) || isRound(pic) ? { parts } : null;
  }
  function markBigAvatar(n) {
    const big = bigAvatarParts(n, n.name);
    if (!big) return false;
    if (big.parts) AVATAR_UNIT.add(n);
    return true;
  }
  function avatarWrapChild(n, role, cell) {
    if (n.type !== "FRAME" && n.type !== "GROUP" || hasImageFill(n) || !STRUCT_FALLBACK_ROLES.has(role)) return null;
    if (LR_KEEP_WORDS.has(kebab(n.name))) return null;
    const kids = n.children.filter(isVisible);
    if (kids.length !== 1) return null;
    const c = kids[0];
    if (!coversAtLeast(c, n, 0.95)) return null;
    const shape = cell ? isSquareSpot(c) && !!avatarParts(c, true) : isAvatarShape(c);
    if (shape || c.type === "ELLIPSE" && hasImageFill(c) || bigAvatarParts(c, c.name)) return c;
    return null;
  }
  var AVATAR_ROW_FROM = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "list", "row"]);
  function isCountText(k) {
    var _a;
    let t2 = k;
    if (k.type === "FRAME" || k.type === "GROUP") {
      if (hasImageFill(k)) return false;
      const vs = k.children.filter(isVisible);
      if (vs.length !== 1) return false;
      t2 = vs[0];
    }
    if (t2.type !== "TEXT") return false;
    return /^\+\d{1,4}$/.test(((_a = t2.characters) != null ? _a : "").replace(/\s+/g, ""));
  }
  function isCountCell(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP" || !isSquareSpot(n) || hasImageFill(n)) return false;
    const kids = n.children.filter(isVisible);
    const isBack = (k) => (k.type === "RECTANGLE" || k.type === "ELLIPSE") && hasVisibleFill(k) && !hasImageFill(k) && coversAtLeast(k, n, 0.95);
    if (kids.length === 2) return kids.filter(isBack).length === 1 && kids.filter(isCountText).length === 1;
    if (kids.length === 1) return isCountText(kids[0]) && isRound(n) && hasVisibleFill(n);
    return false;
  }
  function isAvatarShape(n) {
    if (!isSquareSpot(n)) return false;
    const p = avatarParts(n, false);
    if (p && (p.count > 1 || !!p.pic && (isRound(p.pic) || isRound(n)))) return true;
    return isPhotoLeaf(n) && isRound(n);
  }
  function isAvatarRow(n) {
    if (n.type !== "FRAME" && n.type !== "GROUP") return false;
    const kids = n.children.filter(isVisible);
    if (kids.length < 3) return false;
    const d = dims2(n);
    if (!d || d.w < d.h * 1.5) return false;
    const box = kids.map((k) => {
      var _a, _b, _c;
      return { y: (_a = k.y) != null ? _a : 0, h: (_c = (_b = dims2(k)) == null ? void 0 : _b.h) != null ? _c : 0 };
    });
    for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) {
      if (!(box[i].y < box[j].y + box[j].h && box[j].y < box[i].y + box[i].h)) return false;
    }
    const av = kids.filter((k) => isAvatarShape(k) || isCountCell(k)).length;
    return av >= 2 && av * 2 >= kids.length;
  }
  function markProfileAvatar(n) {
    if (isSquareSpot(n) && avatarParts(n, false)) AVATAR_UNIT.add(n);
  }
  function avatarPartRole(node, parent) {
    const parts = avatarParts(parent, true);
    if (!parts) return null;
    if (node === parts.pic) {
      if (isPhotoFrame(node)) AVATAR_PIC.add(node);
      return "image";
    }
    if (node === parts.back) return "background";
    if (node === parts.ini) return "initials";
    return node === parts.dot ? "status" : null;
  }
  function isAvatarSpot(n) {
    if (isAvatarLike(n) || isPhotoSpot(n)) return true;
    if (n.type !== "ELLIPSE" && n.type !== "RECTANGLE" && n.type !== "FRAME") return false;
    if ("children" in n && n.children.length > 0) return false;
    if (!hasVisibleFill(n)) return false;
    const d = dims2(n);
    if (!d || d.w < 24 || d.h < 24 || d.w > 48 || d.h > 48 || Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.1) return false;
    return n.type === "ELLIPSE" || cornerRadiusOf(n) >= Math.min(d.w, d.h) / 2 - 1;
  }
  function isPhotoSpot(n) {
    if (n.type !== "ELLIPSE" && n.type !== "RECTANGLE" && n.type !== "FRAME") return false;
    const d = dims2(n);
    if (!d || d.w < 24 || d.h < 24 || d.w > 96 || d.h > 96 || Math.max(d.w, d.h) / Math.min(d.w, d.h) > 1.1) return false;
    if (hasImageFill(n)) return true;
    if (n.type !== "FRAME") return false;
    const kids = n.children.filter(isVisible);
    if (kids.length !== 1 || kids[0].type !== "RECTANGLE" && kids[0].type !== "ELLIPSE" || !hasImageFill(kids[0])) return false;
    const kd = dims2(kids[0]);
    return !!kd && kd.w >= d.w * 0.95 && kd.h >= d.h * 0.95;
  }
  function isSideProfileCard(node) {
    if (!("children" in node)) return false;
    const d = dims2(node);
    if (!d || d.h > 160) return false;
    const kids = node.children.filter(isVisible);
    const spots = kids.filter(isAvatarSpot);
    if (spots.length !== 1) return false;
    const av = spots[0];
    const texts = kids.filter((k) => k !== av);
    if (texts.length < 1 || texts.length > 2 || !texts.every(isTextish)) return false;
    const ad = dims2(av);
    const ay = av.y;
    const ax = av.x;
    if (!ad || typeof ay !== "number" || typeof ax !== "number") return false;
    if (texts.some((t2) => {
      const ty = t2.y;
      return typeof ty !== "number" || ty < ay + ad.h - 1;
    })) return false;
    const nx = node.x;
    const mid = node.type === "GROUP" ? typeof nx === "number" ? nx + d.w / 2 : NaN : d.w / 2;
    return Math.abs(ax + ad.w / 2 - mid) <= 4;
  }
  function isSideProfile(node, role, pos) {
    if (role === "nav" || sideBlocked(node, role) || !("children" in node)) return false;
    if (isSideProfileCard(node)) return true;
    const d = dims2(node);
    if (!d || d.h > 80 || !atEdge(node, pos, "bottom")) return false;
    const kids = node.children.filter(isVisible);
    const spots = kids.filter(isAvatarSpot);
    if (spots.length !== 1) return false;
    const rest = kids.filter((k) => k !== spots[0]);
    const texts = rest.filter(isTextish);
    const icons = rest.filter((k) => !isTextish(k) && isIconish(k));
    return texts.length >= 1 && texts.length <= 2 && icons.length <= 1 && texts.length + icons.length === rest.length;
  }
  function markSidebar(node, role, ctxScope, pos) {
    if (!inSidebarCtx(ctxScope, pos) || !pos) return null;
    if (node.type !== "FRAME" && node.type !== "GROUP") return null;
    const r = isSideLogo(node, role, pos) ? "logo" : isSideNav(node, role) ? "nav" : isSideProfile(node, role, pos) ? "profile" : null;
    if (r) STRUCT_NAV.add(node);
    return r;
  }
  var PAGE_CTX_SCOPES = /* @__PURE__ */ new Set(["documentation", "index", "feed", "detail", "page"]);
  function isPageHeaderBand(node, pos, ctxScope) {
    if (ctxScope !== null && !PAGE_CTX_SCOPES.has(ctxScope)) return false;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    const d = dims2(node);
    const p = pos.parentDims;
    return !!d && !!p && p.w > 0 && d.h <= 120 && d.w >= p.w * 0.5;
  }
  function isHeaderButtonShape(n) {
    if (isButtonLike(n) || isBgButtonLike(n)) return true;
    return n.type === "FRAME" && cornerRadiusOf(n) > 0 && (hasVisibleFill(n) || hasVisibleStroke(n));
  }
  function isHeaderNav(node, role, ctxScope, hinted, pos) {
    if (ctxScope !== "header" || !pos || pos.ctxDepth > 1) return false;
    if (node.type !== "FRAME" && node.type !== "GROUP") return false;
    if (FORM_ROLES.has(role) || NAV_ROLES.has(role) || role === "logo" || role === "actions") return false;
    if (hinted === "tabs" || hinted === "segmented-control") return false;
    const d = dims2(node);
    if (!d || d.h > 80) return false;
    if (cornerRadiusOf(node) > 0 && (hasVisibleFill(node) || hasVisibleStroke(node))) return false;
    const shown = node.children.filter(isVisible);
    if (shown.length < 2 || shown.length > 8 || !sideBySide(node, shown)) return false;
    let items = 0, buttons = 0;
    for (const k of shown) {
      if (isSideMenuRow(k, 2, 80)) {
        items++;
        if (isHeaderButtonShape(k)) buttons++;
      } else if (!(k.type === "TEXT" && shortOneLine(k))) return false;
    }
    return items >= 2 && buttons <= 1;
  }
  function markHeaderNav(node, role, ctxScope, hinted, pos) {
    if (!isHeaderNav(node, role, ctxScope, hinted, pos)) return false;
    STRUCT_NAV.add(node);
    STRUCT_HEADER_NAV.add(node);
    return true;
  }
  function inSidebarCtx(ctxScope, pos) {
    return !!pos && (ctxScope === "sidebar" || ctxScope === "aside") && pos.ctxDepth <= 1;
  }
  var STRUCT_FALLBACK_ROLES = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y"]);
  function isFreeAside(node, pos, ctxScope) {
    if (pos.depth !== 1 || pos.parentLayout != null || node.type !== "FRAME" && node.type !== "GROUP") return false;
    if (!isPageParent(pos, ctxScope) || !isPageSplit(pos)) return false;
    if (pos.widthFrac == null || pos.widthFrac > 0.35 || pos.heightFrac == null || pos.heightFrac < 0.6) return false;
    const box = boxIn(node, pos);
    const by = boxYIn(node, pos);
    const pw = parentWidth(pos);
    if (!box || !by || pw == null) return false;
    if (!(box.x <= 1 || box.x + box.w >= pw - 1)) return false;
    return pos.siblings.some((sib) => {
      if (sib === node || !isVisible(sib) || !isContainerType(sib)) return false;
      const sx = boxIn(sib, pos);
      const sy = boxYIn(sib, pos);
      if (!sx || !sy) return false;
      const xOverlap = Math.max(box.x, sx.x) < Math.min(box.x + box.w, sx.x + sx.w);
      const yOverlap = Math.max(by.y, sy.y) < Math.min(by.y + by.h, sy.y + sy.h);
      return !xOverlap && yOverlap;
    });
  }
  var DATA_ROLES = /* @__PURE__ */ new Set(["table", "accordion", "carousel"]);
  var DATA_PARTS = /* @__PURE__ */ new Set(["header-row", "table-row", "cell", "trigger", "panel", "slide", "dot", "table-column", "header-cell"]);
  var STRUCT_DATA = /* @__PURE__ */ new WeakSet();
  var TABLE_INFO = /* @__PURE__ */ new WeakMap();
  var CAROUSEL_INFO = /* @__PURE__ */ new WeakMap();
  var DATA_GROUP_NAME = /* @__PURE__ */ new WeakMap();
  var DATA_SELF_EXCLUDE = /* @__PURE__ */ new Set(["header", "footer", "main", "aside", "nav", "modal", "overlay", "button", "chip", "toast"]);
  var CELL_FROM = /* @__PURE__ */ new Set(["container", "wrapper", "stack-x", "stack-y", "row", "item", "list", "card", "section", "text-group", "figure", "media", "image"]);
  var isFG = (n) => n.type === "FRAME" || n.type === "GROUP";
  var isTextButtonCell = (n, role) => (role === "button" || role === "chip") && isTextButtonLike(n) && !isButtonLike(n);
  var numOr0 = (v) => typeof v === "number" && Number.isFinite(v) ? v : 0;
  function dataCoverable(role, dot = false) {
    if (FORM_ROLES.has(role) || DATA_ROLES.has(role) || role === "divider") return false;
    if (NAV_ROLES.has(role) && role !== "segmented-control") return false;
    return dot || role !== "icon";
  }
  function isTableCell(c, rowH) {
    if (c.type === "TEXT") return true;
    if (!isFG(c) && c.type !== "INSTANCE") return false;
    const d = dims2(c);
    return !!d && d.h <= rowH + 0.5 && !isCardLike(c, visKids(c));
  }
  function tableRowCells(n) {
    if (!isFG(n)) return null;
    const d = dims2(n);
    if (!d || d.h > 64) return null;
    const bg = cellBackgroundOf(n);
    const cells = visKids(n).filter((k) => k !== bg);
    if (cells.length < 2 || cells.length > 12 || !sideBySide(n, cells)) return null;
    if (!cells.every((c) => isTableCell(c, d.h))) return null;
    return [...cells].sort((a, b) => xOf(a) - xOf(b));
  }
  function cellLeft(row, c) {
    return (row.type === "FRAME" ? numOr0(row.x) : 0) + xOf(c);
  }
  function rowFillKey(row) {
    const key = (n) => {
      var _a, _b;
      const f = n.fills;
      if (!Array.isArray(f)) return null;
      const p = f.find((x) => x.visible !== false);
      if (!p) return null;
      return p.type === "SOLID" && p.color ? `${p.color.r},${p.color.g},${p.color.b},${(_a = p.opacity) != null ? _a : 1}` : (_b = p.type) != null ? _b : "fill";
    };
    if (hasVisibleFill(row)) return key(row);
    const bg = cellBackgroundOf(row);
    return bg ? key(bg) : null;
  }
  function cellTexts(cells) {
    const out = [];
    const walk3 = (x) => {
      if (!isVisible(x)) return;
      if (x.type === "TEXT") out.push(x);
      else if (isFG(x)) for (const k of x.children) walk3(k);
    };
    for (const c of cells) walk3(c);
    return out;
  }
  function tableHeaderRow(rows) {
    const [top, ...below] = rows;
    if (!top || !below.length) return null;
    const topKey = rowFillKey(top.node);
    if (topKey !== null) {
      const keys = below.map((r) => rowFillKey(r.node));
      const filled = keys.filter((k) => k !== null);
      if (below.length - filled.length >= below.length / 2 && !filled.includes(topKey)) return top.node;
    }
    const weights = (r) => {
      const ts = cellTexts(r.cells);
      if (!ts.length) return null;
      const ws = ts.map((t2) => t2.fontWeight);
      return ws.every((w) => typeof w === "number") ? ws : null;
    };
    const tw = weights(top);
    if (tw && tw.every((w) => w >= 600)) {
      const bw = below.map(weights);
      if (bw.every((w) => w !== null && w.every((x) => x < 600))) return top.node;
    }
    return null;
  }
  function tableGrid(n, loose) {
    if (!isFG(n)) return null;
    const bg = cellBackgroundOf(n);
    const rows = [];
    for (const k of visKids(n)) {
      if (k === bg || isHorizontalStrip(k)) continue;
      const cells = tableRowCells(k);
      if (!cells) return null;
      rows.push({ node: k, cells });
    }
    if (rows.length < (loose ? 2 : 3) || rows.length > 50) return null;
    if (!inColumn(n, rows.map((r) => r.node))) return null;
    const count = rows[0].cells.length;
    if (!rows.every((r) => r.cells.length === count)) return null;
    const tol = loose ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const lefts = rows.map((r) => cellLeft(r.node, r.cells[i]));
      if (Math.max(...lefts) - Math.min(...lefts) > tol) return null;
    }
    const order = sortLayerChildren(rows.map((r) => r.node), n);
    const byNode = new Map(rows.map((r) => [r.node, r]));
    return { rows: order.map((o) => byNode.get(o)), bg };
  }
  function markTable(node, role, hinted) {
    if (DATA_SELF_EXCLUDE.has(role)) return false;
    const strict = tableGrid(node, false);
    let grid = strict;
    let header = strict ? tableHeaderRow(strict.rows) : null;
    if (!header) {
      if (hinted !== "table") return false;
      grid = tableGrid(node, true);
      if (!grid) return false;
      header = tableHeaderRow(grid.rows);
    }
    if (!grid) return false;
    STRUCT_DATA.add(node);
    TABLE_INFO.set(node, { header: header ? header.id : null, rows: new Set(grid.rows.map((r) => r.node.id)), bg: grid.bg ? grid.bg.id : null });
    return true;
  }
  function isAccToggleIcon(n) {
    const d = dims2(n);
    return !!d && d.w <= 24 && d.h <= 24 && (isIconish(n) || isLrIconFrame(n));
  }
  function accHeadSide(n) {
    if (!isFG(n)) return null;
    const d = dims2(n);
    if (!d || d.h > 80) return null;
    const bg = cellBackgroundOf(n);
    const rest = visKids(n).filter((k) => k !== bg);
    const icons = rest.filter(isAccToggleIcon);
    const texts = rest.filter(isShort);
    if (icons.length !== 1 || texts.length < 1 || texts.length > 2 || icons.length + texts.length !== rest.length) return null;
    const order = [...rest].sort((a, b) => xOf(a) - xOf(b));
    if (order[0] === icons[0]) return "start";
    if (order[order.length - 1] === icons[0]) return "end";
    return null;
  }
  function isAccPanel(n) {
    if (n.type === "TEXT") return !isShort(n);
    if (!isFG(n)) return false;
    let found = false;
    const walk3 = (x) => {
      if (found || !isVisible(x)) return;
      if (x.type === "TEXT") {
        if (!isShort(x)) found = true;
        return;
      }
      if ("children" in x) for (const k of x.children) walk3(k);
    };
    for (const k of n.children) walk3(k);
    return found;
  }
  function accItem(n) {
    const own = accHeadSide(n);
    if (own) return { kind: "a", side: own, head: n, panel: null };
    if (!isFG(n)) return null;
    const bg = cellBackgroundOf(n);
    const rest = sortLayerChildren(visKids(n).filter((k) => k !== bg), n);
    const yTop = (k) => numOr0(k.y);
    const ordered = [...rest].sort((a, b) => yTop(a) - yTop(b));
    if (ordered.length === 1) {
      const side3 = accHeadSide(ordered[0]);
      return side3 ? { kind: "c", side: side3, head: ordered[0], panel: null } : null;
    }
    if (ordered.length !== 2) return null;
    const [head, panel] = ordered;
    const side2 = accHeadSide(head);
    const hd = dims2(head);
    if (!side2 || !hd) return null;
    if (yTop(panel) < yTop(head) + hd.h - 1 || !isAccPanel(panel)) return null;
    return { kind: "b", side: side2, head, panel };
  }
  function markAccordion(node, role, hinted, parentNode, parentRole) {
    if (DATA_SELF_EXCLUDE.has(role) || !isFG(node)) return false;
    if (parentNode && parentRole === "accordion" && STRUCT_DATA.has(parentNode)) return false;
    const kids = visKids(node);
    if (kids.length < 2 || kids.length > 20 || !inColumn(node, kids)) return false;
    let items = 0;
    let open = false;
    let side2 = null;
    for (const k of kids) {
      const it = accItem(k);
      if (!it) {
        if (isHorizontalStrip(k)) continue;
        return false;
      }
      if (side2 && side2 !== it.side) return false;
      side2 = it.side;
      items++;
      if (it.kind === "b") open = true;
    }
    if (items < 2 || !(open || hinted === "accordion")) return false;
    STRUCT_DATA.add(node);
    return true;
  }
  function isSlide(n) {
    if (!isFG(n) && n.type !== "RECTANGLE") return false;
    const d = dims2(n);
    if (!d || d.w < 120 || d.h < 120) return false;
    if (isFG(n)) {
      const kids = visKids(n);
      if (kids.length >= 2 && kids.every(isSlide)) return false;
    }
    if (hasImageFill(n)) return true;
    let found = false;
    const walk3 = (x) => {
      if (found || !isVisible(x)) return;
      if (hasImageFill(x)) {
        const e = dims2(x);
        if (e && e.w >= d.w * 0.6 && e.h >= d.h * 0.6) {
          found = true;
          return;
        }
      }
      if ("children" in x) for (const k of x.children) walk3(k);
    };
    if ("children" in n) for (const k of n.children) walk3(k);
    return found;
  }
  function isCarouselDot(n) {
    if (n.type !== "ELLIPSE" && n.type !== "RECTANGLE" && !(n.type === "FRAME" && n.children.length === 0)) return false;
    if (!hasVisibleFill(n)) return false;
    const d = dims2(n);
    return !!d && d.h >= 4 && d.h <= 16 && d.w <= d.h * 4;
  }
  var isArrowTextNode = (n) => {
    var _a;
    return n.type === "TEXT" && ARROW_TEXTS.has(((_a = n.characters) != null ? _a : "").trim());
  };
  function isCarouselArrow(n) {
    const d = dims2(n);
    if (!d || d.w > 64 || d.h > 64) return false;
    if (isLrIconish(n) || isIconButtonShape(n) || isArrowTextNode(n)) return true;
    if (!isFG(n)) return false;
    const bg = cellBackgroundOf(n);
    const rest = visKids(n).filter((k) => k !== bg);
    return rest.length === 1 && (isLrIconish(rest[0]) || isArrowTextNode(rest[0]));
  }
  function dotGroupCount(n) {
    if (!isFG(n)) return 0;
    const kids = visKids(n);
    const order = [...kids].sort((a, b) => xOf(a) - xOf(b));
    const isDot = order.map(isCarouselDot);
    const dots = isDot.filter(Boolean).length;
    if (dots < 2 || dots > 20 || kids.length - dots > 2 || !sideBySide(n, kids)) return 0;
    const first = isDot.indexOf(true);
    const last = isDot.lastIndexOf(true);
    for (let i = 0; i < order.length; i++) {
      if (isDot[i]) continue;
      if (i > first && i < last || !isCarouselArrow(order[i])) return 0;
    }
    return dots;
  }
  function slideGroupSlides(n) {
    if (!isFG(n)) return null;
    const kids = visKids(n);
    return kids.length >= 2 && kids.length <= 20 && kids.every(isSlide) && sideBySide(n, kids) ? kids : null;
  }
  function markCarousel(node, role, hinted, parentNode, parentRole) {
    var _a, _b;
    if (DATA_SELF_EXCLUDE.has(role) || !isFG(node)) return false;
    if (parentNode && parentRole === "carousel" && STRUCT_DATA.has(parentNode)) return false;
    const slides = [];
    const dots = [];
    let slideGroup = null;
    let groupSlides = [];
    let dotGroup = null;
    let groupDots = 0;
    let bgs = 0;
    let arrows = 0;
    for (const k of visKids(node)) {
      if (isSlide(k)) slides.push(k);
      else if (!slideGroup && slideGroupSlides(k)) {
        slideGroup = k;
        groupSlides = slideGroupSlides(k);
      } else if (isCarouselDot(k)) dots.push(k);
      else if (!dotGroup && dotGroupCount(k)) {
        dotGroup = k;
        groupDots = dotGroupCount(k);
      } else if (bgs === 0 && isCellBackground(k, node)) bgs++;
      else if (arrows < 2 && isCarouselArrow(k)) arrows++;
      else return false;
    }
    if (slides.length && slideGroup || dots.length && dotGroup) return false;
    const all = slideGroup ? groupSlides : slides;
    if (all.length < 2 || all.length > 20) return false;
    if (!slideGroup && !sideBySide(node, slides)) return false;
    const d0 = dims2(all[0]);
    if (!d0 || !all.every((s) => {
      const d = dims2(s);
      return !!d && Math.abs(d.w - d0.w) <= d0.w * 0.02 && Math.abs(d.h - d0.h) <= d0.h * 0.02;
    })) return false;
    const dotCount = dotGroup ? groupDots : dots.length >= 2 && dots.length <= 20 && sideBySide(node, dots) ? dots.length : 0;
    let signal = dotCount === all.length || hinted === "carousel";
    if (!signal && node.type === "FRAME") {
      const nw = (_b = (_a = dims2(node)) == null ? void 0 : _a.w) != null ? _b : 0;
      const off = slideGroup && slideGroup.type === "FRAME" ? numOr0(slideGroup.x) : 0;
      const lefts = all.map((s) => off + xOf(s));
      const rights = all.map((s, i) => {
        var _a2, _b2;
        return lefts[i] + ((_b2 = (_a2 = dims2(s)) == null ? void 0 : _a2.w) != null ? _b2 : 0);
      });
      signal = Math.max(...rights) - nw >= d0.w * 0.5 || -Math.min(...lefts) >= d0.w * 0.5;
    }
    if (!signal) return false;
    STRUCT_DATA.add(node);
    CAROUSEL_INFO.set(node, { slides: slideGroup ? slideGroup.id : null, dots: dotGroup ? dotGroup.id : null });
    return true;
  }
  var COL_TABLE_INFO = /* @__PURE__ */ new WeakMap();
  var COL_CELLS = /* @__PURE__ */ new WeakMap();
  function clearColTableInfo(node) {
    COL_TABLE_INFO.delete(node);
  }
  function isColHeadShape(n) {
    if (n.type === "TEXT") return isShort(n);
    if (!isFG(n)) return false;
    const kids = visKids(n);
    return kids.length > 0 && kids.every(isShort);
  }
  function colCandidateCells(n) {
    if (!isFG(n) || isCardLike(n, visKids(n))) return null;
    const kids = visKids(n);
    if (kids.length < 2 || kids.length > 51) return null;
    if (!kids.every((c) => isTableCell(c, 64)) || !inColumn(n, kids)) return null;
    const yTop = (k) => numOr0(k.y);
    return [...kids].sort((a, b) => yTop(a) - yTop(b));
  }
  function colTableGrid(P) {
    if (!isFG(P) || layoutOf(P) === "vertical") return null;
    const pg = P.type === "GROUP";
    const px = pg ? xOf(P) : 0;
    const py = pg ? numOr0(P.y) : 0;
    const yOf2 = (n2) => numOr0(n2.y);
    const boxP = (n2, col) => {
      const d = dims2(n2);
      if (!d) return null;
      const ox = col && col.type === "FRAME" ? xOf(col) : 0;
      const oy = col && col.type === "FRAME" ? yOf2(col) : 0;
      return { x: ox + xOf(n2) - px, y: oy + yOf2(n2) - py, w: d.w, h: d.h };
    };
    const kids = visKids(P);
    const cand = /* @__PURE__ */ new Map();
    for (const k of kids) {
      const cells = colCandidateCells(k);
      if (cells) cand.set(k, cells);
    }
    if (cand.size < 2) return null;
    const cs = [...cand.keys()];
    let group;
    if (layoutOf(P) === "horizontal") group = cs;
    else {
      let best = [];
      const lead = (g) => {
        const top = [...g].sort((a, b) => yOf2(a) - yOf2(b) || xOf(a) - xOf(b))[0];
        return [yOf2(top), xOf(top)];
      };
      for (const a of cs) {
        const t2 = yOf2(a);
        const g = cs.filter((b) => {
          const d = dims2(b);
          return !!d && yOf2(b) <= t2 && t2 < yOf2(b) + d.h;
        });
        if (g.length > best.length) best = g;
        else if (g.length === best.length && g.length) {
          const [gy, gx] = lead(g), [by, bx] = lead(best);
          if (gy < by || gy === by && gx < bx) best = g;
        }
      }
      group = best;
    }
    if (group.length < 2 || group.length > 12) return null;
    group.sort((a, b) => xOf(a) - xOf(b));
    const counts = group.map((c) => cand.get(c).length);
    const min = Math.min(...counts);
    const n = min - (counts.every((c) => c === min) ? 1 : 0);
    if (n < 2 || n > 50 || !counts.every((c) => c === n || c === n + 1)) return null;
    const cols = [];
    for (const col of group) {
      const cells = cand.get(col);
      if (cells.length === n) {
        cols.push({ node: col, head: null, bodies: cells });
        continue;
      }
      const [head, next] = cells;
      const hd = dims2(head);
      if (!isColHeadShape(head) || !hd || yOf2(head) + hd.h > yOf2(next) + 1) return null;
      cols.push({ node: col, head, bodies: cells.slice(1) });
    }
    const heads = cols.filter((c) => c.head);
    if (heads.length < 2) return null;
    const headBoxes = heads.map((c) => boxP(c.head, c.node));
    if (headBoxes.some((b) => !b)) return null;
    const hb = headBoxes;
    if (Math.max(...hb.map((b) => b.y)) - Math.min(...hb.map((b) => b.y)) > 4) return null;
    let firstBodyTop = Infinity;
    for (let k = 0; k < n; k++) {
      const mids = [];
      for (const c of cols) {
        const b = boxP(c.bodies[k], c.node);
        if (!b) return null;
        mids.push(b.y + b.h / 2);
        if (k === 0) firstBodyTop = Math.min(firstBodyTop, b.y);
      }
      if (Math.max(...mids) - Math.min(...mids) > 8) return null;
    }
    const colBoxes = cols.map((c) => boxP(c.node, null));
    const left = Math.min(...colBoxes.map((b) => b.x));
    const span = Math.max(...colBoxes.map((b) => b.x + b.w)) - left;
    const bgs = kids.filter((k) => {
      if (cand.has(k) || !(k.type === "RECTANGLE" || k.type === "FRAME" && k.children.length === 0) || !hasVisibleFill(k)) return false;
      const b = boxP(k, null);
      if (!b || b.w < span * 0.9 || b.y + b.h > firstBodyTop + 1) return false;
      return hb.every((h) => b.x - 2 <= h.x && h.x + h.w <= b.x + b.w + 2 && b.y - 2 <= h.y && h.y + h.h <= b.y + b.h + 2);
    });
    const bg = bgs.length ? [...bgs].sort((a, b) => yOf2(a) - yOf2(b))[0] : null;
    return { cols, bg };
  }
  function colHeadBold(cols) {
    const ws = (ts) => {
      if (!ts.length) return null;
      const w = ts.map((t2) => t2.fontWeight);
      return w.every((x) => typeof x === "number") ? w : null;
    };
    const hw = ws(cellTexts(cols.flatMap((c) => c.head ? [c.head] : [])));
    if (!hw || !hw.every((w) => w >= 600)) return false;
    const body = cols.flatMap((c) => c.bodies).filter((b) => b.type === "TEXT" || isFG(b) && !isButtonLike(b) && !isTextButtonLike(b));
    const bw = ws(cellTexts(body));
    return !!bw && bw.every((w) => w < 600);
  }
  function colTableOf(node, role, hinted) {
    if (DATA_SELF_EXCLUDE.has(role)) return null;
    const grid = colTableGrid(node);
    if (!grid) return null;
    return grid.bg || colHeadBold(grid.cols) || hinted === "table" ? grid : null;
  }
  function markColTable(node, role, hinted) {
    const grid = colTableOf(node, role, hinted);
    if (!grid) return false;
    const cols = new Map(grid.cols.map((c) => [c.node.id, { head: c.head ? c.head.id : null, bodies: new Set(c.bodies.map((b) => b.id)) }]));
    COL_TABLE_INFO.set(node, { cols, bg: grid.bg ? grid.bg.id : null });
    const only = visKids(node).every((k) => cols.has(k.id) || k === grid.bg || isHorizontalStrip(k));
    if (only) STRUCT_DATA.add(node);
    return only;
  }
  function colPartRole(node, role, info) {
    if (info.bg === node.id) return coverDataPart(node, "background");
    const cells = info.cols.get(node.id);
    if (!cells || !dataCoverable(role)) return null;
    COL_CELLS.set(node, cells);
    return coverDataPart(node, "table-column");
  }
  function inheritColumn(node) {
    var _a;
    const p = node.parent;
    if (!p || p.type === "PAGE" || p.type === "SECTION" || !("children" in p) || isCanvasScreen(p)) return null;
    const pHint = isContainerType(p) && !isIconFrameNode(p) ? hintRole(p, null) : null;
    const grid = colTableOf(p, (_a = highConfidenceRole(p)) != null ? _a : "", pHint);
    if (!grid) return null;
    const covers = (k) => {
      var _a2;
      return dataCoverable((_a2 = highConfidenceRole(k)) != null ? _a2 : "");
    };
    const col = grid.cols.find((c) => c.node === node);
    if (!col || !covers(node)) return null;
    const keep = (k) => LR_KEEP_WORDS.has(kebab(k.name));
    COL_CELLS.set(node, { head: col.head ? col.head.id : null, bodies: new Set(col.bodies.map((b) => b.id)) });
    coverDataPart(node, "table-column");
    const kw = keep(node) ? kebab(node.name) : null;
    const ctx = kw === "sidebar" ? "Sidebar" : "Table";
    if (kw) return { name: node.name, keepName: true, ctx };
    const ids = new Set(grid.cols.map((c) => c.node.id));
    const numbered = sortLayerChildren(p.children, p).filter((k) => ids.has(k.id) && isVisible(k) && !k.locked && covers(k) && !keep(k));
    const i = numbered.indexOf(node);
    return { name: numbered.length >= 2 && i >= 0 ? `Column ${i + 1}` : "Column", keepName: false, ctx };
  }
  function colTableInfoOf(node) {
    return node ? COL_TABLE_INFO.get(node) : void 0;
  }
  function markData(node, role, hinted, parentNode, parentRole) {
    if (markTable(node, role, hinted)) return "table";
    if (markAccordion(node, role, hinted, parentNode, parentRole)) return "accordion";
    if (markCarousel(node, role, hinted, parentNode, parentRole)) return "carousel";
    if (markColTable(node, role, hinted)) return "table";
    return null;
  }
  function coverDataPart(node, part) {
    STRUCT_NAV.delete(node);
    STRUCT_TAB_CELLS.delete(node);
    if (part !== "cell" && part !== "dot" && part !== "background" && part !== "header-cell") STRUCT_DATA.add(node);
    return part;
  }
  function dataPartRole(node, role, parent, parentRole) {
    if (DATA_GROUP_NAME.has(parent)) {
      if (isSlide(node) && dataCoverable(role)) return coverDataPart(node, "slide");
      if (isCarouselDot(node) && dataCoverable(role, true)) return coverDataPart(node, "dot");
      return null;
    }
    if (parentRole === "table") {
      const info = TABLE_INFO.get(parent);
      if (!info) return null;
      if (info.bg === node.id) return coverDataPart(node, "background");
      if (!info.rows.has(node.id) || !dataCoverable(role)) return null;
      return coverDataPart(node, info.header === node.id ? "header-row" : "table-row");
    }
    if (parentRole === "table-column") {
      const cells = COL_CELLS.get(parent);
      if (!cells || !isFG(node) || !CELL_FROM.has(role)) return null;
      if (cells.head === node.id) return coverDataPart(node, "header-cell");
      return cells.bodies.has(node.id) ? coverDataPart(node, "cell") : null;
    }
    if (parentRole === "header-row" || parentRole === "table-row") {
      const bg = cellBackgroundOf(parent);
      if (bg && bg.id === node.id) return coverDataPart(node, "background");
      return isFG(node) && (CELL_FROM.has(role) || isTextButtonCell(node, role)) ? coverDataPart(node, "cell") : null;
    }
    if (parentRole === "accordion") return accItem(node) && dataCoverable(role) ? coverDataPart(node, "item") : null;
    if (parentRole === "item") {
      const it = accItem(parent);
      if (!it || it.kind === "a" || !dataCoverable(role)) return null;
      if (it.head.id === node.id) return coverDataPart(node, "trigger");
      if (it.panel && it.panel.id === node.id && isFG(node)) return coverDataPart(node, "panel");
      return null;
    }
    if (parentRole === "carousel") {
      const info = CAROUSEL_INFO.get(parent);
      if (info && (info.slides === node.id || info.dots === node.id)) {
        DATA_GROUP_NAME.set(node, info.slides === node.id ? "Slides" : "Dots");
        STRUCT_DATA.add(node);
        return null;
      }
      if (isSlide(node) && dataCoverable(role)) return coverDataPart(node, "slide");
      if (isCarouselDot(node) && dataCoverable(role, true)) return coverDataPart(node, "dot");
    }
    return null;
  }

  // src/lib/darkRules.ts
  var DARK_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  function stepIndex(step) {
    if (step === 0) return -1;
    if (step === 1e3) return 11;
    const i = DARK_STEPS.indexOf(step);
    return i >= 0 ? i : null;
  }
  var STEP_NAMES = /* @__PURE__ */ new Set([...DARK_STEPS, 0, 1e3]);
  function lightStepOf(name, hex) {
    const cls = classifyColor(hex, ACHRO);
    const parts = name.split("/");
    if (parts.length === 3 && parts[0] === "color") {
      const [, x, y] = parts;
      if (/^\d+$/.test(y) && STEP_NAMES.has(Number(y))) return { family: x, step: Number(y), achromatic: cls.achromatic };
      if (/^[a-z]+(-\d+)?$/.test(x)) return { family: x, step: cls.step, achromatic: cls.achromatic };
    }
    return { family: cls.family, step: cls.step, achromatic: cls.achromatic };
  }
  var ACHRO = 0.03;
  var SURF_NEUTRAL_C = 8e-3;
  function darkRuleOf(x) {
    if (x.use === "shadow" || x.alpha < 1) return "1";
    const bg = x.use === "background";
    if (!bg && x.inverse) return "2";
    const { l, c } = hexToOklch(x.hex);
    const achro = c < ACHRO;
    if (bg) {
      if (l >= 0.85) return "3";
      if (x.brand && !achro && l <= 0.3) return "4a";
      if (l <= 0.3 || l < 0.6 && c < 0.06) return "4b";
      if (!achro) return "5";
      return "6";
    }
    if (achro || l <= 0.3 || l >= 0.85) return "7";
    return "8";
  }
  var DARK_SURFACES = ["#1A1A1A", "#262626", "#2C2C2C", "#313131", "#363636", "#3A3A3A", "#3E3E3E", "#424242", "#464646", "#4A4A4A"];
  var band = (l) => 0.24 + (1 - l) * 0.73;
  var toHex = (l, c, h) => oklchToHex(clampToGamut({ l: Math.min(0.985, Math.max(0, l)), c: Math.max(0, c), h }));
  function darkTargetFor(x, surfaceRank = 0) {
    const t2 = darkTargetRaw(x, surfaceRank);
    const min = t2 === null ? 0 : contrastFloorOf(x, "dark");
    return min ? liftToFloor(t2, DARK_SURFACES[0], min, 1) : t2;
  }
  function darkTargetRaw(x, surfaceRank) {
    const rule = darkRuleOf(x);
    if (rule === "1" || rule === "2" || rule === "5") return null;
    const { l, c, h } = hexToOklch(x.hex);
    const achro = c < ACHRO;
    switch (rule) {
      case "3": {
        const surf = DARK_SURFACES[Math.max(0, Math.min(DARK_SURFACES.length - 1, surfaceRank))];
        if (c < SURF_NEUTRAL_C) return surf.toLowerCase();
        return toHex(hexToOklch(surf).l + 0.06, 0.05, h);
      }
      case "4a":
        return toHex(l + 0.12, Math.max(c, 0.15), h);
      case "4b":
        return toHex(0.42 + (l - 0.18) * 0.3, c, h);
      case "6":
        return toHex(band(l), c * 0.6, h);
      case "7":
        return toHex(band(l), achro ? c * 0.6 : c, h);
      default:
        return toHex(l < 0.55 ? l + 0.16 : l + 0.08, c, h);
    }
  }
  function isInverseRoleName(name) {
    var _a;
    const last = (_a = name.split("/").pop()) != null ? _a : "";
    return last === "inverse" || last.startsWith("inverse-");
  }
  function isDisabledRoleName(name) {
    return name.split("/").some((seg) => seg.toLowerCase().split("-").includes("disabled"));
  }
  var TEXT_MIN = 4.5;
  var ICON_MIN = 3;
  function contrastFloorOf(x, mode) {
    if (x.disabled) return 0;
    const rule = mode === "dark" ? darkRuleOf(x) : lightRuleOf(x);
    if (!(rule === "7" || rule === "8" || rule === "L6" || rule === "L7")) return 0;
    return x.use === "text" ? TEXT_MIN : x.use === "icon" ? ICON_MIN : 0;
  }
  function contrastOfHex(a, b) {
    return contrastRatio(hexToRgb(a), hexToRgb(b));
  }
  function liftToFloor(hex, bg, min, dir) {
    if (contrastOfHex(hex, bg) >= min) return hex;
    const o = hexToOklch(hex);
    const c = o.c < SURF_NEUTRAL_C ? 0 : o.c;
    let lo = o.l;
    let hi = dir > 0 ? 0.985 : 0;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (contrastOfHex(toHex(mid, c, o.h), bg) >= min) hi = mid;
      else lo = mid;
    }
    return toHex(hi, c, o.h);
  }
  function softenToFloor(hex, bg, min) {
    const o = hexToOklch(hex);
    const c = o.c < SURF_NEUTRAL_C ? 0 : o.c;
    return liftToFloor(toHex(0.985, c, o.h), bg, min, -1);
  }
  function isSubtleRoleName(name) {
    var _a;
    const last = (_a = name.split("/").pop()) != null ? _a : "";
    return last.toLowerCase().split("-").includes("subtle");
  }
  function isBrandRoleName(name) {
    return name.split("/").some((seg) => /brand|primary/i.test(seg));
  }
  function oklabDelta(hexA2, hexB) {
    const p = hexToOklch(hexA2);
    const q = hexToOklch(hexB);
    const ar = p.h * Math.PI / 180;
    const br = q.h * Math.PI / 180;
    const da = p.c * Math.cos(ar) - q.c * Math.cos(br);
    const db = p.c * Math.sin(ar) - q.c * Math.sin(br);
    return Math.sqrt((p.l - q.l) ** 2 + da * da + db * db);
  }
  function useOfRoleName(name) {
    const parts = name.split("/");
    return parts.length >= 3 && parts[0] === "color" ? parts[1] : void 0;
  }
  function circularMean(items) {
    let x = 0;
    let y = 0;
    for (const it of items) {
      x += Math.cos(it.h * Math.PI / 180) * it.w;
      y += Math.sin(it.h * Math.PI / 180) * it.w;
    }
    const d = Math.atan2(y, x) * 180 / Math.PI;
    return d < 0 ? d + 360 : d;
  }
  var SCALE_L = [0.985, 0.97, 0.922, 0.87, 0.708, 0.556, 0.439, 0.371, 0.269, 0.205, 0.145];
  function scaleStepColor(step, anchors) {
    var _a, _b;
    const i = (_a = stepIndex(step)) != null ? _a : 5;
    const l = SCALE_L[Math.max(0, Math.min(10, i))];
    const os = anchors.map((a) => ({ a, o: hexToOklch(a.hex), cls: classifyColor(a.hex, ACHRO) }));
    const gray = os.length === 0 || os.every((x) => x.cls.achromatic);
    if (gray) {
      const tinted = os.filter((x) => x.o.c >= 5e-3);
      if (!tinted.length) return oklchToHex(clampToGamut({ l, c: 0, h: 0 }));
      const h = circularMean(tinted.map((x) => ({ h: x.o.h, w: x.o.c })));
      const cs = os.map((x) => x.o.c).sort((a, b) => a - b);
      const mid = cs.length % 2 ? cs[(cs.length - 1) / 2] : (cs[cs.length / 2 - 1] + cs[cs.length / 2]) / 2;
      return oklchToHex(clampToGamut({ l, c: Math.min(0.02, mid), h }));
    }
    const peak = os.filter((x) => !x.cls.achromatic).sort((p, q) => q.o.c - p.o.c || (p.a.name < q.a.name ? -1 : p.a.name > q.a.name ? 1 : 0))[0];
    const ip = (_b = stepIndex(peak.a.step)) != null ? _b : 5;
    const ipc = Math.max(0, Math.min(10, ip));
    const c = peak.o.c * (1 - 0.6 * (Math.abs(i - ipc) / 10));
    return oklchToHex(clampToGamut({ l, c, h: peak.o.h }));
  }
  var LIGHT_SURFACES = ["#FFFFFF", "#F5F5F5", "#EBEBEB", "#E0E0E0", "#D6D6D6", "#CCCCCC", "#C2C2C2", "#B8B8B8", "#ADADAD", "#A3A3A3"];
  var DARK_SOURCE_L = 0.35;
  var invBand = (x) => 1 - (x - 0.24) / 0.73;
  function lightRuleOf(x) {
    if (x.use === "shadow" || x.alpha < 1) return "L1";
    const bg = x.use === "background";
    if (!bg && x.inverse) return "L2";
    const { l, c } = hexToOklch(x.hex);
    const achro = c < ACHRO;
    if (bg) {
      if (!achro) return "L5";
      return l <= 0.5 ? "L3" : "L4";
    }
    if (achro || l <= 0.3 || l >= 0.85) return "L6";
    return "L7";
  }
  function lightTargetFor(x, surfaceRank = 0) {
    const t2 = lightTargetRaw(x, surfaceRank);
    const min = t2 === null ? 0 : contrastFloorOf(x, "light");
    return min ? liftToFloor(t2, LIGHT_SURFACES[0], min, -1) : t2;
  }
  function lightTargetRaw(x, surfaceRank) {
    let rule = lightRuleOf(x);
    if (rule === "L1" || rule === "L5") return null;
    const { l, c, h } = hexToOklch(x.hex);
    if (rule === "L2") rule = c < ACHRO || l <= 0.3 || l >= 0.85 ? "L6" : "L7";
    switch (rule) {
      case "L3": {
        const surf = LIGHT_SURFACES[Math.max(0, Math.min(LIGHT_SURFACES.length - 1, surfaceRank))];
        if (c < SURF_NEUTRAL_C) return surf.toLowerCase();
        return toHex(hexToOklch(surf).l - 0.02, 0.02, h);
      }
      case "L4":
      case "L6":
        return toHex(invBand(l), c, h);
      default:
        return toHex(Math.max(0.3, l - 0.12), c, h);
    }
  }
  function isDarkSourceBg(x) {
    return x.use === "background" && x.alpha >= 1 && hexToOklch(x.hex).c < ACHRO;
  }
  function isDarkSourceL(ls) {
    if (!ls.length) return false;
    const s = [...ls].sort((a, b) => a - b);
    const mid = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    return mid <= DARK_SOURCE_L;
  }

  // src/lib/themeApply.ts
  var DARK_MODE_NAME = "Dark";
  var DARK_PICK_KEY = "dsl.darkPick";
  var DARK_FILL_KEY = "dsl.darkFill";
  var DARK_SCALE_KEY = "dsl.darkScale";
  var MAX_ALIAS_HOPS = 8;
  var LIGHT_MODE_NAME = "Light";
  function isVariableAlias(raw) {
    return !!raw && typeof raw === "object" && "type" in raw && raw.type === "VARIABLE_ALIAS";
  }
  function isColor(raw) {
    return !!raw && typeof raw === "object" && "r" in raw && "g" in raw && "b" in raw;
  }
  function hex8(raw) {
    if (!isColor(raw)) return null;
    const h = (c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0");
    const a = typeof raw.a === "number" ? raw.a : 1;
    return `#${h(raw.r)}${h(raw.g)}${h(raw.b)}${h(a)}`.toUpperCase();
  }
  function cellKey(raw) {
    if (isVariableAlias(raw)) return `alias:${raw.id}`;
    return hex8(raw);
  }
  function findModeByName(modes, name, exceptModeId) {
    const key = name.trim().toLowerCase();
    return modes.find((m) => m.modeId !== exceptModeId && m.name.trim().toLowerCase() === key);
  }
  function ensureDarkMode(collection) {
    const existing = findModeByName(collection.modes, DARK_MODE_NAME, collection.defaultModeId);
    if (existing) return { modeId: existing.modeId, created: false };
    const modeId = collection.addMode(DARK_MODE_NAME);
    return { modeId, created: true };
  }
  function globalDarkMode(global) {
    return global ? findModeByName(global.modes, DARK_MODE_NAME, global.defaultModeId) : void 0;
  }
  function readJson(v, key) {
    try {
      const fn = v.getPluginData;
      const raw = typeof fn === "function" ? fn.call(v, key) : "";
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  function setData(v, key, val) {
    var _a;
    (_a = v.setPluginData) == null ? void 0 : _a.call(v, key, val);
  }
  function readDarkFill(v) {
    return readJson(v, DARK_FILL_KEY);
  }
  function readDarkPick(v) {
    return readJson(v, DARK_PICK_KEY);
  }
  function writeDarkPick(v, rec) {
    setData(v, DARK_PICK_KEY, JSON.stringify(rec));
  }
  function pruneRecord(rec, modeIds) {
    const out = {};
    for (const [k, e] of Object.entries(rec)) if (modeIds.has(k) && e && typeof e === "object") out[k] = e;
    return out;
  }
  function resolveColor(raw, byId, defOf) {
    var _a;
    let cur = raw;
    const seen = /* @__PURE__ */ new Set();
    for (let hop = 0; hop <= MAX_ALIAS_HOPS; hop++) {
      if (isColor(cur)) return { r: cur.r, g: cur.g, b: cur.b, a: typeof cur.a === "number" ? cur.a : 1 };
      if (!isVariableAlias(cur) || hop === MAX_ALIAS_HOPS || seen.has(cur.id)) return null;
      seen.add(cur.id);
      const tv = byId.get(cur.id);
      if (!tv) return null;
      cur = tv.valuesByMode[(_a = defOf.get(tv.variableCollectionId)) != null ? _a : ""];
    }
    return null;
  }
  function floorsOf(targets) {
    var _a;
    const m = /* @__PURE__ */ new Map();
    for (const tg of targets) if (tg.target !== null && tg.floor > ((_a = m.get(tg.target)) != null ? _a : 0)) m.set(tg.target, tg.floor);
    return m;
  }
  var cmpStr3 = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function opaqueColor(raw) {
    return isColor(raw) && (typeof raw.a !== "number" || raw.a >= 1);
  }
  function collectTargets(semantic, global, vars, kind = "dark") {
    if (!global) return [];
    const byId = new Map(vars.map((v) => [v.id, v]));
    const pre = [];
    for (const r of vars) {
      if (r.variableCollectionId !== semantic.id || r.resolvedType !== "COLOR" || isManualVar(r)) continue;
      const L = r.valuesByMode[semantic.defaultModeId];
      if (!isVariableAlias(L)) continue;
      const g = byId.get(L.id);
      if (!g || g.variableCollectionId !== global.id || g.resolvedType !== "COLOR") continue;
      const gv = g.valuesByMode[global.defaultModeId];
      if (!isColor(gv)) continue;
      const alpha = typeof gv.a === "number" ? gv.a : 1;
      const hex = rgbToHex(gv);
      const inp = { use: useOfRoleName(r.name), inverse: isInverseRoleName(r.name), brand: isBrandRoleName(r.name), alpha, hex, disabled: isDisabledRoleName(r.name) };
      const rule = kind === "light" ? lightRuleOf(inp) : darkRuleOf(inp);
      pre.push({ r, g, ls: lightStepOf(g.name, hex), rule, hex, alpha });
    }
    const surfRule = kind === "light" ? "L3" : "3";
    const dir = kind === "light" ? 1 : -1;
    const surf = [...new Set(pre.filter((x) => x.rule === surfRule).map((x) => x.hex))].sort(
      (p, q) => dir * (hexToOklch(p).l - hexToOklch(q).l) || cmpStr3(p, q)
    );
    return pre.map((x) => {
      const inp = { use: useOfRoleName(x.r.name), inverse: isInverseRoleName(x.r.name), brand: isBrandRoleName(x.r.name), alpha: x.alpha, hex: x.hex, disabled: isDisabledRoleName(x.r.name) };
      const k = x.rule === surfRule ? surf.indexOf(x.hex) : 0;
      const target = kind === "light" ? lightTargetFor(inp, k) : darkTargetFor(inp, k);
      return { r: x.r, g: x.g, ls: x.ls, rule: x.rule, target, floor: target === null ? 0 : contrastFloorOf(inp, kind) };
    }).sort((a, b) => cmpStr3(a.r.name, b.r.name));
  }
  function darkSourceOf(semantic, global, vars) {
    if (!semantic || !global || globalDarkMode(global)) return false;
    const ls = /* @__PURE__ */ new Map();
    for (const tg of collectTargets(semantic, global, vars)) {
      const gv = tg.g.valuesByMode[global.defaultModeId];
      const alpha = typeof gv.a === "number" ? gv.a : 1;
      const hex = rgbToHex(gv);
      if (isDarkSourceBg({ use: useOfRoleName(tg.r.name), alpha, hex })) ls.set(tg.g.id, hexToOklch(hex).l);
    }
    return isDarkSourceL([...ls.values()]);
  }
  function ensureScales(global, vars, targets, writes, gByName, markGlobal) {
    let added = 0;
    const famFirst = /* @__PURE__ */ new Map();
    for (const tg of writes) if (tg.target !== null && !famFirst.has(tg.ls.family)) famFirst.set(tg.ls.family, tg);
    for (const fam of [...famFirst.keys()].sort(cmpStr3)) {
      const first = famFirst.get(fam);
      const anchors = scaleAnchors(fam, global, vars, targets, true);
      for (const s of DARK_STEPS) {
        const name = `color/${fam}/${s}`;
        const hex = scaleStepColor(s, anchors);
        if (gByName.has(name)) continue;
        markGlobal();
        const nv = createGlobalColor(global, name, __spreadProps(__spreadValues({}, hexToRgb(hex)), { a: 1 }), scopesOf(first.g));
        setData(nv, DARK_SCALE_KEY, `scale:${hex}`);
        gByName.set(name, nv);
        added++;
      }
    }
    return added;
  }
  async function resolveTargets(global, writes, after, gByName, markGlobal, floors, bg) {
    const reserved = new Set([...after.values()].map((v) => v.id));
    const rest = writes.filter((tg) => tg.target !== null && !after.has(tg.target)).map((tg) => tg.target);
    const cands = matchCandidates(global, await figma.variables.getLocalVariablesAsync()).filter((c) => !reserved.has(c.v.id));
    for (const [h, v] of matchTargets(rest, cands, floors, bg)) after.set(h, v);
    const taken = new Set(gByName.keys());
    let added = 0;
    for (const tg of writes) {
      if (tg.target === null || after.has(tg.target)) continue;
      markGlobal();
      const name = nameColorsByHue([tg.target], 1, taken)[0];
      taken.add(name);
      const nv = createGlobalColor(global, name, __spreadProps(__spreadValues({}, hexToRgb(tg.target)), { a: 1 }), scopesOf(tg.g));
      setData(nv, DARK_SCALE_KEY, "target");
      gByName.set(name, nv);
      after.set(tg.target, nv);
      added++;
    }
    return added;
  }
  function matchCandidates(global, vars) {
    const out = [];
    for (const v of vars) {
      if (v.variableCollectionId !== global.id || v.resolvedType !== "COLOR" || isManualVar(v) || v.name.startsWith("dark/")) continue;
      const val = v.valuesByMode[global.defaultModeId];
      if (opaqueColor(val)) out.push({ v, hex: rgbToHex(val) });
    }
    return out.sort((a, b) => cmpStr3(a.v.name, b.v.name));
  }
  function darkMark(v) {
    try {
      return v.getPluginData(DARK_SCALE_KEY) || "";
    } catch (e) {
      return "";
    }
  }
  function scaleAnchors(fam, global, vars, targets, forCreate) {
    const out = [];
    const byName3 = new Map(vars.filter((v) => v.variableCollectionId === global.id).map((v) => [v.name, v]));
    for (const s of DARK_STEPS) {
      const v = byName3.get(`color/${fam}/${s}`);
      if (!v || v.resolvedType !== "COLOR" || darkMark(v)) continue;
      const val = v.valuesByMode[global.defaultModeId];
      if (opaqueColor(val)) out.push({ step: s, hex: rgbToHex(val), name: v.name });
    }
    if (out.length) return out;
    const fromG = (tgs) => tgs.map((tg) => ({ step: tg.ls.step, hex: rgbToHex(tg.g.valuesByMode[global.defaultModeId]), name: tg.g.name }));
    const fam_ = targets.filter((tg) => tg.ls.family === fam);
    const plain = fromG(fam_.filter((tg) => !darkMark(tg.g)));
    if (plain.length || !forCreate) return plain;
    return fromG(fam_);
  }
  var NEUTRAL_C = 8e-3;
  var MATCH_DE = 0.02;
  function matchTargets(targetHexes, cands, floors = /* @__PURE__ */ new Map(), bg = DARK_SURFACES[0]) {
    const hexes2 = [...new Set(targetHexes)];
    const fits2 = (h, c) => {
      var _a;
      return (hexToOklch(h).c >= NEUTRAL_C || hexToOklch(c.hex).c < NEUTRAL_C) && contrastOfHex(c.hex, bg) >= ((_a = floors.get(h)) != null ? _a : 0);
    };
    const nearest = new Map(hexes2.map((h) => [h, cands.reduce((m, c) => fits2(h, c) ? Math.min(m, oklabDelta(h, c.hex)) : m, Infinity)]));
    hexes2.sort((p, q) => nearest.get(p) - nearest.get(q) || cmpStr3(p, q));
    const taken = /* @__PURE__ */ new Set();
    const out = /* @__PURE__ */ new Map();
    for (const h of hexes2) {
      let best = null;
      for (const c of cands) {
        if (taken.has(c.v.id) || !fits2(h, c)) continue;
        const d = oklabDelta(h, c.hex);
        if (!best || d < best.d) best = { v: c.v, d };
      }
      if (best && best.d <= MATCH_DE) {
        out.set(h, best.v);
        taken.add(best.v.id);
      }
    }
    return out;
  }
  function countDarkUnfilled(cols, vars) {
    const semantic = ownedCollection(cols, "semantic");
    if (!semantic || semantic.modes.length < 2) return 0;
    const global = ownedCollection(cols, "global");
    const modeIds = new Set(semantic.modes.map((m) => m.modeId));
    const others = semantic.modes.map((m) => m.modeId).filter((m) => m !== semantic.defaultModeId);
    let n = 0;
    for (const tg of collectTargets(semantic, global, vars)) {
      const L = cellKey(tg.r.valuesByMode[semantic.defaultModeId]);
      const rec = readDarkPick(tg.r);
      const recorded = Object.entries(rec).some(([to, e]) => modeIds.has(to) && !!e && (e.by === "user" || e.by === "calc" && e.l === L));
      if (recorded) continue;
      const anyNoRecordDiff = others.some((m) => !rec[m] && tg.r.valuesByMode[m] != null && cellKey(tg.r.valuesByMode[m]) !== L);
      if (!anyNoRecordDiff) n++;
    }
    return n;
  }
  function darkPrereq(cols, vars) {
    var _a;
    const global = ownedCollection(cols, "global");
    const semantic = ownedCollection(cols, "semantic");
    const darkOld = !!globalDarkMode(global);
    return {
      hasDarkMode: ((_a = semantic == null ? void 0 : semantic.modes.length) != null ? _a : 0) > 1 || darkOld,
      darkUnfilled: countDarkUnfilled(cols, vars),
      darkOld,
      darkOldManual: false
    };
  }
  function darkList(cols, vars) {
    const semantic = ownedCollection(cols, "semantic");
    const global = ownedCollection(cols, "global");
    const old = !!globalDarkMode(global);
    const hasSemantic = !!semantic && vars.some((v) => v.variableCollectionId === semantic.id);
    if (!semantic) return { hasSemantic, hasDarkMode: false, old, darkSource: false, rows: [] };
    const dm = findModeByName(semantic.modes, DARK_MODE_NAME, semantic.defaultModeId);
    const byId = new Map(vars.map((v) => [v.id, v]));
    const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const short = (n) => n.startsWith("color/") ? n.slice(6) : n;
    const hexOf = (raw) => {
      const c = resolveColor(raw, byId, defOf);
      return c ? rgbToHex(c) : "";
    };
    const rows = [];
    for (const tg of collectTargets(semantic, global, vars)) {
      const Lraw = tg.r.valuesByMode[semantic.defaultModeId];
      const L = cellKey(Lraw);
      const light = { name: short(tg.g.name), hex: hexOf(Lraw) };
      let dark = null;
      let state = "none";
      let stale = false;
      if (dm) {
        const Draw = tg.r.valuesByMode[dm.modeId];
        const D = Draw == null ? null : cellKey(Draw);
        const rec = readDarkPick(tg.r)[dm.modeId];
        if (rec && rec.by === "user") state = "user";
        else if (rec && rec.by === "calc") {
          if (rec.l === L) state = "calc";
          else stale = true;
        } else if (D != null && D !== L) state = "user";
        if (Draw != null && (D !== L || state !== "none" || stale)) {
          const dv = isVariableAlias(Draw) ? byId.get(Draw.id) : void 0;
          dark = { name: dv ? short(dv.name) : "", hex: hexOf(Draw) };
        }
      }
      rows.push(__spreadValues({ name: tg.r.name, light, dark, state }, stale ? { stale: true } : {}));
    }
    rows.sort((a, b) => cmpStr3(a.name, b.name));
    return { hasSemantic, hasDarkMode: !!dm, old, darkSource: darkSourceOf(semantic, global, vars), rows };
  }
  var CHANGED_FLAG = "__darkChanged";
  function darkChangedBeforeError(e) {
    return !!e && typeof e === "object" && e[CHANGED_FLAG] === true;
  }
  function hasUserDark(x, global, gdId) {
    const D = x.valuesByMode[gdId];
    if (D === void 0 || D === null) return false;
    const rec = readDarkFill(x)[gdId];
    if ((rec == null ? void 0 : rec.by) === "user") return true;
    if ((rec == null ? void 0 : rec.by) === "calc") return cellKey(D) !== rec.d;
    return cellKey(D) !== cellKey(x.valuesByMode[global.defaultModeId]);
  }
  function migrateTarget(x, global, gdId, vars, byId, defOf) {
    var _a;
    const D = x.valuesByMode[gdId];
    if (isVariableAlias(D)) {
      const tv = byId.get(D.id);
      if (tv && tv.resolvedType === "COLOR" && tv.variableCollectionId === global.id && isColor(tv.valuesByMode[global.defaultModeId])) return { use: tv };
    }
    const col = resolveColor(D, byId, defOf);
    if (!col) return null;
    const h = hex8(col);
    const same = vars.filter((v) => v.variableCollectionId === global.id && v.resolvedType === "COLOR" && hex8(v.valuesByMode[global.defaultModeId]) === h);
    if (same.some((v) => v.id === x.id)) return { use: x };
    const plain = same.filter((v) => !isManualVar(v) && !v.name.startsWith("dark/")).sort((a, b) => cmpStr3(a.name, b.name));
    const rest = same.filter((v) => !plain.includes(v)).sort((a, b) => cmpStr3(a.name, b.name));
    const first = (_a = plain[0]) != null ? _a : rest[0];
    return first ? { use: first } : { make: col };
  }
  function createGlobalColor(global, name, rgba, scopes) {
    const v = figma.variables.createVariable(name, global, "COLOR");
    v.setValueForMode(global.defaultModeId, rgba);
    if (scopes) {
      try {
        v.scopes = [...scopes];
      } catch (e) {
      }
    }
    return v;
  }
  async function generateDarkMode(migrate) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const semantic = ownedCollection(cols, "semantic");
    if (!semantic) return { filled: 0, kept: 0, targets: 0, error: t("dark.errNoCol") };
    const from = semantic.defaultModeId;
    const defMode = semantic.modes.find((m) => m.modeId === from);
    if (defMode && findModeByName([defMode], DARK_MODE_NAME) && !findModeByName(semantic.modes, DARK_MODE_NAME, from)) {
      return { filled: 0, kept: 0, targets: 0, error: t("dark.errSameMode") };
    }
    const global = ownedCollection(cols, "global");
    const gd = globalDarkMode(global);
    let vars = await figma.variables.getLocalVariablesAsync();
    const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const semDarkBefore = findModeByName(semantic.modes, DARK_MODE_NAME, from);
    const keepFirst = (r, modeCreated2, to2) => {
      if (modeCreated2 || !to2) return false;
      const D = r.valuesByMode[to2];
      return D !== void 0 && D !== null && cellKey(D) !== cellKey(r.valuesByMode[from]);
    };
    if (gd && global && !migrate) {
      const byId = new Map(vars.map((v) => [v.id, v]));
      const tgs = collectTargets(semantic, global, vars);
      let lost = 0;
      for (const x of vars) {
        if (x.variableCollectionId !== global.id || x.resolvedType !== "COLOR" || !hasUserDark(x, global, gd.modeId)) continue;
        const roles = tgs.filter((tg) => tg.g.id === x.id && !keepFirst(tg.r, !semDarkBefore, semDarkBefore == null ? void 0 : semDarkBefore.modeId));
        if (!roles.length || !migrateTarget(x, global, gd.modeId, vars, byId, defOf)) lost++;
      }
      return { filled: 0, kept: 0, targets: 0, needMigrate: { lost } };
    }
    if (!gd && darkSourceOf(semantic, global, vars)) return { filled: 0, kept: 0, targets: 0, darkSource: true, error: t("dark.errDarkSource") };
    let to;
    let modeCreated = false;
    try {
      ensureOwnedCollection(cols, "semantic");
      const ensured = ensureDarkMode(semantic);
      to = ensured.modeId;
      modeCreated = ensured.created;
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      return { filled: 0, kept: 0, targets: 0, error: t("dark.errAddMode", { why: why || t("dark.errAddModePlan") }) };
    }
    let changed = modeCreated;
    try {
      vars = await figma.variables.getLocalVariablesAsync();
      const modeIds = new Set(semantic.modes.map((m) => m.modeId));
      const alias = (v) => figma.variables.createVariableAlias(v);
      const done = /* @__PURE__ */ new Set();
      let migrated;
      let globalMarked = false;
      const markGlobal = () => {
        if (!globalMarked) ensureOwnedCollection(cols, "global");
        globalMarked = true;
      };
      if (gd && global) {
        markGlobal();
        const byId = new Map(vars.map((v) => [v.id, v]));
        const taken = new Set(vars.filter((v) => v.variableCollectionId === global.id).map((v) => v.name));
        const tgs = collectTargets(semantic, global, vars);
        const chosen = /* @__PURE__ */ new Map();
        let moved = 0;
        let added = 0;
        for (const tg of tgs) {
          const r = tg.r;
          const L = (_a = cellKey(r.valuesByMode[from])) != null ? _a : "";
          if (keepFirst(r, modeCreated, to)) {
            const rec2 = pruneRecord(readDarkPick(r), modeIds);
            rec2[to] = { l: L, d: (_b = cellKey(r.valuesByMode[to])) != null ? _b : "", by: "user" };
            writeDarkPick(r, rec2);
            done.add(r.id);
            changed = true;
            continue;
          }
          const x = tg.g;
          if (!hasUserDark(x, global, gd.modeId)) continue;
          if (!chosen.has(x.id)) {
            const m = migrateTarget(x, global, gd.modeId, vars, byId, defOf);
            if (!m) chosen.set(x.id, null);
            else if ("use" in m) chosen.set(x.id, m.use);
            else {
              const name = nameColorsByHue([rgbToHex(m.make)], 1, taken)[0];
              taken.add(name);
              const nv = createGlobalColor(global, name, m.make, scopesOf(x));
              added++;
              chosen.set(x.id, nv);
            }
          }
          const target = chosen.get(x.id);
          if (!target) continue;
          r.setValueForMode(to, alias(target));
          const rec = pruneRecord(readDarkPick(r), modeIds);
          rec[to] = { l: L, d: `alias:${target.id}`, by: "user" };
          writeDarkPick(r, rec);
          done.add(r.id);
          moved++;
          changed = true;
        }
        global.removeMode(gd.modeId);
        for (const v of vars) if (v.variableCollectionId === global.id && readDarkFill(v) && Object.keys(readDarkFill(v)).length) setData(v, DARK_FILL_KEY, "");
        changed = true;
        migrated = { moved, added };
        vars = await figma.variables.getLocalVariablesAsync();
      }
      if (global) {
        const pre = collectTargets(semantic, global, vars);
        const byFam = /* @__PURE__ */ new Map();
        for (const v of vars) {
          if (v.variableCollectionId !== global.id || v.resolvedType !== "COLOR" || isManualVar(v)) continue;
          const m = darkMark(v);
          if (!m.startsWith("scale:")) continue;
          const parts = v.name.split("/");
          const step = Number(parts[2]);
          if (parts.length !== 3 || parts[0] !== "color" || !DARK_STEPS.includes(step)) continue;
          const list = (_c = byFam.get(parts[1])) != null ? _c : [];
          list.push({ v, step, stored: m.slice(6) });
          byFam.set(parts[1], list);
        }
        for (const fam of [...byFam.keys()].sort(cmpStr3)) {
          const anchors = scaleAnchors(fam, global, vars, pre, false);
          if (!anchors.length) continue;
          for (const { v, step, stored } of byFam.get(fam)) {
            const cur = v.valuesByMode[global.defaultModeId];
            if (!opaqueColor(cur) || rgbToHex(cur) !== stored) continue;
            const hex = scaleStepColor(step, anchors);
            if (hex === stored) continue;
            markGlobal();
            v.setValueForMode(global.defaultModeId, __spreadProps(__spreadValues({}, hexToRgb(hex)), { a: 1 }));
            setData(v, DARK_SCALE_KEY, `scale:${hex}`);
            changed = true;
          }
        }
        vars = await figma.variables.getLocalVariablesAsync();
      }
      const targets = collectTargets(semantic, global, vars);
      const gByName = new Map(global ? vars.filter((v) => v.variableCollectionId === global.id).map((v) => [v.name, v]) : []);
      const goalHexes = targets.filter((tg) => tg.target !== null).map((tg) => tg.target);
      const floors = floorsOf(targets);
      const before = global ? matchTargets(goalHexes, matchCandidates(global, vars), floors, DARK_SURFACES[0]) : /* @__PURE__ */ new Map();
      const ruleValue = (tg) => {
        if (tg.target === null) return `alias:${tg.g.id}`;
        const v = before.get(tg.target);
        return v ? `alias:${v.id}` : null;
      };
      const writes = [];
      const toUser = [];
      let kept = 0;
      for (const tg of targets) {
        if (done.has(tg.r.id)) continue;
        const r = tg.r;
        const L = cellKey(r.valuesByMode[from]);
        const D = r.valuesByMode[to];
        const entry = pruneRecord(readDarkPick(r), modeIds)[to];
        if (modeCreated || D === void 0 || D === null) writes.push(tg);
        else if ((entry == null ? void 0 : entry.by) === "user") kept++;
        else if ((entry == null ? void 0 : entry.by) === "calc") {
          const rv = ruleValue(tg);
          if (cellKey(D) !== entry.d) toUser.push(tg);
          else if (L !== entry.l || rv === null || entry.d !== rv) writes.push(tg);
        } else if (cellKey(D) === L) writes.push(tg);
        else toUser.push(tg);
      }
      let scaleAdded = 0;
      if (global) {
        const n = ensureScales(global, vars, targets, writes, gByName, markGlobal);
        scaleAdded += n;
        if (n) changed = true;
      }
      let filled = 0;
      if (writes.length && global) {
        const writing = new Set(writes.map((tg) => tg.r.id));
        const after = /* @__PURE__ */ new Map();
        for (const tg of targets) {
          if (writing.has(tg.r.id) || tg.target === null) continue;
          const v = before.get(tg.target);
          if (v) after.set(tg.target, v);
        }
        const made = await resolveTargets(global, writes, after, gByName, markGlobal, floors, DARK_SURFACES[0]);
        scaleAdded += made;
        if (made) changed = true;
        for (const tg of writes) {
          const r = tg.r;
          const target = tg.target === null ? tg.g : after.get(tg.target);
          if (!target) continue;
          r.setValueForMode(to, alias(target));
          const rec = pruneRecord(readDarkPick(r), modeIds);
          rec[to] = { l: (_d = cellKey(r.valuesByMode[from])) != null ? _d : "", d: `alias:${target.id}`, by: "calc" };
          writeDarkPick(r, rec);
          filled++;
          changed = true;
        }
      }
      for (const tg of toUser) {
        const r = tg.r;
        const rec = pruneRecord(readDarkPick(r), modeIds);
        rec[to] = { l: (_e = cellKey(r.valuesByMode[from])) != null ? _e : "", d: (_f = cellKey(r.valuesByMode[to])) != null ? _f : "", by: "user" };
        writeDarkPick(r, rec);
        kept++;
        changed = true;
      }
      kept += [...done].length - ((_g = migrated == null ? void 0 : migrated.moved) != null ? _g : 0);
      if (modeCreated && filled === 0 && ((_h = migrated == null ? void 0 : migrated.moved) != null ? _h : 0) === 0) {
        try {
          semantic.removeMode(to);
          modeCreated = false;
        } catch (e) {
        }
      }
      let renamed = false;
      const defName = (_j = (_i = semantic.modes.find((m) => m.modeId === from)) == null ? void 0 : _i.name) != null ? _j : "";
      if (findModeByName(semantic.modes, DARK_MODE_NAME, from) && targets.length > 0 && !findModeByName([{ modeId: from, name: defName }], LIGHT_MODE_NAME) && !findModeByName(semantic.modes, LIGHT_MODE_NAME, from)) {
        try {
          semantic.renameMode(from, LIGHT_MODE_NAME);
          renamed = true;
          changed = true;
        } catch (e) {
        }
      }
      const out = { filled, kept, targets: targets.length, changed };
      if (renamed) out.renamed = true;
      if (modeCreated) out.modeCreated = true;
      if (scaleAdded) out.scaleAdded = scaleAdded;
      if (migrated) out.migrated = migrated;
      return out;
    } catch (e) {
      if (changed && e && typeof e === "object") e[CHANGED_FLAG] = true;
      throw e;
    }
  }
  var PIN_TYPES = /* @__PURE__ */ new Set(["FRAME", "COMPONENT", "COMPONENT_SET", "INSTANCE", "SECTION"]);
  function boundToAny(n, ids) {
    var _a;
    const hit = (a) => {
      var _a2;
      return !!a && typeof a === "object" && ids.has((_a2 = a.id) != null ? _a2 : "");
    };
    const bv = n.boundVariables;
    if (bv) {
      for (const k of ["fills", "strokes", "effects", "textRangeFills"]) {
        const v = bv[k];
        if (Array.isArray(v) ? v.some(hit) : hit(v)) return true;
      }
    }
    for (const k of ["fills", "strokes", "effects"]) {
      const arr = n[k];
      if (!Array.isArray(arr)) continue;
      for (const p of arr) if (hit((_a = p.boundVariables) == null ? void 0 : _a.color)) return true;
    }
    return false;
  }
  function topLayerOf(n, page) {
    const chain = [];
    for (let p = n; p && p !== page; p = p.parent) chain.push(p);
    chain.reverse();
    if (!chain.length) return null;
    const firstNonSection = chain.find((x) => x.type !== "SECTION");
    if (firstNonSection) return firstNonSection;
    return chain[chain.length - 1];
  }
  function pinDarkOnPage(semantic, darkModeId, ids) {
    var _a;
    const page = figma.currentPage;
    if (!page || !Array.isArray(page.children)) return { frames: 0, failed: 0 };
    const tops = /* @__PURE__ */ new Set();
    const walk3 = (n) => {
      if (boundToAny(n, ids)) {
        const top = topLayerOf(n, page);
        if (top) tops.add(top);
      }
      const kids = n.children;
      if (kids) for (const c of kids) walk3(c);
    };
    for (const c of page.children) walk3(c);
    let frames = 0;
    let failed = 0;
    for (const top of tops) {
      const em = (_a = top.explicitVariableModes) != null ? _a : {};
      if (em[semantic.id]) continue;
      if (!PIN_TYPES.has(top.type)) {
        failed++;
        continue;
      }
      try {
        top.setExplicitVariableModeForCollection(semantic, darkModeId);
        frames++;
      } catch (e) {
        failed++;
      }
    }
    return { frames, failed };
  }
  async function generateLightFromDark() {
    var _a, _b;
    const zero = { filled: 0, moved: 0, targets: 0, frames: 0, framesFailed: 0 };
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const semantic = ownedCollection(cols, "semantic");
    if (!semantic) return __spreadProps(__spreadValues({}, zero), { error: t("dark.errNoCol") });
    const global = ownedCollection(cols, "global");
    if (globalDarkMode(global)) return __spreadProps(__spreadValues({}, zero), { error: t("dark.errLightOld") });
    let vars = await figma.variables.getLocalVariablesAsync();
    if (!global || !darkSourceOf(semantic, global, vars)) return __spreadProps(__spreadValues({}, zero), { error: t("dark.errNotDarkSource") });
    const from = semantic.defaultModeId;
    const defName = () => {
      var _a2, _b2;
      return (_b2 = (_a2 = semantic.modes.find((m) => m.modeId === from)) == null ? void 0 : _a2.name) != null ? _b2 : "";
    };
    const oldName = defName();
    let renamed = false;
    if (findModeByName([{ modeId: from, name: oldName }], DARK_MODE_NAME) && !findModeByName(semantic.modes, DARK_MODE_NAME, from)) {
      if (findModeByName(semantic.modes, LIGHT_MODE_NAME, from)) return __spreadProps(__spreadValues({}, zero), { error: t("dark.errSameMode") });
      semantic.renameMode(from, LIGHT_MODE_NAME);
      renamed = true;
    }
    let to;
    let modeCreated = false;
    try {
      ensureOwnedCollection(cols, "semantic");
      const ensured = ensureDarkMode(semantic);
      to = ensured.modeId;
      modeCreated = ensured.created;
    } catch (e) {
      if (renamed) {
        try {
          semantic.renameMode(from, oldName);
        } catch (e2) {
        }
      }
      const why = e instanceof Error ? e.message : String(e);
      return __spreadProps(__spreadValues({}, zero), { error: t("dark.errAddMode", { why: why || t("dark.errAddModePlan") }) });
    }
    let changed = renamed || modeCreated;
    try {
      if (!renamed && !findModeByName([{ modeId: from, name: defName() }], LIGHT_MODE_NAME) && !findModeByName(semantic.modes, LIGHT_MODE_NAME, from)) {
        semantic.renameMode(from, LIGHT_MODE_NAME);
        renamed = true;
        changed = true;
      }
      vars = await figma.variables.getLocalVariablesAsync();
      const targets = collectTargets(semantic, global, vars, "light");
      const modeIds = new Set(semantic.modes.map((m) => m.modeId));
      let globalMarked = false;
      const markGlobal = () => {
        if (!globalMarked) ensureOwnedCollection(cols, "global");
        globalMarked = true;
      };
      const gByName = new Map(vars.filter((v) => v.variableCollectionId === global.id).map((v) => [v.name, v]));
      let scaleAdded = ensureScales(global, vars, targets, targets, gByName, markGlobal);
      const after = /* @__PURE__ */ new Map();
      scaleAdded += await resolveTargets(global, targets, after, gByName, markGlobal, floorsOf(targets), LIGHT_SURFACES[0]);
      if (scaleAdded) changed = true;
      const alias = (v) => figma.variables.createVariableAlias(v);
      let filled = 0;
      let moved = 0;
      for (const tg of targets) {
        const r = tg.r;
        r.setValueForMode(to, alias(tg.g));
        const lightVar = tg.target === null ? tg.g : (_a = after.get(tg.target)) != null ? _a : tg.g;
        if (lightVar.id !== tg.g.id) {
          r.setValueForMode(from, alias(lightVar));
          filled++;
        }
        const rec = pruneRecord(readDarkPick(r), modeIds);
        rec[to] = { l: (_b = cellKey(r.valuesByMode[from])) != null ? _b : "", d: `alias:${tg.g.id}`, by: "user" };
        writeDarkPick(r, rec);
        moved++;
        changed = true;
      }
      if (targets.length) {
        for (const ua of collectUserAliasTargets(cols, await figma.variables.getLocalVariablesAsync())) {
          if (getData(ua.r, UA_DARK_KEY) !== ua.u.id) {
            setData(ua.r, UA_DARK_KEY, ua.u.id);
            changed = true;
          }
        }
      }
      const pin = pinDarkOnPage(semantic, to, new Set(targets.map((tg) => tg.r.id)));
      if (pin.frames) changed = true;
      const out = { filled, moved, targets: targets.length, frames: pin.frames, framesFailed: pin.failed, changed };
      if (scaleAdded) out.scaleAdded = scaleAdded;
      if (modeCreated) out.modeCreated = true;
      if (renamed) out.renamed = true;
      return out;
    } catch (e) {
      if (changed && e && typeof e === "object") e[CHANGED_FLAG] = true;
      throw e;
    }
  }
  var UA_DARK_KEY = "dsl.uaDark";
  function getData(v, key) {
    try {
      const fn = v.getPluginData;
      return typeof fn === "function" ? fn.call(v, key) || "" : "";
    } catch (e) {
      return "";
    }
  }
  function singleColor(v, col) {
    const def = v.valuesByMode[col.defaultModeId];
    if (!isColor(def)) return false;
    const k = cellKey(def);
    return col.modes.every((m) => cellKey(v.valuesByMode[m.modeId]) === k);
  }
  function collectUserAliasTargets(cols, vars) {
    const semantic = ownedCollection(cols, "semantic");
    if (!semantic) return [];
    const owned = ownedIds(cols);
    const tiers = collectionTiers(cols, vars);
    const colById = new Map(cols.map((c) => [c.id, c]));
    const byId = new Map(vars.map((v) => [v.id, v]));
    const defOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const dm = findModeByName(semantic.modes, DARK_MODE_NAME, semantic.defaultModeId);
    const pre = [];
    for (const r of vars) {
      if (r.variableCollectionId !== semantic.id || r.resolvedType !== "COLOR" || isManualVar(r)) continue;
      const Lraw = r.valuesByMode[semantic.defaultModeId];
      const rec = dm ? readDarkPick(r)[dm.modeId] : void 0;
      const mark = getData(r, UA_DARK_KEY);
      let uId;
      let dir;
      if (mark && rec && rec.by === "user" && rec.d === `alias:${mark}`) {
        uId = mark;
        dir = "dark";
      } else if (isVariableAlias(Lraw)) {
        uId = Lraw.id;
        dir = mark === uId ? "dark" : "light";
      } else continue;
      const u = byId.get(uId);
      if (!u || u.resolvedType !== "COLOR" || owned.has(u.variableCollectionId) || tiers.get(u.variableCollectionId) !== 1) continue;
      const uCol = colById.get(u.variableCollectionId);
      if (!uCol || !singleColor(u, uCol)) continue;
      const uv = u.valuesByMode[uCol.defaultModeId];
      const alpha = typeof uv.a === "number" ? uv.a : 1;
      const hex = rgbToHex(uv);
      const inp = { use: useOfRoleName(r.name), inverse: isInverseRoleName(r.name), brand: isBrandRoleName(r.name), alpha, hex, disabled: isDisabledRoleName(r.name) };
      let state = "open";
      if (dm) {
        const L = cellKey(Lraw);
        const Draw = r.valuesByMode[dm.modeId];
        const D = Draw == null ? null : cellKey(Draw);
        if (rec && rec.by === "user") state = "matched";
        else if (rec && rec.by === "calc") state = rec.d !== D ? "matched" : rec.l === L ? "calc" : "open";
        else if (!rec && D != null && D !== L) state = "matched";
      }
      pre.push({ r, u, uCol, dir, inp, hex, state });
    }
    const rank = (dir) => {
      const surfRule = dir === "dark" ? "L3" : "3";
      const sign = dir === "dark" ? 1 : -1;
      return [...new Set(pre.filter((x) => x.dir === dir && (dir === "dark" ? lightRuleOf(x.inp) : darkRuleOf(x.inp)) === surfRule).map((x) => x.hex))].sort(
        (p, q) => sign * (hexToOklch(p).l - hexToOklch(q).l) || cmpStr3(p, q)
      );
    };
    const surf = { light: rank("light"), dark: rank("dark") };
    const out = pre.map((x) => {
      const k = Math.max(0, surf[x.dir].indexOf(x.hex));
      const target = x.dir === "dark" ? lightTargetFor(x.inp, k) : darkTargetFor(x.inp, k);
      return { r: x.r, u: x.u, uCol: x.uCol, dir: x.dir, target, floor: target === null ? 0 : contrastFloorOf(x.inp, x.dir === "dark" ? "light" : "dark"), state: x.state };
    });
    const semVars = new Map(vars.filter((v) => v.variableCollectionId === semantic.id).map((v) => [v.name, v]));
    const byR = new Map(out.map((tg) => [tg.r.id, tg]));
    for (let i = 0; i < out.length; i++) {
      const tg = out[i];
      const x = pre[i];
      if (tg.dir !== "dark" || tg.target === null || !tg.floor || x.inp.disabled || lightRuleOf(x.inp) !== "L6" || !isSubtleRoleName(tg.r.name)) continue;
      if (x.inp.use !== "text" && x.inp.use !== "icon") continue;
      const dv = semVars.get(`color/${x.inp.use}/default`);
      if (!dv) continue;
      const dt = byR.get(dv.id);
      let defHex = null;
      if (dt && dt.dir === "dark" && dt.target !== null) defHex = dt.target;
      else {
        const c = resolveColor(dv.valuesByMode[semantic.defaultModeId], byId, defOf);
        defHex = c ? rgbToHex(c) : null;
      }
      if (!defHex) continue;
      if (contrastOfHex(tg.target, LIGHT_SURFACES[0]) > contrastOfHex(defHex, LIGHT_SURFACES[0])) tg.target = softenToFloor(tg.target, LIGHT_SURFACES[0], tg.floor);
    }
    return out.sort((a, b) => cmpStr3(a.r.name, b.r.name));
  }
  function uaCandidates(cols, vars, targets, global) {
    const colIds = new Set(targets.map((tg) => tg.uCol.id));
    const out = [];
    for (const col of cols) {
      if (!colIds.has(col.id)) continue;
      const mine = vars.filter((v) => v.variableCollectionId === col.id && v.resolvedType === "COLOR" && singleColor(v, col) && opaqueColor(v.valuesByMode[col.defaultModeId])).sort((a, b) => cmpStr3(a.name, b.name));
      for (const v of mine) out.push({ v, hex: rgbToHex(v.valuesByMode[col.defaultModeId]) });
    }
    if (global) out.push(...matchCandidates(global, vars));
    return out;
  }
  function uaMatch(targets, dir, cands) {
    var _a;
    const mine = targets.filter((tg) => tg.dir === dir && tg.target !== null);
    const floors = /* @__PURE__ */ new Map();
    for (const tg of mine) if (tg.floor > ((_a = floors.get(tg.target)) != null ? _a : 0)) floors.set(tg.target, tg.floor);
    return matchTargets(mine.map((tg) => tg.target), cands, floors, dir === "dark" ? LIGHT_SURFACES[0] : DARK_SURFACES[0]);
  }
  function uaOpen(targets, matchBy, darkModeId) {
    return targets.filter((tg) => {
      if (tg.target === null || tg.state === "matched") return false;
      if (tg.state === "open") return true;
      const rv = matchBy[tg.dir].get(tg.target);
      const rec = readDarkPick(tg.r)[darkModeId];
      return !rv || (rec == null ? void 0 : rec.d) !== `alias:${rv.id}`;
    });
  }
  function uaState(cols, vars) {
    const semantic = ownedCollection(cols, "semantic");
    if (!semantic) return { reason: "dark.errNoCol" };
    const global = ownedCollection(cols, "global");
    if (globalDarkMode(global)) return { reason: "list.aliasFixOld" };
    const dm = findModeByName(semantic.modes, DARK_MODE_NAME, semantic.defaultModeId);
    if (!dm) return { reason: "list.aliasFixNoDark" };
    if (darkSourceOf(semantic, global, vars)) return { reason: "list.aliasFixDarkSource" };
    const targets = collectUserAliasTargets(cols, vars);
    const cands = uaCandidates(cols, vars, targets, global);
    const matchBy = { light: uaMatch(targets, "light", cands), dark: uaMatch(targets, "dark", cands) };
    return { semantic, global, dm, targets, cands, matchBy, open: uaOpen(targets, matchBy, dm.modeId) };
  }
  function countUserAliasFix(cols, vars) {
    const s = uaState(cols, vars);
    return "reason" in s ? 0 : s.open.length;
  }
  async function fixUserAliases() {
    var _a, _b;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const vars = await figma.variables.getLocalVariablesAsync();
    const s = uaState(cols, vars);
    if ("reason" in s) return { written: 0, added: 0, error: t(s.reason) };
    if (!s.open.length) return { written: 0, added: 0 };
    let changed = false;
    try {
      ensureOwnedCollection(cols, "semantic");
      const def = s.semantic.defaultModeId;
      const modeIds = new Set(s.semantic.modes.map((m) => m.modeId));
      let added = 0;
      let global = s.global;
      const taken = new Set(vars.filter((v) => global && v.variableCollectionId === global.id).map((v) => v.name));
      const alias = (v) => figma.variables.createVariableAlias(v);
      for (const dir of ["light", "dark"]) {
        const after = s.matchBy[dir];
        for (const tg of s.open) {
          if (tg.dir !== dir || tg.target === null || after.has(tg.target)) continue;
          if (!global) global = ensureOwnedCollection(cols, "global");
          else ensureOwnedCollection(cols, "global");
          const name = nameColorsByHue([tg.target], 1, taken)[0];
          taken.add(name);
          const nv = createGlobalColor(global, name, __spreadProps(__spreadValues({}, hexToRgb(tg.target)), { a: 1 }), scopesOf(tg.u));
          setData(nv, DARK_SCALE_KEY, "target");
          after.set(tg.target, nv);
          added++;
          changed = true;
        }
      }
      let written = 0;
      for (const tg of s.open) {
        const v = s.matchBy[tg.dir].get(tg.target);
        const r = tg.r;
        const rec = pruneRecord(readDarkPick(r), modeIds);
        if (tg.dir === "light") {
          r.setValueForMode(s.dm.modeId, alias(v));
          rec[s.dm.modeId] = { l: (_a = cellKey(r.valuesByMode[def])) != null ? _a : "", d: `alias:${v.id}`, by: "user" };
          if (getData(r, UA_DARK_KEY)) setData(r, UA_DARK_KEY, "");
        } else {
          r.setValueForMode(s.dm.modeId, alias(tg.u));
          r.setValueForMode(def, alias(v));
          rec[s.dm.modeId] = { l: (_b = cellKey(r.valuesByMode[def])) != null ? _b : "", d: `alias:${tg.u.id}`, by: "user" };
          setData(r, UA_DARK_KEY, tg.u.id);
        }
        writeDarkPick(r, rec);
        written++;
        changed = true;
      }
      return { written, added, changed };
    } catch (e) {
      if (changed && e && typeof e === "object") e[CHANGED_FLAG] = true;
      throw e;
    }
  }

  // src/lib/entitlements.ts
  function isTier(v) {
    return v === "free" || v === "paid";
  }
  function normalizeLegacyTier(v) {
    if (v === "free" || v === "paid") return v;
    if (v === "pro" || v === "team") return "paid";
    return null;
  }

  // src/lib/license.ts
  var REVERIFY_MS = 24 * 60 * 60 * 1e3;
  var GRACE_MS = 14 * 24 * 60 * 60 * 1e3;
  var CLOCK_BACK_MS = 10 * 60 * 1e3;
  function evaluateLicense(cache2, now) {
    if (!cache2) return { tier: "free", status: "none", stale: false };
    const t2 = Math.max(now, cache2.seenAt);
    if (t2 > cache2.expiresAt) return { tier: "free", status: "expired", stale: true };
    const age = t2 - cache2.lastVerified;
    const back = now < cache2.seenAt - CLOCK_BACK_MS;
    if (age <= REVERIFY_MS) return { tier: cache2.tier, status: "active", stale: back };
    if (age <= GRACE_MS) return { tier: cache2.tier, status: "grace", stale: true };
    return { tier: "free", status: "expired", stale: true };
  }
  function touchSeenAt(cache2, now) {
    return now > cache2.seenAt ? __spreadProps(__spreadValues({}, cache2), { seenAt: now }) : cache2;
  }
  var VERIFY_ERR_CODES = ["expired", "invalid", "inactive", "taken", "refunded", "confirm", "server"];
  var DROP_CACHE_CODES = ["expired", "invalid", "inactive", "taken", "refunded", "confirm"];
  function shouldDropCache(cache2, key, code, userId) {
    if (!cache2 || !code || !userId) return false;
    return DROP_CACHE_CODES.includes(code) && cache2.key === key && cache2.userId === userId;
  }
  function isVerifyErrCode(v) {
    return typeof v === "string" && VERIFY_ERR_CODES.includes(v);
  }
  function cacheFromVerify(key, c, token, now, userId) {
    return __spreadProps(__spreadValues({
      key,
      tier: c.tier,
      expiresAt: c.expiresAt,
      lastVerified: now,
      userId
    }, c.licenseExpiresAt ? { licenseExpiresAt: c.licenseExpiresAt } : {}), {
      token,
      seenAt: now,
      iat: c.iat
    });
  }
  function withTokenClaims(cache2, c) {
    const _a = cache2, { licenseExpiresAt: _old } = _a, rest = __objRest(_a, ["licenseExpiresAt"]);
    return __spreadValues(__spreadProps(__spreadValues({}, rest), { tier: c.tier, expiresAt: c.expiresAt, iat: c.iat }), c.licenseExpiresAt ? { licenseExpiresAt: c.licenseExpiresAt } : {});
  }
  function normalizeLicenseFloor(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    for (const [k, v] of Object.entries(raw)) if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    return out;
  }
  function belowFloor(floor, userId, iat) {
    const f = floor[userId];
    return typeof f === "number" && iat <= f;
  }
  function normalizeLicenseCache(raw) {
    if (!raw || typeof raw !== "object") return null;
    const o = raw;
    if (typeof o.key !== "string") return null;
    const tier = normalizeLegacyTier(o.tier);
    if (!tier) return null;
    if (typeof o.expiresAt !== "number" || typeof o.lastVerified !== "number") return null;
    if (typeof o.userId !== "string" || !o.userId) return null;
    if (typeof o.token !== "string" || !o.token) return null;
    if (typeof o.seenAt !== "number" || !Number.isFinite(o.seenAt)) return null;
    const iat = typeof o.iat === "number" && Number.isFinite(o.iat) ? o.iat : 0;
    const lic = typeof o.licenseExpiresAt === "number" && o.licenseExpiresAt > 0 ? { licenseExpiresAt: o.licenseExpiresAt } : {};
    return __spreadProps(__spreadValues({ key: o.key, tier, expiresAt: o.expiresAt, lastVerified: o.lastVerified, userId: o.userId }, lic), { token: o.token, seenAt: o.seenAt, iat });
  }

  // src/lib/licenseToken.ts
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var LOOKUP = {};
  for (let i = 0; i < B64.length; i++) LOOKUP[B64[i]] = i;
  function base64UrlToString(input) {
    let b64 = input.replace(/-/g, "+").replace(/_/g, "/");
    const rem = b64.length % 4;
    if (rem === 1) throw new Error(t("license.err.b64Len"));
    if (rem === 2) b64 += "==";
    else if (rem === 3) b64 += "=";
    let out = "";
    for (let i = 0; i < b64.length; i += 4) {
      const c0 = LOOKUP[b64[i]];
      const c1 = LOOKUP[b64[i + 1]];
      const e2 = b64[i + 2];
      const e3 = b64[i + 3];
      const c2 = e2 === "=" ? -1 : LOOKUP[e2];
      const c3 = e3 === "=" ? -1 : LOOKUP[e3];
      if (c0 === void 0 || c1 === void 0 || e2 !== "=" && c2 === void 0 || e3 !== "=" && c3 === void 0) {
        throw new Error(t("license.err.b64Char"));
      }
      out += String.fromCharCode(c0 << 2 | c1 >> 4);
      if (c2 !== -1) out += String.fromCharCode((c1 & 15) << 4 | c2 >> 2);
      if (c3 !== -1) out += String.fromCharCode((c2 & 3) << 6 | c3);
    }
    return out;
  }
  function decodeJwt(token) {
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error(t("license.err.notJwt"));
    const [h, p, s] = parts;
    const header = JSON.parse(base64UrlToString(h));
    const payload = JSON.parse(base64UrlToString(p));
    return { header, payload, signingInput: `${h}.${p}`, signatureB64: s };
  }
  function validateLicenseClaims(payload, now, opts = {}) {
    if (typeof payload.exp !== "number") return { ok: false, error: t("license.err.noExp") };
    if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat)) return { ok: false, error: t("license.err.decode") };
    const expiresAt = payload.exp * 1e3;
    if (now >= expiresAt) return { ok: false, error: t("license.err.expired") };
    if (typeof payload.nbf === "number" && now < payload.nbf * 1e3) {
      return { ok: false, error: t("license.err.notYet") };
    }
    if (opts.issuer && payload.iss !== opts.issuer) return { ok: false, error: t("license.err.iss") };
    if (opts.audience && payload.aud !== opts.audience) return { ok: false, error: t("license.err.aud") };
    if (opts.subject && payload.sub !== opts.subject) return { ok: false, error: t("license.err.sub") };
    if (!isTier(payload.tier)) return { ok: false, error: t("license.err.tier") };
    const lexp = typeof payload.lexp === "number" && payload.lexp > 0 ? { licenseExpiresAt: payload.lexp * 1e3 } : {};
    return __spreadProps(__spreadValues({ ok: true, tier: payload.tier, expiresAt }, lexp), { iat: payload.iat });
  }
  function claimsNoTime(payload, opts) {
    if (typeof payload.exp !== "number") return { ok: false, error: t("license.err.noExp") };
    const nbf = typeof payload.nbf === "number" ? payload.nbf * 1e3 : -Infinity;
    const at = Math.max(nbf, payload.exp * 1e3 - 1);
    return validateLicenseClaims(payload, at, opts);
  }
  function checkLicenseTokenWith(token, opts, verify) {
    var _a;
    let jwt;
    try {
      jwt = decodeJwt(token);
    } catch (e) {
      return { ok: false, kind: "bad", error: e instanceof Error ? e.message : t("license.err.decode") };
    }
    if (!jwt.payload || typeof jwt.payload !== "object" || !jwt.header || typeof jwt.header !== "object") {
      return { ok: false, kind: "bad", error: t("license.err.decode") };
    }
    const alg = typeof jwt.header.alg === "string" ? jwt.header.alg : "";
    if (alg !== opts.alg) return { ok: false, kind: "bad", error: t("license.err.alg") };
    let sigOk;
    try {
      sigOk = verify(jwt.signingInput, jwt.signatureB64);
    } catch (e) {
      return { ok: false, kind: "error", error: e instanceof Error ? e.message : String(e) };
    }
    if (!sigOk) return { ok: false, kind: "bad", error: t("license.err.sig") };
    const claimOpts = { issuer: opts.issuer, audience: opts.audience, subject: opts.subject };
    const r = opts.now != null ? validateLicenseClaims(jwt.payload, opts.now, claimOpts) : claimsNoTime(jwt.payload, claimOpts);
    if (!r.ok) return { ok: false, kind: "bad", error: (_a = r.error) != null ? _a : t("license.err.decode") };
    const _b = r, { ok: _ok } = _b, claims = __objRest(_b, ["ok"]);
    return { ok: true, claims };
  }

  // src/lib/licenseConfig.ts
  var PLUGIN_ID = "design-system-linker";
  var DEV_LICENSE = false ? null : null;
  var VERIFY_URL = DEV_LICENSE ? DEV_LICENSE.verifyUrl : "https://dsl-license-verify.rushlex.workers.dev/verify";
  var LICENSE_ISS = "design-system-linker-license";
  var LICENSE_AUD = PLUGIN_ID;
  var LICENSE_ALG = "ES256";
  var LICENSE_PUBLIC_JWK = DEV_LICENSE ? DEV_LICENSE.publicJwk : { kty: "EC", crv: "P-256", x: "uyLO0I0djGEz567EZjhgJ44kRD1q6gyJ4t7k-HUEtLM", y: "-VwmLubyWxJz9-CWNcAgq8BZrQ6aSd-kUdv2Ogc-yiE" };
  var PURCHASE_URL = "https://buy.polar.sh/polar_cl_9d7iWjsNgNJiino880iJxjZqWbJiq3b3jQn7L49XuXC";
  var PORTAL_URL = "https://polar.sh/rushlex/portal";
  var SUPPORT_EMAIL = "rushxoxo84@gmail.com";
  function supportConfigured() {
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(SUPPORT_EMAIL) && !SUPPORT_EMAIL.includes("example.");
  }
  function refundMailto() {
    return `mailto:${SUPPORT_EMAIL}?subject=Refund%20request`;
  }

  // src/lib/licenseCheck.ts
  var cryptoMod = null;
  function licenseCrypto() {
    if (!cryptoMod) cryptoMod = (init_licenseCrypto(), __toCommonJS(licenseCrypto_exports));
    return cryptoMod;
  }
  function licenseSubject(userId) {
    return licenseCrypto().sha256B64url(`${PLUGIN_ID}:${userId}`);
  }
  function checkLicenseToken(token, opts) {
    let subject;
    try {
      subject = licenseSubject(opts.userId);
    } catch (e) {
      return { ok: false, kind: "error", error: e instanceof Error ? e.message : String(e) };
    }
    return checkLicenseTokenWith(
      token,
      { now: opts.now, alg: LICENSE_ALG, issuer: LICENSE_ISS, audience: LICENSE_AUD, subject },
      (si, sig) => licenseCrypto().es256Verify(si, sig, LICENSE_PUBLIC_JWK)
    );
  }
  function readLicenseToken(token, userId) {
    return checkLicenseToken(token, { userId });
  }

  // src/lib/undo.ts
  function commitUndo(f) {
    if (typeof f.commitUndo === "function") f.commitUndo();
  }

  // src/lib/styleVars.ts
  function stvSig(s) {
    var _a, _b;
    return JSON.stringify([s.name, s.kind, (_a = s.paints) != null ? _a : null, (_b = s.text) != null ? _b : null]);
  }
  var round22 = (n) => Math.round(n * 100) / 100;
  var isInt = (n) => Number.isInteger(round22(n));
  var cmpName2 = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  var FILL = { allowed: [...FILL_SCOPES, ...STROKE_SCOPES], scopes: ["ALL_FILLS", "STROKE_COLOR"], group: "color" };
  var SHADOW = { allowed: ["EFFECT_COLOR"], scopes: ["EFFECT_COLOR"], group: "color" };
  var PROP_KIND = {
    size: { allowed: ["FONT_SIZE"], scopes: ["FONT_SIZE"], group: "font-size" },
    lh: { allowed: ["LINE_HEIGHT"], scopes: ["LINE_HEIGHT"], group: "line-height" },
    ls: { allowed: ["LETTER_SPACING"], scopes: ["LETTER_SPACING"], group: "letter-spacing" },
    font: { allowed: ["FONT_FAMILY"], scopes: ["FONT_FAMILY"], group: "font-family" }
  };
  var PROP_FIELD = { size: "fontSize", lh: "lineHeight", ls: "letterSpacing", font: "fontFamily" };
  var fits = (scopes, allowed) => scopes.includes("ALL_SCOPES") || allowed.some((s) => scopes.includes(s));
  function planStv(styles, vars, only) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i;
    const rows = /* @__PURE__ */ new Map();
    const slots = [];
    let skipped = 0;
    for (const s of styles) {
      if (only && !only.has(s.id)) continue;
      const row = __spreadProps(__spreadValues({ id: s.id, name: s.name, kind: s.kind }, s.swatch ? { swatch: s.swatch } : {}), { chips: [], props: [], news: [], sig: stvSig(s) });
      if (s.kind === "text" && s.text) {
        const tx = s.text;
        const add2 = (prop, type, key, value) => {
          slots.push(__spreadValues({ style: s, kind: PROP_KIND[prop], type, key, value, prop }, prop !== "font" ? { semBase: `${PROP_KIND[prop].group}/${s.name}` } : {}));
          row.props.push({ prop });
        };
        const fs = round22(tx.fontSize);
        if (!tx.bound.fontSize && fs > 0 && isInt(fs)) add2("size", "FLOAT", valueKeyOf("num", fs), fs);
        const lh = tx.lineHeight;
        if (!tx.bound.lineHeight) {
          if (lh.unit === "PIXELS" && lh.value > 0 && isInt(lh.value)) add2("lh", "FLOAT", valueKeyOf("num", lh.value), round22(lh.value));
          else if (lh.unit === "PERCENT" && lh.value > 0) row.props.push({ prop: "lh", pct: Math.round(lh.value) });
        }
        const ls = tx.letterSpacing;
        if (!tx.bound.letterSpacing && round22(ls.value) !== 0) {
          if (ls.unit === "PIXELS" && isInt(ls.value)) add2("ls", "FLOAT", valueKeyOf("num", ls.value), round22(ls.value));
          else if (ls.unit === "PERCENT") row.props.push({ prop: "ls", pct: round22(ls.value) });
        }
        if (!tx.bound.fontFamily && tx.family) add2("font", "STRING", tx.family, tx.family);
        if (!row.props.some((p) => p.pct == null)) {
          row.why = Object.values(tx.bound).some(Boolean) ? "connected" : "nothing";
          row.props = [];
        }
      } else {
        const ps = (_a = s.paints) != null ? _a : [];
        const color = s.kind === "color";
        const shadow = (p) => p.type === "DROP_SHADOW" || p.type === "INNER_SHADOW";
        const items = color ? ps : ps.filter(shadow);
        if (color && ps.some((p) => p.type !== "SOLID")) row.why = "paint";
        else {
          const use = items.map((p, i) => ({ p, i: color ? i : ps.indexOf(p) })).filter(({ p }) => {
            var _a2;
            return p.visible && !p.bound && p.hex && ((_a2 = p.alpha) != null ? _a2 : 1) > 0;
          });
          if (!use.length) {
            if (items.some((p) => p.bound)) row.why = "connected";
            else if (color) continue;
            else row.why = "noShadow";
          } else {
            use.forEach(({ p, i }, n) => {
              var _a2;
              const alpha = round22((_a2 = p.alpha) != null ? _a2 : 1);
              const hex = p.hex.toLowerCase();
              slots.push({
                style: s,
                kind: color ? FILL : SHADOW,
                type: "COLOR",
                key: colorKey(hex, alpha),
                value: { hex, alpha },
                index: i,
                semBase: `color/${s.name}${use.length > 1 ? `/${n + 1}` : ""}`
              });
            });
          }
        }
      }
      if (row.why && row.why !== "connected") skipped++;
      rows.set(s.id, row);
    }
    const raws = vars.filter((v) => v.tier === 1 && v.raw && v.key != null).sort((a, b) => Number(b.pluginGlobal) - Number(a.pluginGlobal) || cmpName2(a.name, b.name));
    const globals = [];
    const gByKey = /* @__PURE__ */ new Map();
    const newSlots = [];
    for (const sl of slots) {
      const same = raws.filter((v) => v.type === sl.type && v.key === sl.key);
      const fit = same.find((v) => fits(v.scopes, sl.kind.allowed));
      const tokenName = sl.type === "FLOAT" ? numberTokenName(sl.kind.group, sl.value) : null;
      const ex = fit ? void 0 : same.find((v) => v.pluginGlobal && (sl.type !== "FLOAT" || v.name === tokenName));
      const pick = fit != null ? fit : ex;
      if (!pick) {
        newSlots.push(sl);
        continue;
      }
      const k = `r\0${pick.id}`;
      let g = gByKey.get(k);
      if (!g) {
        g = { ref: `g${globals.length}`, name: pick.name, type: sl.type, value: sl.value, scopes: [...pick.scopes], reuseId: pick.id };
        globals.push(g);
        gByKey.set(k, g);
      }
      if (ex) {
        const add2 = sl.kind.allowed[0];
        if (!((_b = g.addScopes) == null ? void 0 : _b.includes(add2))) g.addScopes = [...(_c = g.addScopes) != null ? _c : [], add2];
        g.scopes = mergeScopes(g.scopes, [add2], sl.type);
      }
      sl.gref = g.ref;
    }
    const fileGlobals = /* @__PURE__ */ new Map();
    const byNameAll = /* @__PURE__ */ new Map();
    for (const v of vars) {
      if (!v.pluginGlobal) continue;
      byNameAll.set(v.name, v);
      const hex = v.type === "COLOR" && v.raw && v.key ? v.key.split("@")[0] : null;
      fileGlobals.set(v.name, __spreadValues({ key: v.raw ? v.key : null }, v.type === "COLOR" ? { hex } : {}));
    }
    const colorNew = newSlots.filter((s) => s.type === "COLOR");
    const opaqueHex = [...new Set(colorNew.filter((s) => s.value.alpha >= 1).map((s) => s.value.hex))];
    const alphaHex = [...new Set(colorNew.map((s) => s.value.hex))].filter((h) => !opaqueHex.includes(h));
    const hueNames = nameColorsByHue([...opaqueHex, ...alphaHex], opaqueHex.length);
    const hueOf = new Map([...opaqueHex, ...alphaHex].map((h, i) => [h, hueNames[i]]));
    const reqs = [];
    const nameOfSlot = /* @__PURE__ */ new Map();
    for (const sl of newSlots) {
      let name;
      if (sl.type === "COLOR") {
        const { hex, alpha } = sl.value;
        const base = hueOf.get(hex);
        name = alpha < 1 ? `${base}-a${alphaPct(alpha)}` : base;
        reqs.push(__spreadValues({ name, key: sl.key, hex }, alpha < 1 ? { alphaPct: alphaPct(alpha) } : {}));
      } else {
        name = sl.type === "FLOAT" ? numberTokenName(sl.kind.group, sl.value) : `font-family/${sl.value}`;
        reqs.push({ name, key: sl.key });
      }
      nameOfSlot.set(sl, name);
    }
    const resolved = resolveGlobalNames(reqs, fileGlobals);
    for (const sl of newSlots) {
      const res = resolved.get(nameOfSlot.get(sl));
      const name = (_d = res == null ? void 0 : res.name) != null ? _d : nameOfSlot.get(sl);
      const fileVar = (res == null ? void 0 : res.reuse) ? byNameAll.get(name) : void 0;
      const k = fileVar ? `r\0${fileVar.id}` : `n\0${name}`;
      let g = gByKey.get(k);
      if (!g) {
        g = fileVar ? { ref: `g${globals.length}`, name, type: sl.type, value: sl.value, scopes: [...fileVar.scopes], reuseId: fileVar.id } : { ref: `g${globals.length}`, name, type: sl.type, value: sl.value, scopes: [] };
        globals.push(g);
        gByKey.set(k, g);
      }
      if (fileVar) {
        if (!fits(g.scopes, sl.kind.allowed)) {
          const add2 = sl.kind.allowed[0];
          if (!((_e = g.addScopes) == null ? void 0 : _e.includes(add2))) g.addScopes = [...(_f = g.addScopes) != null ? _f : [], add2];
          g.scopes = mergeScopes(g.scopes, [add2], sl.type);
        }
      } else g.scopes = mergeScopes(g.scopes, sl.kind.scopes, sl.type);
      sl.gref = g.ref;
    }
    const gByRef = new Map(globals.map((g) => [g.ref, g]));
    const semList = vars.filter((v) => v.tier === 2);
    const semByName = /* @__PURE__ */ new Map();
    for (const v of semList) semByName.set(v.name, [...(_g = semByName.get(v.name)) != null ? _g : [], v]);
    const pluginGlobalNames2 = new Set(vars.filter((v) => v.pluginGlobal).map((v) => v.name));
    const semantics = [];
    const planned = /* @__PURE__ */ new Map();
    const semScopes = (name, g, sl) => {
      var _a2;
      return mergeScopes((_a2 = scopeForSemanticRole(name)) != null ? _a2 : g.scopes, sl.kind.scopes, sl.type);
    };
    const useSem = (sl, name) => {
      var _a2;
      const g = gByRef.get(sl.gref);
      const hit = ((_a2 = semByName.get(name)) != null ? _a2 : []).find((v) => v.key === sl.key && v.type === sl.type);
      const pk = planned.get(name);
      if (pk) {
        sl.sref = pk.ref;
        return;
      }
      const op = hit ? { ref: `s${semantics.length}`, name, type: sl.type, target: g.ref, scopes: [...hit.scopes], reuseId: hit.id, key: sl.key } : { ref: `s${semantics.length}`, name, type: sl.type, target: g.ref, scopes: semScopes(name, g, sl), key: sl.key };
      semantics.push(op);
      planned.set(name, op);
      sl.sref = op.ref;
    };
    for (const sl of slots) {
      if (sl.type !== "COLOR" || !sl.semBase) continue;
      const free = (n) => {
        if (pluginGlobalNames2.has(n)) return false;
        const pk = planned.get(n);
        if (pk) return pk.key === sl.key;
        const ex = semByName.get(n);
        return !ex || ex.some((v) => v.key === sl.key && v.type === sl.type);
      };
      let name = sl.semBase;
      for (let i = 2; !free(name); i++) name = `${sl.semBase}-${i}`;
      useSem(sl, name);
    }
    const textSlots = slots.filter((sl) => sl.type === "FLOAT" && sl.semBase);
    if (textSlots.length) {
      const existing = /* @__PURE__ */ new Map();
      for (const v of semList) {
        const arr = (_h = existing.get(v.name)) != null ? _h : [];
        if (v.key && v.type === "FLOAT") arr.push(valueKey(Number(v.key)));
        existing.set(v.name, arr);
      }
      const canReuse = (name, value, base) => {
        var _a2;
        if (pluginGlobalNames2.has(name) || name !== base) return false;
        const need = scopeForSemanticRole(base);
        return ((_a2 = semByName.get(name)) != null ? _a2 : []).some((v) => v.type === "FLOAT" && v.key != null && valueKey(Number(v.key)) === value && (!need || v.scopes.includes("ALL_SCOPES") || need.every((x) => v.scopes.includes(x))));
      };
      const names = assignNames(
        textSlots.map((sl) => ({ base: sl.semBase, value: valueKey(sl.value), count: 1 })),
        existing,
        { canReuse }
      );
      for (const sl of textSlots) useSem(sl, (_i = names.get(`${sl.semBase}\0${valueKey(sl.value)}`)) != null ? _i : sl.semBase);
    }
    const sByRef = new Map(semantics.map((s) => [s.ref, s]));
    const binds = [];
    const bindOf = /* @__PURE__ */ new Map();
    for (const sl of slots) {
      const row = rows.get(sl.style.id);
      const g = gByRef.get(sl.gref);
      const sem = sl.sref ? sByRef.get(sl.sref) : void 0;
      const chip = sem ? { sem: sem.name, glob: g.name } : { glob: g.name };
      if (sl.prop) {
        const pr = row.props.find((p) => p.prop === sl.prop && p.pct == null);
        if (pr) pr.chip = chip;
      } else row.chips.push(chip);
      if (!g.reuseId && !row.news.includes(g.ref)) row.news.push(g.ref);
      if (sem && !sem.reuseId && !row.news.includes(sem.ref)) row.news.push(sem.ref);
      let b = bindOf.get(sl.style.id);
      if (!b) {
        b = { styleId: sl.style.id, name: sl.style.name, kind: sl.style.kind, items: [] };
        binds.push(b);
        bindOf.set(sl.style.id, b);
      }
      b.items.push(__spreadProps(__spreadValues(__spreadValues({}, sl.index != null ? { index: sl.index } : {}), sl.prop ? { field: PROP_FIELD[sl.prop] } : {}), { ref: sem ? sem.ref : g.ref }));
    }
    const order = ["size", "lh", "ls", "font"];
    for (const r of rows.values()) r.props.sort((a, b) => order.indexOf(a.prop) - order.indexOf(b.prop));
    const groups = ["color", "text", "effect"].map((kind) => ({ kind, rows: [...rows.values()].filter((r) => r.kind === kind) })).filter((g) => g.rows.length);
    return { groups, skipped, globals, semantics: semantics.map((_j) => {
      var _k2 = _j, { key: _k } = _k2, s = __objRest(_k2, ["key"]);
      return s;
    }), binds };
  }

  // src/lib/styleVarsIo.ts
  var isAlias3 = (x) => !!x && typeof x === "object" && x.type === "VARIABLE_ALIAS";
  var r2 = (n) => Math.round(n * 100) / 100;
  var hexA = (c, opacity = 1) => ({ hex: rgbToHex(c), alpha: r2(("a" in c ? c.a : 1) * opacity) });
  function paintIn(p, styleBound) {
    var _a, _b;
    const own = (_a = p.boundVariables) == null ? void 0 : _a.color;
    const bound = !!own || !!styleBound;
    if (p.type !== "SOLID") return { type: p.type, visible: p.visible !== false, bound };
    return __spreadProps(__spreadValues({ type: "SOLID", visible: p.visible !== false }, hexA(p.color, (_b = p.opacity) != null ? _b : 1)), { bound });
  }
  function effectIn(e, styleBound) {
    var _a;
    const own = (_a = e.boundVariables) == null ? void 0 : _a.color;
    const bound = !!own || !!styleBound;
    if (e.type !== "DROP_SHADOW" && e.type !== "INNER_SHADOW") return { type: e.type, visible: e.visible !== false, bound };
    return __spreadProps(__spreadValues({ type: e.type, visible: e.visible !== false }, hexA(e.color)), { bound });
  }
  var cssColor = (hex, alpha = 1) => {
    const n = parseInt(hex.slice(1), 16);
    return alpha >= 1 ? hex : `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${alpha})`;
  };
  function swatchOf(paints3) {
    var _a;
    const p = paints3[0];
    if (!p) return void 0;
    if (p.type === "SOLID") return cssColor(rgbToHex(p.color), r2((_a = p.opacity) != null ? _a : 1));
    if (p.type.startsWith("GRADIENT")) {
      const stops = p.gradientStops.map((s) => cssColor(rgbToHex(s.color), r2(s.color.a)));
      return stops.length > 1 ? `linear-gradient(90deg, ${stops.join(", ")})` : stops[0];
    }
    return "#8a8a8a";
  }
  async function readStyles() {
    var _a, _b, _c, _d, _e;
    const styles = [];
    const byId = /* @__PURE__ */ new Map();
    for (const s of await figma.getLocalPaintStylesAsync()) {
      byId.set(s.id, s);
      const sb = (_b = (_a = s.boundVariables) == null ? void 0 : _a.paints) != null ? _b : [];
      styles.push(__spreadValues({ id: s.id, name: s.name, kind: "color", paints: s.paints.map((p, i) => paintIn(p, sb[i])) }, swatchOf(s.paints) ? { swatch: swatchOf(s.paints) } : {}));
    }
    for (const s of await figma.getLocalTextStylesAsync()) {
      byId.set(s.id, s);
      const bv = (_c = s.boundVariables) != null ? _c : {};
      const lh = s.lineHeight;
      const ls = s.letterSpacing;
      styles.push({
        id: s.id,
        name: s.name,
        kind: "text",
        text: {
          fontSize: r2(s.fontSize),
          lineHeight: lh.unit === "AUTO" ? { unit: "AUTO", value: 0 } : { unit: lh.unit, value: r2(lh.value) },
          letterSpacing: { unit: ls.unit, value: r2(ls.value) },
          family: s.fontName.family,
          bound: { fontSize: !!bv.fontSize, lineHeight: !!bv.lineHeight, letterSpacing: !!bv.letterSpacing, fontFamily: !!bv.fontFamily }
        }
      });
    }
    for (const s of await figma.getLocalEffectStylesAsync()) {
      byId.set(s.id, s);
      const sb = (_e = (_d = s.boundVariables) == null ? void 0 : _d.effects) != null ? _e : [];
      const sh = s.effects.find((e) => (e.type === "DROP_SHADOW" || e.type === "INNER_SHADOW") && e.visible !== false);
      styles.push(__spreadValues({ id: s.id, name: s.name, kind: "effect", paints: s.effects.map((e, i) => effectIn(e, sb[i])) }, sh ? { swatch: cssColor(rgbToHex(sh.color), r2(sh.color.a)) } : {}));
    }
    return { styles, byId };
  }
  async function readVars() {
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const list = await figma.variables.getLocalVariablesAsync();
    const tiers = collectionTiers(cols, list);
    const owned = ownedCollections(cols);
    const modeOf = new Map(cols.map((c) => [c.id, c.defaultModeId]));
    const byId = new Map(list.map((v) => [v.id, v]));
    const keyOf2 = (v) => {
      var _a;
      let cur = v;
      for (let i = 0; i < 12 && cur; i++) {
        const val = cur.valuesByMode[(_a = modeOf.get(cur.variableCollectionId)) != null ? _a : ""];
        if (isAlias3(val)) {
          cur = byId.get(val.id);
          continue;
        }
        if (val && typeof val === "object" && "r" in val) return colorKey(rgbToHex(val), val.a);
        if (typeof val === "number") return valueKeyOf("num", val);
        if (typeof val === "string") return val;
        return null;
      }
      return null;
    };
    const vars = list.map((v) => {
      var _a, _b, _c, _d, _e;
      return {
        id: v.id,
        name: v.name,
        type: v.resolvedType,
        tier: (_a = tiers.get(v.variableCollectionId)) != null ? _a : 0,
        pluginGlobal: ((_b = owned.global) == null ? void 0 : _b.id) === v.variableCollectionId,
        pluginSemantic: ((_c = owned.semantic) == null ? void 0 : _c.id) === v.variableCollectionId,
        raw: !isAlias3(v.valuesByMode[(_d = modeOf.get(v.variableCollectionId)) != null ? _d : ""]),
        key: keyOf2(v),
        scopes: [...(_e = scopesOf(v)) != null ? _e : []]
      };
    });
    return { vars, cols, byId };
  }
  async function readStvPlan() {
    const { styles } = await readStyles();
    const { vars } = await readVars();
    const p = planStv(styles, vars);
    return { groups: p.groups, skipped: p.skipped };
  }
  var yieldTick = () => new Promise((r) => setTimeout(r, 0));
  var BATCH = 50;
  async function runStv(sent) {
    var _a, _b, _c;
    const res = { connected: 0, created: 0, reused: 0, skipped: [], failed: [], changed: false };
    const { styles, byId: styleById } = await readStyles();
    const now = new Map(styles.map((s) => [s.id, s]));
    const only = /* @__PURE__ */ new Set();
    for (const x of sent) {
      const s = now.get(x.id);
      if (!s || stvSig(s) !== x.sig) res.skipped.push({ name: (_a = s == null ? void 0 : s.name) != null ? _a : "", why: "changed" });
      else only.add(x.id);
    }
    const { vars, cols, byId: varById } = await readVars();
    const plan = planStv(styles, vars, only);
    for (const g of plan.groups) for (const r of g.rows) if (r.why && r.why !== "connected") res.skipped.push({ name: r.name, why: r.why });
    const made = /* @__PURE__ */ new Map();
    let gCol;
    let k = 0;
    for (const g of plan.globals) {
      if (g.reuseId) {
        const v2 = varById.get(g.reuseId);
        if (!v2) continue;
        if ((_b = g.addScopes) == null ? void 0 : _b.length) {
          const cur = (_c = scopesOf(v2)) != null ? _c : ["ALL_SCOPES"];
          const next = mergeScopes(cur, g.addScopes, v2.resolvedType);
          if (next.join() !== cur.join()) {
            setScopes(v2, next);
            res.changed = true;
          }
        }
        made.set(g.ref, v2);
        res.reused++;
        continue;
      }
      gCol != null ? gCol : gCol = ensureOwnedCollection(cols, "global");
      const v = figma.variables.createVariable(g.name, gCol, g.type);
      const value = typeof g.value === "object" ? __spreadProps(__spreadValues({}, hexToRgb2(g.value.hex)), { a: g.value.alpha }) : g.value;
      for (const m of gCol.modes) v.setValueForMode(m.modeId, value);
      v.hiddenFromPublishing = true;
      setScopes(v, g.scopes);
      made.set(g.ref, v);
      res.created++;
      res.changed = true;
      if (++k % BATCH === 0) await yieldTick();
    }
    let sCol;
    for (const s of plan.semantics) {
      if (s.reuseId) {
        const v2 = varById.get(s.reuseId);
        if (v2) {
          made.set(s.ref, v2);
          res.reused++;
        }
        continue;
      }
      const target = made.get(s.target);
      if (!target) continue;
      sCol != null ? sCol : sCol = ensureOwnedCollection(cols, "semantic");
      const v = figma.variables.createVariable(s.name, sCol, s.type);
      for (const m of sCol.modes) v.setValueForMode(m.modeId, figma.variables.createVariableAlias(target));
      setScopes(v, s.scopes);
      made.set(s.ref, v);
      res.created++;
      res.changed = true;
      if (++k % BATCH === 0) await yieldTick();
    }
    let n = 0;
    for (const b of plan.binds) {
      const st = styleById.get(b.styleId);
      try {
        if (!st) throw new Error("style not found");
        const vOf = (ref) => {
          const v = made.get(ref);
          if (!v) throw new Error("variable not found");
          return v;
        };
        if (b.kind === "color") {
          const ps = st;
          const paints3 = ps.paints.slice();
          for (const it of b.items) paints3[it.index] = figma.variables.setBoundVariableForPaint(paints3[it.index], "color", vOf(it.ref));
          ps.paints = paints3;
        } else if (b.kind === "effect") {
          const es = st;
          const effects = es.effects.slice();
          for (const it of b.items) effects[it.index] = figma.variables.setBoundVariableForEffect(effects[it.index], "color", vOf(it.ref));
          es.effects = effects;
        } else {
          const ts = st;
          await figma.loadFontAsync(ts.fontName);
          for (const it of b.items) ts.setBoundVariable(it.field, vOf(it.ref));
        }
        res.connected++;
        res.changed = true;
      } catch (e) {
        res.failed.push({ name: b.name, message: e instanceof Error ? e.message : String(e) });
      }
      if (++n % BATCH === 0) await yieldTick();
    }
    return res;
  }
  function hexToRgb2(hex) {
    const n = parseInt(hex.replace("#", ""), 16);
    return { r: (n >> 16 & 255) / 255, g: (n >> 8 & 255) / 255, b: (n & 255) / 255 };
  }

  // src/lib/importers.ts
  var IMPORT_MAX_BYTES = 2 * 1024 * 1024;
  function fontFieldOfPath(name) {
    var _a;
    const words = name.split("/").flatMap((seg) => seg.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_-]+/)).map((w) => w.toLowerCase()).filter(Boolean);
    const one = { fontsize: "fontSize", fontsizes: "fontSize", lineheight: "lineHeight", lineheights: "lineHeight", letterspacing: "letterSpacing", fontweight: "fontWeight", fontweights: "fontWeight", fontfamily: "fontFamily", fontfamilies: "fontFamily" };
    for (let i = 0; i < words.length; i++) {
      const a = words[i];
      const b = (_a = words[i + 1]) != null ? _a : "";
      if (one[a]) return one[a];
      if (a === "font" && /^sizes?$/.test(b)) return "fontSize";
      if (a === "font" && /^weights?$/.test(b)) return "fontWeight";
      if (a === "font" && /^(family|families)$/.test(b)) return "fontFamily";
      if (a === "line" && /^heights?$/.test(b)) return "lineHeight";
      if (a === "letter" && /^spacings?$/.test(b)) return "letterSpacing";
    }
    return null;
  }
  function importValueKey(v) {
    switch (v.t) {
      case "color": {
        const b8 = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255);
        return `c:${b8(v.r)},${b8(v.g)},${b8(v.b)},${b8(v.a)}`;
      }
      case "num":
        return `n:${Number(v.n.toFixed(4))}`;
      case "str":
        return `s:${v.s}`;
      case "bool":
        return `b:${v.b}`;
      case "alias":
        return `a:${v.target}`;
    }
  }
  var capMode = (key) => key ? key[0].toUpperCase() + key.slice(1) : key;
  var tierCol = (t2) => t2 === "global" ? "pluginGlobal" : "pluginSemantic";
  function sameValue(row, now, nowType) {
    if (!row.value || !now) return false;
    if (row.weight && nowType === "STRING" && now.t === "str") {
      const ws = readWeightStyle(now.s);
      return !!ws && ws.weight === row.weight.w && ws.italic === row.weight.italic;
    }
    return importValueKey(row.value) === importValueKey(now);
  }
  var KIND_WORD = { COLOR: "color", FLOAT: "number", STRING: "string", BOOLEAN: "boolean" };
  function classifyImport(parsed, existing, cols) {
    var _a, _b, _c;
    const rows = [];
    const byColName = /* @__PURE__ */ new Map();
    for (const v of existing) if (v.collection !== "other" && !byColName.has(`${v.collection}|${v.name}`)) byColName.set(`${v.collection}|${v.name}`, v);
    const findExisting = (name) => {
      var _a2, _b2;
      return (_b2 = (_a2 = byColName.get(`pluginGlobal|${name}`)) != null ? _a2 : byColName.get(`pluginSemantic|${name}`)) != null ? _b2 : existing.find((v) => v.collection === "other" && v.name === name);
    };
    const fileBase = /* @__PURE__ */ new Map();
    for (const it of parsed.items) if (!it.mode && !it.bad && !it.fieldAlias && !fileBase.has(it.name)) fileBase.set(it.name, it);
    const resolveKind = (name, seen) => {
      var _a2, _b2;
      if (seen.has(name)) return "loop";
      const f = fileBase.get(name);
      if (f) {
        if (((_a2 = f.value) == null ? void 0 : _a2.t) === "alias") {
          seen.add(name);
          return resolveKind(f.value.target, seen);
        }
        return (_b2 = f.kind) != null ? _b2 : "missing";
      }
      const e = findExisting(name);
      return e ? e.type : "missing";
    };
    const aliasCheck = (it) => {
      var _a2, _b2;
      if (((_a2 = it.value) == null ? void 0 : _a2.t) !== "alias") return { kind: (_b2 = it.kind) != null ? _b2 : void 0 };
      const target = it.value.target;
      const k = resolveKind(target, /* @__PURE__ */ new Set([it.name]));
      if (k === "loop" || k === "missing") return { reason: { key: "import.rsAlias", vars: { target } } };
      if (it.declared && it.declared !== k) return { reason: { key: "import.rsAliasType", vars: { target } } };
      return { kind: k };
    };
    const modeName = (tier, key) => {
      var _a2, _b2, _c2;
      return (_c2 = (_b2 = (_a2 = cols[tier]) == null ? void 0 : _a2.modes.find((m) => exportModeKey(m.name) === key)) == null ? void 0 : _b2.name) != null ? _c2 : capMode(key);
    };
    const modeKeyOf = (tier, key) => {
      var _a2, _b2;
      return (_b2 = (_a2 = cols[tier]) == null ? void 0 : _a2.modes.find((m) => exportModeKey(m.name) === key)) == null ? void 0 : _b2.key;
    };
    const idByName = /* @__PURE__ */ new Map();
    for (const it of parsed.items) if (!it.mode && !it.bad && !it.fieldAlias && !idByName.has(it.name)) idByName.set(it.name, it.id);
    for (const it of parsed.items) {
      const base = __spreadValues(__spreadValues(__spreadValues(__spreadValues({ id: it.id, group: "bad", name: it.name, tier: it.tier, mode: it.mode, modeName: it.mode ? modeName(it.tier, it.mode) : null, kind: it.kind }, it.value ? { value: it.value } : {}), it.field ? { field: it.field } : {}), it.weight ? { weight: it.weight } : {}), it.description ? { description: it.description } : {});
      if (it.fieldAlias) {
        const target = it.value.target;
        if (!fileBase.has(target) && !findExisting(target)) rows.push(__spreadProps(__spreadValues({}, base), { kind: null, reason: { key: "import.rsAlias", vars: { target } } }));
        continue;
      }
      if (it.bad) {
        rows.push(__spreadProps(__spreadValues({}, base), { reason: it.bad }));
        continue;
      }
      const ac = aliasCheck(it);
      if (ac.reason) {
        rows.push(__spreadProps(__spreadValues({}, base), { reason: ac.reason }));
        continue;
      }
      const kind = (_a = ac.kind) != null ? _a : null;
      if (((_b = it.value) == null ? void 0 : _b.t) === "alias") {
        const tgt = findExisting(it.value.target);
        const t2 = fileBase.get(it.value.target);
        if (!tgt && t2) {
          base.dep = idByName.get(it.value.target);
          base.depName = it.value.target;
        }
      }
      base.kind = kind;
      const now = byColName.get(`${tierCol(it.tier)}|${it.name}`);
      if (!now) {
        rows.push(__spreadProps(__spreadValues({}, base), { group: "new" }));
        continue;
      }
      const kindsMatch = now.type === kind || !!it.weight && now.type === "STRING";
      if (!kindsMatch) {
        rows.push(__spreadProps(__spreadValues({}, base), { reason: { key: "import.rsKind", vars: { file: kind ? KIND_WORD[kind] : "?", now: KIND_WORD[now.type] } } }));
        continue;
      }
      const mk = it.mode ? modeKeyOf(it.tier, it.mode) : (_c = cols[it.tier]) == null ? void 0 : _c.defaultKey;
      const nowVal = mk ? now.modes[mk] : void 0;
      if (it.mode && !nowVal) {
        rows.push(__spreadProps(__spreadValues({}, base), { group: "new", varId: now.id }));
        continue;
      }
      if (sameValue(it, nowVal, now.type)) rows.push(__spreadProps(__spreadValues({}, base), { group: "same", varId: now.id, old: nowVal }));
      else rows.push(__spreadValues(__spreadProps(__spreadValues({}, base), { group: "diff", varId: now.id }), nowVal ? { old: nowVal } : {}));
    }
    const fieldOfItem = (it) => {
      var _a2, _b2;
      return (_b2 = (_a2 = it.field) != null ? _a2 : fontFieldOfPath(it.name)) != null ? _b2 : textFieldOf(it.name, []);
    };
    const fileValueLeaves = parsed.items.filter((it) => !it.mode && !it.bad && it.tier === "global" && it.value && it.value.t !== "alias" && !it.fieldAlias);
    const sameSeen = /* @__PURE__ */ new Set();
    for (const f of parsed.fields) {
      const fv = __spreadValues({ value: f.value }, f.weight ? { weight: f.weight } : {});
      if (fileValueLeaves.some((it) => fieldOfItem(it) === f.field && it.value && importValueKey(it.value) === importValueKey(f.value))) continue;
      const cands = existing.filter((v) => v.collection === "pluginGlobal" && v.value && v.value.t !== "alias" && textFieldOf(v.name, v.scopes) === f.field && sameValue(fv, v.value, v.type)).sort((a, b) => compareNameNum(a.name, b.name));
      const pushSame = (v) => {
        if (sameSeen.has(v.id)) return;
        sameSeen.add(v.id);
        rows.push({ id: `f:${v.name}`, group: "same", name: v.name, tier: "global", mode: null, modeName: null, kind: v.type, value: v.value, old: v.value, from: f.style, field: f.field, varId: v.id });
      };
      if (cands.length) {
        pushSame(cands[0]);
        continue;
      }
      const kind = f.field === "fontFamily" ? "STRING" : "FLOAT";
      const sameFile = fileBase.get(f.name);
      if (sameFile && sameFile.tier === "global") {
        if (sameFile.value && importValueKey(sameFile.value) === importValueKey(f.value)) continue;
        rows.push({ id: `f:${f.name}`, group: "bad", name: f.name, tier: "global", mode: null, modeName: null, kind, value: f.value, from: f.style, reason: { key: "import.rsTaken", vars: { name: f.name } } });
        continue;
      }
      const nowG = byColName.get(`pluginGlobal|${f.name}`);
      if (nowG) {
        if (sameValue(fv, nowG.value, nowG.type)) pushSame(nowG);
        else rows.push({ id: `f:${f.name}`, group: "bad", name: f.name, tier: "global", mode: null, modeName: null, kind, value: f.value, from: f.style, reason: { key: "import.rsTaken", vars: { name: f.name } } });
        continue;
      }
      rows.push(__spreadValues({ id: `f:${f.name}`, group: "new", name: f.name, tier: "global", mode: null, modeName: null, kind, value: f.value, from: f.style, field: f.field }, f.weight ? { weight: f.weight } : {}));
    }
    const order = { new: 0, diff: 1, same: 2, bad: 3 };
    return rows.map((r, i) => ({ r, i })).sort((a, b) => order[a.r.group] - order[b.r.group] || a.i - b.i).map((x) => x.r);
  }

  // src/lib/importIo.ts
  var isAlias4 = (x) => !!x && typeof x === "object" && x.type === "VARIABLE_ALIAS";
  function toImportValue(v, byId) {
    if (v == null) return void 0;
    if (isAlias4(v)) {
      const t2 = byId.get(v.id);
      return t2 ? { t: "alias", target: t2.name } : void 0;
    }
    if (typeof v === "number") return { t: "num", n: v };
    if (typeof v === "string") return { t: "str", s: v };
    if (typeof v === "boolean") return { t: "bool", b: v };
    if (typeof v === "object" && "r" in v) {
      const c = v;
      return { t: "color", r: c.r, g: c.g, b: c.b, a: "a" in c && typeof c.a === "number" ? c.a : 1 };
    }
    return void 0;
  }
  async function readExisting() {
    const all = await figma.variables.getLocalVariableCollectionsAsync();
    const list = await figma.variables.getLocalVariablesAsync();
    const owned = ownedCollections(all);
    const byId = new Map(list.map((v) => [v.id, v]));
    const colById = new Map(all.map((c) => [c.id, c]));
    const existing = list.map((v) => {
      var _a, _b, _c;
      const col = colById.get(v.variableCollectionId);
      const modes = {};
      for (const [mid, val] of Object.entries(v.valuesByMode)) {
        const x = toImportValue(val, byId);
        if (x) modes[mid] = x;
      }
      return __spreadProps(__spreadValues({
        id: v.id,
        name: v.name,
        collection: ((_a = owned.global) == null ? void 0 : _a.id) === v.variableCollectionId ? "pluginGlobal" : ((_b = owned.semantic) == null ? void 0 : _b.id) === v.variableCollectionId ? "pluginSemantic" : "other",
        type: v.resolvedType,
        scopes: [...(_c = scopesOf(v)) != null ? _c : []]
      }, col && modes[col.defaultModeId] ? { value: modes[col.defaultModeId] } : {}), {
        modes
      });
    });
    const colInfo = (c) => c ? { modes: c.modes.map((m) => ({ key: m.modeId, name: m.name })), defaultKey: c.defaultModeId } : null;
    return { existing, cols: { global: colInfo(owned.global), semantic: colInfo(owned.semantic) }, all, byId };
  }
  async function previewImport(parsed) {
    const r = await readExisting();
    return classifyImport(parsed, r.existing, r.cols);
  }
  var FIELD_SCOPE2 = { fontSize: "FONT_SIZE", fontWeight: "FONT_WEIGHT", fontFamily: "FONT_FAMILY", lineHeight: "LINE_HEIGHT", letterSpacing: "LETTER_SPACING" };
  var yieldTick2 = () => new Promise((r) => setTimeout(r, 0));
  var capMode2 = (key) => key ? key[0].toUpperCase() + key.slice(1) : key;
  async function applyImport(parsed, on, o) {
    var _a, _b, _c, _d, _e, _f, _g;
    const read = await readExisting();
    const rows = classifyImport(parsed, read.existing, read.cols);
    const byRowId = new Map(rows.map((r) => [r.id, r]));
    const res = { created: 0, updated: 0, skipped: 0, failed: [], canceled: 0, changed: false };
    const todo = [];
    const onIds = new Set(on.map((x) => x.id));
    for (const x of on) {
      const r = byRowId.get(x.id);
      if (!r || r.group === "same") {
        res.skipped++;
        continue;
      }
      if (r.group === "bad") {
        res.failed.push({ name: r.name, reason: (_a = r.reason) != null ? _a : { key: "import.failChanged" } });
        continue;
      }
      if (x.group === "new" && r.group === "diff") {
        res.failed.push({ name: r.name, reason: { key: "import.failChanged" } });
        continue;
      }
      if (r.group === "diff" && !o.paid) {
        res.failed.push({ name: r.name, reason: { key: "import.failPro" } });
        continue;
      }
      todo.push(r);
    }
    res.skipped += rows.filter((r) => !onIds.has(r.id)).length;
    const rank = (r) => r.mode ? 2 : r.tier === "global" ? 0 : 1;
    todo.sort((a, b) => rank(a) - rank(b));
    {
      const baseByName = new Map(todo.filter((r) => !r.mode).map((r) => [r.name, r]));
      const ordered = [];
      const seen = /* @__PURE__ */ new Set();
      const visit = (r, depth) => {
        var _a2;
        if (seen.has(r) || depth > 50) return;
        seen.add(r);
        const tg = ((_a2 = r.value) == null ? void 0 : _a2.t) === "alias" ? baseByName.get(r.value.target) : void 0;
        if (tg && !r.mode && rank(tg) === rank(r)) visit(tg, depth + 1);
        ordered.push(r);
      };
      for (const r of todo) visit(r, 0);
      todo.splice(0, todo.length, ...ordered);
    }
    const made = /* @__PURE__ */ new Map();
    const varById = read.byId;
    const findVar = (name) => {
      var _a2, _b2;
      const m = made.get(name);
      if (m) return m;
      const pick = (c) => read.existing.find((v) => v.collection === c && v.name === name);
      const e = (_b2 = (_a2 = pick("pluginGlobal")) != null ? _a2 : pick("pluginSemantic")) != null ? _b2 : pick("other");
      return e ? varById.get(e.id) : void 0;
    };
    const colFor = {};
    const getCol = (tier) => {
      var _a2;
      return (_a2 = colFor[tier]) != null ? _a2 : colFor[tier] = ensureOwnedCollection(read.all, tier);
    };
    const badModes = /* @__PURE__ */ new Set();
    const toValue = (r, existingType) => {
      const v = r.value;
      if (!v) return null;
      if (v.t === "alias") {
        const t2 = findVar(v.target);
        return t2 ? figma.variables.createVariableAlias(t2) : null;
      }
      if (v.t === "color") return { r: v.r, g: v.g, b: v.b, a: v.a };
      if (v.t === "num") return existingType === "STRING" && r.weight ? fontStyleForWeight(r.weight.w, r.weight.italic) : v.n;
      if (v.t === "str") return v.s;
      return v.b;
    };
    const modeIdFor = (col, key) => {
      const found = col.modes.find((m) => exportModeKey(m.name) === key);
      if (found) return found.modeId;
      if (badModes.has(`${col.id}|${key}`)) return null;
      try {
        res.changed = true;
        return col.addMode(capMode2(key));
      } catch (e) {
        badModes.add(`${col.id}|${key}`);
        return null;
      }
    };
    let done = 0;
    for (const r of todo) {
      if (o.cancelled()) {
        res.canceled = todo.length - done;
        break;
      }
      try {
        const col = getCol(r.tier);
        const exVar = r.varId ? varById.get(r.varId) : r.mode ? findVar(r.name) : void 0;
        const value = toValue(r, exVar == null ? void 0 : exVar.resolvedType);
        if (value == null) {
          res.failed.push({ name: r.name, reason: { key: "import.rsAlias", vars: { target: ((_b = r.value) == null ? void 0 : _b.t) === "alias" ? r.value.target : "" } } });
          continue;
        }
        if (r.mode) {
          const target = exVar != null ? exVar : made.get(r.name);
          if (!target) {
            res.failed.push({ name: `${r.name} \xB7 ${(_c = r.modeName) != null ? _c : r.mode}`, reason: { key: "import.rsNoBase" } });
            continue;
          }
          const mid = modeIdFor(col, r.mode);
          if (!mid) {
            res.failed.push({ name: `${r.name} \xB7 ${(_d = r.modeName) != null ? _d : r.mode}`, reason: { key: "import.failMode", vars: { mode: capMode2(r.mode) } } });
            continue;
          }
          target.setValueForMode(mid, value);
          if (r.group === "diff") res.updated++;
          else res.created++;
        } else if (r.group === "diff" && exVar) {
          exVar.setValueForMode(col.defaultModeId, value);
          if (r.description != null) exVar.description = r.description;
          res.updated++;
        } else {
          const kind = (_e = r.kind) != null ? _e : "STRING";
          const v = figma.variables.createVariable(r.name, col, kind);
          for (const m of col.modes) v.setValueForMode(m.modeId, value);
          const scopes = r.field && kind === (r.field === "fontFamily" ? "STRING" : "FLOAT") ? [FIELD_SCOPE2[r.field]] : scopesForNew(r.name, kind);
          if (scopes) setScopes(v, scopes);
          if (r.description) v.description = r.description;
          const pd2 = v;
          (_f = pd2.setPluginData) == null ? void 0 : _f.call(pd2, MANUAL_KEY, "1");
          if (r.tier === "semantic") (_g = pd2.setPluginData) == null ? void 0 : _g.call(pd2, IMPORTED_KEY, "1");
          made.set(r.name, v);
          res.created++;
        }
        res.changed = true;
      } catch (e) {
        res.failed.push({ name: r.name, reason: { key: "import.failError", vars: { message: e instanceof Error ? e.message : String(e) } } });
      } finally {
        done++;
        if (done % 20 === 0 || done === todo.length) {
          o.onProgress(done, todo.length);
          await yieldTick2();
        }
      }
    }
    return res;
  }

  // src/component/arrange.ts
  var AV_LIMIT = 400;
  var AV_PAD = 24;
  var AV_GAP = 24;
  var AV_GROUP_GAP = 48;
  var AV_HEAD_H = 16;
  var AV_HEAD_GAP = 8;
  var AV_LEFT_GAP = 12;
  var AV_KEY_SET = "av:set";
  var AV_KEY_LABELS = "av:labels";
  var AV_KEY_UNDO = "av:undo";
  function avGroupProps(props, cols, rows) {
    return props.filter((p) => p.name !== cols && p.name !== rows);
  }
  function avOrderValues(p, defaultCombo) {
    const d = defaultCombo == null ? void 0 : defaultCombo[p.name];
    return d != null && p.values.includes(d) ? [d, ...p.values.filter((v) => v !== d)] : [...p.values];
  }
  var comboKey = (props, c) => props.map((p) => {
    var _a;
    return (_a = c[p.name]) != null ? _a : "";
  }).join("\0");
  function avSetOk(props, variants) {
    if (!props.length) return false;
    const seen = /* @__PURE__ */ new Set();
    for (const v of variants) {
      if (!v.combo) return false;
      for (const p of props) if (!p.values.includes(v.combo[p.name])) return false;
      const k = comboKey(props, v.combo);
      if (seen.has(k)) return false;
      seen.add(k);
    }
    return true;
  }
  function avCounts(info, cols, rows) {
    const n = (name) => {
      var _a, _b;
      return name == null ? 1 : (_b = (_a = info.props.find((p) => p.name === name)) == null ? void 0 : _a.values.length) != null ? _b : 1;
    };
    const g = avGroupProps(info.props, cols, rows).reduce((a, p) => a * p.values.length, 1);
    const cells = n(cols) * n(rows) * g;
    return { cells, empty: Math.max(0, cells - info.variants.length) };
  }
  function arrangePlan(info, cols, rows) {
    var _a, _b;
    const def = (_a = info.variants.find((v) => v.id === info.defaultId)) == null ? void 0 : _a.combo;
    const colP = info.props.find((p) => p.name === cols);
    const rowP = rows == null ? null : (_b = info.props.find((p) => p.name === rows)) != null ? _b : null;
    const gProps = avGroupProps(info.props, cols, rows);
    const colVals = colP ? avOrderValues(colP, def) : [""];
    const rowVals = rowP ? avOrderValues(rowP, def) : [null];
    let groups = [{}];
    for (const p of gProps) {
      const vals = avOrderValues(p, def);
      groups = groups.flatMap((g) => vals.map((v) => __spreadProps(__spreadValues({}, g), { [p.name]: v })));
    }
    const byKey = /* @__PURE__ */ new Map();
    for (const v of info.variants) byKey.set(comboKey(info.props, v.combo), v);
    const at = (g, r, c) => {
      const combo = __spreadProps(__spreadValues({}, g), { [cols]: c });
      if (rowP && r != null) combo[rowP.name] = r;
      return byKey.get(comboKey(info.props, combo));
    };
    const maxH = info.variants.reduce((m, v) => Math.max(m, v.h), 0);
    const colW = colVals.map((c) => {
      let w = 0;
      for (const g of groups) for (const r of rowVals) {
        const v = at(g, r, c);
        if (v) w = Math.max(w, v.w);
      }
      return w;
    });
    const colX = [];
    let x = AV_PAD;
    colVals.forEach((_, i) => {
      colX.push(x);
      x += colW[i] + (i < colVals.length - 1 ? AV_GAP : 0);
    });
    const pos = {};
    const rowLabels = [];
    const groupHeads = [];
    let y = AV_PAD;
    groups.forEach((g, gi) => {
      if (gi > 0) y += AV_GROUP_GAP;
      const gMax = rowVals.reduce((m, r) => colVals.reduce((mm, c) => {
        var _a2, _b2;
        return Math.max(mm, (_b2 = (_a2 = at(g, r, c)) == null ? void 0 : _a2.h) != null ? _b2 : 0);
      }, m), 0) || maxH;
      if (gProps.length) groupHeads.push({ text: gProps.map((p) => `${p.name}: ${g[p.name]}`).join(" \xB7 "), y: y - AV_HEAD_H });
      rowVals.forEach((r, ri) => {
        if (ri > 0) y += AV_GAP;
        const rh = colVals.reduce((m, c) => {
          var _a2, _b2;
          return Math.max(m, (_b2 = (_a2 = at(g, r, c)) == null ? void 0 : _a2.h) != null ? _b2 : 0);
        }, 0) || gMax;
        colVals.forEach((c, ci) => {
          const v = at(g, r, c);
          if (v) pos[v.id] = [colX[ci], y];
        });
        if (r != null) rowLabels.push({ text: r, y, h: rh });
        y += rh;
      });
    });
    const { cells, empty } = avCounts(info, cols, rows);
    return {
      pos,
      w: x + AV_PAD,
      h: y + AV_PAD,
      cells,
      empty,
      colHeads: colP ? colVals.map((c, i) => ({ text: c, x: colX[i], w: colW[i], y: -(AV_HEAD_GAP + AV_HEAD_H) })) : [],
      rowLabels,
      groupHeads
    };
  }
  function avParseUndo(raw) {
    if (!raw) return null;
    try {
      const r = JSON.parse(raw);
      if (r && r.v === 1 && typeof r.w === "number" && typeof r.h === "number" && r.pos && typeof r.pos === "object") return r;
    } catch (e) {
    }
    return null;
  }
  function avUndoUsable(rec, ids) {
    if (!rec) return false;
    const keys = Object.keys(rec.pos);
    if (keys.length !== ids.length) return false;
    const s = new Set(keys);
    return ids.every((id) => s.has(id));
  }
  function avSameIds(a, b) {
    if (a.length !== b.length) return false;
    const s = new Set(a);
    return b.every((id) => s.has(id));
  }

  // src/component/arrangeIo.ts
  var AvChanged = class extends Error {
    constructor() {
      super("changed");
    }
  };
  var alive = (n) => !!n && !n.removed;
  function pageOf2(n) {
    let p = n;
    while (p && p.type !== "PAGE") p = p.parent;
    return p != null ? p : null;
  }
  async function setOfNode(n) {
    var _a, _b;
    if (n.type === "COMPONENT_SET") return n;
    if (n.type === "COMPONENT") return ((_a = n.parent) == null ? void 0 : _a.type) === "COMPONENT_SET" ? n.parent : "notSet";
    if (n.type === "INSTANCE") {
      const main = await n.getMainComponentAsync().catch(() => null);
      if (!main) return "notSet";
      if (main.remote) return "remote";
      return ((_b = main.parent) == null ? void 0 : _b.type) === "COMPONENT_SET" ? main.parent : "notSet";
    }
    return "notSet";
  }
  async function inspectSet(set) {
    var _a, _b;
    if (set.remote) return "remote";
    if (pageOf2(set) !== figma.currentPage) return "otherPage";
    if (set.layoutMode !== "NONE") return "autoLayout";
    if (set.children.length > AV_LIMIT) return "tooMany";
    let props;
    try {
      props = Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === "VARIANT").map(([name, d]) => {
        var _a2;
        return { name, values: [...(_a2 = d.variantOptions) != null ? _a2 : []] };
      });
    } catch (e) {
      return "setErrors";
    }
    const kids = set.children.filter((c) => c.type === "COMPONENT");
    if (kids.length !== set.children.length) return "setErrors";
    const combo = (c) => {
      try {
        return c.variantProperties;
      } catch (e) {
        return null;
      }
    };
    const raw = kids.map((c) => ({ id: c.id, combo: combo(c), w: c.width, h: c.height }));
    if (!avSetOk(props, raw)) return "setErrors";
    let defaultId = "";
    try {
      defaultId = (_b = (_a = set.defaultVariant) == null ? void 0 : _a.id) != null ? _b : "";
    } catch (e) {
      defaultId = "";
    }
    const variants = raw.map((v) => ({ id: v.id, combo: v.combo, w: Math.round(v.w), h: Math.round(v.h) }));
    const ids = variants.map((v) => v.id);
    const undo = avUndoUsable(avParseUndo(set.getPluginData(AV_KEY_UNDO)), ids);
    const info = { id: set.id, name: set.name, props, variants, defaultId, undo };
    const lf = await ourLabels(set);
    if (lf) info.labelsId = lf.id;
    return info;
  }
  async function peekArrange() {
    try {
      const sel = figma.currentPage.selection;
      if (!sel.length) return { reason: "none" };
      let target = null;
      for (const n of sel) {
        const s = await setOfNode(n);
        if (s === "remote" || s === "notSet") return { reason: sel.length > 1 ? "multi" : s };
        if (target && target.id !== s.id) return { reason: "multi" };
        target = s;
      }
      const r = await inspectSet(target);
      return typeof r === "string" ? { reason: r } : { set: r };
    } catch (e) {
      return { reason: "error" };
    }
  }
  async function liveSet(setId) {
    const n = await figma.getNodeByIdAsync(setId).catch(() => null);
    if (!alive(n) || n.type !== "COMPONENT_SET") throw new AvChanged();
    return n;
  }
  async function loadLabelFont() {
    for (const f of [{ family: "Inter", style: "Regular" }, { family: "Roboto", style: "Regular" }]) {
      try {
        await figma.loadFontAsync(f);
        return f;
      } catch (e) {
      }
    }
    return null;
  }
  var GRAY = { r: 138 / 255, g: 138 / 255, b: 138 / 255 };
  var DARK = { r: 85 / 255, g: 85 / 255, b: 85 / 255 };
  async function ourLabels(set) {
    const lid = set.getPluginData(AV_KEY_LABELS);
    if (!lid) return null;
    const lf = await figma.getNodeByIdAsync(lid).catch(() => null);
    return alive(lf) && lf.type === "FRAME" && lf.getPluginData(AV_KEY_SET) === set.id ? lf : null;
  }
  async function drawLabels(set, plan) {
    const parent = set.parent;
    if (!parent) return "skipParent";
    if ("layoutMode" in parent && parent.layoutMode !== "NONE") return "skipParent";
    const font = await loadLabelFont();
    if (!font) return "skipFont";
    let frame = await ourLabels(set);
    const out = frame ? "redrawn" : "made";
    if (!frame) {
      frame = figma.createFrame();
      frame.setPluginData(AV_KEY_SET, set.id);
      set.setPluginData(AV_KEY_LABELS, frame.id);
    }
    for (const c of [...frame.children]) c.remove();
    frame.name = `${set.name} \u2014 labels`;
    frame.fills = [];
    frame.strokes = [];
    frame.clipsContent = false;
    const mk = (text, color) => {
      const t2 = figma.createText();
      t2.fontName = font;
      t2.fontSize = 12;
      t2.characters = text;
      t2.fills = [{ type: "SOLID", color }];
      t2.textAutoResize = "WIDTH_AND_HEIGHT";
      frame.appendChild(t2);
      return t2;
    };
    const heads = plan.colHeads.map((c) => ({ c, t: mk(c.text, GRAY) }));
    const rows = plan.rowLabels.map((r) => ({ r, t: mk(r.text, GRAY) }));
    const groups = plan.groupHeads.map((g) => ({ g, t: mk(g.text, DARK) }));
    const leftW = Math.ceil(Math.max(0, ...rows.map((x) => x.t.width), ...groups.map((x) => x.t.width)));
    const top = plan.colHeads.length ? AV_HEAD_GAP + AV_HEAD_H : 0;
    const left = leftW ? leftW + AV_LEFT_GAP : 0;
    for (const { c, t: t2 } of heads) {
      t2.x = left + c.x + (c.w - t2.width) / 2;
      t2.y = 0;
    }
    for (const { r, t: t2 } of rows) {
      t2.x = leftW - t2.width;
      t2.y = top + r.y + (r.h - t2.height) / 2;
    }
    for (const { g, t: t2 } of groups) {
      t2.x = leftW - t2.width;
      t2.y = top + g.y;
    }
    const idx = parent.children.indexOf(set);
    parent.insertChild(Math.max(0, idx), frame);
    frame.x = set.x - left;
    frame.y = set.y - top;
    frame.resizeWithoutConstraints(Math.max(1, left + plan.w), Math.max(1, top + plan.h));
    return out;
  }
  async function runArrange(m) {
    const set = await liveSet(m.setId);
    const info = await inspectSet(set);
    if (typeof info === "string" || !avSameIds(info.variants.map((v) => v.id), m.sig)) throw new AvChanged();
    if (!info.props.some((p) => p.name === m.cols) || m.rows != null && !info.props.some((p) => p.name === m.rows)) throw new AvChanged();
    const plan = arrangePlan(info, m.cols, m.rows);
    const kids = set.children;
    const before = { v: 1, at: Date.now(), w: set.width, h: set.height, pos: Object.fromEntries(kids.map((c) => [c.id, [c.x, c.y]])) };
    const wrote = !info.undo;
    if (wrote) set.setPluginData(AV_KEY_UNDO, JSON.stringify(before));
    try {
      for (const c of kids) {
        const p = plan.pos[c.id];
        if (p) {
          c.x = p[0];
          c.y = p[1];
        }
      }
      set.resizeWithoutConstraints(Math.max(1, plan.w), Math.max(1, plan.h));
      let labels;
      if (m.labels) labels = await drawLabels(set, plan);
      else {
        const old = await ourLabels(set);
        if (old) {
          old.remove();
          set.setPluginData(AV_KEY_LABELS, "");
          labels = "removed";
        } else labels = "off";
      }
      return { n: kids.length, e: plan.empty, labels };
    } catch (err) {
      try {
        for (const c of kids) {
          const p = before.pos[c.id];
          if (p && !c.removed) {
            c.x = p[0];
            c.y = p[1];
          }
        }
        set.resizeWithoutConstraints(Math.max(1, before.w), Math.max(1, before.h));
        if (wrote) set.setPluginData(AV_KEY_UNDO, "");
      } catch (e) {
      }
      throw err;
    }
  }
  async function runUndo(m) {
    const set = await liveSet(m.setId);
    const kids = set.children.filter((c) => c.type === "COMPONENT");
    const rec = avParseUndo(set.getPluginData(AV_KEY_UNDO));
    if (!rec || kids.length !== set.children.length || !avUndoUsable(rec, kids.map((c) => c.id))) throw new AvChanged();
    for (const c of kids) {
      const p = rec.pos[c.id];
      c.x = p[0];
      c.y = p[1];
    }
    set.resizeWithoutConstraints(Math.max(1, rec.w), Math.max(1, rec.h));
    const lf = await ourLabels(set);
    if (lf) lf.remove();
    set.setPluginData(AV_KEY_LABELS, "");
    set.setPluginData(AV_KEY_UNDO, "");
    return { n: kids.length };
  }

  // src/component/iconkey.ts
  var GEN_ICON_KEY = "dsl.cg.genIcon";
  var r22 = (v) => typeof v === "number" ? String(Math.round(v * 100) / 100) : "";
  function hash32(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(36);
  }
  var paintsKey = (v) => {
    if (!Array.isArray(v)) return "";
    return v.filter((p) => p && p.visible !== false).map((p) => {
      var _a, _b;
      const q = p;
      const c = q.color ? `${r22(q.color.r)},${r22(q.color.g)},${r22(q.color.b)}` : "";
      return `${(_a = q.type) != null ? _a : ""}:${c}:${r22((_b = q.opacity) != null ? _b : 1)}`;
    }).join("|");
  };
  var pathsKey = (v) => {
    if (!Array.isArray(v) || !v.length) return "";
    return hash32(v.map((p) => {
      var _a, _b;
      return `${(_a = p.windingRule) != null ? _a : ""}:${(_b = p.data) != null ? _b : ""}`;
    }).join(";"));
  };
  function iconKeyOf(icon) {
    const parts = [`${r22(icon.width)}x${r22(icon.height)}`];
    const walk3 = (n, depth) => {
      var _a, _b;
      for (const c of (_a = n.children) != null ? _a : []) {
        parts.push([depth, c.type, r22(c.x), r22(c.y), r22(c.width), r22(c.height), c.visible === false ? "h" : "", paintsKey(c.fills), paintsKey(c.strokes), r22(c.strokeWeight), pathsKey(c.vectorPaths), String((_b = c.booleanOperation) != null ? _b : ""), r22(c.pointCount)].join("/"));
        walk3(c, depth + 1);
      }
    };
    walk3(icon, 0);
    return parts.join("#");
  }
  function iconCompName(layerName) {
    const tail = layerName.slice(layerName.lastIndexOf(":") + 1).trim();
    const base = tail || layerName.trim();
    return base ? `Icon / ${base}` : "Icon";
  }

  // src/component/scan.ts
  var pathKey = (p) => p.join(".");
  var isUnder = (p, anc) => p.length > anc.length && anc.every((v, i) => p[i] === v);
  var samePath = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  function likeTree(nodes) {
    var _a;
    const map = /* @__PURE__ */ new Map();
    for (const n of nodes) {
      map.set(pathKey(n.path), {
        type: n.type,
        width: n.size.w,
        height: n.size.h,
        fills: ((_a = n.fills) != null ? _a : []).map((f) => ({ visible: f.visible, type: f.kind === "image" ? "IMAGE" : f.kind === "solid" ? "SOLID" : f.kind === "gradient" ? "GRADIENT_LINEAR" : "OTHER" })),
        children: []
      });
    }
    for (const n of nodes) {
      if (!n.path.length) continue;
      const parent = map.get(pathKey(n.path.slice(0, -1)));
      if (parent) parent.children.push(map.get(pathKey(n.path)));
    }
    return map;
  }
  function iconPaths(snap) {
    const like = likeTree(snap.nodes);
    const out = [];
    for (const n of snap.nodes) {
      if (!n.path.length || n.insideInstance || n.changed) continue;
      if (out.some((r) => isUnder(n.path, r))) continue;
      if ((n.type === "FRAME" || n.type === "GROUP") && isIconFrame(like.get(pathKey(n.path)))) out.push(n.path);
    }
    return out;
  }
  function fingerprints(snap) {
    var _a;
    const kids = /* @__PURE__ */ new Map();
    for (const n of snap.nodes) {
      if (!n.path.length) continue;
      const k = pathKey(n.path.slice(0, -1));
      ((_a = kids.get(k)) != null ? _a : kids.set(k, []).get(k)).push(n);
    }
    const icons = new Set(iconPaths(snap).map(pathKey));
    const memo = /* @__PURE__ */ new Map();
    const order = (k) => {
      var _a2;
      return ((_a2 = kids.get(k)) != null ? _a2 : []).slice().sort((a, b) => a.path[a.path.length - 1] - b.path[b.path.length - 1]);
    };
    const inner = (n) => icons.has(pathKey(n.path)) ? "ICON" : full(n);
    const full = (n) => {
      const k = pathKey(n.path);
      const hit = memo.get(k);
      if (hit !== void 0) return hit;
      const ch = order(k);
      const out = ch.length ? `${n.type}(${ch.map(inner).join(",")})` : n.type;
      memo.set(k, out);
      return out;
    };
    for (const n of snap.nodes) full(n);
    return memo;
  }
  function scanCandidates(snap) {
    var _a;
    const byKey = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
    const fps = fingerprints(snap);
    const icons = new Set(iconPaths(snap).map(pathKey));
    const anc = (n, pick) => {
      for (let i = 0; i <= n.path.length; i++) {
        const a = byKey.get(pathKey(n.path.slice(0, i)));
        if (a && pick(a)) return true;
      }
      return false;
    };
    const changedUnder = (n) => snap.nodes.some((x) => x.changed && (samePath(x.path, n.path) || isUnder(x.path, n.path)));
    const out = [];
    for (const n of snap.nodes) {
      if (!n.path.length || n.insideInstance || n.type !== "FRAME") continue;
      if (anc(n, (a) => !!a.applied)) continue;
      const reasons = [];
      if (n.insideComponent) reasons.push("insideComponent");
      if (changedUnder(n)) reasons.push("changed");
      out.push(__spreadProps(__spreadValues({
        path: n.path
      }, n.id ? { nodeId: n.id } : { dupRisk: true }), {
        name: n.name,
        icon: icons.has(pathKey(n.path)),
        hidden: anc(n, (a) => !a.visible),
        locked: anc(n, (a) => !!a.locked),
        children: [],
        fingerprint: (_a = fps.get(pathKey(n.path))) != null ? _a : n.type,
        status: reasons.length ? "held" : "done",
        reasons
      }));
    }
    for (const c of out) {
      let best;
      for (const p of out) if (isUnder(c.path, p.path) && (!best || p.path.length > best.path.length)) best = p;
      if (best) {
        c.parent = best.path;
        best.children.push(c.path);
      }
    }
    return out;
  }

  // src/component/model.ts
  var CG_LAYER_LIMIT = 2e3;

  // src/component/read.ts
  var CgReadError = class extends Error {
    constructor(code) {
      super(`cg.err.${code}`);
      this.code = code;
    }
  };
  function countLayers(root, limit = CG_LAYER_LIMIT) {
    var _a;
    let n = 0;
    const stack = [...(_a = root.children) != null ? _a : []];
    while (stack.length) {
      if (n === limit) return limit + 1;
      const c = stack.pop();
      n++;
      if (c.type !== "INSTANCE" && "children" in c) stack.push(...c.children);
    }
    return n;
  }
  function peekSelection() {
    try {
      const sel = figma.currentPage.selection;
      if (!sel.length) return { reason: "none" };
      if (sel.length > 1) return { reason: "multi" };
      const node = sel[0];
      if (node.type !== "FRAME") return { reason: "notFrame" };
      const layers = countLayers(node);
      if (layers > CG_LAYER_LIMIT) return { reason: "tooMany" };
      return { frame: { id: node.id, name: node.name, w: Math.round(node.width), h: Math.round(node.height), layers } };
    } catch (e) {
      return { reason: "error" };
    }
  }
  var MIXED = () => figma.mixed;
  var hex2 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0");
  function paintSummary(p) {
    var _a;
    const out = {
      kind: p.type === "SOLID" ? "solid" : p.type === "IMAGE" ? "image" : p.type.startsWith("GRADIENT") ? "gradient" : "other",
      visible: p.visible !== false
    };
    if (p.type === "SOLID") {
      out.hex = `#${hex2(p.color.r)}${hex2(p.color.g)}${hex2(p.color.b)}`;
      out.alpha = roundAlpha(p.opacity);
    }
    const bv = (_a = p.boundVariables) == null ? void 0 : _a.color;
    if (bv == null ? void 0 : bv.id) out.boundVar = bv.id;
    return out;
  }
  function paints2(v) {
    if (!Array.isArray(v)) return void 0;
    return v.map(paintSummary);
  }
  function boundOf(node) {
    const out = {};
    const bv = node.boundVariables;
    if (!bv) return out;
    for (const [field, val] of Object.entries(bv)) {
      const first = Array.isArray(val) ? val.find((a) => a && a.id) : val;
      const id = first == null ? void 0 : first.id;
      if (typeof id === "string") out[field] = id;
    }
    return out;
  }
  async function snapNode(node, path, insideComponent) {
    var _a;
    const n = node;
    const s = {
      path,
      id: node.id,
      name: node.name,
      type: node.type,
      visible: node.visible !== false,
      size: { w: "width" in node ? Math.round(node.width) : 0, h: "height" in node ? Math.round(node.height) : 0 },
      bound: boundOf(node),
      insideInstance: false
    };
    if ("width" in node) s.exact = { w: round2(node.width), h: round2(node.height) };
    if ("layoutSizingHorizontal" in node) {
      const l = node;
      s.sizing = { h: String(l.layoutSizingHorizontal), v: String(l.layoutSizingVertical) };
    }
    if ("locked" in node && node.locked) s.locked = true;
    if (insideComponent) s.insideComponent = true;
    if ("layoutMode" in node && node.layoutMode && node.layoutMode !== "NONE") {
      const f = node;
      s.autoLayout = __spreadProps(__spreadValues({
        mode: f.layoutMode,
        padding: [f.paddingTop, f.paddingRight, f.paddingBottom, f.paddingLeft],
        gap: f.itemSpacing
      }, typeof f.counterAxisSpacing === "number" ? { counterGap: f.counterAxisSpacing } : {}), {
        align: `${f.primaryAxisAlignItems}/${f.counterAxisAlignItems}`,
        sizing: { h: String(f.layoutSizingHorizontal), v: String(f.layoutSizingVertical) }
      });
    }
    if ("topLeftRadius" in node) {
      const r = n.cornerRadius;
      if (r === MIXED()) s.radius = [Number(n.topLeftRadius) || 0, Number(n.topRightRadius) || 0, Number(n.bottomRightRadius) || 0, Number(n.bottomLeftRadius) || 0];
      else if (typeof r === "number" && r) s.radius = r;
    }
    const fills = "fills" in node ? paints2(n.fills) : void 0;
    if (fills) s.fills = fills;
    const strokes = "strokes" in node ? paints2(n.strokes) : void 0;
    if (strokes == null ? void 0 : strokes.length) s.strokes = strokes;
    if (typeof n.strokeWeight === "number" && (strokes == null ? void 0 : strokes.length)) s.strokeWeight = n.strokeWeight;
    if (node.type === "TEXT") {
      const t2 = node;
      const mixed = [t2.fontSize, t2.fontName, t2.textStyleId, t2.lineHeight, t2.letterSpacing, t2.fills].some((v) => v === MIXED());
      s.text = { characters: t2.characters, mixed };
      if (typeof t2.textStyleId === "string" && t2.textStyleId) s.text.styleId = t2.textStyleId;
      if (typeof t2.fontSize === "number") s.text.fontSize = t2.fontSize;
    }
    if (node.type === "INSTANCE") {
      s.instance = { remote: false, inSet: false };
      try {
        const main = await node.getMainComponentAsync();
        if (main) {
          const inSet = ((_a = main.parent) == null ? void 0 : _a.type) === "COMPONENT_SET";
          s.instance = __spreadValues({ mainKey: main.key, mainName: inSet ? main.parent.name : main.name, mainId: main.id, remote: main.remote, inSet }, inSet ? { variantName: main.name } : {});
        }
      } catch (e) {
      }
    }
    return s;
  }
  async function readFrameSnapshot(nodeId) {
    const root = await figma.getNodeByIdAsync(nodeId);
    if (!root || root.removed) throw new CgReadError("gone");
    if (root.type !== "FRAME") throw new CgReadError("notFrame");
    if (countLayers(root) > CG_LAYER_LIMIT) throw new CgReadError("tooMany");
    const nodes = [];
    const walk3 = async (node, path, inComp) => {
      var _a;
      let snap;
      try {
        if (path.length && node.removed) throw new Error("removed");
        snap = await snapNode(node, path, inComp);
      } catch (e) {
        if (!path.length) throw new CgReadError("gone");
        nodes.push(__spreadValues({ path, id: "", name: "", type: "UNKNOWN", visible: true, size: { w: 0, h: 0 }, bound: {}, insideInstance: false, changed: true }, inComp ? { insideComponent: true } : {}));
        return;
      }
      nodes.push(snap);
      if (node.type === "INSTANCE" || !("children" in node)) return;
      const kids = (_a = node.children) != null ? _a : [];
      const childIn = inComp || path.length > 0 && (node.type === "COMPONENT" || node.type === "COMPONENT_SET");
      for (let i = 0; i < kids.length; i++) await walk3(kids[i], [...path, i], childIn);
    };
    await walk3(root, [], false);
    for (const sn of nodes) {
      if (!sn.path.length || !sn.id || sn.type !== "FRAME" || sn.visible) continue;
      try {
        const live = await figma.getNodeByIdAsync(sn.id);
        const rb = live && !live.removed ? live.getPluginData("dsl.cg.replacedBy") : "";
        const inst = rb ? await figma.getNodeByIdAsync(rb) : null;
        if (inst && !inst.removed) sn.applied = true;
      } catch (e) {
      }
    }
    for (const ip of iconPaths({ rootId: root.id, takenAt: 0, nodes, varNames: {} })) {
      const sn = nodes.find((x) => x.path.length === ip.length && x.path.every((v, i) => v === ip[i]));
      if (!(sn == null ? void 0 : sn.id)) continue;
      try {
        const live = await figma.getNodeByIdAsync(sn.id);
        if (live && !live.removed) sn.iconKey = iconKeyOf(live);
      } catch (e) {
      }
    }
    const varNames = {};
    const ids = /* @__PURE__ */ new Set();
    for (const n of nodes) for (const id of Object.values(n.bound)) ids.add(id);
    for (const id of ids) {
      try {
        const v = await figma.variables.getVariableByIdAsync(id);
        if (v) varNames[id] = v.name;
      } catch (e) {
      }
    }
    return { rootId: root.id, takenAt: Date.now(), nodes, varNames, mapFields: 1 };
  }

  // src/component/group.ts
  var AXIS_WORDS = {
    xs: ["Size", "XS"],
    sm: ["Size", "Small"],
    small: ["Size", "Small"],
    md: ["Size", "Medium"],
    medium: ["Size", "Medium"],
    lg: ["Size", "Large"],
    large: ["Size", "Large"],
    xl: ["Size", "XL"],
    default: ["State", "Default"],
    hover: ["State", "Hover"],
    pressed: ["State", "Pressed"],
    active: ["State", "Pressed"],
    disabled: ["State", "Disabled"],
    focus: ["State", "Focus"],
    focused: ["State", "Focus"],
    selected: ["State", "Selected"],
    primary: ["Type", "Primary"],
    secondary: ["Type", "Secondary"],
    tertiary: ["Type", "Tertiary"],
    ghost: ["Type", "Ghost"],
    outline: ["Type", "Outline"],
    outlined: ["Type", "Outline"],
    horizontal: ["Direction", "Horizontal"],
    vertical: ["Direction", "Vertical"]
  };
  var SIZE_ORDER = ["XS", "Small", "Medium", "Large", "XL"];
  function cgWords(name) {
    return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\/=,\-_\s]+/).map((w) => w.toLowerCase()).filter(Boolean);
  }
  var nameLevels = (name) => name.split("/").map((s) => s.trim()).filter(Boolean);
  function levelAxis(level) {
    var _a;
    const ws = cgWords(level);
    if (ws.length !== 1) return null;
    return (_a = AXIS_WORDS[ws[0]]) != null ? _a : null;
  }
  function subtree(snap, root) {
    const m = /* @__PURE__ */ new Map();
    for (const n of snap.nodes) if (n.path.length >= root.length && root.every((v, i) => n.path[i] === v)) m.set(pathKey(n.path.slice(root.length)), n);
    return m;
  }
  var paintKey = (n, f) => {
    var _a;
    return ((_a = n[f]) != null ? _a : []).filter((p) => p.visible).map((p) => {
      var _a2, _b;
      return `${p.kind}:${(_a2 = p.hex) != null ? _a2 : ""}:${(_b = p.boundVar) != null ? _b : ""}`;
    }).join("|");
  };
  var FIELD = {
    size: (n) => `${n.size.w}x${n.size.h}`,
    fill: (n) => paintKey(n, "fills"),
    stroke: (n) => {
      var _a;
      return `${paintKey(n, "strokes")}:${(_a = n.strokeWeight) != null ? _a : ""}`;
    },
    visible: (n) => String(n.visible),
    text: (n) => {
      var _a, _b;
      return (_b = (_a = n.text) == null ? void 0 : _a.characters) != null ? _b : "";
    },
    instanceMain: (n) => {
      var _a, _b;
      return (_b = (_a = n.instance) == null ? void 0 : _a.mainKey) != null ? _b : "";
    },
    icon: (n) => {
      var _a;
      return (_a = n.iconKey) != null ? _a : "";
    }
  };
  var DIFF_ORDER = ["size", "fill", "stroke", "visible", "instanceMain", "icon", "text"];
  function iconRels(snap, member) {
    const out = /* @__PURE__ */ new Set();
    for (const ip of iconPaths(snap)) if (ip.length > member.length && member.every((v, i) => ip[i] === v)) out.add(pathKey(ip.slice(member.length)));
    return out;
  }
  var underRel = (rel, icons) => {
    for (const i of icons) if (rel.startsWith(i === "" ? "" : i + ".") && rel !== i) return true;
    return false;
  };
  function snapIconKey(tree, rel) {
    var _a, _b, _c, _d;
    const me = tree.get(rel);
    if (!me) return "\u2205";
    if (me.iconKey) return me.iconKey;
    const parts = [`${(_b = (_a = me.exact) == null ? void 0 : _a.w) != null ? _b : me.size.w}x${(_d = (_c = me.exact) == null ? void 0 : _c.h) != null ? _d : me.size.h}`];
    for (const [k, n] of tree) if (k.startsWith(rel === "" ? "" : rel + ".") && k !== rel) parts.push(`${k.slice(rel.length)}/${n.type}/${n.size.w}x${n.size.h}/${paintKey(n, "fills")}/${paintKey(n, "strokes")}`);
    return parts.join("#");
  }
  function diffCells(snap, members) {
    const trees = members.map((m) => subtree(snap, m));
    const icons = iconRels(snap, members[0]);
    const cells = [];
    for (const kind of DIFF_ORDER) {
      for (const rel of trees[0].keys()) {
        if (underRel(rel, icons)) continue;
        const isIcon = icons.has(rel);
        if (kind === "icon" ? !isIcon : isIcon && kind === "size") continue;
        const ids = /* @__PURE__ */ new Map();
        const part = trees.map((t2) => {
          const n = t2.get(rel);
          const v = !n ? "\u2205" : kind === "icon" ? snapIconKey(t2, rel) : FIELD[kind](n);
          if (!ids.has(v)) ids.set(v, ids.size);
          return ids.get(v);
        });
        if (ids.size > 1) cells.push({ kind, rel, part, kinds: ids.size });
      }
    }
    return cells;
  }
  function cellsToDiffs(cells) {
    const out = [];
    for (const kind of DIFF_ORDER) {
      const most = Math.max(1, ...cells.filter((c) => c.kind === kind).map((c) => c.kinds));
      if (most > 1) out.push({ kind, kinds: most });
    }
    return out;
  }
  var refines = (a, b) => {
    const m = /* @__PURE__ */ new Map();
    return a.every((x, i) => m.has(x) ? m.get(x) === b[i] : (m.set(x, b[i]), true));
  };
  function scatteredKinds(cells) {
    const out = [];
    for (const kind of DIFF_ORDER) {
      const ps = cells.filter((c) => c.kind === kind).map((c) => c.part);
      const ok = ps.every((a, i) => ps.slice(i + 1).every((b) => refines(a, b) || refines(b, a)));
      if (!ok) out.push(kind);
    }
    return out;
  }
  var coveredByAxis = (c, axes) => axes.some((ax) => {
    const ids = /* @__PURE__ */ new Map();
    return refines(ax.byMember.map((v) => ids.has(v) ? ids.get(v) : (ids.set(v, ids.size), ids.size - 1)), c.part);
  });
  function colorName(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
    if (!m) return "Color";
    const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (sat * 100 < 12) return l * 100 >= 92 ? "White" : l * 100 <= 12 ? "Black" : "Gray";
    let h = d === 0 ? 0 : max === r ? (g - b) / d % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
    if (h === 360) h = 0;
    const T = [[14, "Red"], [40, "Orange"], [65, "Yellow"], [90, "Lime"], [150, "Green"], [175, "Teal"], [200, "Cyan"], [250, "Blue"], [275, "Indigo"], [300, "Purple"], [340, "Pink"], [360, "Red"]];
    return T.find(([up]) => h <= up)[1];
  }
  var solidHex = (n) => {
    var _a;
    const p = ((_a = n == null ? void 0 : n.fills) != null ? _a : []).find((f) => f.visible);
    return p && p.kind === "solid" && p.hex ? p.hex.toUpperCase() : null;
  };
  function colorAxis(snap, members, cells) {
    const trees = members.map((m) => subtree(snap, m));
    const cand = cells.filter((c) => c.kind === "fill").map((c) => ({ c, hexes: trees.map((t2) => solidHex(t2.get(c.rel))) })).filter(({ hexes: hexes2 }) => hexes2.every(Boolean) && new Set(hexes2).size === hexes2.length);
    if (!cand.length) return null;
    const depth = (rel) => rel === "" ? 0 : rel.split(".").length;
    const order = [...trees[0].keys()];
    cand.sort((a, b) => depth(a.c.rel) - depth(b.c.rel) || order.indexOf(a.c.rel) - order.indexOf(b.c.rel));
    const seen = /* @__PURE__ */ new Map();
    const byMember = cand[0].hexes.map((h) => {
      var _a;
      const nm = colorName(h);
      const k = ((_a = seen.get(nm)) != null ? _a : 0) + 1;
      seen.set(nm, k);
      return k > 1 ? `${nm} ${k}` : nm;
    });
    return { axis: "Color", values: [...byMember], byMember };
  }
  function parentNamePath(byKey, p) {
    var _a, _b;
    const names = [];
    for (let i = 1; i < p.length; i++) names.push((_b = (_a = byKey.get(pathKey(p.slice(0, i)))) == null ? void 0 : _a.name) != null ? _b : "?");
    return names.join(" \u203A ");
  }
  function buckets(snap, cands) {
    var _a;
    const byKey = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
    const map = /* @__PURE__ */ new Map();
    for (const c of cands) {
      if (c.status === "held" && c.reasons.includes("insideComponent")) continue;
      const lv = nameLevels(c.name).length;
      const shape = lv >= 2 ? `n${lv}` : `p:${parentNamePath(byKey, c.path)}`;
      const k = `${c.fingerprint}#${shape}`;
      ((_a = map.get(k)) != null ? _a : map.set(k, []).get(k)).push(c);
    }
    return [...map.values()].filter((b) => b.length >= 2);
  }
  function groupCandidates(snap, cands) {
    var _a, _b, _c, _d;
    const byKey = new Map(snap.nodes.map((n) => [pathKey(n.path), n]));
    const groups = [];
    for (const b of buckets(snap, cands)) {
      const members = b.map((c) => c.path);
      const names = b.map((c) => c.name);
      const levels = names.map(nameLevels);
      const evidence = [];
      let pattern;
      const axes = [];
      const lv = levels[0].length;
      if (lv >= 2 && levels.every((l) => l.length === lv)) {
        const bases = new Set(levels.map((l) => l[0]));
        if (bases.size > 1) {
          evidence.push({ kind: "namePattern", verdict: "conflict", detail: [...bases].join(" \u2260 ") });
        } else {
          const parts = [levels[0][0]];
          let axisPos = 0;
          for (let i = 1; i < lv; i++) {
            const hits = levels.map((l) => levelAxis(l[i]));
            const axis = (_a = hits[0]) == null ? void 0 : _a[0];
            const ok = !!axis && hits.every((h) => h && h[0] === axis) && !axes.some((a) => a.axis === axis);
            const distinct2 = new Set(levels.map((l) => l[i]));
            if (ok && distinct2.size > 1) {
              const byMember = hits.map((h) => h[1]);
              let values = [...new Set(byMember)];
              if (axis === "Size") values = values.sort((x, y) => SIZE_ORDER.indexOf(x) - SIZE_ORDER.indexOf(y));
              axes.push({ axis, values, byMember });
              parts.push(`{${axis}}`);
              axisPos++;
            } else parts.push(distinct2.size === 1 ? levels[0][i] : "\u2026");
          }
          pattern = parts.join(" / ");
          evidence.push(axisPos ? { kind: "namePattern", verdict: "support", detail: pattern } : { kind: "namePattern", verdict: "none", detail: "noAxisWords" });
        }
      } else {
        evidence.push({ kind: "namePattern", verdict: "none", detail: "singleLevel" });
      }
      const parents = new Set(members.map((m) => pathKey(m.slice(0, -1))));
      const parentNames = new Set(members.map((m) => parentNamePath(byKey, m)));
      if (parents.size === 1) {
        const p = members[0].slice(0, -1);
        evidence.push({ kind: "parentPath", verdict: "support", detail: (_c = (_b = byKey.get(pathKey(p))) == null ? void 0 : _b.name) != null ? _c : "" });
      } else if (parentNames.size === 1) {
        evidence.push({ kind: "parentPath", verdict: "support", detail: [...parentNames][0] });
      } else evidence.push({ kind: "parentPath", verdict: "none", detail: "" });
      const cells = diffCells(snap, members);
      const ntCells = cells.filter((c) => c.kind !== "text");
      const scattered = scatteredKinds(ntCells);
      const detailOf = (ds) => ds.map((d) => `${d.kind}:${d.kinds}`).join(",");
      if (!ntCells.length) evidence.push({ kind: "propDiff", verdict: "none", detail: cells.length ? "textOnly" : "same" });
      else if (scattered.length) evidence.push({ kind: "propDiff", verdict: "conflict", detail: detailOf(cellsToDiffs(ntCells.filter((c) => scattered.includes(c.kind)))) });
      else evidence.push({ kind: "propDiff", verdict: "support", detail: detailOf(cellsToDiffs(ntCells)) });
      const support = evidence.filter((e) => e.verdict === "support").length;
      const conflict = evidence.some((e) => e.verdict === "conflict");
      const changed = b.some((c) => c.reasons.includes("changed"));
      if (!conflict && support < 2 && !changed) continue;
      let colorSet = false;
      let swapOnly = false;
      if (!axes.length && !conflict && !changed && support >= 2) {
        const ax = colorAxis(snap, members, ntCells);
        if (ax) {
          axes.push(ax);
          colorSet = true;
        } else if (ntCells.length && ntCells.every((c) => c.kind === "icon")) swapOnly = true;
      }
      const iconSlots = colorSet || swapOnly ? [...new Set(ntCells.filter((c) => c.kind === "icon").map((c) => c.rel))].map((rel) => ({ rel, keys: members.map((m) => snapIconKey(subtree(snap, m), rel)) })) : [];
      const total = axes.reduce((p, a) => p * a.values.length, 1);
      const combos = members.map((_, i) => axes.map((a) => a.byMember[i]));
      const seen = /* @__PURE__ */ new Map();
      for (const c of combos) seen.set(c.join("\0"), ((_d = seen.get(c.join("\0"))) != null ? _d : 0) + 1);
      const missing = [];
      const walk3 = (i, acc2) => {
        if (i === axes.length) {
          if (!seen.has(acc2.join("\0"))) missing.push(acc2);
          return;
        }
        for (const v of axes[i].values) walk3(i + 1, [...acc2, v]);
      };
      if (axes.length) walk3(0, []);
      const dupes = [...seen.values()].filter((n) => n > 1).reduce((s, n) => s + n, 0);
      const g = __spreadValues(__spreadValues(__spreadProps(__spreadValues({
        label: "",
        members,
        fingerprint: b[0].fingerprint,
        evidence,
        status: "set"
      }, pattern ? { pattern } : {}), {
        axes,
        diffs: cellsToDiffs(cells.filter((c) => !coveredByAxis(c, axes))),
        // 축으로 만들지 못한 차이(VAR-008 — "차이:" 줄)
        combos: { total, found: axes.length ? seen.size : 1, missing, dupes: axes.length ? dupes : 0 }
      }), colorSet ? { colorAxis: true } : {}), iconSlots.length ? { iconSlots } : {});
      if (changed) g.heldWhy = "changed";
      else if (conflict) g.heldWhy = "conflict";
      else if (swapOnly) g.status = "swap";
      else if (!axes.length) g.heldWhy = "noAxis";
      if (g.heldWhy) {
        g.status = "held";
        g.label = names.join(" \xB7 ");
      } else g.label = levels[0][0];
      groups.push(g);
    }
    return groups;
  }
  function singleCandidates(cands, groups) {
    const inSet = new Set(groups.filter((g) => g.status === "set" || g.status === "swap").flatMap((g) => g.members.map(pathKey)));
    return cands.filter((c) => c.status === "done" && !inSet.has(pathKey(c.path))).map((c) => c.path);
  }

  // src/component/analyze.ts
  var hasImage = (n) => {
    var _a;
    return ((_a = n.fills) != null ? _a : []).some((f) => f.visible && f.kind === "image");
  };
  var clip24 = (s) => {
    const one = s.replace(/[\n\r\u2028]+/g, " ");
    return one.length > 24 ? `${one.slice(0, 24)}\u2026` : one;
  };
  function numberDupes(labels) {
    var _a;
    const total = /* @__PURE__ */ new Map();
    for (const l of labels) total.set(l, ((_a = total.get(l)) != null ? _a : 0) + 1);
    const seen = /* @__PURE__ */ new Map();
    return labels.map((l) => {
      var _a2, _b;
      if (((_a2 = total.get(l)) != null ? _a2 : 0) < 2) return l;
      const k = ((_b = seen.get(l)) != null ? _b : 0) + 1;
      seen.set(l, k);
      return `${l} (${k})`;
    });
  }
  function ownerOf(path, cands) {
    let best;
    for (const c of cands) if (isUnder(path, c.path) && (!best || c.path.length > best.length)) best = c.path;
    return best;
  }
  function analyzeSnapshot(snap) {
    var _a, _b;
    const nodes = snap.nodes;
    const candidates = scanCandidates(snap);
    const groups = groupCandidates(snap, candidates);
    const singles = singleCandidates(candidates, groups);
    const icons = iconPaths(snap);
    const isIcon = (p) => icons.some((r) => samePath(r, p));
    const inIcon = (p) => icons.some((r) => isUnder(p, r));
    const candByKey = new Map(candidates.map((c) => [pathKey(c.path), c]));
    const appliedRoots = nodes.filter((n) => n.applied).map((n) => n.path);
    const inApplied = (p) => appliedRoots.some((r) => samePath(p, r) || isUnder(p, r));
    const owned = [];
    for (const n of nodes) {
      if (!n.path.length || n.insideInstance || n.insideComponent || n.changed || inIcon(n.path) || inApplied(n.path)) continue;
      if (n.type === "COMPONENT" || n.type === "COMPONENT_SET") continue;
      const owner = ownerOf(n.path, candidates);
      if (owner) owned.push({ n, owner });
    }
    const texts = owned.filter(({ n }) => n.type === "TEXT").map(({ n, owner }) => {
      var _a2, _b2, _c;
      return { path: n.path, owner, name: n.name, preview: clip24((_b2 = (_a2 = n.text) == null ? void 0 : _a2.characters) != null ? _b2 : ""), mixed: ((_c = n.text) == null ? void 0 : _c.mixed) === true };
    });
    const booleans = [];
    for (const { n, owner } of owned) {
      const why = [];
      if (!n.visible) why.push("hidden");
      if (n.type === "INSTANCE") why.push("instance");
      if (isIcon(n.path)) why.push("icon");
      if (!why.length) continue;
      const cand = candByKey.get(pathKey(n.path));
      booleans.push(__spreadValues({ path: n.path, owner, name: n.name, why, visible: n.visible }, cand ? { candidateLink: cand.path } : {}));
      if (cand && why.includes("icon")) cand.booleanLink = n.path;
    }
    const swaps = owned.filter(({ n }) => {
      var _a2;
      return n.type === "INSTANCE" && ((_a2 = n.instance) == null ? void 0 : _a2.mainKey);
    }).map(({ n, owner }) => ({ path: n.path, owner, name: n.name, mainKey: n.instance.mainKey, remote: n.instance.remote }));
    const imageBlocked = nodes.filter((n) => !n.insideInstance && hasImage(n) && !inApplied(n.path)).map((n) => n.path);
    const igroups = [];
    const byMain = /* @__PURE__ */ new Map();
    for (const n of nodes) {
      if (n.type !== "INSTANCE" || !n.path.length || n.insideInstance || n.insideComponent || inApplied(n.path)) continue;
      const inst = n.instance;
      const key = inst == null ? void 0 : inst.mainKey;
      let g = key ? byMain.get(key) : void 0;
      if (!g) {
        g = { base: key ? (_a = inst == null ? void 0 : inst.mainName) != null ? _a : n.name : n.name, variant: key && (inst == null ? void 0 : inst.inSet) ? inst.variantName : void 0, mainKey: key, paths: [], hidden: 0, swap: !!key, remote: !!key && !!(inst == null ? void 0 : inst.remote) };
        igroups.push(g);
        if (key) byMain.set(key, g);
      }
      g.paths.push(n.path);
      if (!n.visible) g.hidden++;
    }
    const baseCount = /* @__PURE__ */ new Map();
    for (const g of igroups) baseCount.set(g.base, ((_b = baseCount.get(g.base)) != null ? _b : 0) + 1);
    const withVariant = igroups.map((g) => {
      var _a2;
      return ((_a2 = baseCount.get(g.base)) != null ? _a2 : 0) > 1 && g.variant ? `${g.base} \xB7 ${g.variant}` : g.base;
    });
    const labels = numberDupes(withVariant);
    const instances = igroups.map((g, i) => __spreadProps(__spreadValues({ label: labels[i] }, g.mainKey ? { mainKey: g.mainKey } : {}), { paths: g.paths, hidden: g.hidden, swap: g.swap, remote: g.remote }));
    const appliedTops = nodes.filter((n) => n.applied && !n.insideComponent && !nodes.some((m) => m.applied && isUnder(n.path, m.path))).length;
    return __spreadValues({ status: "complete", candidates, groups, singles, props: { texts, booleans, swaps, imageBlocked }, instances }, appliedTops ? { applied: appliedTops } : {});
  }

  // src/component/plan.ts
  var cgGroupKey = (g) => g.members.map(pathKey).join("|");
  var comboKey2 = (d, member) => d.byMember[member].join(".");
  function draftKind(g) {
    if (g.status === "set") return "set";
    if (g.status === "swap") return "swap";
    return g.heldWhy === "noAxis" ? "noAxis" : "blocked";
  }
  var lastSeg2 = (s) => {
    var _a;
    const parts = s.split("/").map((x) => x.trim()).filter(Boolean);
    return (_a = parts[parts.length - 1]) != null ? _a : "";
  };
  var distinct = (xs) => xs.every((x) => x !== "") && new Set(xs).size === xs.length;
  function prefillValues(snap, members) {
    if (members.length < 2) return null;
    const trees = members.map((m) => subtree(snap, m));
    const cells = diffCells(snap, members).filter((c) => c.kinds === members.length);
    const tryKind = (kind, read) => {
      for (const c of cells.filter((x) => x.kind === kind)) {
        const pairs = members.map((_, i) => read(c.rel, i));
        const values = pairs.map((p) => p[0]);
        if (distinct(values)) return { values, hints: pairs.map((p) => p[1]) };
      }
      return null;
    };
    const inst = tryKind("instanceMain", (rel, i) => {
      var _a, _b;
      const n = trees[i].get(rel);
      const full = (_b = (_a = n == null ? void 0 : n.instance) == null ? void 0 : _a.mainName) != null ? _b : "";
      return [lastSeg2(full), full];
    });
    if (inst) return __spreadValues({ from: "instanceMain" }, inst);
    const fill = tryKind("fill", (rel, i) => {
      var _a, _b, _c, _d;
      const hex = (_d = (_c = (_b = (_a = trees[i].get(rel)) == null ? void 0 : _a.fills) == null ? void 0 : _b.find((f) => f.visible && f.kind === "solid" && f.hex)) == null ? void 0 : _c.hex) != null ? _d : "";
      return [hex, hex];
    });
    if (fill) return __spreadValues({ from: "fill" }, fill);
    return null;
  }
  function initDraft(snap, g) {
    var _a, _b;
    const kind = draftKind(g);
    const key = cgGroupKey(g);
    const n = g.members.length;
    if (kind === "noAxis") {
      const pf = prefillValues(snap, g.members);
      const values = g.members.map((_, i) => pf ? { name: pf.values[i], origin: "suggested" } : { name: "", origin: "user" });
      return {
        key,
        kind,
        state: "none",
        axes: [{ name: { name: "", origin: "user" }, values }],
        byMember: g.members.map((_, i) => [i]),
        order: g.members.map((_, i) => i),
        defaultMember: 0,
        use: {},
        hints: pf ? pf.hints : g.members.map(() => ""),
        prefill: (_a = pf == null ? void 0 : pf.from) != null ? _a : null
      };
    }
    if (kind === "swap") {
      return { key, kind, state: "none", axes: [], byMember: g.members.map(() => []), order: g.members.map((_, i) => i), defaultMember: 0, use: { "": 0 }, hints: g.members.map(() => ""), prefill: null };
    }
    const axes = g.axes.map((a) => ({ name: { name: a.axis, origin: "suggested" }, values: a.values.map((v) => ({ name: v, origin: "suggested" })) }));
    const byMember = Array.from({ length: n }, (_, i) => g.axes.map((a) => {
      var _a2;
      return Math.max(0, a.values.indexOf((_a2 = a.byMember[i]) != null ? _a2 : ""));
    }));
    const order = byMember.map((_, i) => i).sort((x, y) => {
      for (let k = 0; k < g.axes.length; k++) if (byMember[x][k] !== byMember[y][k]) return byMember[x][k] - byMember[y][k];
      return x - y;
    });
    return { key, kind, state: "none", axes, byMember, order, defaultMember: (_b = order[0]) != null ? _b : 0, use: {}, hints: g.members.map(() => ""), prefill: null };
  }
  function initPlan(snap, a) {
    return { drafts: a.groups.map((g) => initDraft(snap, g)), pickSets: {}, pickSingles: [], version: 0 };
  }
  function dupeCombos(d) {
    var _a, _b;
    const m = {};
    for (const i of d.order) ((_b = m[_a = comboKey2(d, i)]) != null ? _b : m[_a] = []).push(i);
    for (const k of Object.keys(m)) if (m[k].length < 2) delete m[k];
    return m;
  }
  var withDraft = (p, key, f) => __spreadProps(__spreadValues({}, p), { drafts: p.drafts.map((d) => d.key === key ? f(d) : d) });
  function takeDraft(p, key) {
    const version = p.version + 1;
    return __spreadProps(__spreadValues({}, withDraft(p, key, (d) => __spreadProps(__spreadValues({}, d), {
      state: "yes",
      taken: { axes: d.axes.map((a) => ({ name: a.name.name.trim(), values: a.values.map((v) => v.name.trim()) })), byMember: d.byMember, defaultMember: d.defaultMember, use: __spreadValues({}, d.use), version }
    }))), {
      version
    });
  }
  function takenCombos(d) {
    const tk = d.taken;
    if (!tk) return { found: [], missing: [], total: 0 };
    const seen = /* @__PURE__ */ new Map();
    for (const i of d.order) {
      const c = comboKey2(tk, i);
      const chosen = tk.use[c];
      if (chosen !== void 0 ? chosen === i : !seen.has(c)) seen.set(c, i);
    }
    const labelOf = (idx) => idx.map((v, k) => tk.axes[k].values[v]).join(" / ");
    const defCombo = comboKey2(tk, tk.defaultMember);
    const found = [...seen.entries()].map(([combo, member]) => ({ combo, member, label: labelOf(tk.byMember[member]), isDefault: combo === defCombo }));
    const total = tk.axes.reduce((s, a) => s * a.values.length, 1);
    const missing = [];
    const walk3 = (k, acc2) => {
      if (k === tk.axes.length) {
        if (!seen.has(acc2.join("."))) missing.push(labelOf(acc2));
        return;
      }
      for (let v = 0; v < tk.axes[k].values.length; v++) walk3(k + 1, [...acc2, v]);
    };
    if (tk.axes.length) walk3(0, []);
    return { found, missing, total };
  }
  function effectiveCombos(p, d) {
    var _a;
    const { found } = takenCombos(d);
    const picked = new Set((_a = p.pickSets[d.key]) != null ? _a : []);
    const sel = found.filter((f) => picked.has(f.combo));
    if (!sel.length) return [];
    const def = found.find((f) => f.isDefault);
    return found.filter((f) => picked.has(f.combo) || f === def).map((f) => f.combo);
  }
  var isInside = (inner, outer) => inner.length > outer.length && outer.every((x, i) => inner[i] === x);
  function swapOn(p, d) {
    var _a;
    return d.kind === "swap" && d.state === "yes" && !!d.taken && ((_a = p.pickSets[d.key]) != null ? _a : []).includes("");
  }
  function rowLocks(a, p) {
    const singles = /* @__PURE__ */ new Map();
    const sets = /* @__PURE__ */ new Map();
    const swapRoots = [];
    a.groups.forEach((g, gi) => {
      var _a, _b;
      const d = p.drafts[gi];
      if (!d) return;
      if (swapOn(p, d)) {
        const unit = `swap:${d.key}`;
        for (const m of g.members) {
          swapRoots.push({ path: m, unit });
          for (const sl of (_a = g.iconSlots) != null ? _a : []) singles.set(pathKey([...m, ...sl.rel.split(".").map(Number)]), { tail: "icon", unit });
        }
        return;
      }
      if (d.kind === "set" && g.colorAxis && ((_b = g.iconSlots) == null ? void 0 : _b.length) && d.state === "yes" && effectiveCombos(p, d).length) {
        const unit = `set:${d.key}`;
        for (const f of takenCombos(d).found) for (const sl of g.iconSlots) singles.set(pathKey([...g.members[f.member], ...sl.rel.split(".").map(Number)]), { tail: "icon", unit });
      }
    });
    if (swapRoots.length) {
      for (const c of a.candidates) {
        const k = pathKey(c.path);
        if (singles.has(k)) continue;
        const r = swapRoots.find((x) => isInside(c.path, x.path));
        if (r) singles.set(k, { tail: "swapInner", unit: r.unit });
      }
      a.groups.forEach((g, gi) => {
        const d = p.drafts[gi];
        if (!d || d.kind === "swap" || !g.members.length) return;
        const rs = g.members.map((m) => swapRoots.find((x) => isInside(m, x.path)));
        if (rs.every(Boolean)) sets.set(d.key, { tail: "swapInner", unit: rs[0].unit });
      });
    }
    return { singles, sets };
  }

  // src/component/validate.ts
  var BAD = /[=,]/;
  function validateDraft(d) {
    if (d.kind === "blocked") return "blocked";
    if (d.kind === "swap") return d.defaultMember >= 0 && d.defaultMember < d.byMember.length ? null : "noDefault";
    const dupes = dupeCombos(d);
    if (Object.entries(dupes).some(([c, ms]) => {
      var _a;
      return !ms.includes((_a = d.use[c]) != null ? _a : -1);
    })) return "dupPick";
    const names = d.axes.map((a) => a.name.name.trim());
    if (!d.axes.length || names.some((n) => !n)) return "axisEmpty";
    if (d.axes.some((a) => BAD.test(a.name.name) || a.values.some((v) => BAD.test(v.name)))) return "badChar";
    if (new Set(names).size !== names.length) return "axisDup";
    for (const a of d.axes) {
      const vs = a.values.map((v) => v.name.trim());
      if (!vs.length || vs.some((v) => !v) || new Set(vs).size !== vs.length) return "values";
    }
    if (!(d.defaultMember >= 0 && d.defaultMember < d.byMember.length)) return "noDefault";
    return null;
  }

  // src/component/preview.ts
  function turnOnSet(p, key) {
    const d = p.drafts.find((x) => x.key === key);
    if (!d || d.kind === "blocked" || validateDraft(d)) return p;
    const q = takeDraft(p, key);
    const d2 = q.drafts.find((x) => x.key === key);
    return __spreadProps(__spreadValues({}, q), { pickSets: __spreadProps(__spreadValues({}, q.pickSets), { [key]: takenCombos(d2).found.map((f) => f.combo) }) });
  }
  function recommendPlan(snap, a, base = initPlan(snap, a)) {
    var _a, _b;
    let p = base;
    base.drafts.forEach((d, gi) => {
      var _a2, _b2;
      if (d.kind !== "swap" || d.state === "yes" || ((_b2 = (_a2 = a.groups[gi]) == null ? void 0 : _a2.members.length) != null ? _b2 : 0) < 2) return;
      p = turnOnSet(p, d.key);
    });
    for (const d of base.drafts) {
      if (d.kind !== "set" || d.state === "yes") continue;
      if (rowLocks(a, p).sets.has(d.key)) continue;
      const q = turnOnSet(p, d.key);
      if (q !== p && ((_b = (_a = q.pickSets[d.key]) == null ? void 0 : _a.length) != null ? _b : 0) >= 2) p = q;
    }
    return p;
  }

  // src/component/store.ts
  var CG_RULES = 2;
  var CG_SAVED_PREFIX = "cg.saved/";
  var cgFilePrefix = (fileName) => `${CG_SAVED_PREFIX}${encodeURIComponent(fileName)}/`;
  var cgAnalysisKey = (fileName, rootId) => `${cgFilePrefix(fileName)}${rootId}/analysis`;
  var cgPlanKey = (fileName, rootId) => `${cgFilePrefix(fileName)}${rootId}/plan`;
  var cgAnalysisVersion = (s) => `${s.rootId}@${s.takenAt}`;
  var isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  function isSavedAnalysis(x) {
    if (!isObj(x) || x.v !== 1 || typeof x.fileName !== "string" || typeof x.analysisVersion !== "string" || typeof x.savedAt !== "number") return false;
    const s = x.snapshot, a = x.analysis;
    if (!isObj(s) || typeof s.rootId !== "string" || !Array.isArray(s.nodes) || !s.nodes.length || !isObj(s.nodes[0])) return false;
    if (!isObj(a) || !Array.isArray(a.candidates) || !Array.isArray(a.groups) || !Array.isArray(a.singles)) return false;
    return true;
  }
  function isSavedPlan(x) {
    if (!isObj(x) || x.v !== 1 || typeof x.analysisVersion !== "string" || typeof x.planVersion !== "number") return false;
    const p = x.plan;
    if (!(isObj(p) && Array.isArray(p.drafts) && isObj(p.pickSets) && Array.isArray(p.pickSingles) && typeof p.version === "number")) return false;
    if (p.props !== void 0 && !(isObj(p.props) && Object.values(p.props).every((m) => isObj(m) && typeof m.on === "boolean" && typeof m.name === "string" && (m.origin === "suggested" || m.origin === "user")))) return false;
    if (p.maps === void 0) return true;
    if (!isObj(p.maps)) return false;
    return Object.values(p.maps).every((m) => isObj(m) && typeof m.on === "boolean" && (m.variableId === null || typeof m.variableId === "string") && (m.origin === "suggested" || m.origin === "user"));
  }
  function cgFrameMatches(rec, live) {
    if (!live || live.type !== "FRAME") return false;
    const root = rec.snapshot.nodes[0];
    return root.name === live.name && root.size.w === Math.round(live.width) && root.size.h === Math.round(live.height);
  }
  function parseKey(key) {
    if (!key.startsWith(CG_SAVED_PREFIX)) return null;
    const rest = key.slice(CG_SAVED_PREFIX.length).split("/");
    if (rest.length !== 3) return null;
    return { file: rest[0], rootId: rest[1], kind: rest[2] };
  }
  async function setWithRoom(kv, fileName, key, value) {
    var _a;
    try {
      await kv.setAsync(key, value);
      return;
    } catch (e) {
    }
    const mine = encodeURIComponent(fileName);
    const keys = await kv.keysAsync();
    const byFile = /* @__PURE__ */ new Map();
    for (const k of keys) {
      const p = parseKey(k);
      if (!p || p.file === mine) continue;
      ((_a = byFile.get(p.file)) != null ? _a : byFile.set(p.file, []).get(p.file)).push(k);
    }
    const ages = [];
    for (const [file, ks] of byFile) {
      let at = 0;
      for (const k of ks) {
        if (!k.endsWith("/analysis")) continue;
        const r = await kv.getAsync(k).catch(() => null);
        if (isObj(r) && typeof r.savedAt === "number") at = Math.max(at, r.savedAt);
      }
      ages.push({ file, at });
    }
    ages.sort((a, b) => a.at - b.at);
    let lastErr = null;
    for (const { file } of ages) {
      for (const k of byFile.get(file)) await kv.deleteAsync(k).catch(() => void 0);
      try {
        await kv.setAsync(key, value);
        return;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr != null ? lastErr : new Error("cg.err.save");
  }
  function createCgStore(kv, now = () => Date.now()) {
    let current = null;
    let line = Promise.resolve();
    function queued(job) {
      const run = line.then(job, job);
      line = run.catch(() => void 0);
      return run;
    }
    return {
      /** 지금 계획을 쓸 수 있는 분석 버전(없으면 null). */
      current: () => current,
      /**
       * 분석 완료 — 빈 계획 → 분석 기록 순서로 저장하고 버전을 돌려준다(§3.2 ⑧ 2). 실패하면 `cg.err.save`로 던진다(current 그대로).
       * 성공하면 같은 파일 이름의 다른 Frame 기록을 지운다(지우기 실패는 무시).
       */
      saveAnalysis(fileName, snapshot, analysis, emptyPlan) {
        return queued(async () => {
          const version = cgAnalysisVersion(snapshot);
          const plan = { v: 1, analysisVersion: version, planVersion: emptyPlan.version, plan: emptyPlan };
          const rec = { v: 1, rules: CG_RULES, fileName, analysisVersion: version, savedAt: now(), snapshot, analysis };
          try {
            await setWithRoom(kv, fileName, cgPlanKey(fileName, snapshot.rootId), plan);
            await setWithRoom(kv, fileName, cgAnalysisKey(fileName, snapshot.rootId), rec);
          } catch (e) {
            throw new Error("cg.err.save");
          }
          current = version;
          const keep = `${cgFilePrefix(fileName)}${snapshot.rootId}/`;
          const keys = await kv.keysAsync().catch(() => []);
          for (const k of keys) if (k.startsWith(cgFilePrefix(fileName)) && !k.startsWith(keep)) await kv.deleteAsync(k).catch(() => void 0);
          return version;
        });
      },
      /** 확인 뒤 비움(⑥) — 먼저 받은 계획 쓰기가 끝난 뒤 이 파일 이름의 계획 기록을 모두 지운다. 실패하면 `cg.err.save`. */
      clearPlans(fileName) {
        return queued(async () => {
          try {
            const keys = await kv.keysAsync();
            for (const k of keys) if (k.startsWith(cgFilePrefix(fileName)) && k.endsWith("/plan")) await kv.deleteAsync(k);
          } catch (e) {
            throw new Error("cg.err.save");
          }
        });
      },
      /** 계획 변경 — 버전이 다르면 버림('stale'). 쓰기 실패는 `cg.err.planSave`로 던진다. */
      savePlan(fileName, rootId, analysisVersion, plan) {
        return queued(async () => {
          if (analysisVersion !== current) return "stale";
          const rec = { v: 1, analysisVersion, planVersion: plan.version, plan };
          try {
            await setWithRoom(kv, fileName, cgPlanKey(fileName, rootId), rec);
          } catch (e) {
            throw new Error("cg.err.planSave");
          }
          return "ok";
        });
      },
      /**
       * 불러오기 — 이 파일 이름의 분석 기록 중 savedAt이 가장 최근인 것. `liveFrame`으로 Frame 대조(같지 않으면 null).
       * 불러오면 current를 그 기록의 버전으로 맞춘다.
       */
      load(fileName, liveFrame) {
        return queued(async () => {
          var _a;
          const keys = await kv.keysAsync();
          let best = null;
          for (const k of keys) {
            if (!k.startsWith(cgFilePrefix(fileName)) || !k.endsWith("/analysis")) continue;
            const r = await kv.getAsync(k).catch(() => null);
            if (isSavedAnalysis(r) && (!best || r.savedAt > best.savedAt)) best = r;
          }
          if (!best) return null;
          if (!cgFrameMatches(best, await liveFrame(best.snapshot.rootId).catch(() => null))) return null;
          const p = await kv.getAsync(cgPlanKey(fileName, best.snapshot.rootId)).catch(() => null);
          current = best.analysisVersion;
          const out = __spreadValues({ snapshot: best.snapshot, analysis: best.analysis, analysisVersion: best.analysisVersion }, ((_a = best.rules) != null ? _a : 1) < CG_RULES ? { stale: true } : {});
          if (isSavedPlan(p) && p.analysisVersion === best.analysisVersion) out.plan = p.plan;
          return out;
        });
      }
    };
  }

  // src/component/genplan.ts
  function runOrder(plan) {
    const ok = new Set(plan.approval.filter((x) => x.state === "approved").map((x) => x.unitId));
    const byId = new Map(plan.units.map((u) => [u.id, u]));
    const out = [];
    const done = /* @__PURE__ */ new Set();
    const visit = (id, path) => {
      var _a, _b;
      if (done.has(id) || path.has(id) || !ok.has(id)) return;
      path.add(id);
      for (const d of (_b = (_a = byId.get(id)) == null ? void 0 : _a.dependsOn) != null ? _b : []) visit(d, path);
      path.delete(id);
      done.add(id);
      const u = byId.get(id);
      if (u) out.push(u);
    };
    for (const u of plan.units) visit(u.id, /* @__PURE__ */ new Set());
    return out;
  }
  function variantName(u, combo) {
    const idx = combo.split(".").map(Number);
    return u.properties.map((p, k) => {
      var _a, _b;
      return `${p.name}=${(_b = (_a = p.values[idx[k]]) == null ? void 0 : _a.name) != null ? _b : ""}`;
    }).join(", ");
  }
  var CG_GEN_PREFIX = "cg.gen/";
  var cgGenFilePrefix = (fileName) => `${CG_GEN_PREFIX}${encodeURIComponent(fileName)}/`;
  var cgGenKey = (fileName, runId) => `${cgGenFilePrefix(fileName)}${runId}`;
  var GEN_KEEP_MS = 30 * 24 * 3600 * 1e3;
  function isGenRecord(x) {
    const r = x;
    if (!(!!r && typeof r === "object" && r.v === 1 && typeof r.runId === "string" && typeof r.sectionId === "string" && Array.isArray(r.units) && !!r.plan && Array.isArray(r.plan.units))) return false;
    const obj = (u) => !!u && typeof u === "object";
    if (!r.units.every((u) => obj(u) && typeof u.unitId === "string" && Array.isArray(u.nodeIds))) return false;
    return r.plan.units.every((u) => obj(u) && typeof u.id === "string" && obj(u.variants) && Array.isArray(u.variants.selected));
  }
  function genResultSummary(rec) {
    var _a;
    const ok = [];
    const cancel = [];
    const fail = [];
    for (const u of rec.units) {
      if (u.state === "done") {
        ok.push({ name: u.name, kind: "ok" });
        continue;
      }
      const reason = (_a = u.error) != null ? _a : u.state === "todo" ? "cancelNone" : "error";
      if (reason === "cancelHalf" || reason === "cancelNone") cancel.push({ name: u.name, kind: "cancel", reason });
      else fail.push({ name: u.name, kind: "fail", reason });
    }
    const bad = cancel.length + fail.length;
    const form = bad === 0 ? "done" : ok.length === 0 ? "failed" : "partial";
    return { ok: ok.length, cancel: cancel.length, fail: fail.length, form, lines: [...fail, ...cancel, ...ok] };
  }
  function createGenStore(kv, now = () => Date.now()) {
    return {
      async save(rec) {
        await setWithRoom(kv, rec.fileName, cgGenKey(rec.fileName, rec.runId), __spreadProps(__spreadValues({}, rec), { savedAt: now() }));
      },
      async list(fileName) {
        const out = [];
        for (const k of await kv.keysAsync()) {
          if (!k.startsWith(cgGenFilePrefix(fileName))) continue;
          const r = await kv.getAsync(k).catch(() => null);
          if (isGenRecord(r)) out.push(r);
        }
        return out.sort((x, y) => y.startedAt - x.startedAt);
      },
      async get(fileName, runId) {
        const r = await kv.getAsync(cgGenKey(fileName, runId)).catch(() => null);
        return isGenRecord(r) ? r : null;
      },
      async remove(fileName, runId) {
        await kv.deleteAsync(cgGenKey(fileName, runId));
      },
      /** 끝난 기록(running 아님)은 30일 뒤 지운다(RECOVERY-015 — 열 때 정리). running은 지우지 않는다(RECOVERY-014). */
      async prune(fileName) {
        const t2 = now();
        for (const r of await this.list(fileName)) if (r.state !== "running" && t2 - r.savedAt > GEN_KEEP_MS) await kv.deleteAsync(cgGenKey(fileName, r.runId)).catch(() => void 0);
      }
    };
  }

  // src/component/mapplan.ts
  var CORNERS2 = ["topLeft", "topRight", "bottomRight", "bottomLeft"];
  var PAD = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"];
  var STROKE_SIDES = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
  function fieldsOf(n) {
    var _a, _b, _c;
    const out = [];
    const num = (field, v, existing) => {
      out.push(__spreadValues({ field, key: valueKeyOf("num", v) }, existing ? { existing } : {}));
    };
    if (n.type !== "TEXT" && n.exact && n.sizing) {
      if (n.sizing.h === "FIXED") num("width", n.exact.w, n.bound.width);
      if (n.sizing.v === "FIXED") num("height", n.exact.h, n.bound.height);
    }
    const al = n.autoLayout;
    if (al) {
      PAD.forEach((f, i) => num(f, al.padding[i], n.bound[f]));
      if ((al.mode === "HORIZONTAL" || al.mode === "VERTICAL") && al.align.split("/")[0] !== "SPACE_BETWEEN") num("itemSpacing", al.gap, n.bound.itemSpacing);
    }
    if (typeof n.radius === "number" && n.radius) {
      num("radius", n.radius, CORNERS2.map((c) => n.bound[`${c}Radius`]).find(Boolean));
    } else if (Array.isArray(n.radius)) {
      n.radius.forEach((r, i) => {
        if (r) num(`radius.${CORNERS2[i]}`, r, n.bound[`${CORNERS2[i]}Radius`]);
      });
    }
    if (typeof n.strokeWeight === "number" && ((_a = n.strokes) == null ? void 0 : _a.some((p) => p.visible))) {
      num("strokeWeight", n.strokeWeight, (_b = n.bound.strokeWeight) != null ? _b : STROKE_SIDES.map((k) => n.bound[k]).find(Boolean));
    }
    const paint = (list, kind) => {
      (list != null ? list : []).forEach((p, i) => {
        if (p.kind !== "solid" || !p.visible || !p.hex || p.alpha === void 0) return;
        out.push(__spreadValues({ field: `${kind}.${i}`, key: valueKeyOf("color", p.hex, p.alpha) }, p.boundVar ? { existing: p.boundVar } : {}));
      });
    };
    paint(n.fills, "fill");
    paint(n.strokes, "stroke");
    if (n.type === "TEXT" && typeof ((_c = n.text) == null ? void 0 : _c.fontSize) === "number") num("fontSize", n.text.fontSize, n.bound.fontSize);
    return out;
  }
  function placeOf2(field, nodeType) {
    if (field.startsWith("fill.")) return { type: "COLOR", allowed: fillScopesFor(nodeType) };
    if (field.startsWith("stroke.")) return { type: "COLOR", allowed: STROKE_SCOPES };
    if (field === "radius" || field.startsWith("radius.")) return { type: "FLOAT", allowed: [FIELD_SCOPE.topLeftRadius] };
    return { type: "FLOAT", allowed: [FIELD_SCOPE[field]] };
  }
  function statusOf2(row, byId) {
    if (!row.pick.on) return row.existingVar ? "existing" : "ok";
    const v = row.pick.variableId ? byId.get(row.pick.variableId) : void 0;
    if (!v) return "missing";
    const pl = placeOf2(row.field, row.nodeType);
    if (v.type !== pl.type || v.key == null || v.key !== row.currentValue) return "mismatch";
    if (!scopeFitsPlace(v.scopes, pl.allowed)) return "scope";
    return "ok";
  }
  function comboOfMatch(u, match) {
    var _a;
    if (u.kind !== "set") return (_a = u.variants.selected[0]) != null ? _a : "";
    const idx = u.properties.map((p) => p.values.findIndex((x) => x.id === match[p.id]));
    return idx.some((i) => i < 0) ? null : idx.join(".");
  }

  // src/component/mapping.ts
  function nodeAt(root, path) {
    var _a, _b;
    let n = root;
    for (const i of path) {
      n = (_b = ((_a = n == null ? void 0 : n.children) != null ? _a : [])[i]) != null ? _b : null;
      if (!n) return null;
    }
    return n;
  }
  var alive2 = (n) => !!n && !n.removed;
  async function liveKey(node, field) {
    var _a, _b;
    const snap = await snapNode(node, [], false);
    return (_b = (_a = fieldsOf(snap).find((f) => f.field === field)) == null ? void 0 : _a.key) != null ? _b : null;
  }
  async function mappingsStillFit(u, byId) {
    var _a;
    for (const r of (_a = u.mappings) != null ? _a : []) {
      const combo = comboOfMatch(u, r.match);
      const mem = combo === null ? void 0 : u.variants.members.find((m) => m.combo === combo);
      if (!mem) return false;
      const src = await figma.getNodeByIdAsync(mem.nodeId).catch(() => null);
      const node = alive2(src) ? nodeAt(src, r.layerPath) : null;
      if (!node) return false;
      let key;
      try {
        key = await liveKey(node, r.field);
      } catch (e) {
        return false;
      }
      if (key === null) return false;
      const st = statusOf2({ field: r.field, nodeType: node.type, currentValue: key, pick: { on: true, variableId: r.variableId, origin: "user" } }, byId);
      if (st !== "ok") return false;
    }
    return true;
  }
  var idsOf = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((a) => a == null ? void 0 : a.id).filter((x) => typeof x === "string");
  function boundTo(node, field, id) {
    var _a, _b, _c;
    const bv = (_a = node.boundVariables) != null ? _a : {};
    const all = (k) => {
      const ids = idsOf(bv[k]);
      return ids.length > 0 && ids.every((x) => x === id);
    };
    if (field === "radius") return CORNERS2.every((c) => all(`${c}Radius`));
    if (field.startsWith("radius.")) return all(`${field.slice(7)}Radius`);
    if (field === "strokeWeight") return all("strokeWeight") || ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"].every(all);
    if (field.startsWith("fill.") || field.startsWith("stroke.")) {
      const [kind, i] = field.split(".");
      const paints3 = node[kind === "fill" ? "fills" : "strokes"];
      const p = Array.isArray(paints3) ? paints3[Number(i)] : void 0;
      return ((_c = (_b = p == null ? void 0 : p.boundVariables) == null ? void 0 : _b.color) == null ? void 0 : _c.id) === id;
    }
    return all(field);
  }
  async function bindOne(node, field, v) {
    const n = node;
    if (field === "radius") {
      for (const c of CORNERS2) n.setBoundVariable(`${c}Radius`, v);
      return;
    }
    if (field.startsWith("radius.")) {
      n.setBoundVariable(`${field.slice(7)}Radius`, v);
      return;
    }
    if (field.startsWith("fill.") || field.startsWith("stroke.")) {
      const [kind, i] = field.split(".");
      const prop = kind === "fill" ? "fills" : "strokes";
      const g = node;
      const list = [...g[prop]];
      const idx = Number(i);
      if (!list[idx] || list[idx].type !== "SOLID") throw new Error("mapFail");
      list[idx] = figma.variables.setBoundVariableForPaint(list[idx], "color", v);
      g[prop] = list;
      return;
    }
    if (field === "fontSize") {
      const t2 = node;
      if (t2.fontName === figma.mixed) await Promise.all(t2.getStyledTextSegments(["fontName"]).map((s) => figma.loadFontAsync(s.fontName)));
      else await figma.loadFontAsync(t2.fontName);
    }
    n.setBoundVariable(field, v);
  }
  async function applyMappings(u, comps, rules = ((_a) => (_a = u.mappings) != null ? _a : [])()) {
    for (const r of rules) {
      const combo = comboOfMatch(u, r.match);
      const comp = combo === null ? void 0 : comps.get(combo);
      const node = comp ? nodeAt(comp, r.layerPath) : null;
      if (!node) throw new Error("mapFail");
      try {
        const v = await figma.variables.getVariableByIdAsync(r.variableId);
        if (!v) throw new Error("mapFail");
        const before = await liveKey(node, r.field);
        await bindOne(node, r.field, v);
        const after = await liveKey(node, r.field);
        if (before === null || before !== after || !boundTo(node, r.field, r.variableId)) throw new Error("mapFail");
      } catch (e) {
        throw new Error("mapFail");
      }
    }
  }

  // src/component/props.ts
  function nodeAt2(root, path) {
    var _a, _b;
    let n = root;
    for (const i of path) {
      n = (_b = ((_a = n == null ? void 0 : n.children) != null ? _a : [])[i]) != null ? _b : null;
      if (!n) return null;
    }
    return n;
  }
  var alive3 = (n) => !!n && !n.removed;
  async function valueOf(node, p) {
    var _a;
    if (p.kind === "TEXT") return node.type === "TEXT" ? node.characters : null;
    if (p.kind === "BOOLEAN") return node.visible;
    if (node.type !== "INSTANCE") return null;
    const main = await node.getMainComponentAsync().catch(() => null);
    return (_a = main == null ? void 0 : main.key) != null ? _a : null;
  }
  var expected = (p) => p.kind === "TEXT" ? p.defaultText : p.kind === "BOOLEAN" ? p.defaultOn : p.mainKey;
  async function propsStillFit(u) {
    var _a, _b, _c;
    for (const mem of u.variants.members) {
      if (!u.variants.selected.includes(mem.combo)) continue;
      const src = await figma.getNodeByIdAsync(mem.nodeId).catch(() => null);
      if (!alive3(src)) return false;
      for (const p of (_a = u.props) != null ? _a : []) {
        const node = nodeAt2(src, p.layerPath);
        if (!node) return false;
        if (p.iconSlot) {
          const want = slotKey2(u, p.layerPath, mem.combo);
          if (node.type !== "FRAME" && node.type !== "GROUP" || !want || iconKeyOf(node) !== want) return false;
          continue;
        }
        if (p.perVariant) {
          if (node.type !== "TEXT" || node.characters !== ((_c = (_b = p.textByCombo) == null ? void 0 : _b[mem.combo]) != null ? _c : p.defaultText)) return false;
          continue;
        }
        if (await valueOf(node, p) !== expected(p)) return false;
      }
    }
    return true;
  }
  function slotKey2(u, path, combo) {
    var _a, _b;
    return (_b = (_a = u.iconSlots) == null ? void 0 : _a.find((sl) => pathKey(sl.path) === pathKey(path))) == null ? void 0 : _b.byCombo[combo];
  }
  async function loadFonts(t2) {
    if (t2.fontName === figma.mixed) await Promise.all(t2.getRangeAllFontNames(0, t2.characters.length).map((f) => figma.loadFontAsync(f)));
    else await figma.loadFontAsync(t2.fontName);
  }
  var FIELD2 = { TEXT: "characters", BOOLEAN: "visible", INSTANCE_SWAP: "mainComponent" };
  async function applyProps(u, top, comps, icons = /* @__PURE__ */ new Map()) {
    var _a, _b, _c, _d, _e, _f, _g;
    const list = (_a = u.props) != null ? _a : [];
    const made = [];
    if (!list.length) return made;
    try {
      const defComp = (_b = comps.get(u.variants.defaultCombo)) != null ? _b : [...comps.values()][0];
      for (const p of list) {
        const targets = [];
        const combos = [];
        for (const [combo, c] of comps) {
          const n = nodeAt2(c, p.layerPath);
          if (!n) throw new Error("propFail");
          targets.push(n);
          combos.push(combo);
        }
        const before = await Promise.all(targets.map((n) => valueOf(n, p)));
        const loose = !!p.iconSlot || !!p.perVariant;
        if (before.some((v) => v === null || !loose && v !== expected(p))) throw new Error("propFail");
        let id;
        let defVal;
        const defCombo = u.variants.defaultCombo;
        let okAfter = (i, v) => v === before[i];
        if (p.kind === "TEXT") {
          id = top.addComponentProperty(p.name, "TEXT", defVal = (_c = p.defaultText) != null ? _c : "");
          if (p.perVariant) okAfter = (i, v) => combos[i] === defCombo ? v === p.defaultText : v === p.defaultText || v === before[i];
        } else if (p.kind === "BOOLEAN") id = top.addComponentProperty(p.name, "BOOLEAN", defVal = p.defaultOn === true);
        else if (p.iconSlot) {
          const sl = (_d = u.iconSlots) == null ? void 0 : _d.find((x) => pathKey(x.path) === pathKey(p.iconSlot.path));
          const defKey = (_e = sl == null ? void 0 : sl.byCombo[defCombo]) != null ? _e : sl == null ? void 0 : sl.byCombo[combos[0]];
          const defIcon = defKey ? icons.get(defKey) : void 0;
          if (!sl || !defIcon) throw new Error("propFail");
          const keys = [...icons.keys()].filter((k) => Object.values(sl.byCombo).includes(k));
          id = top.addComponentProperty(p.name, "INSTANCE_SWAP", defVal = defIcon.id, { preferredValues: keys.map((k) => ({ type: "COMPONENT", key: icons.get(k).key })) });
          okAfter = (i, v) => combos[i] === defCombo ? v === defIcon.key : v === defIcon.key || v === before[i];
        } else {
          const inst = defComp ? nodeAt2(defComp, p.layerPath) : null;
          const main = (inst == null ? void 0 : inst.type) === "INSTANCE" ? await inst.getMainComponentAsync() : null;
          if (!main) throw new Error("propFail");
          const pref = ((_f = main.parent) == null ? void 0 : _f.type) === "COMPONENT_SET" ? { type: "COMPONENT_SET", key: main.parent.key } : { type: "COMPONENT", key: main.key };
          id = top.addComponentProperty(p.name, "INSTANCE_SWAP", defVal = main.id, { preferredValues: [pref] });
        }
        made.push({ id, name: p.name, kind: p.kind, def: defVal });
        const field = FIELD2[p.kind];
        const sizes = targets.map((n) => ({ w: n.width, h: n.height, x: n.x, y: n.y }));
        for (const n of targets) {
          if (p.kind === "TEXT") await loadFonts(n);
          n.componentPropertyReferences = __spreadProps(__spreadValues({}, (_g = n.componentPropertyReferences) != null ? _g : {}), { [field]: id });
        }
        if (p.iconSlot) {
          for (let i = 0; i < targets.length; i++) {
            const n = targets[i];
            try {
              if (Math.abs(n.width - sizes[i].w) > 5e-3 || Math.abs(n.height - sizes[i].h) > 5e-3) n.resize(sizes[i].w, sizes[i].h);
            } catch (e) {
            }
            try {
              n.x = sizes[i].x;
              n.y = sizes[i].y;
            } catch (e) {
            }
          }
        }
        const def = top.componentPropertyDefinitions[id];
        if (!def || def.type !== p.kind) throw new Error("propFail");
        const after = await Promise.all(targets.map((n) => valueOf(n, p)));
        if (targets.some((n, i) => {
          var _a2;
          return ((_a2 = n.componentPropertyReferences) == null ? void 0 : _a2[field]) !== id || !okAfter(i, after[i]);
        })) throw new Error("propFail");
      }
      return made;
    } catch (e) {
      throw new Error("propFail");
    }
  }
  async function setInstanceValues(inst, src, iconOf) {
    const vals = {};
    const texts = [];
    let res = "ok";
    const walk3 = (n, s, top) => {
      var _a, _b;
      if (!top) {
        const refs = (_a = n.componentPropertyReferences) != null ? _a : {};
        if (refs.characters && n.type === "TEXT" && (s == null ? void 0 : s.type) === "TEXT") {
          vals[refs.characters] = s.characters;
          texts.push(n);
        }
        if (refs.mainComponent && n.type === "INSTANCE" && s && (s.type === "FRAME" || s.type === "GROUP")) {
          const comp = iconOf(iconKeyOf(s));
          if (comp) vals[refs.mainComponent] = comp.id;
          else res = "iconMissing";
        }
        if (n.type === "INSTANCE") return;
      }
      ((_b = n.children) != null ? _b : []).forEach((c, i) => {
        var _a2, _b2;
        return walk3(c, s ? (_b2 = ((_a2 = s.children) != null ? _a2 : [])[i]) != null ? _b2 : null : null, false);
      });
    };
    walk3(inst, src, true);
    if (res !== "ok") return res;
    if (!Object.keys(vals).length) return "ok";
    try {
      for (const t2 of texts) await loadFonts(t2);
    } catch (e) {
      return "font";
    }
    try {
      inst.setProperties(vals);
    } catch (e) {
      return "font";
    }
    return "ok";
  }

  // src/component/generate.ts
  async function varsFor(units) {
    if (!units.some((u) => {
      var _a;
      return ((_a = u.mappings) != null ? _a : []).length;
    })) return /* @__PURE__ */ new Map();
    return (await readVarInfos()).infoById;
  }
  var GEN_RUN_KEY = "dsl.cg.genRun";
  var GEN_DONE_KEY = "dsl.cg.genDone";
  var GEN_UNIT_KEY = "dsl.cg.genUnit";
  var COMPONENTS_PAGE = "Components";
  var slotPaths = (u) => {
    var _a;
    return ((_a = u.iconSlots) != null ? _a : []).map((sl) => sl.path);
  };
  var pad2 = (n) => String(n).padStart(2, "0");
  function sectionNameFor(t2, existing) {
    const d = new Date(t2);
    const base = `Component Generator \xB7 ${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    if (!existing.includes(base)) return base;
    for (let i = 2; ; i++) if (!existing.includes(`${base} (${i})`)) return `${base} (${i})`;
  }
  function nodeAt3(root, path) {
    var _a, _b;
    let n = root;
    for (const i of path) {
      const kids = (_a = n == null ? void 0 : n.children) != null ? _a : [];
      n = (_b = kids[i]) != null ? _b : null;
      if (!n) return null;
    }
    return n;
  }
  function stripCgData(n) {
    try {
      for (const k of n.getPluginDataKeys()) if (k.startsWith("dsl.cg.")) n.setPluginData(k, "");
    } catch (e) {
    }
    if ("children" in n) for (const c of n.children) stripCgData(c);
  }
  var alive4 = (n) => !!n && !n.removed;
  async function componentsPage() {
    const found = figma.root.children.find((p) => p.name === COMPONENTS_PAGE);
    if (found) {
      try {
        await found.loadAsync();
      } catch (e) {
      }
      return { page: found, created: false };
    }
    const page = figma.createPage();
    page.name = COMPONENTS_PAGE;
    return { page, created: true };
  }
  function structSig(root, links) {
    const at = new Set(links.map((p) => p.join(".")));
    const out = [];
    const walk3 = (n, path) => {
      var _a;
      const k = path.join(".");
      if (path.length && at.has(k)) {
        out.push(`${k}:INSTANCE`);
        return;
      }
      out.push(`${k}:${path.length ? n.type : "COMPONENT"}`);
      if (n.type === "INSTANCE") return;
      ((_a = n.children) != null ? _a : []).forEach((c, i) => walk3(c, [...path, i]));
    };
    walk3(root, []);
    return out.join("|");
  }
  function stable(v) {
    if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
    if (v && typeof v === "object") return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
    return JSON.stringify(v != null ? v : null);
  }
  var r23 = (n) => Math.round(n * 100) / 100;
  async function guardSig(id) {
    var _a, _b, _c;
    const n = await figma.getNodeByIdAsync(id).catch(() => null);
    if (!alive4(n)) return null;
    return stable([(_a = n.boundVariables) != null ? _a : {}, r23(n.width), r23(n.height), ((_b = n.children) != null ? _b : []).length, n.visible, n.locked === true, r23((_c = n.rotation) != null ? _c : 0)]);
  }
  async function varSnapshot() {
    try {
      const cols = await figma.variables.getLocalVariableCollectionsAsync();
      const vars = await figma.variables.getLocalVariablesAsync();
      const c = cols.map((x) => [x.id, x.name, x.modes.map((m) => [m.modeId, m.name])]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      const v = vars.map((x) => [x.id, x.name, x.variableCollectionId, x.resolvedType, [...x.scopes].sort(), x.valuesByMode]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
      return stable([c, v]);
    } catch (e) {
      return null;
    }
  }
  async function memberSig(nodeId) {
    const live = await figma.getNodeByIdAsync(nodeId).catch(() => null);
    if (!alive4(live) || live.type !== "FRAME") return null;
    return { nodeId, name: live.name, layers: countLayers(live) };
  }
  async function sigStillFits(s) {
    const live = await figma.getNodeByIdAsync(s.nodeId).catch(() => null);
    if (!alive4(live) || live.type !== "FRAME" || live.name !== s.name) return false;
    return countLayers(live, s.layers + 1) === s.layers;
  }
  var overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  async function verifyUnit(a) {
    var _a, _b, _c, _d;
    const { unit, top, comps } = a;
    const bad = () => {
      throw new Error("verify");
    };
    for (const [combo, c] of comps) {
      if (!alive4(c) || c.type !== "COMPONENT") bad();
      if (unit.kind === "set" ? c.parent !== top : c.parent !== a.section) bad();
      const links = ((_a = unit.links) != null ? _a : []).filter((x) => x.combo === combo);
      if (structSig(c, [...links.map((x) => x.path), ...slotPaths(unit)]) !== a.base.get(combo)) bad();
      for (const sl of (_b = unit.iconSlots) != null ? _b : []) {
        const spot = nodeAt3(c, sl.path);
        if (!spot || spot.type !== "INSTANCE") bad();
        const main = await spot.getMainComponentAsync().catch(() => null);
        const ok = new Set(Object.values(sl.byCombo).map((k) => {
          var _a2;
          return (_a2 = a.icons.get(k)) == null ? void 0 : _a2.id;
        }));
        if (!main || !ok.has(main.id)) bad();
      }
      for (const ln of links) {
        const spot = nodeAt3(c, ln.path);
        if (!spot || spot.type !== "INSTANCE") bad();
        const main = await spot.getMainComponentAsync().catch(() => null);
        if (!main || main.id !== ((_d = (_c = a.made.get(ln.unit)) == null ? void 0 : _c.get(ln.childCombo)) == null ? void 0 : _d.id)) bad();
      }
    }
    if (unit.kind === "set") {
      const set = top;
      const names = set.children.map((c) => c.name);
      if (set.children.length !== unit.variants.selected.length || unit.variants.selected.some((c) => !names.includes(variantName(unit, c)))) bad();
      const first = [...set.children].sort((p, q) => p.y - q.y || p.x - q.x)[0];
      if (!first || first.name !== variantName(unit, unit.variants.defaultCombo)) bad();
    }
    if (a.props.length) {
      const defs = top.componentPropertyDefinitions;
      if (Object.values(defs).filter((d) => d.type !== "VARIANT").length !== a.props.length) bad();
      for (const p of a.props) {
        const d = defs[p.id];
        if (!d || d.type !== p.kind || p.id.split("#")[0] !== p.name || d.defaultValue !== p.def) bad();
      }
    }
    for (const id of a.guardIds) if (!a.guard.has(id) || await guardSig(id) !== a.guard.get(id)) bad();
    for (const o of a.doneTops) if (alive4(o) && o !== top && overlaps(top, o)) bad();
  }
  async function sameAsSnapshot(snap, cand, nodeId) {
    const live = await figma.getNodeByIdAsync(nodeId).catch(() => null);
    if (!alive4(live) || live.type !== "FRAME") return false;
    const key = cand.join(".");
    const me = snap.nodes.find((n) => n.path.join(".") === key);
    if (!me || me.name !== live.name) return false;
    const under = snap.nodes.filter((n) => n.path.length > cand.length && n.path.slice(0, cand.length).join(".") === key).length;
    return countLayers(live, under + 1) === under;
  }
  async function runGeneration(args, io) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q;
    const store = createGenStore(io.kv, io.now);
    const { plan, names, snapshot, fileName } = args;
    const order = runOrder(plan);
    const byId = new Map(plan.units.map((u) => [u.id, u]));
    let rec;
    let section;
    let page;
    if (args.resume) {
      rec = args.resume;
      const s = await figma.getNodeByIdAsync(rec.sectionId).catch(() => null);
      if (!alive4(s)) throw new Error("cg.err.genGone");
      section = s;
      page = s.parent;
      const loadedTodo = new Set(rec.units.filter((u) => u.state === "todo").map((u) => u.unitId));
      for (const u of rec.units) {
        if (u.state === "done") {
          const nodes = await Promise.all(u.nodeIds.map((id) => figma.getNodeByIdAsync(id).catch(() => null)));
          if (!nodes.length || nodes.some((n2) => !alive4(n2))) {
            u.state = "held";
            u.error = "unclear";
          }
          continue;
        }
        if (u.state === "held") continue;
        const keep = [];
        let stuck = false;
        for (const id of [...u.nodeIds].reverse()) {
          const n2 = await figma.getNodeByIdAsync(id).catch(() => null);
          if (!alive4(n2)) {
            keep.unshift(id);
            continue;
          }
          if (n2.getPluginData(GEN_RUN_KEY) !== rec.runId) continue;
          keep.unshift(id);
          try {
            n2.remove();
          } catch (e) {
            stuck = true;
          }
        }
        if (stuck) {
          u.nodeIds = keep;
          u.state = "held";
          u.error = "unclear";
          continue;
        }
        u.nodeIds = [];
        u.state = "todo";
        delete u.error;
      }
      await sweepLeftovers(rec, section, loadedTodo);
      const left = rec.units.filter((u) => u.state === "todo").map((u) => byId.get(u.unitId)).filter((u) => !!u);
      const cbad = /* @__PURE__ */ new Set();
      for (const ur of rec.units) {
        if (ur.state !== "todo" || !ur.sig) continue;
        for (const g of ur.sig) if (!await sigStillFits(g)) {
          cbad.add(ur.unitId);
          break;
        }
      }
      const vmap = await varsFor(left);
      const bad = /* @__PURE__ */ new Set();
      for (const u of left) if (!cbad.has(u.id) && ((_a = u.mappings) != null ? _a : []).length && !await mappingsStillFit(u, vmap)) bad.add(u.id);
      const pbad = /* @__PURE__ */ new Set();
      for (const u of left) if (!cbad.has(u.id) && !bad.has(u.id) && ((_b = u.props) != null ? _b : []).length && !await propsStillFit(u)) pbad.add(u.id);
      const grow = (s2) => {
        var _a2;
        let g = s2.size > 0;
        while (g) {
          g = false;
          for (const u of left) if (!s2.has(u.id) && ((_a2 = u.dependsOn) != null ? _a2 : []).some((d) => s2.has(d))) {
            s2.add(u.id);
            g = true;
          }
        }
      };
      grow(cbad);
      grow(bad);
      grow(pbad);
      for (const u of rec.units) {
        if (u.state !== "todo") continue;
        if (cbad.has(u.unitId)) {
          u.state = "held";
          u.error = "changed";
        } else if (bad.has(u.unitId)) {
          u.state = "held";
          u.error = "mapChanged";
        } else if (pbad.has(u.unitId)) {
          u.state = "held";
          u.error = "propChanged";
        }
      }
      rec.state = "running";
    } else {
      const changed = /* @__PURE__ */ new Set();
      for (const u of order) {
        for (const m of u.variants.members) {
          if (!u.variants.selected.includes(m.combo)) continue;
          if (!await sameAsSnapshot(snapshot, m.candidate, m.nodeId)) {
            changed.add(u.id);
            break;
          }
        }
      }
      const vmap = await varsFor(order);
      const mapBad = /* @__PURE__ */ new Set();
      for (const u of order) if (!changed.has(u.id) && ((_c = u.mappings) != null ? _c : []).length && !await mappingsStillFit(u, vmap)) mapBad.add(u.id);
      const close = (seed) => {
        var _a2;
        const out = new Set(seed);
        let grew = true;
        while (grew) {
          grew = false;
          for (const u of order) if (!out.has(u.id) && ((_a2 = u.dependsOn) != null ? _a2 : []).some((d) => out.has(d))) {
            out.add(u.id);
            grew = true;
          }
        }
        return out;
      };
      const propBad = /* @__PURE__ */ new Set();
      for (const u of order) if (!changed.has(u.id) && ((_d = u.props) != null ? _d : []).length && !await propsStillFit(u)) propBad.add(u.id);
      const heldChanged = close(changed);
      const heldMap = close(mapBad);
      const held = /* @__PURE__ */ new Set([...heldChanged, ...heldMap, ...close(propBad)]);
      const reasonOf = (id) => heldChanged.has(id) ? "changed" : heldMap.has(id) ? "mapChanged" : "propChanged";
      const sigs = /* @__PURE__ */ new Map();
      for (const u of order) {
        if (held.has(u.id)) continue;
        const list = [];
        for (const m of u.variants.members) {
          if (!u.variants.selected.includes(m.combo)) continue;
          const g = await memberSig(m.nodeId);
          if (g) list.push(g);
        }
        sigs.set(u.id, list);
      }
      const pg = await componentsPage();
      page = pg.page;
      const startedAt = io.now();
      const runId = `r${startedAt.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
      section = figma.createSection();
      page.appendChild(section);
      section.name = sectionNameFor(startedAt, page.children.filter((c) => c.type === "SECTION" && c !== section).map((c) => c.name));
      const right = page.children.filter((c) => c !== section).reduce((mx, c) => Math.max(mx, c.x + c.width), 0);
      section.x = right > 0 ? right + 200 : 0;
      section.y = 0;
      section.setPluginData(GEN_RUN_KEY, runId);
      if (pg.created) page.setPluginData(GEN_RUN_KEY, runId);
      rec = {
        v: 1,
        runId,
        fileName,
        startedAt,
        savedAt: startedAt,
        state: "running",
        sectionId: section.id,
        sectionName: section.name,
        pageCreated: pg.created,
        plan,
        units: order.map((u) => {
          var _a2, _b2;
          return __spreadValues({ unitId: u.id, name: (_a2 = names[u.id]) != null ? _a2 : u.id, state: held.has(u.id) ? "held" : "todo", nodeIds: [] }, held.has(u.id) ? { error: reasonOf(u.id) } : { sig: (_b2 = sigs.get(u.id)) != null ? _b2 : [] });
        })
      };
    }
    const recOf = (id) => rec.units.find((u) => u.unitId === id);
    const containerId = args.resume ? rec.plan.analysisVersion.split("@")[0] : snapshot.rootId;
    const guardIdsOf = (u) => [...containerId ? [containerId] : [], ...u.variants.members.filter((m) => u.variants.selected.includes(m.combo)).map((m) => m.nodeId)];
    const guard = /* @__PURE__ */ new Map();
    for (const ur of rec.units) {
      const u = ur.state === "todo" ? byId.get(ur.unitId) : void 0;
      if (u) {
        for (const id of guardIdsOf(u)) if (!guard.has(id)) guard.set(id, await guardSig(id));
      }
    }
    const varsBefore = await varSnapshot();
    let saveOk = true;
    const save = async () => {
      try {
        await store.save(rec);
        return true;
      } catch (e) {
        saveOk = false;
        return false;
      }
    };
    if (!await save()) {
      const made2 = [section, ...rec.pageCreated ? [page] : []];
      for (const n2 of made2) if (alive4(n2) && !("children" in n2 && n2.children.length)) n2.remove();
      throw new Error("cg.err.genSave");
    }
    const made = /* @__PURE__ */ new Map();
    const madeIcons = /* @__PURE__ */ new Map();
    for (const u of rec.units) {
      if (u.state !== "done") continue;
      const unit = byId.get(u.unitId);
      if (!unit) continue;
      const m = /* @__PURE__ */ new Map();
      const ic = /* @__PURE__ */ new Map();
      for (const id of u.nodeIds) {
        const n2 = await figma.getNodeByIdAsync(id).catch(() => null);
        if ((n2 == null ? void 0 : n2.type) === "COMPONENT" && n2.getPluginData(GEN_ICON_KEY)) {
          ic.set(n2.getPluginData(GEN_ICON_KEY), n2);
          continue;
        }
        if ((n2 == null ? void 0 : n2.type) === "COMPONENT_SET") for (const c of n2.children) {
          const combo = (_e = unit.variants.members.find((x) => variantName(unit, x.combo) === c.name)) == null ? void 0 : _e.combo;
          if (combo !== void 0 && c.type === "COMPONENT") m.set(combo, c);
        }
        if ((n2 == null ? void 0 : n2.type) === "COMPONENT" && ((_f = n2.parent) == null ? void 0 : _f.type) !== "COMPONENT_SET") m.set((_g = unit.variants.selected[0]) != null ? _g : "", n2);
      }
      made.set(u.unitId, m);
      madeIcons.set(u.unitId, ic);
    }
    const iconNames = new Set(section.children.filter((c) => c.getPluginData(GEN_ICON_KEY)).map((c) => c.name));
    const todo = rec.units.filter((u) => u.state === "todo");
    const n = todo.length;
    let doneCount = 0;
    let y = section.children.reduce((mx, c) => Math.max(mx, c.y + c.height), 0) + (section.children.length ? 80 : 40);
    let canceled = false;
    let half = null;
    const cancelPoint = () => {
      if (io.cancelRequested()) canceled = true;
      return canceled;
    };
    for (const ur of todo) {
      if (cancelPoint()) break;
      const unit = byId.get(ur.unitId);
      io.progress({ runId: rec.runId, i: doneCount + 1, n, name: ur.name });
      const badChild = ((_h = unit.dependsOn) != null ? _h : []).some((d) => {
        var _a2;
        return ((_a2 = recOf(d)) == null ? void 0 : _a2.state) !== "done";
      });
      if (badChild) {
        ur.state = "failed";
        ur.error = "childFail";
        doneCount++;
        if (!await save()) break;
        continue;
      }
      half = ur;
      const comps = /* @__PURE__ */ new Map();
      const base = /* @__PURE__ */ new Map();
      const icons = /* @__PURE__ */ new Map();
      try {
        if ((_i = unit.iconSlots) == null ? void 0 : _i.length) {
          const sources = ((_j = unit.swapMembers) == null ? void 0 : _j.length) ? unit.swapMembers.map((sm) => ({ nodeId: sm.nodeId, keyAt: (path) => sm.iconKeys[pathKey(path)] })) : unit.variants.members.filter((m) => unit.variants.selected.includes(m.combo)).map((m) => ({ nodeId: m.nodeId, keyAt: (path) => slotKey2(unit, path, m.combo) }));
          for (const sl of unit.iconSlots) {
            for (const sc of sources) {
              const want = sc.keyAt(sl.path);
              if (!want || icons.has(want)) continue;
              const srcRoot = await figma.getNodeByIdAsync(sc.nodeId).catch(() => null);
              const ic = alive4(srcRoot) ? nodeAt3(srcRoot, sl.path) : null;
              if (!ic || ic.type !== "FRAME" && ic.type !== "GROUP" || iconKeyOf(ic) !== want) throw new Error("changed");
              const copy = ic.clone();
              section.appendChild(copy);
              ur.nodeIds.push(copy.id);
              stripCgData(copy);
              copy.setPluginData(GEN_RUN_KEY, rec.runId);
              copy.setPluginData(GEN_UNIT_KEY, unit.id);
              let comp;
              try {
                comp = figma.createComponentFromNode(copy);
              } catch (e) {
                throw new Error("childFail");
              }
              ur.nodeIds[ur.nodeIds.length - 1] = comp.id;
              let nm = iconCompName(ic.name);
              for (let k = 2; iconNames.has(nm); k++) nm = `${iconCompName(ic.name)} ${k}`;
              iconNames.add(nm);
              comp.name = nm;
              comp.setPluginData(GEN_RUN_KEY, rec.runId);
              comp.setPluginData(GEN_UNIT_KEY, unit.id);
              comp.setPluginData(GEN_ICON_KEY, want);
              icons.set(want, comp);
            }
          }
        }
        const iconIds = [...icons.values()].map((c) => c.id);
        for (const mem of unit.variants.members) {
          if (!unit.variants.selected.includes(mem.combo)) continue;
          const src = await figma.getNodeByIdAsync(mem.nodeId);
          if (!alive4(src)) throw new Error("changed");
          base.set(mem.combo, structSig(src, [...((_k = unit.links) != null ? _k : []).filter((x) => x.combo === mem.combo).map((x) => x.path), ...slotPaths(unit)]));
          const clone = src.clone();
          section.appendChild(clone);
          ur.nodeIds.push(clone.id);
          stripCgData(clone);
          clone.setPluginData(GEN_RUN_KEY, rec.runId);
          clone.setPluginData(GEN_UNIT_KEY, unit.id);
          for (const ln of ((_l = unit.links) != null ? _l : []).filter((x) => x.combo === mem.combo)) {
            const target = nodeAt3(clone, ln.path);
            const main = (_m = made.get(ln.unit)) == null ? void 0 : _m.get(ln.childCombo);
            if (!target || !main) throw new Error("childFail");
            const parent = target.parent;
            const idx = parent.children.indexOf(target);
            const inst = main.createInstance();
            parent.insertChild(idx, inst);
            inst.x = target.x;
            inst.y = target.y;
            inst.visible = target.visible;
            try {
              if (Math.round(inst.width) !== Math.round(target.width) || Math.round(inst.height) !== Math.round(target.height)) inst.resize(target.width, target.height);
            } catch (e) {
            }
            const childIcons = (_n = madeIcons.get(ln.unit)) != null ? _n : /* @__PURE__ */ new Map();
            if (await setInstanceValues(inst, target, (k) => childIcons.get(k)) !== "ok") throw new Error("childFail");
            target.remove();
          }
          for (const sl of (_o = unit.iconSlots) != null ? _o : []) {
            const target = nodeAt3(clone, sl.path);
            const key = slotKey2(unit, sl.path, mem.combo);
            const main = key ? icons.get(key) : void 0;
            if (!target || !main) throw new Error("childFail");
            const parent = target.parent;
            const idx = parent.children.indexOf(target);
            const inst = main.createInstance();
            parent.insertChild(idx, inst);
            inst.x = target.x;
            inst.y = target.y;
            inst.visible = target.visible;
            try {
              if (Math.round(inst.width * 100) !== Math.round(target.width * 100) || Math.round(inst.height * 100) !== Math.round(target.height * 100)) inst.resize(target.width, target.height);
            } catch (e) {
            }
            target.remove();
          }
          const comp = figma.createComponentFromNode(clone);
          ur.nodeIds[ur.nodeIds.length - 1] = comp.id;
          comp.name = unit.kind === "set" ? variantName(unit, mem.combo) : src.name;
          comp.setPluginData(GEN_RUN_KEY, rec.runId);
          comp.setPluginData(GEN_UNIT_KEY, unit.id);
          comps.set(mem.combo, comp);
          await io.yieldNow();
          if (cancelPoint()) throw new Error("cancel");
        }
        let top;
        if (unit.kind === "set") {
          const list = [...comps.entries()].sort((a, b) => a[0] === unit.variants.defaultCombo ? -1 : b[0] === unit.variants.defaultCombo ? 1 : 0).map(([, c]) => c);
          let x = 0;
          for (const c of list) {
            c.x = x;
            c.y = 0;
            x += c.width + 24;
          }
          const set = figma.combineAsVariants(list, section);
          set.name = ur.name;
          let sx = 24;
          for (const c of list) {
            c.x = sx;
            c.y = 24;
            sx += c.width + 24;
          }
          set.resizeWithoutConstraints(Math.max(1, sx), Math.max(1, Math.max(...list.map((c) => c.height)) + 48));
          set.setPluginData(GEN_RUN_KEY, rec.runId);
          set.setPluginData(GEN_UNIT_KEY, unit.id);
          ur.nodeIds = [...iconIds, ...list.map((c) => c.id), set.id];
          top = set;
        } else {
          top = [...comps.values()][0];
          ur.nodeIds = [...iconIds, top.id];
        }
        const propsMade = ((_p = unit.props) != null ? _p : []).length ? await applyProps(unit, top, comps, icons) : [];
        if (((_q = unit.mappings) != null ? _q : []).length) await applyMappings(unit, comps);
        top.x = 40;
        top.y = y;
        y += top.height + 80;
        if (icons.size) {
          let ix = top.x;
          const iy = top.y + top.height + 24;
          for (const c of icons.values()) {
            c.x = ix;
            c.y = iy;
            ix += c.width + 24;
          }
          y = iy + Math.max(...[...icons.values()].map((c) => c.height)) + 80;
        }
        const doneTops = [];
        for (const d of rec.units) {
          if (d.state !== "done" || !d.nodeIds.length) continue;
          const t2 = await figma.getNodeByIdAsync(d.nodeIds[d.nodeIds.length - 1]).catch(() => null);
          if (alive4(t2) && t2.parent === section) doneTops.push(t2);
        }
        await verifyUnit({ unit, top, comps, base, made, props: propsMade, section, guard, guardIds: guardIdsOf(unit), doneTops, icons });
        made.set(unit.id, comps);
        madeIcons.set(unit.id, icons);
        ur.state = "done";
        half = null;
        doneCount++;
        if (!await save()) {
          ur.state = "failed";
          ur.error = "save";
          break;
        }
      } catch (e) {
        const code = e instanceof Error ? e.message : "error";
        if (code === "cancel") {
          canceled = true;
          break;
        }
        const left = [];
        for (const id of [...ur.nodeIds].reverse()) {
          const nd = await figma.getNodeByIdAsync(id).catch(() => null);
          try {
            if (alive4(nd)) nd.remove();
          } catch (e2) {
            left.push(id);
          }
        }
        ur.nodeIds = left;
        ur.state = "failed";
        ur.error = code === "changed" ? "changed" : code === "childFail" ? "childFail" : code === "mapFail" ? "mapFail" : code === "propFail" ? "propFail" : code === "verify" ? "verify" : "error";
        half = null;
        doneCount++;
        if (!await save()) break;
      }
    }
    if (!saveOk) {
      for (const u of rec.units) if (u.state === "todo") {
        u.state = "failed";
        u.error = "save";
      }
    }
    if (canceled) {
      const keep = await io.askKeep();
      if (!keep) {
        const left = await removeRun(rec, page, section);
        if (left.length) {
          rec.state = "canceled";
          if (alive4(section)) section.setPluginData(GEN_DONE_KEY, rec.runId);
          await save();
        } else await store.remove(fileName, rec.runId).catch(() => void 0);
        return { runId: rec.runId, kind: "rolled", form: "failed", ok: 0, cancel: 0, fail: 0, lines: [], deletable: false, left };
      }
      if (half) {
        half.state = "failed";
        half.error = "cancelHalf";
      }
      for (const u of rec.units) if (u.state === "todo") u.error = "cancelNone";
    }
    const sum = genResultSummary(rec);
    rec.state = canceled ? "canceled" : sum.form === "done" ? "done" : sum.form === "partial" ? "partial" : "failed";
    const hasNodes = rec.units.some((u) => u.nodeIds.length > 0);
    if (!hasNodes) {
      if (alive4(section) && !section.children.length) section.remove();
      if (rec.pageCreated && alive4(page) && !page.children.length && figma.root.children.length > 1) page.remove();
    } else if (alive4(section)) {
      if (section.children.length) {
        const w = Math.max(...section.children.map((c) => c.x + c.width)) + 40;
        const h = Math.max(...section.children.map((c) => c.y + c.height)) + 40;
        try {
          section.resizeWithoutConstraints(Math.max(1, w), Math.max(1, h));
        } catch (e) {
        }
      }
      section.setPluginData(GEN_DONE_KEY, rec.runId);
    }
    await save();
    const varsAfter = varsBefore === null ? null : await varSnapshot();
    const varChanged = varsBefore !== null && varsAfter !== null && varsBefore !== varsAfter;
    return __spreadValues({ runId: rec.runId, kind: "result", form: sum.form, ok: sum.ok, cancel: sum.cancel, fail: sum.fail, lines: sum.lines, deletable: hasNodes, left: [] }, varChanged ? { varChanged: true } : {});
  }
  async function removeRun(rec, page, section) {
    const left = section ? await sweepLeftovers(rec, section, new Set(rec.units.filter((u) => u.state === "todo").map((u) => u.unitId))) : [];
    for (const u of [...rec.units].reverse()) {
      if (!u.nodeIds.length) continue;
      const nodes = (await Promise.all(u.nodeIds.map((id) => figma.getNodeByIdAsync(id).catch(() => null)))).filter(alive4);
      const comps = nodes.filter((x) => x.type === "COMPONENT");
      const own = new Set(nodes.map((x) => x.id));
      const inOwn = (i) => {
        for (let p = i.parent; p; p = p.parent) if (own.has(p.id)) return true;
        return false;
      };
      let used = false;
      for (const c of comps) {
        const inst = await c.getInstancesAsync().catch(() => []);
        const icon = !!c.getPluginData(GEN_ICON_KEY);
        if (inst.some((i) => alive4(i) && !(icon && inOwn(i)))) {
          used = true;
          break;
        }
      }
      if (used) {
        left.push({ name: u.name, reason: "hasInstance" });
        continue;
      }
      let failed = false;
      for (const nd of [...nodes].reverse()) {
        if (!alive4(nd)) continue;
        if (nd.getPluginData(GEN_RUN_KEY) !== rec.runId) continue;
        try {
          nd.remove();
        } catch (e) {
          failed = true;
        }
      }
      if (failed) left.push({ name: u.name, reason: "deleteFail" });
      else u.nodeIds = [];
    }
    if (alive4(section) && section.getPluginData(GEN_RUN_KEY) === rec.runId && !section.children.length) section.remove();
    if (rec.pageCreated && alive4(page) && !page.children.length && page.getPluginData(GEN_RUN_KEY) === rec.runId && figma.root.children.length > 1) page.remove();
    return left;
  }
  async function hasInstances(n) {
    const comps = n.type === "COMPONENT" ? [n] : n.type === "COMPONENT_SET" ? n.children.filter((c) => c.type === "COMPONENT") : [];
    for (const c of comps) {
      const inst = await c.getInstancesAsync().catch(() => []);
      if (inst.some((i) => alive4(i))) return true;
    }
    return false;
  }
  async function sweepLeftovers(rec, section, todo) {
    var _a;
    const left = [];
    if (!alive4(section) || !todo.size) return left;
    const tracked = new Set(rec.units.flatMap((u) => u.nodeIds));
    const nameOf = new Map(rec.units.map((u) => [u.unitId, u.name]));
    const kids = [...section.children].sort((x, y) => Number(!!x.getPluginData(GEN_ICON_KEY)) - Number(!!y.getPluginData(GEN_ICON_KEY)));
    for (const c of kids) {
      if (!alive4(c) || tracked.has(c.id) || c.getPluginData(GEN_RUN_KEY) !== rec.runId) continue;
      const unitId = c.getPluginData(GEN_UNIT_KEY);
      if (!unitId || !todo.has(unitId)) continue;
      const name = (_a = nameOf.get(unitId)) != null ? _a : c.name;
      if (await hasInstances(c)) {
        left.push({ name, reason: "hasInstance" });
        continue;
      }
      try {
        c.remove();
      } catch (e) {
        left.push({ name, reason: "deleteFail" });
      }
    }
    return left;
  }
  async function clearRun(fileName, runId, kv, now) {
    var _a;
    const store = createGenStore(kv, now);
    const rec = await store.get(fileName, runId);
    if (!rec) throw new Error("cg.err.genGone");
    const section = await figma.getNodeByIdAsync(rec.sectionId).catch(() => null);
    const page = alive4(section) ? section.parent : (_a = figma.root.children.find((p) => p.name === COMPONENTS_PAGE)) != null ? _a : null;
    const left = await removeRun(rec, page, alive4(section) ? section : null);
    if (!left.length) await store.remove(fileName, runId).catch(() => void 0);
    else {
      rec.state = "canceled";
      if (alive4(section)) section.setPluginData(GEN_DONE_KEY, rec.runId);
      await store.save(rec).catch(() => void 0);
    }
    return left;
  }
  async function scanRecovery(fileName, kv, now) {
    const store = createGenStore(kv, now);
    await store.prune(fileName).catch(() => void 0);
    const recs = await store.list(fileName);
    const page = figma.root.children.find((p) => p.name === COMPONENTS_PAGE);
    const sections = [];
    if (page) {
      try {
        await page.loadAsync();
      } catch (e) {
      }
      for (const c of page.children) if (c.type === "SECTION" && c.getPluginData(GEN_RUN_KEY) && !c.getPluginData(GEN_DONE_KEY)) sections.push(c);
    }
    const rows = [];
    for (const s of sections) {
      const runId = s.getPluginData(GEN_RUN_KEY);
      const r = recs.find((x) => x.runId === runId);
      if (!r) {
        rows.push({ runId, sectionName: s.name, orphan: true });
        continue;
      }
      if (r.state === "failed" && r.lostSection) {
        r.state = "running";
        delete r.lostSection;
        await store.save(r).catch(() => void 0);
      }
      if (r.state !== "running") continue;
      const p = r.units.filter((u) => u.state !== "held");
      rows.push({ runId, sectionName: s.name, startedAt: r.startedAt, i: r.units.filter((u) => u.state === "done" || u.state === "failed").length, m: p.length, orphan: false });
    }
    for (const r of recs) {
      if (r.state !== "running" || sections.some((s2) => s2.getPluginData(GEN_RUN_KEY) === r.runId)) continue;
      const s = await figma.getNodeByIdAsync(r.sectionId).catch(() => null);
      if (alive4(s)) continue;
      r.state = "failed";
      r.lostSection = true;
      await store.save(r).catch(() => void 0);
    }
    return rows.sort((a, b) => {
      var _a, _b;
      return ((_a = b.startedAt) != null ? _a : 0) - ((_b = a.startedAt) != null ? _b : 0);
    });
  }

  // src/component/applyplan.ts
  var hintSig = (members) => members.map((m) => `${m.nodeId}=${m.combo}`).sort().join("|");
  function applySummary(targets) {
    var _a;
    const ok = [];
    const cancel = [];
    const fail = [];
    for (const t2 of targets) {
      if (t2.state === "done" || t2.state === "reverted") {
        ok.push({ name: t2.name, kind: "ok" });
        continue;
      }
      if (t2.state === "canceled" || t2.state === "todo") {
        cancel.push({ name: t2.name, kind: "cancel", reason: "cancel" });
        continue;
      }
      fail.push({ name: t2.name, kind: "fail", reason: (_a = t2.error) != null ? _a : t2.state === "restore" ? "restore" : "error" });
    }
    const bad = cancel.length + fail.length;
    return {
      form: bad === 0 ? "done" : ok.length === 0 ? "failed" : "partial",
      ok: ok.length,
      cancel: cancel.length,
      fail: fail.length,
      lines: [...fail, ...cancel, ...ok],
      revertable: revertTargets(targets).length
    };
  }
  function revertTargets(targets) {
    return targets.filter((t2) => t2.state !== "reverted" && (t2.state === "done" || t2.state === "restore" || !!t2.hiddenLeft));
  }
  var CG_APPLY_PREFIX = "cg.apply/";
  var cgApplyFilePrefix = (fileName) => `${CG_APPLY_PREFIX}${encodeURIComponent(fileName)}/`;
  var cgApplyKey = (fileName, applyRunId) => `${cgApplyFilePrefix(fileName)}${applyRunId}`;
  var APPLY_KEEP_MS = 30 * 24 * 3600 * 1e3;
  function isApplyRecord(x) {
    const r = x;
    return !!r && typeof r === "object" && r.v === 1 && typeof r.applyRunId === "string" && Array.isArray(r.targets) && r.targets.every((t2) => !!t2 && typeof t2 === "object");
  }
  function createApplyStore(kv, now = () => Date.now()) {
    return {
      async save(rec) {
        await setWithRoom(kv, rec.fileName, cgApplyKey(rec.fileName, rec.applyRunId), __spreadProps(__spreadValues({}, rec), { savedAt: now() }));
      },
      async list(fileName) {
        const out = [];
        for (const k of await kv.keysAsync()) {
          if (!k.startsWith(cgApplyFilePrefix(fileName))) continue;
          const r = await kv.getAsync(k).catch(() => null);
          if (isApplyRecord(r)) out.push(r);
        }
        return out.sort((x, y) => y.startedAt - x.startedAt);
      },
      /** 끝난 기록(running 아님)은 30일 뒤 지운다(§8.4 — cg.gen/과 같은 보관). */
      async prune(fileName) {
        const t2 = now();
        for (const r of await this.list(fileName)) if (r.state !== "running" && t2 - r.savedAt > APPLY_KEEP_MS) await kv.deleteAsync(cgApplyKey(fileName, r.applyRunId)).catch(() => void 0);
      }
    };
  }
  function parseJournal(raw) {
    if (!raw) return [];
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v.filter((e) => !!e && typeof e === "object" && typeof e.originalId === "string") : [];
    } catch (e) {
      return [];
    }
  }
  var putJournal = (list, e) => [...list.filter((x) => x.originalId !== e.originalId), e];
  var dropJournal = (list, originalId) => list.filter((x) => x.originalId !== originalId);
  function recoveryKind(x) {
    if (!x.originalAlive) return x.journal ? "drop" : "none";
    if (x.originalVisible && !x.instanceAlive) return x.journal ? "drop" : "none";
    if (x.journal === "hidden") return x.instanceAlive ? "hiddenUnchecked" : "manual";
    if (x.journal) return x.originalVisible ? "instOnly" : "manual";
    if (x.mutual) return "none";
    return x.originalVisible ? "instOnly" : "manual";
  }

  // src/component/applyvars.ts
  var VAR_KEYS = [
    "width",
    "height",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "itemSpacing",
    "topLeftRadius",
    "topRightRadius",
    "bottomLeftRadius",
    "bottomRightRadius",
    "strokeWeight",
    "strokeTopWeight",
    "strokeRightWeight",
    "strokeBottomWeight",
    "strokeLeftWeight",
    "fontSize"
  ];
  var PAD2 = /* @__PURE__ */ new Set(["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"]);
  var SIDES = /* @__PURE__ */ new Set(["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"]);
  var CORNERS3 = /* @__PURE__ */ new Set(["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]);
  var r24 = (x) => Math.round(x * 100) / 100;
  var get = (n, k) => {
    try {
      return n[k];
    } catch (e) {
      return void 0;
    }
  };
  var has = (n, k) => {
    try {
      return k in n;
    } catch (e) {
      return false;
    }
  };
  function keysFor(t2, i) {
    var _a;
    const out = [];
    const lm = String((_a = get(t2, "layoutMode")) != null ? _a : "NONE");
    const strokeOn = Array.isArray(get(t2, "strokes")) && get(t2, "strokes").some((p) => p && p.visible !== false);
    const sw = get(t2, "strokeWeight");
    for (const k of VAR_KEYS) {
      if (!has(t2, k) || !has(i, k)) continue;
      if (k === "width" || k === "height") {
        if (t2.type === "TEXT") continue;
        const sizing = get(t2, k === "width" ? "layoutSizingHorizontal" : "layoutSizingVertical");
        if (sizing !== "FIXED") continue;
      } else if (PAD2.has(k)) {
        if (lm === "NONE") continue;
      } else if (k === "itemSpacing") {
        if (lm !== "HORIZONTAL" && lm !== "VERTICAL" || get(t2, "primaryAxisAlignItems") === "SPACE_BETWEEN") continue;
      } else if (k === "strokeWeight") {
        if (!strokeOn || typeof sw !== "number") continue;
      } else if (SIDES.has(k)) {
        if (!strokeOn) continue;
      } else if (k === "fontSize") {
        if (t2.type !== "TEXT" || i.type !== "TEXT") continue;
      } else if (CORNERS3.has(k)) {
      }
      out.push(k);
    }
    return out;
  }
  var idsOf2 = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((a) => a == null ? void 0 : a.id).filter((x) => typeof x === "string");
  function textSegs(n) {
    var _a;
    const t2 = n;
    try {
      if (typeof t2.getStyledTextSegments === "function" && t2.characters.length) {
        return t2.getStyledTextSegments(["fontSize", "boundVariables"]).map((s) => {
          var _a2, _b, _c;
          return {
            start: s.start,
            end: s.end,
            size: typeof s.fontSize === "number" ? r24(s.fontSize) : null,
            id: (_c = (_b = (_a2 = s.boundVariables) == null ? void 0 : _a2.fontSize) == null ? void 0 : _b.id) != null ? _c : null
          };
        });
      }
    } catch (e) {
    }
    const fs = get(n, "fontSize");
    const ids = idsOf2((_a = get(n, "boundVariables")) == null ? void 0 : _a.fontSize);
    return [{ start: 0, end: -1, size: typeof fs === "number" ? r24(fs) : null, id: ids.length === 1 ? ids[0] : ids.length ? ids.join(",") : null }];
  }
  function linkOf(n, k) {
    var _a;
    if (k === "fontSize" && n.type === "TEXT") return JSON.stringify(textSegs(n).map((s) => [s.start, s.end, s.id]));
    const ids = idsOf2((_a = get(n, "boundVariables")) == null ? void 0 : _a[k]);
    return JSON.stringify(ids);
  }
  function valueOf2(n, k) {
    if (k === "fontSize" && n.type === "TEXT") return JSON.stringify(textSegs(n).map((s) => [s.start, s.end, s.size]));
    const v = get(n, k);
    return typeof v === "number" ? String(r24(v)) : "x";
  }
  function sourceOf2(t2, k) {
    var _a;
    if (k === "fontSize" && t2.type === "TEXT") {
      const ids2 = new Set(textSegs(t2).map((s) => s.id));
      if (ids2.size !== 1) return void 0;
      return [...ids2][0];
    }
    const ids = [...new Set(idsOf2((_a = get(t2, "boundVariables")) == null ? void 0 : _a[k]))];
    if (!ids.length) return null;
    return ids.length === 1 ? ids[0] : void 0;
  }
  async function isIconSpot(t2, i) {
    if (i.type !== "INSTANCE" || t2.type !== "FRAME" && t2.type !== "GROUP") return false;
    try {
      const m = await i.getMainComponentAsync();
      return !!m && !!m.getPluginData(GEN_ICON_KEY);
    } catch (e) {
      return false;
    }
  }
  async function loadFonts2(i) {
    const t2 = i;
    const fonts = t2.characters.length ? t2.getRangeAllFontNames(0, t2.characters.length) : t2.fontName === figma.mixed ? [] : [t2.fontName];
    for (const f of fonts) await figma.loadFontAsync(f);
  }
  async function syncVarLinks(t2, i, root = true) {
    var _a, _b, _c, _d;
    if (!root && await isIconSpot(t2, i)) return;
    for (const k of keysFor(t2, i)) {
      if (linkOf(t2, k) === linkOf(i, k)) continue;
      const src = sourceOf2(t2, k);
      if (src === void 0) continue;
      try {
        const v = src === null ? null : await ((_b = (_a = figma.variables) == null ? void 0 : _a.getVariableByIdAsync) == null ? void 0 : _b.call(_a, src));
        if (src !== null && !v) continue;
        if (k === "fontSize") await loadFonts2(i);
        i.setBoundVariable(k, v != null ? v : null);
      } catch (e) {
      }
    }
    const a = (_c = t2.children) != null ? _c : [];
    const b = (_d = i.children) != null ? _d : [];
    for (let x = 0; x < Math.min(a.length, b.length); x++) await syncVarLinks(a[x], b[x], false);
  }
  async function sameVarLinks(t2, i, root = true) {
    var _a, _b;
    if (!root && await isIconSpot(t2, i)) return true;
    for (const k of keysFor(t2, i)) {
      if (linkOf(t2, k) !== linkOf(i, k)) return false;
      if (valueOf2(t2, k) !== valueOf2(i, k)) return false;
    }
    const a = (_a = t2.children) != null ? _a : [];
    const b = (_b = i.children) != null ? _b : [];
    for (let x = 0; x < Math.min(a.length, b.length); x++) if (!await sameVarLinks(a[x], b[x], false)) return false;
    return true;
  }

  // src/component/apply.ts
  var JOURNAL_KEY = "dsl.cg.journal";
  var ORIGINAL_KEY = "dsl.cg.original";
  var REPLACED_KEY = "dsl.cg.replacedBy";
  var APPLY_RUN_KEY = "dsl.cg.run";
  var alive5 = (n) => !!n && !n.removed;
  var get2 = async (id) => {
    if (!id) return null;
    const n = await figma.getNodeByIdAsync(id).catch(() => null);
    return alive5(n) ? n : null;
  };
  var readJournal = () => parseJournal(figma.root.getPluginData(JOURNAL_KEY));
  var writeJournal = (list) => figma.root.setPluginData(JOURNAL_KEY, list.length ? JSON.stringify(list) : "");
  function journalSet(e) {
    writeJournal(putJournal(readJournal(), e));
  }
  function journalDrop(originalId) {
    writeJournal(dropJournal(readJournal(), originalId));
  }
  async function runVariants(rec) {
    var _a, _b;
    const out = [];
    const byId = new Map(rec.plan.units.map((u) => [u.id, u]));
    for (const ur of rec.units) {
      if (ur.state !== "done") continue;
      const u = byId.get(ur.unitId);
      if (!u) continue;
      const nodes = (await Promise.all(ur.nodeIds.map((id) => get2(id)))).filter(Boolean);
      const icons = /* @__PURE__ */ new Map();
      for (const n of nodes) if (n.type === "COMPONENT" && n.getPluginData(GEN_ICON_KEY)) icons.set(n.getPluginData(GEN_ICON_KEY), n);
      const extra = ((_a = u.iconSlots) == null ? void 0 : _a.length) ? { icons, slots: u.iconSlots.map((sl) => sl.path) } : {};
      if (u.kind === "set") {
        const set = nodes.find((n) => n.type === "COMPONENT_SET");
        if (!set) continue;
        for (const m of u.variants.members) {
          if (!u.variants.selected.includes(m.combo)) continue;
          const vn = variantName(u, m.combo);
          const c = set.children.find((x) => x.type === "COMPONENT" && x.name === vn);
          if (c) out.push(__spreadValues({ unitId: u.id, combo: m.combo, node: c, label: `${set.name} \xB7 ${vn}`, isDefault: m.combo === u.variants.defaultCombo, sourceId: m.nodeId }, extra));
        }
      } else {
        const c = nodes.find((n) => n.type === "COMPONENT" && !n.getPluginData(GEN_ICON_KEY));
        const m = u.variants.members[0];
        if (c && m) out.push(__spreadValues(__spreadValues({ unitId: u.id, combo: m.combo, node: c, label: c.name, isDefault: true, sourceId: m.nodeId }, ((_b = u.swapMembers) == null ? void 0 : _b.length) ? { sourceIds: u.swapMembers.map((s) => s.nodeId) } : {}), extra));
      }
    }
    return out;
  }
  function hintFits(u, h) {
    return !!u && u.kind === "set" && u.variants.selected.includes(h.combo) && hintSig(u.variants.members) === h.sig;
  }
  var kindOf = (t2) => t2 === "COMPONENT" || t2 === "COMPONENT_SET" ? "FRAME" : t2;
  function sameStructure(t2, v, root = true) {
    var _a, _b;
    if (v.type === "INSTANCE") return t2.type === "INSTANCE" || t2.type === "FRAME" || t2.type === "GROUP" || root;
    if (kindOf(t2.type) !== kindOf(v.type)) return false;
    const lm = (n) => {
      var _a2;
      return "layoutMode" in n ? String((_a2 = n.layoutMode) != null ? _a2 : "NONE") : "NONE";
    };
    if (lm(t2) !== lm(v)) return false;
    const a = (_a = t2.children) != null ? _a : [];
    const b = (_b = v.children) != null ? _b : [];
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameStructure(a[i], b[i], false)) return false;
    return true;
  }
  function hasMissingFont(n) {
    var _a;
    if (n.type === "TEXT" && n.hasMissingFont) return true;
    return ((_a = n.children) != null ? _a : []).some((c) => hasMissingFont(c));
  }
  var LAYOUT_PARENTS = /* @__PURE__ */ new Set(["PAGE", "FRAME", "SECTION", "GROUP"]);
  async function excludeOf(n, containerId, v) {
    var _a, _b, _c, _d;
    if (!n) return "gone";
    if (n.id === containerId) return "container";
    if (n.getPluginData(ORIGINAL_KEY)) return "applied";
    const rb = n.getPluginData(REPLACED_KEY);
    if (rb && await get2(rb)) return "applied";
    if (n.type === "INSTANCE") return "isInstance";
    if (n.type === "COMPONENT" || n.type === "COMPONENT_SET") return "inComponent";
    let hidden = n.visible === false;
    let lockedUp = n.locked === true;
    for (let p = n.parent; p && p.type !== "PAGE" && p.type !== "DOCUMENT"; p = p.parent) {
      if (p.type === "COMPONENT" || p.type === "COMPONENT_SET") return "inComponent";
      if (p.type === "INSTANCE") return "inInstance";
      if (p.visible === false) hidden = true;
      if (p.locked === true) lockedUp = true;
    }
    if (hidden) return "hidden";
    if (lockedUp) return "locked";
    if (!v) return "noMatch";
    if (!sameStructure(n, v.node)) return "structure";
    if (!n.parent || !LAYOUT_PARENTS.has(n.parent.type) || Math.round(("rotation" in n ? n.rotation : 0) || 0) !== 0) return "layout";
    if (hasMissingFont(n)) return "values";
    for (const sp of (_a = v.slots) != null ? _a : []) {
      let x = n;
      for (const i of sp) x = (_c = ((_b = x == null ? void 0 : x.children) != null ? _b : [])[i]) != null ? _c : null;
      if (!x || x.type !== "FRAME" && x.type !== "GROUP" || !((_d = v.icons) == null ? void 0 : _d.has(iconKeyOf(x)))) return "iconMissing";
    }
    return null;
  }
  function ancestors(n) {
    const out = [];
    for (let p = n == null ? void 0 : n.parent; p && p.type !== "PAGE" && p.type !== "DOCUMENT"; p = p.parent) out.push(p.id);
    return out;
  }
  function optionsFor(n, vs) {
    if (!n || !("children" in n)) return [];
    return vs.filter((v) => sameStructure(n, v.node)).map((v) => {
      var _a;
      return { unitId: v.unitId, combo: v.combo, label: v.label, isDefault: v.isDefault, own: v.sourceId === n.id || !!((_a = v.sourceIds) == null ? void 0 : _a.includes(n.id)) };
    });
  }
  async function loadRun(c) {
    const rec = await createGenStore(c.kv, c.now).get(c.fileName, c.generationRunId);
    if (!rec) throw new Error("cg.err.genGone");
    return { rec, vs: await runVariants(rec) };
  }
  async function checkOne(c, vs, nodeId, pick) {
    var _a, _b, _c, _d, _e;
    const n = await get2(nodeId);
    const v = pick.unitId ? (_a = vs.find((x) => x.unitId === pick.unitId && x.combo === pick.combo)) != null ? _a : null : null;
    return {
      nodeId,
      name: (_b = n == null ? void 0 : n.name) != null ? _b : "",
      anc: ancestors(n),
      unitId: (_c = v == null ? void 0 : v.unitId) != null ? _c : null,
      combo: (_d = v == null ? void 0 : v.combo) != null ? _d : null,
      label: (_e = v == null ? void 0 : v.label) != null ? _e : "",
      ex: await excludeOf(n, c.containerId, v),
      options: optionsFor(n, vs)
    };
  }
  async function checkTargets(c, targets, seed) {
    var _a;
    const { vs } = await loadRun(c);
    const seeds = [];
    if (seed) for (const v of vs) for (const id of (_a = v.sourceIds) != null ? _a : [v.sourceId]) seeds.push(await checkOne(c, vs, id, v));
    const checks = [];
    for (const t2 of targets) checks.push(await checkOne(c, vs, t2.nodeId, t2));
    return { seed: seeds, checks };
  }
  async function pickTargets(c, one, hints) {
    var _a, _b, _c;
    const sel = figma.currentPage.selection;
    if (!sel.length) return { error: one ? "notOne" : "none", checks: [] };
    if (one && sel.length !== 1) return { error: "notOne", checks: [] };
    const { rec, vs } = await loadRun(c);
    const byId = new Map(rec.plan.units.map((u) => [u.id, u]));
    const checks = [];
    for (const s of sel) {
      const n = s;
      const opts = optionsFor(n, vs);
      let pick = { unitId: null, combo: null };
      if (!one) {
        const h = hints[n.id];
        const own = opts.find((o) => o.own);
        const hinted = h && hintFits(byId.get(h.unitId), h) ? opts.find((o) => o.unitId === h.unitId && o.combo === h.combo) : void 0;
        const first = (_a = opts[0]) == null ? void 0 : _a.unitId;
        const auto = (_c = (_b = own != null ? own : hinted) != null ? _b : opts.find((o) => o.unitId === first && o.isDefault)) != null ? _c : opts[0];
        if (auto) pick = auto;
      }
      checks.push(await checkOne(c, vs, n.id, pick));
    }
    return { checks };
  }
  var lastApply = null;
  var round3 = (x) => Math.round(x);
  var sameBox = (a, b) => !!a && !!b && round3(a.x) === round3(b.x) && round3(a.y) === round3(b.y) && round3(a.width) === round3(b.width) && round3(a.height) === round3(b.height);
  var paintsKey2 = (n, k) => {
    try {
      const v = n[k];
      return typeof v === "symbol" ? "mixed" : JSON.stringify(v != null ? v : null);
    } catch (e) {
      return "";
    }
  };
  async function mainOf(n) {
    if (n.type !== "INSTANCE") return null;
    try {
      return await n.getMainComponentAsync();
    } catch (e) {
      return null;
    }
  }
  var mainSig = (m) => m ? m.key || m.id : null;
  async function iconSpot(t2, i) {
    if (i.type !== "INSTANCE" || t2.type !== "FRAME" && t2.type !== "GROUP") return null;
    const m = await mainOf(i);
    return m && m.getPluginData(GEN_ICON_KEY) ? m : null;
  }
  async function copyValues(t2, i, root = true) {
    var _a, _b;
    if (!root && await iconSpot(t2, i)) {
      if (i.visible !== t2.visible) i.visible = t2.visible;
      return;
    }
    if (!root && t2.type === "INSTANCE" && i.type === "INSTANCE") {
      const tm = await mainOf(t2);
      const im = await mainOf(i);
      if (tm && mainSig(tm) !== mainSig(im)) {
        try {
          i.swapComponent(tm);
        } catch (e) {
        }
      }
    }
    if (i.visible !== t2.visible) i.visible = t2.visible;
    if (t2.type === "TEXT" && i.type === "TEXT") {
      const tt = t2;
      const it = i;
      if (tt.characters !== it.characters) {
        const fonts = it.characters.length ? it.getRangeAllFontNames(0, it.characters.length) : it.fontName === figma.mixed ? [] : [it.fontName];
        for (const f of fonts) await figma.loadFontAsync(f);
        it.characters = tt.characters;
      }
    }
    for (const k of ["fills", "strokes"]) {
      if (!(k in t2) || !(k in i)) continue;
      const tv = t2[k];
      if (typeof tv === "symbol") continue;
      if (paintsKey2(t2, k) !== paintsKey2(i, k)) i[k] = tv;
    }
    const a = (_a = t2.children) != null ? _a : [];
    const b = (_b = i.children) != null ? _b : [];
    for (let x = 0; x < Math.min(a.length, b.length); x++) await copyValues(a[x], b[x], false);
  }
  async function verifyBeforeHide(t2, i, root = true) {
    var _a, _b;
    if (root) {
      if (round3(t2.width) !== round3(i.width) || round3(t2.height) !== round3(i.height)) return false;
      for (const k of ["layoutAlign", "layoutGrow", "layoutPositioning"]) {
        if (k in t2 && t2[k] !== i[k]) return false;
      }
    }
    if (!root) {
      const im = await iconSpot(t2, i);
      if (im) return t2.visible === i.visible && im.getPluginData(GEN_ICON_KEY) === iconKeyOf(t2) && round3(t2.width) === round3(i.width) && round3(t2.height) === round3(i.height);
    }
    if (!root && t2.type === "INSTANCE" && i.type === "INSTANCE") {
      const tm = mainSig(await mainOf(t2));
      if (!tm || tm !== mainSig(await mainOf(i))) return false;
    }
    if (t2.visible !== i.visible) return false;
    if (t2.type === "TEXT" && i.type === "TEXT" && t2.characters !== i.characters) return false;
    for (const k of ["fills", "strokes"]) if (k in t2 && k in i && paintsKey2(t2, k) !== paintsKey2(i, k)) return false;
    const a = (_a = t2.children) != null ? _a : [];
    const b = (_b = i.children) != null ? _b : [];
    for (let x = 0; x < Math.min(a.length, b.length); x++) if (!await verifyBeforeHide(a[x], b[x], false)) return false;
    return true;
  }
  async function restoreAfterHide(orig, inst, originalVisible) {
    try {
      orig.visible = originalVisible;
    } catch (e) {
    }
    const again = await get2(orig.id);
    if (!again || again.visible !== originalVisible) return false;
    if (inst && alive5(inst)) {
      try {
        inst.remove();
      } catch (e) {
        return false;
      }
    }
    try {
      orig.setPluginData(REPLACED_KEY, "");
    } catch (e) {
    }
    return true;
  }
  async function runApply(c, io) {
    var _a;
    const store = createApplyStore(io.kv, io.now);
    const applyRunId = `a${io.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const rec = {
      v: 1,
      applyRunId,
      generationRunId: c.generationRunId,
      fileName: c.fileName,
      startedAt: io.now(),
      savedAt: io.now(),
      state: "running",
      targets: c.targets.map((t2) => ({ originalId: t2.nodeId, instanceId: null, name: t2.name, state: "todo", originalVisible: true }))
    };
    const { vs } = await loadRun(c);
    try {
      await store.save(rec);
    } catch (e) {
      throw new Error("cg.err.applySave");
    }
    lastApply = rec;
    let stopped = false;
    for (let k = 0; k < c.targets.length; k++) {
      const t2 = c.targets[k];
      const tr = rec.targets[k];
      if (stopped || io.cancelRequested()) {
        tr.state = "canceled";
        tr.error = "cancel";
        continue;
      }
      io.progress({ i: k + 1, n: c.targets.length, name: t2.name });
      const orig = await get2(t2.nodeId);
      const v = (_a = vs.find((x) => x.unitId === t2.unitId && x.combo === t2.combo)) != null ? _a : null;
      if (!orig || await excludeOf(orig, c.containerId, v) || !v) {
        tr.state = "failed";
        tr.error = "changed";
        continue;
      }
      tr.originalVisible = orig.visible;
      const before = orig.absoluteBoundingBox ? __spreadValues({}, orig.absoluteBoundingBox) : null;
      const entry = { runId: applyRunId, originalId: orig.id, instanceId: null, state: "started", originalVisible: orig.visible, name: t2.name };
      let inst = null;
      let hidden = false;
      try {
        journalSet(entry);
        const parent = orig.parent;
        const idx = parent.children.indexOf(orig);
        const made = v.node.createInstance();
        parent.insertChild(idx + 1, made);
        made.setPluginData(ORIGINAL_KEY, orig.id);
        made.setPluginData(APPLY_RUN_KEY, applyRunId);
        inst = made;
        tr.instanceId = made.id;
        journalSet(__spreadProps(__spreadValues({}, entry), { instanceId: made.id, state: "placed" }));
        const o = orig;
        for (const key of ["layoutAlign", "layoutGrow", "layoutPositioning", "constraints"]) {
          try {
            if (key in o) made[key] = o[key];
          } catch (e) {
          }
        }
        made.x = o.x;
        made.y = o.y;
        if (round3(made.width) !== round3(o.width) || round3(made.height) !== round3(o.height)) made.resize(o.width, o.height);
        if (await setInstanceValues(made, orig, (k2) => {
          var _a2;
          return (_a2 = v.icons) == null ? void 0 : _a2.get(k2);
        }) !== "ok") throw new Error("verify");
        await copyValues(orig, inst);
        await syncVarLinks(orig, inst);
        if (!await verifyBeforeHide(orig, inst)) throw new Error("verify");
        if (!await sameVarLinks(orig, inst)) throw new Error("verify");
        orig.setPluginData(REPLACED_KEY, made.id);
        journalSet(__spreadProps(__spreadValues({}, entry), { instanceId: made.id, state: "linked" }));
        orig.visible = false;
        hidden = true;
        journalSet(__spreadProps(__spreadValues({}, entry), { instanceId: made.id, state: "hidden" }));
        await io.yieldNow();
        const o2 = await get2(orig.id);
        const i2 = await get2(made.id);
        if (!o2 || o2.visible !== false || !i2 || !sameBox(before, i2.absoluteBoundingBox)) throw new Error("verify");
        tr.state = "done";
        try {
          await store.save(rec);
        } catch (e) {
          tr.state = "failed";
          tr.error = "save";
          tr.hiddenLeft = true;
          stopped = true;
          continue;
        }
        journalDrop(orig.id);
      } catch (e) {
        if (!hidden) {
          try {
            if (inst && alive5(inst)) inst.remove();
          } catch (e2) {
          }
          try {
            orig.setPluginData(REPLACED_KEY, "");
          } catch (e2) {
          }
          journalDrop(orig.id);
          tr.state = "failed";
          tr.error = "kept";
          tr.instanceId = null;
        } else if (await restoreAfterHide(orig, inst, entry.originalVisible)) {
          journalDrop(orig.id);
          tr.state = "failed";
          tr.error = "restored";
          tr.instanceId = null;
        } else {
          tr.state = "restore";
          tr.error = "restore";
        }
      }
      await io.yieldNow();
    }
    const sum = applySummary(rec.targets);
    rec.state = rec.targets.some((x) => x.state === "canceled") ? "canceled" : sum.form === "done" ? "done" : sum.form === "partial" ? "partial" : "failed";
    await store.save(rec).catch(() => void 0);
    return __spreadValues({ applyRunId }, sum);
  }
  async function revertApply(applyRunId, kv, now) {
    const rec = lastApply;
    if (!rec || rec.applyRunId !== applyRunId) throw new Error("cg.err.applyGone");
    const store = createApplyStore(kv, now);
    const left = [];
    for (const tr of revertTargets(rec.targets)) {
      const orig = await get2(tr.originalId);
      const inst = await get2(tr.instanceId);
      if (!orig) {
        left.push({ name: tr.name, reason: "error" });
        continue;
      }
      const rb = orig.getPluginData(REPLACED_KEY);
      if (inst) {
        if (rb && rb !== inst.id || inst.getPluginData(ORIGINAL_KEY) !== orig.id) {
          left.push({ name: tr.name, reason: "mismatch" });
          continue;
        }
        if (!await restoreAfterHide(orig, inst, tr.originalVisible)) {
          left.push({ name: tr.name, reason: "restore" });
          continue;
        }
      } else if (orig.visible !== tr.originalVisible) {
        left.push({ name: tr.name, reason: "mismatch" });
        continue;
      } else {
        try {
          orig.setPluginData(REPLACED_KEY, "");
        } catch (e) {
        }
      }
      tr.state = "reverted";
      tr.hiddenLeft = false;
      try {
        await store.save(rec);
        journalDrop(orig.id);
      } catch (e) {
        left.push({ name: tr.name, reason: "saveOnly" });
      }
    }
    return { left, summary: applySummary(rec.targets) };
  }
  async function scanApplyRecovery(fileName, kv, now) {
    var _a;
    await createApplyStore(kv, now).prune(fileName).catch(() => void 0);
    const rows = [];
    let journal = readJournal();
    const seen = /* @__PURE__ */ new Set();
    for (const e of [...journal]) {
      const orig = await get2(e.originalId);
      const inst = await get2(e.instanceId);
      seen.add(e.originalId);
      if (inst) seen.add(inst.id);
      const k = recoveryKind({ journal: e.state, originalAlive: !!orig, originalVisible: (orig == null ? void 0 : orig.visible) !== false, instanceAlive: !!inst, mutual: !!orig && !!inst && orig.getPluginData(REPLACED_KEY) === inst.id });
      if (k === "drop") {
        if (orig && orig.getPluginData(REPLACED_KEY) && !inst) {
          try {
            orig.setPluginData(REPLACED_KEY, "");
          } catch (e2) {
          }
        }
        journal = dropJournal(journal, e.originalId);
        continue;
      }
      if (k !== "none") rows.push({ originalId: e.originalId, instanceId: (_a = inst == null ? void 0 : inst.id) != null ? _a : null, name: e.name, kind: k });
    }
    writeJournal(journal);
    const found = figma.currentPage.findAllWithCriteria({ types: ["INSTANCE"], pluginData: { keys: [ORIGINAL_KEY] } }).filter((n) => !!n.getPluginData(ORIGINAL_KEY));
    for (const inst of found) {
      if (seen.has(inst.id)) continue;
      const orig = await get2(inst.getPluginData(ORIGINAL_KEY));
      if (!orig) continue;
      const k = recoveryKind({ journal: null, originalAlive: true, originalVisible: orig.visible !== false, instanceAlive: true, mutual: orig.getPluginData(REPLACED_KEY) === inst.id });
      if (k === "instOnly" || k === "manual") rows.push({ originalId: orig.id, instanceId: inst.id, name: orig.name, kind: k });
    }
    return rows;
  }
  async function fixApplyRow(row) {
    var _a;
    const orig = await get2(row.originalId);
    const inst = await get2(row.instanceId);
    const entry = readJournal().find((e) => e.originalId === row.originalId);
    if (!orig) {
      journalDrop(row.originalId);
      return "gone";
    }
    if (row.kind === "instOnly") {
      if (inst) {
        try {
          inst.remove();
        } catch (e) {
          return "deleteFail";
        }
      }
      if (orig.getPluginData(REPLACED_KEY) === row.instanceId) orig.setPluginData(REPLACED_KEY, "");
      journalDrop(row.originalId);
      return "done";
    }
    const ok = !!inst && orig.visible === false && orig.getPluginData(REPLACED_KEY) === inst.id && inst.getPluginData(ORIGINAL_KEY) === orig.id && round3(inst.width) === round3(orig.width) && round3(inst.height) === round3(orig.height);
    if (ok) {
      journalDrop(row.originalId);
      return "done";
    }
    if (await restoreAfterHide(orig, inst, (_a = entry == null ? void 0 : entry.originalVisible) != null ? _a : true)) {
      journalDrop(row.originalId);
      return "done";
    }
    return "restore";
  }

  // src/lib/uiSize.ts
  var UI_WIDTH = 560;
  var UI_WIDTHS = { default: UI_WIDTH, mini: 140, large: 880 };
  var UI_HEIGHT = { default: 570, mini: 104, large: 720 };
  var UI_SIZE_KEY = "dsl.uiSize";
  function normalizeUiSize(v) {
    return v === "mini" || v === "large" ? v : "default";
  }
  function uiWidth(mode) {
    return UI_WIDTHS[mode];
  }
  function uiHeight(mode) {
    return UI_HEIGHT[mode];
  }

  // src/lib/varTable.ts
  var NO_GROUP = t("list.noGroup");
  function cellKey2(c) {
    var _a;
    if (!c) return "";
    switch (c.kind) {
      case "color":
        return `c:${c.hex.toUpperCase()}:${Math.round(((_a = c.alpha) != null ? _a : 1) * 255)}`;
      case "number":
        return `n:${Number("value" in c ? c.value : c.text)}`;
      case "string":
        return `s:${c.text}`;
      case "bool":
        return `b:${"value" in c ? String(c.value) : c.text}`;
      case "alias":
        return `a:${"targetId" in c ? c.targetId : c.aliasId}`;
    }
  }
  var sameCell = (a, b) => cellKey2(a) === cellKey2(b);

  // src/code.ts
  perfLog("code.js start");
  figma.showUI(__html__, { width: UI_WIDTH, height: uiHeight("default"), themeColors: true });
  perfLog("showUI called");
  figma.clientStorage.deleteAsync(UI_SIZE_KEY).catch(() => {
  });
  var selection = () => figma.currentPage.selection;
  var DEV_TIER_KEY = "dsl.devTier";
  var CACHE_KEY = "dsl.licenseCache";
  var FLOOR_KEY = "dsl.licenseFloor";
  var LICENSE_TICK_MS = 10 * 60 * 1e3;
  var VERIFY_EVERY_TICKS = 6;
  var SETTINGS_KEY = "dsl.settings";
  var SETTINGS_DEFAULT = { base: 16, maxDepth: 8 };
  var devTier = "free";
  var cache = null;
  var bindCancel = false;
  var importCancel = false;
  var unusedCancel = false;
  var bindCancelTurn = 0;
  var bindFindTurn = 0;
  var bindChain = Promise.resolve();
  function acquireBind() {
    const prev = bindChain;
    let release = () => {
    };
    bindChain = new Promise((res) => release = res);
    return prev.then(() => release);
  }
  var bindLinkRunning = false;
  function effective() {
    if (cache && cache.userId === currentUserId()) {
      const ev = evaluateLicense(cache, Date.now());
      return { tier: ev.tier, source: "key", status: ev.status, expiresAt: cache.expiresAt, licenseExpiresAt: cache.licenseExpiresAt };
    }
    if (devTier !== "free") return { tier: devTier, source: "dev" };
    if (false) return { tier: "free", source: "dev" };
    return { tier: "free", source: "none" };
  }
  var currentTier = () => effective().tier;
  var sharedLocalMains = createSharedRead((sel) => collectLocalMains(sel));
  async function withLocalMains(sel, given) {
    const mains = await (given != null ? given : collectLocalMains(sel));
    const unitRoots = mains.units.flatMap((u) => u.roots);
    if (!unitRoots.length) return { mains, roots: [...sel], unitOf: /* @__PURE__ */ new Map() };
    const rootIds = new Set(unitRoots.map((r) => r.id));
    const insideUnit = (n) => {
      for (let p = n; p; p = p.parent) if (rootIds.has(p.id)) return true;
      return false;
    };
    const unitOf = /* @__PURE__ */ new Map();
    for (const u of mains.units) {
      const stack = [...u.roots];
      while (stack.length) {
        const n = stack.pop();
        if (!unitOf.has(n.id)) unitOf.set(n.id, u.id);
        if ("children" in n) for (const c of n.children) stack.push(c);
      }
    }
    return { mains, roots: [...sel.filter((r) => !insideUnit(r)), ...unitRoots], unitOf };
  }
  var unitsOfIds = (ids, unitOf) => {
    const out = [];
    for (const id of ids != null ? ids : []) {
      const u = unitOf.get(id);
      if (u && !out.includes(u)) out.push(u);
    }
    return out;
  };
  var isPaid = () => currentTier() === "paid";
  async function syncHiding() {
    try {
      return await syncGlobalHiding(isPaid());
    } catch (e) {
      console.warn("[S-3b] syncGlobalHiding", e);
      return 0;
    }
  }
  async function paidSemanticTarget(collectionId) {
    var _a;
    if (isPaid() || !collectionId) return false;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    return ((_a = ownedCollection(cols, "semantic")) == null ? void 0 : _a.id) === collectionId;
  }
  function requirePaid(feature, reqId) {
    if (isPaid()) return true;
    post(__spreadValues({ type: "PREMIUM_REQUIRED", feature }, reqId != null ? { reqId } : {}));
    return false;
  }
  function currentUserId() {
    try {
      const u = figma.currentUser;
      return u && typeof u.id === "string" && u.id ? u.id : null;
    } catch (e) {
      return null;
    }
  }
  function currentUserName() {
    var _a;
    try {
      const n = (_a = figma.currentUser) == null ? void 0 : _a.name;
      return typeof n === "string" && n ? n : void 0;
    } catch (e) {
      return void 0;
    }
  }
  var lastPostedTier = null;
  function postLicense(note2, reqId) {
    const e = effective();
    lastPostedTier = e.tier;
    post(__spreadProps(__spreadValues({
      type: "LICENSE_STATUS"
    }, reqId != null ? { reqId } : {}), {
      // 요청에 답할 때만(ia-v4 §4.11a ①) — 밀어 보내는 알림은 없음
      tier: e.tier,
      unlimited: e.tier === "paid",
      // Free/Paid 2티어 — 유료면 모든 기능 해금
      source: e.source,
      status: e.status,
      expiresAt: e.expiresAt,
      licenseExpiresAt: e.licenseExpiresAt,
      note: note2 == null ? void 0 : note2.text,
      noteKind: note2 == null ? void 0 : note2.kind,
      noteTip: note2 == null ? void 0 : note2.tip,
      userId: currentUserId(),
      userName: currentUserName()
    }));
  }
  async function readFloor() {
    try {
      return normalizeLicenseFloor(await figma.clientStorage.getAsync(FLOOR_KEY));
    } catch (e) {
      return {};
    }
  }
  async function raiseFloor(userId, iat) {
    const f = await readFloor();
    if (typeof f[userId] === "number" && f[userId] >= iat) return;
    f[userId] = iat;
    try {
      await figma.clientStorage.setAsync(FLOOR_KEY, f);
    } catch (e) {
    }
  }
  async function saveCache(c) {
    try {
      await figma.clientStorage.setAsync(CACHE_KEY, c);
    } catch (e) {
    }
  }
  async function deleteCache() {
    try {
      await figma.clientStorage.deleteAsync(CACHE_KEY);
    } catch (e) {
    }
  }
  async function acceptStored(raw) {
    if (raw == null) return { cache: null, drop: false };
    const n = normalizeLicenseCache(raw);
    if (!n) return { cache: null, drop: true };
    const chk = readLicenseToken(n.token, n.userId);
    if (!chk.ok) return chk.kind === "error" ? { cache: null, drop: false, error: chk.error } : { cache: null, drop: true };
    if (belowFloor(await readFloor(), n.userId, chk.claims.iat)) return { cache: null, drop: true };
    return { cache: withTokenClaims(n, chk.claims), drop: false };
  }
  async function loadLicense() {
    try {
      const dt = await figma.clientStorage.getAsync(DEV_TIER_KEY);
      if (false) devTier = dt;
      const raw = await figma.clientStorage.getAsync(CACHE_KEY);
      const r = await acceptStored(raw);
      if (r.drop) await deleteCache();
      if (r.error) console.error("[license] token check failed:", r.error);
      cache = r.cache ? touchSeenAt(r.cache, Date.now()) : null;
      if (cache) await saveCache(cache);
    } catch (e) {
    }
  }
  var ticksSinceVerify = 0;
  async function licenseTick() {
    var _a;
    ticksSinceVerify++;
    const now = Date.now();
    try {
      const raw = await figma.clientStorage.getAsync(CACHE_KEY);
      const stored = normalizeLicenseCache(raw);
      if (cache && stored && stored.key === cache.key && stored.token === cache.token) {
        if (belowFloor(await readFloor(), cache.userId, cache.iat)) {
          cache = null;
          await deleteCache();
        } else {
          const next = touchSeenAt(touchSeenAt(cache, stored.seenAt), now);
          cache = next;
          if (next.seenAt !== stored.seenAt) await saveCache(next);
        }
      } else {
        const r = await acceptStored(raw);
        if (r.drop) await deleteCache();
        if (r.error) console.error("[license] token check failed:", r.error);
        cache = r.cache ? touchSeenAt(r.cache, now) : null;
        if (cache && cache.seenAt !== ((_a = r.cache) == null ? void 0 : _a.seenAt)) await saveCache(cache);
      }
    } catch (e) {
    }
    if (cache && cache.userId === currentUserId() && evaluateLicense(cache, now).stale && ticksSinceVerify >= VERIFY_EVERY_TICKS) {
      ticksSinceVerify = 0;
      post({ type: "REQUEST_VERIFY", key: cache.key });
    }
    if (lastPostedTier !== null && currentTier() !== lastPostedTier) postLicense();
  }
  async function postPrereq(reqId) {
    try {
      const cols = await figma.variables.getLocalVariableCollectionsAsync();
      const vars = await figma.variables.getLocalVariablesAsync();
      const tiers = collectionTiers(cols, vars);
      const globalIds = new Set(cols.filter((c) => tiers.get(c.id) === 1).map((c) => c.id));
      const bindableIds = new Set(cols.filter((c) => {
        var _a;
        return ((_a = tiers.get(c.id)) != null ? _a : 0) > 0;
      }).map((c) => c.id));
      const globals = vars.filter((v) => globalIds.has(v.variableCollectionId));
      const hasGlobal = globals.length > 0;
      const { darkUnfilled, darkOld, darkOldManual } = darkPrereq(cols, vars);
      const tierVarList = vars.filter((v) => bindableIds.has(v.variableCollectionId));
      const tierVars = tierVarList.length;
      const tierColorVars = tierVarList.filter((v) => v.resolvedType === "COLOR").length;
      const otherVars = vars.length - tierVars;
      post(__spreadProps(__spreadValues({ type: "PREREQ_STATE" }, reqId != null ? { reqId } : {}), { hasGlobal, tierVars, tierColorVars, otherVars, darkUnfilled, darkOld, darkOldManual }));
    } catch (e) {
    }
  }
  function errText(e) {
    return e instanceof Error ? e.message : String(e);
  }
  function toVarInfo(v, col, tier, owned) {
    const modes = col.modes.map((m) => ({ modeId: m.modeId, name: m.name }));
    return __spreadProps(__spreadValues({ id: v.id, name: v.name, collectionId: col.id, collection: col.name, tier }, owned ? { owned } : {}), { modes });
  }
  function tableCell(raw, aliasInfo) {
    var _a;
    if (raw === void 0 || raw === null) return void 0;
    if (typeof raw === "object" && "type" in raw && raw.type === "VARIABLE_ALIAS") {
      const id = raw.id;
      const info = aliasInfo(id);
      if (info.name !== null && !info.remote) return { kind: "alias", aliasId: id, aliasName: info.name };
      return { kind: "alias", aliasId: id, aliasName: (_a = info.name) != null ? _a : t("edit.deletedTarget"), remote: info.name ? true : void 0 };
    }
    if (typeof raw === "object" && "r" in raw) {
      const a = "a" in raw && typeof raw.a === "number" ? Math.round(raw.a * 255) / 255 : 1;
      return a < 1 ? { kind: "color", hex: rgbToHex(raw), alpha: a } : { kind: "color", hex: rgbToHex(raw) };
    }
    if (typeof raw === "number") return { kind: "number", text: String(Math.round(raw * 1e3) / 1e3) };
    if (typeof raw === "boolean") return { kind: "bool", text: raw ? "true" : "false" };
    return { kind: "string", text: String(raw) };
  }
  async function collectVarTable() {
    var _a, _b, _c;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const all = await figma.variables.getLocalVariablesAsync();
    const tierInfo = collectionTierInfo(cols, all);
    const nameById = new Map(all.map((v) => [v.id, v.name]));
    const colById = new Map(cols.map((c) => [c.id, c]));
    const remoteName = /* @__PURE__ */ new Map();
    for (const v of all) {
      for (const raw of Object.values(v.valuesByMode)) {
        if (raw && typeof raw === "object" && "type" in raw && raw.type === "VARIABLE_ALIAS") {
          const id = raw.id;
          if (nameById.has(id) || remoteName.has(id)) continue;
          const rv = await figma.variables.getVariableByIdAsync(id).catch(() => null);
          remoteName.set(id, (rv == null ? void 0 : rv.remote) ? rv.name : null);
        }
      }
    }
    const cell = (raw) => tableCell(raw, (id) => {
      const local = nameById.get(id);
      if (local !== void 0) return { name: local, remote: false };
      const rn = remoteName.get(id);
      return { name: rn != null ? rn : null, remote: !!rn };
    });
    const vars = [];
    for (const v of all) {
      const col = colById.get(v.variableCollectionId);
      if (!col) continue;
      const values = {};
      for (const m of col.modes) {
        const c = cell(v.valuesByMode[m.modeId]);
        if (c) values[m.modeId] = c;
      }
      vars.push(__spreadProps(__spreadValues({ id: v.id, name: v.name, collectionId: col.id, type: v.resolvedType, values, scopes: [...(_a = v.scopes) != null ? _a : []] }, isAutoHidden(v) ? { origScopes: [...(_b = scopesOf(v)) != null ? _b : []] } : {}), { description: (_c = v.description) != null ? _c : "" }));
    }
    const collections = cols.map((c) => {
      var _a2, _b2, _c2;
      return {
        id: c.id,
        name: c.name,
        tier: (_b2 = (_a2 = tierInfo.get(c.id)) == null ? void 0 : _a2.tier) != null ? _b2 : 0,
        modes: c.modes.map((m) => ({ modeId: m.modeId, name: m.name })),
        defaultModeId: c.defaultModeId,
        tierWhy: (_c2 = tierInfo.get(c.id)) == null ? void 0 : _c2.why
      };
    });
    let aliasFix = 0;
    try {
      aliasFix = countUserAliasFix(cols, all);
    } catch (e) {
      aliasFix = 0;
    }
    return { collections, vars, aliasFix };
  }
  async function resolveRoots(nodeIds) {
    if (!nodeIds || !nodeIds.length) return selection().slice();
    const out = [];
    for (const id of nodeIds) {
      const n = await figma.getNodeByIdAsync(id).catch(() => null);
      if (n && n.type !== "PAGE" && n.type !== "DOCUMENT" && n.parent) out.push(n);
    }
    return out;
  }
  async function libCell(raw) {
    let info = { name: null, remote: false };
    if (raw && typeof raw === "object" && "type" in raw && raw.type === "VARIABLE_ALIAS") {
      const t2 = await figma.variables.getVariableByIdAsync(raw.id).catch(() => null);
      info = { name: t2 ? t2.name : null, remote: !!(t2 == null ? void 0 : t2.remote) };
    }
    return tableCell(raw, () => info);
  }
  async function updateVariable(msg) {
    var _a, _b, _c, _d;
    const done = async (applied2, error) => {
      if (applied2.length) {
        const isAlias5 = (c) => (c == null ? void 0 : c.kind) === "alias";
        const aliasTouched = applied2.some((m) => {
          var _a2;
          return isAlias5((_a2 = msg.values) == null ? void 0 : _a2[m]) || isAlias5(msg.base.values[m]);
        });
        if (applied2.includes("scopes") || aliasTouched) await syncHiding();
        commitUndo(figma);
      }
      post({ type: "VARIABLE_UPDATED", reqId: msg.reqId, ok: !error, applied: applied2, error });
    };
    const v = await figma.variables.getVariableByIdAsync(msg.id).catch(() => null);
    if (!v || v.remote) return done([], { code: "deleted" });
    if (v.name !== msg.base.name) return done([], { code: "conflict" });
    if (msg.base.scopes && !sameScopes([...(_a = v.scopes) != null ? _a : []], msg.base.scopes)) return done([], { code: "conflict" });
    for (const [modeId, b] of Object.entries(msg.base.values)) {
      const now = await libCell(v.valuesByMode[modeId]);
      if (!sameCell(now, b)) return done([], { code: "conflict" });
    }
    const applied = [];
    if (msg.name !== void 0 && msg.name !== v.name) {
      try {
        v.name = msg.name;
        applied.push("name");
      } catch (e) {
        return done(applied, { code: "name", message: errText(e) });
      }
    }
    if (msg.scopes && !sameScopes([...(_b = v.scopes) != null ? _b : []], msg.scopes)) {
      try {
        v.scopes = msg.scopes;
        applied.push("scopes");
        if (((_c = ownedCollection(await figma.variables.getLocalVariableCollectionsAsync(), "global")) == null ? void 0 : _c.id) === v.variableCollectionId) keepScopes(v);
      } catch (e) {
        return done(applied, { code: "scopes", message: errText(e) });
      }
    }
    for (const [modeId, ev] of Object.entries((_d = msg.values) != null ? _d : {})) {
      try {
        v.setValueForMode(modeId, await editValueToFigma(ev));
        applied.push(modeId);
      } catch (e) {
        return done(applied, { code: "value", modeId, message: errText(e) });
      }
    }
    await done(applied);
  }
  async function manualVariableOp(msg) {
    const fail = (message, code) => post(__spreadValues({ type: "ERROR", message, op: msg.type, reqId: msg.reqId }, code ? { code } : {}));
    try {
      if (msg.type === "DELETE_VARIABLE") {
        await deleteVariable(msg.id);
        await syncHiding();
        commitUndo(figma);
        post({ type: "VARIABLE_DELETED", reqId: msg.reqId, id: msg.id });
      } else {
        if (msg.type === "CREATE_VARIABLE") {
          if (await paidSemanticTarget(msg.collectionId)) return fail("semantic collection is paid", "paid");
          const { variable } = await createManualVariable({ collectionId: msg.collectionId, name: msg.name, varType: msg.varType, values: msg.values, scopes: msg.scopes });
          await syncHiding();
          commitUndo(figma);
          post({ type: "VARIABLE_CREATED", reqId: msg.reqId, id: variable.id });
        } else {
          const src = await figma.variables.getVariableByIdAsync(msg.id);
          if (src && await paidSemanticTarget(src.variableCollectionId)) return fail("semantic collection is paid", "paid");
          const nv = await duplicateVariable(msg.id);
          await syncHiding();
          commitUndo(figma);
          post({ type: "VARIABLE_DUPLICATED", reqId: msg.reqId, newId: nv.id });
        }
      }
    } catch (e) {
      if (e instanceof VarNameError) return fail(e.message, "name");
      if (e instanceof VarGoneError) return fail(e.message, "deleted");
      return fail(errText(e));
    }
    await postPrereq();
  }
  async function deletedVarIds(roots) {
    const { usage } = countUsage(roots);
    const local = new Set((await figma.variables.getLocalVariablesAsync()).map((v) => v.id));
    const out = /* @__PURE__ */ new Set();
    for (const id of usage.keys()) {
      if (local.has(id)) continue;
      const v = await figma.variables.getVariableByIdAsync(id).catch(() => null);
      if (!(v == null ? void 0 : v.remote)) out.add(id);
    }
    return out;
  }
  async function collectUsage(nodeIds) {
    var _a;
    const __cu = Date.now();
    const roots = await resolveRoots(nodeIds);
    const { usage, scanned } = countUsage(roots);
    perfLog(`collectUsage countUsage scanned=${scanned} ids=${usage.size}`, Date.now() - __cu);
    const local = new Set((await figma.variables.getLocalVariablesAsync()).map((v) => v.id));
    const out = {};
    const libraryVars = [];
    const deletedIds = /* @__PURE__ */ new Set();
    const entries = [...usage];
    const ask = entries.filter(([id]) => !local.has(id) && rememberedRemote(id) !== false).map(([id]) => id);
    const got = /* @__PURE__ */ new Map();
    (await Promise.all(ask.map((id) => figma.variables.getVariableByIdAsync(id).catch(() => null)))).forEach((v, i) => {
      got.set(ask[i], v);
      noteRemote(ask[i], v);
    });
    const libJobs = [];
    for (const [id, u] of entries) {
      if (local.has(id)) {
        out[id] = u;
        continue;
      }
      const v = (_a = got.get(id)) != null ? _a : null;
      if (!(v == null ? void 0 : v.remote)) {
        deletedIds.add(id);
        continue;
      }
      out[id] = u;
      libJobs.push((async () => {
        var _a2, _b, _c;
        const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId).catch(() => null);
        const modeId = (_a2 = col == null ? void 0 : col.defaultModeId) != null ? _a2 : Object.keys(v.valuesByMode)[0];
        return { id: v.id, name: v.name, collection: (_b = col == null ? void 0 : col.name) != null ? _b : "", type: v.resolvedType, value: await libCell(modeId ? v.valuesByMode[modeId] : void 0), aliasTargets: [], scopes: [...(_c = v.scopes) != null ? _c : []] };
      })());
    }
    libraryVars.push(...await Promise.all(libJobs));
    perfLog(`collectUsage lookups lib=${libraryVars.length} deleted=${deletedIds.size}`, Date.now() - __cu);
    return { usage: out, libraryVars, deleted: countDeleted(roots, deletedIds), scanned };
  }
  async function collectVars() {
    var _a;
    const cols = await figma.variables.getLocalVariableCollectionsAsync();
    const colById = new Map(cols.map((c) => [c.id, c]));
    const vars = await figma.variables.getLocalVariablesAsync();
    const tiers = collectionTiers(cols, vars);
    const owned = ownedCollections(cols);
    const out = [];
    for (const v of vars) {
      const col = colById.get(v.variableCollectionId);
      const tier = col ? (_a = tiers.get(col.id)) != null ? _a : 0 : 0;
      if (!col || !tier) continue;
      out.push(toVarInfo(v, col, tier, owned.global === col ? "global" : owned.semantic === col ? "semantic" : void 0));
    }
    out.sort((a, b) => a.collection.localeCompare(b.collection) || a.name.localeCompare(b.name));
    return out;
  }
  function requireTextStyles(reqId) {
    return requirePaid("textStyles", reqId);
  }
  function tsRefsOf(st) {
    var _a, _b;
    const bv = (_a = st.boundVariables) != null ? _a : {};
    const refs = {};
    if (bv.fontFamily) refs.fontFamily = bv.fontFamily.id;
    if (bv.fontSize) refs.fontSize = bv.fontSize.id;
    const w = (_b = bv.fontWeight) != null ? _b : bv.fontStyle;
    if (w) refs.fontWeight = w.id;
    if (bv.lineHeight) refs.lineHeight = bv.lineHeight.id;
    if (bv.letterSpacing) refs.letterSpacing = bv.letterSpacing.id;
    return Object.keys(refs).length ? { refs } : {};
  }
  function kindOf2(v) {
    var _a;
    if (v.resolvedType === "COLOR") return "color";
    const sc = (_a = scopesOf(v)) != null ? _a : [];
    if (sc.includes("FONT_SIZE")) return "fontSize";
    if (sc.includes("GAP")) return "spacing";
    if (sc.includes("CORNER_RADIUS")) return "radius";
    if (sc.includes("WIDTH_HEIGHT")) return "size";
    if (sc.includes("STROKE_FLOAT")) return "strokeWidth";
    if (sc.includes("LINE_HEIGHT")) return "lineHeight";
    if (sc.includes("LETTER_SPACING")) return "letterSpacing";
    if (sc.includes("OPACITY")) return "opacity";
    if (sc.includes("EFFECT_FLOAT")) return "effectFloat";
    if (sc.includes("FONT_WEIGHT")) return "fontWeight";
    if (sc.includes("FONT_FAMILY")) return "fontFamily";
    const n = v.name;
    if (n.startsWith("line-height")) return "lineHeight";
    if (n.startsWith("letter-spacing")) return "letterSpacing";
    if (n.startsWith("font-size")) return "fontSize";
    if (n.startsWith("spacing")) return "spacing";
    if (n.startsWith("radius")) return "radius";
    if (n.startsWith("stroke-width")) return "strokeWidth";
    if (n.startsWith("shadow-") || n.startsWith("blur")) return "effectFloat";
    if (n.startsWith("size")) return "size";
    if (n.includes("font") && n.includes("weight")) return "fontWeight";
    if (n.includes("font") && n.includes("family")) return "fontFamily";
    if (n.includes("opacity")) return "opacity";
    return "other";
  }
  perfTime("loadLicense", loadLicense).then(() => {
    postLicense();
    ticksSinceVerify = 0;
    if (cache && cache.userId === currentUserId() && evaluateLicense(cache, Date.now()).stale) {
      post({ type: "REQUEST_VERIFY", key: cache.key });
    }
    const licenseTimer = setInterval(() => void licenseTick(), LICENSE_TICK_MS);
    figma.on("close", () => clearInterval(licenseTimer));
  });
  var SCAN_CAP = 1500;
  var SELECT_CAP = 200;
  function isBindableCandidate(n) {
    const fills = n.fills;
    const hasFills = Array.isArray(fills) && fills.some((p) => p.type === "SOLID" && p.visible !== false);
    const strokes = n.strokes;
    const hasStrokes = Array.isArray(strokes) && strokes.length > 0;
    const r = n.cornerRadius;
    const hasRadius = typeof r === "number" && r > 0;
    const hasFont = typeof n.fontSize === "number";
    const lm = n.layoutMode;
    const hasGap = !!lm && lm !== "NONE" && typeof n.itemSpacing === "number";
    return hasFills || hasStrokes || hasRadius || hasFont || hasGap;
  }
  var selfSelect = false;
  function postSelection() {
    var _a, _b;
    const __ps = Date.now();
    const sel = selection();
    let scanned = 0;
    let bindable = 0;
    let capped = false;
    const stack = sel.slice();
    while (stack.length) {
      if (scanned >= SCAN_CAP) {
        capped = true;
        break;
      }
      const n = stack.pop();
      if (n.visible === false) continue;
      scanned++;
      if (isBindableCandidate(n)) bindable++;
      if (n.type === "INSTANCE") continue;
      if ("children" in n) for (const c of n.children) stack.push(c);
    }
    const firstName = (_b = (_a = sel[0]) == null ? void 0 : _a.name) != null ? _b : "";
    const ids = sel.map((n) => n.id);
    post({ type: "SELECTION_STATE", count: sel.length, scanned, bindable, capped, selfSelect, firstName, ids });
    perfLog(`postSelection count=${sel.length} scanned=${scanned}`, Date.now() - __ps);
    selfSelect = false;
  }
  figma.on("selectionchange", postSelection);
  var rid = (m) => m.reqId != null ? { reqId: m.reqId } : {};
  var cgStore = createCgStore(figma.clientStorage);
  var cgGen = null;
  function cgGenIo(msg) {
    const run = cgGen;
    return {
      kv: figma.clientStorage,
      now: () => Date.now(),
      yieldNow: () => new Promise((resolve) => setTimeout(resolve, 0)),
      cancelRequested: () => run.cancel,
      askKeep: () => new Promise((resolve) => {
        run.decide = resolve;
        post(__spreadValues({ type: "CG_GEN_STOPPED" }, rid(msg)));
      }),
      progress: (p) => post(__spreadValues(__spreadValues({ type: "CG_GEN_PROGRESS" }, rid(msg)), p))
    };
  }
  var cgApply = null;
  function cgApplyIo(msg) {
    const run = cgApply;
    return {
      kv: figma.clientStorage,
      now: () => Date.now(),
      yieldNow: () => new Promise((resolve) => setTimeout(resolve, 0)),
      cancelRequested: () => run.cancel,
      progress: (p) => post(__spreadValues(__spreadValues({ type: "CG_APPLY_PROGRESS" }, rid(msg)), p))
    };
  }
  var __onMessage = async (msg) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i;
    try {
      switch (msg.type) {
        case "EXTRACT": {
          const sel = await resolveRoots(msg.nodeIds);
          const wm = await withLocalMains(sel);
          const liveVarIds2 = await collectLiveVarIds(wm.roots, new Set((await figma.variables.getLocalVariablesAsync()).map((v) => v.id)));
          const { tokens, warnings, boundUses, brandPick } = extractFromSelection(wm.roots, new Set(wm.mains.mainOf.keys()), {
            userRadiusKeys: userRadiusKeys((await readVarInfos()).infos),
            mainOf: wm.mains.mainOf,
            textStyleNode: await textStyleCandidateTest(wm.roots),
            liveVarIds: liveVarIds2
          });
          post(__spreadValues(__spreadValues({ type: "EXTRACT_RESULT", tokens, warnings, selection: sel.length, boundUses }, brandPick ? { brandPick } : {}), msg.reqId != null ? { reqId: msg.reqId } : {}));
          break;
        }
        case "CREATE_TOKENS": {
          if (!msg.preview && !msg.globalOnly && !requirePaid("tokens", msg.reqId)) break;
          try {
            const s = msg.preview ? await previewCreateTokens(msg.tokens, msg.base, msg.brandPick, !isPaid()) : await createTokens(msg.tokens, msg.base, msg.brandPick, !isPaid());
            const roleTokens = s.skippedManual ? msg.tokens.filter((x) => !s.skippedManualNames.has(x.name)) : msg.tokens;
            const roleRows = [];
            const roles = msg.globalOnly ? 0 : await createUsageRoles(roleTokens, !!msg.preview, s.globalOf, msg.preview ? roleRows : void 0, s.finalName, { brandPick: msg.brandPick, boundUses: msg.boundUses });
            const pruned = !msg.preview && msg.replacePalette ? await prunePaletteColors(msg.tokens.map((t2) => t2.name), { globalOnly: !isPaid() }) : 0;
            let summary = t("create.sumGlobals", { n: s.globals, c: s.created, u: s.updated });
            if (roles) summary += t("create.sumRoles", { n: roles });
            if (pruned) summary += t("create.sumPruned", { n: pruned });
            if (s.conversions.length) {
              const px = (n) => String(Math.round(n * 100) / 100);
              const ex = s.conversions.slice(0, 2).map((c) => `${c.from}\u2192${px(c.to)}px`).join(", ");
              const morePart = s.conversions.length > 2 ? t("create.sumBaseMore") : "";
              summary += t("create.sumBase", { base: msg.base, n: s.conversions.length, examples: ex, morePart });
            }
            if (s.skippedManual) summary += t("create.sumManual", { n: s.skippedManual });
            const tokenStates = msg.preview && s.tokenStates ? Object.fromEntries(s.tokenStates) : void 0;
            post(__spreadValues(__spreadValues(__spreadValues(__spreadProps(__spreadValues({
              type: "CREATE_RESULT",
              created: s.created,
              updated: s.updated
            }, msg.preview ? {} : { changedCount: s.changedCount }), {
              summary,
              preview: msg.preview,
              roles
            }), s.skippedManual ? { skippedManual: s.skippedManual } : {}), msg.reqId != null ? { reqId: msg.reqId } : {}), msg.preview ? { tokenStates: tokenStates != null ? tokenStates : {}, roleRows } : {}));
            if (!msg.preview) {
              await syncHiding();
              commitUndo(figma);
              await postPrereq();
            }
          } catch (e) {
            if (!msg.preview) commitUndo(figma);
            throw e;
          }
          break;
        }
        case "APPLY": {
          const myTurn = msg.preview ? ++bindFindTurn : bindFindTurn;
          if (!bindLinkRunning) bindCancel = true;
          const release = await acquireBind();
          if (msg.preview && myTurn !== bindFindTurn) {
            release();
            post(__spreadValues({ type: "APPLY_RESULT", preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {} }, rid(msg)));
            break;
          }
          if (msg.preview && myTurn <= bindCancelTurn) {
            release();
            post(__spreadValues({ type: "APPLY_RESULT", preview: true, cancelled: true, bound: 0, skipped: 0, reasons: {} }, rid(msg)));
            break;
          }
          bindCancel = false;
          bindLinkRunning = !msg.preview;
          try {
            const sel = await resolveRoots(msg.nodeIds);
            const sharedM = msg.preview ? await sharedLocalMains(msg.reqId, msg.nodeIds, "find", sel) : void 0;
            const r = await bindSelection(
              sel,
              !msg.preview,
              {
                onProgress: (done, total) => post({ type: "PROGRESS", op: "bind", done, total }),
                shouldCancel: () => bindCancel,
                yieldToEvents: () => new Promise((resolve) => setTimeout(resolve, 0))
              },
              __spreadValues(__spreadValues(__spreadValues(__spreadValues(__spreadValues({}, msg.skipTextStyleNodes && !msg.preview ? { skipTextStyleNode: await textStyleCandidateTest((await withLocalMains(sel)).roots) } : {}), isPaid() ? {} : { noNewRoles: true }), msg.only && !msg.preview ? { only: msg.only } : {}), msg.only && ((_a = msg.off) == null ? void 0 : _a.length) && !msg.preview ? { off: msg.off } : {}), sharedM ? { mains: sharedM } : {})
            );
            const creates = ((_b = r.candidates) != null ? _b : []).filter((c) => c.create);
            if (creates.length) {
              nameCreateCandidates(creates);
              const names = await plannedGlobalNames(createDraftTokens(creates), 16, !isPaid());
              for (const c of creates) c.variableName = (_c = names.get(c.variableName)) != null ? _c : c.variableName;
            }
            post(__spreadValues(__spreadValues(__spreadValues(__spreadProps(__spreadValues({
              type: "APPLY_RESULT",
              bound: r.bound,
              skipped: r.skipped,
              reasons: r.reasons,
              preview: msg.preview,
              cancelled: r.cancelled,
              candidates: r.candidates,
              // #6: 미리보기 후보(dry-run만)
              nodes: r.nodes,
              // #13: 미리보기 트리 맥락
              skips: r.skips,
              // 사유별 건너뛴 레이어(늘 · 상한까지)
              skipLayers: r.skipLayers,
              // 사유별 레이어 수(상한 전) — 건너뛴 곳 목록의 "레이어 {n}개"(미리보기에서 쓴다)
              reqId: msg.reqId,
              // UI가 낡은 응답을 가려낸다
              newRoles: r.newRoles
            }, r.swapped ? { swapped: r.swapped } : {}), {
              // Global에서 바꾼 자리 수(ia-v4 §2.9a)
              counts: r.counts
            }), r.mains ? { mains: r.mains } : {}), r.mainsBound ? { mainsBound: r.mainsBound } : {}), r.make ? { make: r.make } : {}));
            if (!msg.preview) {
              await syncHiding();
              commitUndo(figma);
              selfSelect = true;
              postSelection();
            }
          } catch (e) {
            if (!msg.preview) commitUndo(figma);
            throw e;
          } finally {
            bindLinkRunning = false;
            release();
          }
          break;
        }
        case "UNBIND_DELETED": {
          const roots = await resolveRoots(msg.nodeIds);
          const deletedIds = await deletedVarIds(roots);
          const r = await unbindDeleted(roots, deletedIds);
          if (r.unbound) commitUndo(figma);
          post(__spreadValues({ type: "DELETED_UNBOUND", reqId: msg.reqId }, r));
          if (r.unbound) await postPrereq();
          break;
        }
        case "SCAN_USAGE": {
          post(__spreadValues({ type: "USAGE_RESULT", reqId: msg.reqId }, await collectUsage(msg.nodeIds)));
          break;
        }
        case "FIND_VAR_USERS": {
          const r = findUsers(await resolveRoots(msg.nodeIds), new Set(msg.varIds));
          post({ type: "VAR_USERS", reqId: msg.reqId, layers: r.nodes.slice(0, msg.limit).map((n) => ({ id: n.id, name: n.name })), totalLayers: r.nodes.length, places: r.places });
          break;
        }
        case "SELECT_VAR_USERS": {
          const r = findUsers(await resolveRoots(msg.nodeIds), new Set(msg.varIds));
          const onPage = r.nodes.filter((n) => {
            for (let p = n; p; p = p.parent) if (p.id === figma.currentPage.id) return true;
            return false;
          });
          const pick = dropAncestors(onPage.slice(0, SELECT_CAP), (n) => n.id, (n) => n.parent && n.parent.type !== "PAGE" && n.parent.type !== "DOCUMENT" ? n.parent : null);
          if (pick.length) {
            const cur = figma.currentPage.selection;
            if (pick.length !== cur.length || pick.some((n, i) => cur[i] !== n)) selfSelect = true;
            figma.currentPage.selection = pick;
            figma.viewport.scrollAndZoomIntoView(pick);
          }
          post(__spreadProps(__spreadValues({ type: "SELECT_RESULT" }, rid(msg)), { found: Math.min(onPage.length, SELECT_CAP), requested: r.nodes.length, capped: onPage.length > SELECT_CAP }));
          break;
        }
        case "FONT_WAIT_RESET": {
          resetFontWait();
          resetRemoteMemo();
          break;
        }
        case "CANCEL": {
          if (msg.op === "import") {
            importCancel = true;
            break;
          }
          if (msg.op === "unused") {
            unusedCancel = true;
            break;
          }
          bindCancelTurn = bindFindTurn;
          if (bindLinkRunning) break;
          bindCancel = true;
          break;
        }
        case "SELECT_NODES": {
          const ids = msg.ids.slice(0, SELECT_CAP);
          const found = [];
          for (const id of ids) {
            const n = await figma.getNodeByIdAsync(id);
            if (n && n.type !== "PAGE" && n.type !== "DOCUMENT" && n.parent) found.push(n);
          }
          const onPage = found.filter((n) => {
            for (let p = n; p; p = p.parent) if (p.id === figma.currentPage.id) return true;
            return false;
          });
          const inner = dropAncestors(onPage, (n) => n.id, (n) => n.parent && n.parent.type !== "PAGE" && n.parent.type !== "DOCUMENT" ? n.parent : null);
          if (inner.length) {
            const cur = figma.currentPage.selection;
            if (inner.length !== cur.length || inner.some((n, i) => cur[i] !== n)) selfSelect = true;
            figma.currentPage.selection = inner;
            figma.viewport.scrollAndZoomIntoView(inner);
          }
          post(__spreadProps(__spreadValues({ type: "SELECT_RESULT" }, rid(msg)), { found: onPage.length, requested: msg.ids.length, capped: msg.ids.length > SELECT_CAP }));
          break;
        }
        case "APPLY_SELECTED": {
          let written = 0;
          let made = 0;
          let committed = false;
          let makeStarted = false;
          if (!bindLinkRunning) bindCancel = true;
          const releaseLink = await acquireBind();
          bindCancel = false;
          bindLinkRunning = true;
          try {
            const ts = ((_d = msg.textStyles) == null ? void 0 : _d.length) ? await applyTextStyleRows(msg.textStyles) : null;
            if (ts == null ? void 0 : ts.applied) written += ts.applied;
            let items = msg.items;
            let created = 0;
            let createSkipped = 0;
            const createItems = items.filter((it) => !!it.create && !!it.variableName);
            if (createItems.length) {
              let globalOf = /* @__PURE__ */ new Map();
              if (!isPaid()) {
                makeStarted = true;
                const sum = await createTokens(createDraftTokens(createItems), 16, void 0, true);
                created = sum.created;
                globalOf = sum.globalOf;
              }
              items = items.flatMap((it) => {
                if (!it.create) return [it];
                const id = it.variableName ? globalOf.get(it.variableName) : void 0;
                if (!id) {
                  createSkipped++;
                  return [];
                }
                const _a2 = it, { create: _c2, variableName: _n } = _a2, rest = __objRest(_a2, ["create", "variableName"]);
                return [__spreadProps(__spreadValues({}, rest), { variableId: id })];
              });
            }
            let freeSwapSkipped = 0;
            if (!isPaid()) {
              items = items.flatMap((it) => {
                if (!it.newRole) return [it];
                if (it.fromId) {
                  freeSwapSkipped++;
                  return [];
                }
                const _a2 = it, { newRole } = _a2, rest = __objRest(_a2, ["newRole"]);
                return [__spreadProps(__spreadValues({}, rest), { variableId: newRole.globalId })];
              });
            }
            const r = await bindSelectedItems(items, {
              onProgress: (done, total) => post({ type: "PROGRESS", op: "link", done, total }),
              yieldToEvents: () => new Promise((resolve) => setTimeout(resolve, 0)),
              onBound: (n) => {
                var _a2;
                written = ((_a2 = ts == null ? void 0 : ts.applied) != null ? _a2 : 0) + n;
              },
              onCreated: (n) => {
                made = n;
              }
            });
            const mainsBound = [...r.mainsBound];
            if (((_e = ts == null ? void 0 : ts.appliedIds) == null ? void 0 : _e.length) && msg.textStyles) {
              const mainOfText = /* @__PURE__ */ new Map();
              for (const row of msg.textStyles) row.nodeIds.forEach((id, i) => {
                var _a2;
                const m = (_a2 = row.mainIds) == null ? void 0 : _a2[i];
                if (m) mainOfText.set(id, m);
              });
              for (const id of ts.appliedIds) {
                const m = mainOfText.get(id);
                if (m && !mainsBound.includes(m)) mainsBound.push(m);
              }
            }
            if (freeSwapSkipped) {
              r.skipped += freeSwapSkipped;
              r.reasons["already-bound"] = ((_f = r.reasons["already-bound"]) != null ? _f : 0) + freeSwapSkipped;
            }
            if (createSkipped) {
              r.skipped += createSkipped;
              r.reasons["no-match"] = ((_g = r.reasons["no-match"]) != null ? _g : 0) + createSkipped;
            }
            post(__spreadValues(__spreadValues(__spreadValues(__spreadValues({ type: "APPLY_RESULT", bound: r.bound, skipped: r.skipped, reasons: r.reasons, skips: r.skips, reqId: msg.reqId, newRoles: r.newRoles }, created ? { created } : {}), r.swapped ? { swapped: r.swapped } : {}), ts ? { textStylesApplied: ts.applied, textStylesSkipped: ts.skipped } : {}), mainsBound.length ? { mainsBound } : {}));
            const hid = await syncHiding();
            if (r.bound || r.newRoles || (ts == null ? void 0 : ts.applied) || hid || makeStarted) {
              commitUndo(figma);
              committed = true;
              selfSelect = true;
              postSelection();
            }
          } finally {
            if ((written > 0 || made > 0 || makeStarted) && !committed) commitUndo(figma);
            bindLinkRunning = false;
            releaseLink();
          }
          break;
        }
        case "RENAME": {
          const r = await renameSelection(await resolveRoots(msg.nodeIds), {
            apply: msg.apply,
            maxDepth: msg.maxDepth,
            strategy: "layer-renamer"
          });
          post(__spreadValues({ type: "RENAME_RESULT", changes: r.changes, nodes: r.nodes, applied: r.applied }, msg.reqId != null ? { reqId: msg.reqId } : {}));
          if (r.applied && (r.changes.length || r.recordWrites)) {
            commitUndo(figma);
          }
          if (r.applied) {
            selfSelect = true;
            postSelection();
          }
          break;
        }
        case "RENAME_APPLY": {
          const changes = [];
          let roleWrites = 0;
          for (const { id, before: expectedBefore, after, role, nameKey, kept, clearRole: clear } of msg.items) {
            const node = await figma.getNodeByIdAsync(id);
            if (!node || !("name" in node)) continue;
            const before = node.name;
            if (before !== expectedBefore) continue;
            if (before !== after) node.name = after;
            if (role ? writeRole(node, role) : clear ? clearRole(node) : writeRoleFromName(node, after)) {
              roleWrites++;
            }
            if (writeNameKey(node, nameKey != null ? nameKey : null)) roleWrites++;
            if (writeKept(node, kept ? after : null)) roleWrites++;
            if (before === after) continue;
            changes.push({ id, before, after });
          }
          post(__spreadValues({ type: "RENAME_RESULT", changes, nodes: [], applied: true }, msg.reqId != null ? { reqId: msg.reqId } : {}));
          selfSelect = true;
          postSelection();
          if (changes.length || roleWrites) {
            commitUndo(figma);
          }
          break;
        }
        case "SCAN_TEXT_STYLES": {
          if (!requirePaid("textStyles", msg.reqId)) break;
          const scanRoots = (await withLocalMains(await resolveRoots(msg.nodeIds))).roots;
          const { samples, warnings, nodeById } = await scanTextStyles(scanRoots);
          const existing = await scanExistingTextStyles();
          const { rest, decimalRows } = splitDecimalClusters(clusterTextStyles(samples), existing);
          const anchorOf = anchorOfFor(existing);
          const kept = msg.make && nodeById ? await dropRemoteClusters(rest, nodeById, scanRoots, (c) => anchorOf(c) !== void 0) : rest;
          const styles = nameTextStyles(kept, existing);
          const existingSigs = existing.map((e) => ({ name: e.name, sig: tsSig(e) }));
          if (msg.reqId != null) {
            post({ type: "TEXT_STYLE_CANDIDATES", styles, decimalRows, warnings, reqId: msg.reqId, existing: existingSigs });
          } else post(__spreadProps(__spreadValues({ type: "TEXT_STYLE_CANDIDATES" }, rid(msg)), { styles, decimalRows, warnings, existing: existingSigs }));
          break;
        }
        case "READ_TEXT_STYLES": {
          if (!requirePaid("textStyles", msg.reqId)) break;
          const existing = await scanExistingTextStyles();
          post(__spreadProps(__spreadValues({
            type: "TEXT_STYLES_EXISTING"
          }, rid(msg)), {
            existing: existing.map((e) => __spreadValues(__spreadValues({ name: e.name, sig: tsSig(e) }, e.lineHeightPercent ? { lineHeightPercent: e.lineHeightPercent } : {}), e.letterSpacingPercent ? { letterSpacingPercent: e.letterSpacingPercent } : {}))
          }));
          break;
        }
        case "CG_PEEK": {
          post(__spreadValues(__spreadValues({ type: "CG_PEEK_RESULT" }, rid(msg)), peekSelection()));
          break;
        }
        case "CG_ANALYZE": {
          const fileName = figma.root.name;
          if (msg.clearPlan) await cgStore.clearPlans(fileName);
          const snapshot = await readFrameSnapshot(msg.nodeId);
          const analysis = analyzeSnapshot(snapshot);
          const analysisVersion = await cgStore.saveAnalysis(fileName, snapshot, analysis, recommendPlan(snapshot, analysis));
          post(__spreadProps(__spreadValues({ type: "CG_ANALYSIS" }, rid(msg)), { snapshot, analysis, analysisVersion }));
          break;
        }
        case "CG_LOAD": {
          const loaded = await cgStore.load(figma.root.name, async (id) => {
            const n = await figma.getNodeByIdAsync(id);
            return n && "width" in n ? { type: n.type, name: n.name, width: n.width, height: n.height } : null;
          }).catch(() => null);
          if (loaded) {
            const ids = new Set(loaded.analysis.candidates.map((c) => c.nodeId).filter((x) => !!x));
            for (const sn of loaded.snapshot.nodes) {
              if (!sn.id || !ids.has(sn.id) && !sn.applied) continue;
              const live = await figma.getNodeByIdAsync(sn.id).catch(() => null);
              let bad = !live || live.removed || live.name !== sn.name || "visible" in live && live.visible !== sn.visible;
              if (!bad && sn.applied) {
                const rb = live.getPluginData("dsl.cg.replacedBy");
                const inst = rb ? await figma.getNodeByIdAsync(rb).catch(() => null) : null;
                bad = !inst || inst.removed;
              }
              if (bad) {
                loaded.stale = true;
                break;
              }
            }
          }
          post(__spreadValues(__spreadValues({ type: "CG_LOADED" }, rid(msg)), loaded ? { loaded } : {}));
          break;
        }
        case "CG_THUMBS": {
          const items = [];
          for (const id of ((_h = msg.ids) != null ? _h : []).slice(0, 12)) {
            try {
              const n = await figma.getNodeByIdAsync(id);
              if (!n || !("exportAsync" in n) || !("width" in n) || "visible" in n && !n.visible || !n.width || !n.height) {
                items.push({ id });
                continue;
              }
              const s = Math.min(192 / n.width, 80 / n.height, 2);
              items.push({ id, png: await n.exportAsync({ format: "PNG", constraint: { type: "SCALE", value: s } }) });
            } catch (e) {
              items.push({ id });
            }
          }
          post(__spreadProps(__spreadValues({ type: "CG_THUMBS_RESULT" }, rid(msg)), { items }));
          break;
        }
        case "CG_MAP_READ": {
          let vars;
          try {
            vars = (await readVarInfos()).infos;
          } catch (e) {
            throw new Error("cg.err.mapRead");
          }
          post(__spreadProps(__spreadValues({ type: "CG_MAP_VARS" }, rid(msg)), { vars }));
          break;
        }
        case "CG_SAVE_PLAN": {
          await cgStore.savePlan(figma.root.name, msg.rootId, msg.analysisVersion, msg.plan);
          post(__spreadValues({ type: "CG_PLAN_SAVED" }, rid(msg)));
          break;
        }
        case "CG_GENERATE": {
          if (cgGen || cgApply) throw new Error("cg.err.genBusy");
          const fileName = figma.root.name;
          const saved = await figma.clientStorage.getAsync(cgAnalysisKey(fileName, msg.rootId)).catch(() => null);
          if (!isSavedAnalysis(saved) || saved.analysisVersion !== msg.plan.analysisVersion) throw new Error("cg.err.planStale");
          cgGen = { cancel: false, decide: null };
          try {
            const out = await runGeneration({ plan: msg.plan, names: msg.names, snapshot: saved.snapshot, fileName }, cgGenIo(msg));
            commitUndo(figma);
            post(__spreadValues(__spreadValues({ type: "CG_GEN_RESULT" }, rid(msg)), out));
          } finally {
            cgGen = null;
          }
          break;
        }
        case "CG_GEN_RESUME": {
          if (cgGen || cgApply) throw new Error("cg.err.genBusy");
          const fileName = figma.root.name;
          const rec = await createGenStore(figma.clientStorage).get(fileName, msg.runId);
          if (!rec) throw new Error("cg.err.genGone");
          cgGen = { cancel: false, decide: null };
          try {
            const names = Object.fromEntries(rec.units.map((u) => [u.unitId, u.name]));
            const out = await runGeneration({ plan: rec.plan, names, snapshot: { rootId: "", takenAt: 0, nodes: [], varNames: {} }, fileName, resume: rec }, cgGenIo(msg));
            commitUndo(figma);
            post(__spreadValues(__spreadValues({ type: "CG_GEN_RESULT" }, rid(msg)), out));
          } finally {
            cgGen = null;
          }
          break;
        }
        case "CG_GEN_CANCEL": {
          if (cgGen) cgGen.cancel = true;
          break;
        }
        case "CG_GEN_DECIDE": {
          const d = cgGen == null ? void 0 : cgGen.decide;
          if (d) {
            cgGen.decide = null;
            d(msg.keep);
          }
          break;
        }
        case "CG_GEN_CLEAR": {
          if (cgGen || cgApply) throw new Error("cg.err.genBusy");
          const left = await clearRun(figma.root.name, msg.runId, figma.clientStorage, () => Date.now());
          commitUndo(figma);
          post(__spreadProps(__spreadValues({ type: "CG_GEN_CLEARED" }, rid(msg)), { runId: msg.runId, left }));
          break;
        }
        case "CG_GEN_SCAN": {
          const rows = await scanRecovery(figma.root.name, figma.clientStorage, () => Date.now());
          post(__spreadProps(__spreadValues({ type: "CG_GEN_RECOVERY" }, rid(msg)), { rows }));
          break;
        }
        case "CG_APPLY_CHECK": {
          const ctx = { fileName: figma.root.name, generationRunId: msg.generationRunId, containerId: msg.containerId, kv: figma.clientStorage, now: () => Date.now() };
          const out = await checkTargets(ctx, msg.targets, msg.seed);
          post(__spreadValues(__spreadValues({ type: "CG_APPLY_CHECKED" }, rid(msg)), out));
          break;
        }
        case "CG_APPLY_PICK": {
          const ctx = { fileName: figma.root.name, generationRunId: msg.generationRunId, containerId: msg.containerId, kv: figma.clientStorage, now: () => Date.now() };
          const out = await pickTargets(ctx, msg.one, msg.hints);
          post(__spreadValues(__spreadProps(__spreadValues({ type: "CG_APPLY_PICKED" }, rid(msg)), { one: msg.one }), out));
          break;
        }
        case "CG_APPLY_RUN": {
          if (cgApply || cgGen) throw new Error("cg.err.applyBusy");
          cgApply = { cancel: false };
          try {
            const out = await runApply({ fileName: figma.root.name, generationRunId: msg.generationRunId, containerId: msg.containerId, kv: figma.clientStorage, now: () => Date.now(), targets: msg.targets }, cgApplyIo(msg));
            commitUndo(figma);
            post(__spreadValues(__spreadValues({ type: "CG_APPLY_RESULT" }, rid(msg)), out));
          } finally {
            cgApply = null;
          }
          break;
        }
        case "CG_APPLY_CANCEL": {
          if (cgApply) cgApply.cancel = true;
          break;
        }
        case "CG_APPLY_REVERT": {
          if (cgApply || cgGen) throw new Error("cg.err.applyBusy");
          const out = await revertApply(msg.applyRunId, figma.clientStorage, () => Date.now());
          commitUndo(figma);
          post(__spreadValues(__spreadProps(__spreadValues({ type: "CG_APPLY_REVERTED" }, rid(msg)), { applyRunId: msg.applyRunId }), out));
          break;
        }
        case "CG_APPLY_SCAN": {
          const rows = await scanApplyRecovery(figma.root.name, figma.clientStorage, () => Date.now());
          post(__spreadProps(__spreadValues({ type: "CG_APPLY_RECOVERY" }, rid(msg)), { rows }));
          break;
        }
        case "CG_APPLY_FIX": {
          if (cgApply || cgGen) throw new Error("cg.err.applyBusy");
          const result = await fixApplyRow({ originalId: msg.originalId, instanceId: msg.instanceId, kind: msg.kind });
          commitUndo(figma);
          post(__spreadProps(__spreadValues({ type: "CG_APPLY_FIXED" }, rid(msg)), { originalId: msg.originalId, result }));
          break;
        }
        case "READ_DARK_LIST": {
          const cols = await figma.variables.getLocalVariableCollectionsAsync();
          const vars = await figma.variables.getLocalVariablesAsync();
          post(__spreadValues(__spreadValues({ type: "DARK_LIST" }, rid(msg)), darkList(cols, vars)));
          break;
        }
        case "STV_READ": {
          post(__spreadValues(__spreadValues({ type: "STV_PLAN" }, rid(msg)), await readStvPlan()));
          break;
        }
        case "STV_RUN": {
          const r = await runStv(msg.styles);
          if (r.changed) {
            await syncHiding();
            commitUndo(figma);
          }
          post(__spreadProps(__spreadValues({ type: "STV_RESULT" }, rid(msg)), { connected: r.connected, created: r.created, reused: r.reused, skipped: r.skipped, failed: r.failed }));
          if (r.changed) await postPrereq();
          break;
        }
        case "AV_PEEK": {
          post(__spreadValues(__spreadValues({ type: "AV_STATE" }, rid(msg)), await peekArrange()));
          break;
        }
        case "AV_ARRANGE":
        case "AV_UNDO": {
          try {
            if (msg.type === "AV_ARRANGE") {
              const r = await runArrange(msg);
              commitUndo(figma);
              post(__spreadValues(__spreadValues({ type: "AV_ARRANGE_RESULT" }, rid(msg)), r));
            } else {
              const r = await runUndo(msg);
              commitUndo(figma);
              post(__spreadValues(__spreadValues({ type: "AV_UNDONE" }, rid(msg)), r));
            }
          } catch (e) {
            if (!(e instanceof AvChanged)) throw e;
            post({ type: "ERROR", message: "changed", op: msg.type, reqId: msg.reqId, code: "changed" });
          }
          break;
        }
        case "CREATE_TEXT_STYLES": {
          if (!requireTextStyles(msg.reqId)) break;
          try {
            const r = await createSemanticTextStyles(msg.styles, __spreadValues(__spreadValues({ noVars: msg.noVars === true }, msg.varTokens ? { varTokens: msg.varTokens } : {}), msg.rowTokens ? { rowTokens: msg.rowTokens } : {}));
            const wm = msg.applyTo ? await withLocalMains(await resolveRoots(msg.applyTo)) : null;
            const ap = wm ? await applyRegisteredTextStyles(wm.roots, r.styleIds) : null;
            const mainsApplied = wm && ap ? unitsOfIds(ap.appliedIds, wm.unitOf) : [];
            post(__spreadValues(__spreadValues(__spreadValues(__spreadValues({
              type: "TEXT_STYLES_RESULT",
              created: r.created,
              updated: r.updated,
              bound: r.bound,
              missing: r.missing,
              notes: r.notes
            }, msg.reqId != null ? { reqId: msg.reqId } : {}), ap ? { applied: ap.applied, applySkipped: ap.applySkipped, applyReasons: ap.applyReasons } : {}), mainsApplied.length ? { mainsApplied } : {}), r.noRow ? { noRow: r.noRow } : {}));
            await syncHiding();
            commitUndo(figma);
            await postPrereq();
          } catch (e) {
            commitUndo(figma);
            throw e;
          }
          break;
        }
        case "PREVIEW_TEXT_STYLES": {
          const __t0 = Date.now();
          const ptsRoots = await resolveRoots(msg.nodeIds);
          const wm = await withLocalMains(ptsRoots, sharedLocalMains(msg.reqId, msg.nodeIds, "pts", ptsRoots));
          perfLog(`PREVIEW_TEXT_STYLES withLocalMains roots=${wm.roots.length}`, Date.now() - __t0);
          const __t1 = Date.now();
          const r = await planExistingTextStyles(wm.roots);
          perfLog(`PREVIEW_TEXT_STYLES planExistingTextStyles rows=${r.rows.length}`, Date.now() - __t1);
          const rows = wm.unitOf.size ? r.rows.map((row) => __spreadProps(__spreadValues({}, row), { mainIds: row.nodeIds.map((id) => {
            var _a2;
            return (_a2 = wm.unitOf.get(id)) != null ? _a2 : null;
          }) })) : r.rows;
          post({ type: "TEXT_STYLES_PREVIEW", reqId: msg.reqId, rows, skipReasons: r.skipReasons, newKeys: r.newKeys });
          break;
        }
        case "GET_COLLECTIONS": {
          const cols = await figma.variables.getLocalVariableCollectionsAsync();
          post(__spreadProps(__spreadValues({ type: "COLLECTIONS" }, rid(msg)), { collections: cols.map((c) => ({ id: c.id, name: c.name })) }));
          postSelection();
          break;
        }
        case "GET_PREREQ": {
          await postPrereq(msg.reqId);
          break;
        }
        case "GET_LICENSE": {
          postLicense(void 0, msg.reqId);
          break;
        }
        case "SET_LICENSE": {
          if (true) break;
          devTier = msg.tier;
          try {
            await figma.clientStorage.setAsync(DEV_TIER_KEY, devTier);
          } catch (e) {
          }
          postLicense(void 0, msg.reqId);
          break;
        }
        case "LICENSE_VERIFIED": {
          const tierBefore = currentTier();
          const reply = (note2) => postLicense(msg.background && currentTier() === tierBefore ? void 0 : note2, msg.reqId);
          if (msg.result.ok) {
            const uid = currentUserId();
            if (!uid) {
              reply({ text: t("license.signIn"), kind: "warn" });
              break;
            }
            const now = Date.now();
            const chk = checkLicenseToken(msg.result.token, { now, userId: uid });
            if (!chk.ok) {
              if (chk.kind === "error") console.error("[license] token check failed:", chk.error);
              reply({ text: t("license.verifyFailed"), kind: "warn", tip: chk.error });
              break;
            }
            if (belowFloor(await readFloor(), uid, chk.claims.iat)) {
              reply({ text: t("license.verifyFailed"), kind: "warn", tip: t("license.err.sig") });
              break;
            }
            cache = cacheFromVerify(msg.key, chk.claims, msg.result.token, now, uid);
            await saveCache(cache);
            reply({ text: t("license.noteApplied"), kind: "ok" });
          } else if (msg.result.offline) {
            reply({ text: t(cache ? "license.noteGrace" : "license.noteOffline"), kind: "warn" });
          } else {
            const { code, error } = msg.result;
            const vcode = isVerifyErrCode(code) ? code : void 0;
            const uid = currentUserId();
            let target = shouldDropCache(cache, msg.key, vcode, uid) ? cache : null;
            if (!target) {
              let stored = null;
              try {
                stored = normalizeLicenseCache(await figma.clientStorage.getAsync(CACHE_KEY));
              } catch (e) {
                stored = null;
              }
              if (shouldDropCache(stored, msg.key, vcode, uid)) target = stored;
            }
            if (target) {
              await raiseFloor(target.userId, target.iat);
              if (cache && cache.key === target.key && cache.userId === target.userId) cache = null;
              await deleteCache();
            }
            if (code === "confirm") {
              postLicense(void 0, msg.reqId);
              break;
            }
            reply({
              text: vcode ? t(`license.err.server.${vcode}`) : t("license.verifyFailed"),
              kind: "warn",
              tip: error || void 0
            });
          }
          break;
        }
        case "OPEN_LICENSE_LINK": {
          if (msg.target === "refund") {
            if (supportConfigured()) figma.openExternal(refundMailto());
          } else figma.openExternal(msg.target === "purchase" ? PURCHASE_URL : PORTAL_URL);
          break;
        }
        case "EXPORT": {
          const cols = await figma.variables.getLocalVariableCollectionsAsync();
          const colById = new Map(cols.map((c) => [c.id, c]));
          const vars = await figma.variables.getLocalVariablesAsync();
          const tiers = collectionTiers(cols, vars);
          const owned = ownedIds(cols);
          const colIdx = new Map(cols.map((c, i) => [c.id, i]));
          const rank = (id) => {
            var _a2;
            return (owned.has(id) ? 1e6 : 0) + ((_a2 = colIdx.get(id)) != null ? _a2 : 0);
          };
          const inputs = [];
          for (const v of [...vars].sort((a, b) => rank(a.variableCollectionId) - rank(b.variableCollectionId))) {
            const col = colById.get(v.variableCollectionId);
            if (!col) continue;
            const read = (raw) => {
              if (raw && typeof raw === "object" && "type" in raw && raw.type === "VARIABLE_ALIAS") return { alias: raw.id };
              if (v.resolvedType === "COLOR" && raw && typeof raw === "object" && "r" in raw) return { value: exportColorHex(raw) };
              return { value: raw };
            };
            const inp = __spreadValues({ id: v.id, name: v.name, tier: (_i = tiers.get(col.id)) != null ? _i : 0, type: v.resolvedType, kind: kindOf2(v), collectionId: col.id, collectionName: col.name }, read(v.valuesByMode[col.defaultModeId]));
            if (v.description) inp.description = v.description;
            const others = col.modes.filter((m) => m.modeId !== col.defaultModeId);
            if (others.length) inp.modeValues = Object.fromEntries(others.map((m) => [m.modeId, read(v.valuesByMode[m.modeId])]));
            inputs.push(inp);
          }
          const tokens = resolveExportTokens(inputs);
          const modeCols = [...cols].sort((a, b) => rank(a.id) - rank(b.id)).map((c) => {
            var _a2;
            return { id: c.id, tier: (_a2 = tiers.get(c.id)) != null ? _a2 : 0, defaultModeId: c.defaultModeId, modes: c.modes };
          });
          const modes = resolveExportModes(inputs, modeCols);
          tokens.sort((a, b) => compareNameNum(a.name, b.name));
          const styles = (await figma.getLocalTextStylesAsync()).map((st) => __spreadValues({
            name: st.name,
            fontFamily: st.fontName.family,
            fontStyle: st.fontName.style,
            fontSize: st.fontSize,
            lineHeight: st.lineHeight.unit === "AUTO" ? { unit: "auto", value: 0 } : { unit: st.lineHeight.unit === "PERCENT" ? "percent" : "px", value: st.lineHeight.value },
            letterSpacing: { unit: st.letterSpacing.unit === "PERCENT" ? "percent" : "px", value: st.letterSpacing.value }
          }, tsRefsOf(st)));
          styles.sort((a, b) => compareNameNum(a.name, b.name));
          const content = exportTokens(tokens, {
            format: msg.format,
            fontSizeUnit: msg.fontSizeUnit,
            base: msg.base
          }, resolveTextStyleRefs(styles, inputs), modes);
          const dupes = exportGlobalDupes(inputs);
          post(__spreadValues(__spreadProps(__spreadValues({ type: "EXPORT_RESULT" }, rid(msg)), { format: msg.format, content, clashes: exportClashes(tokens, modes), globalDupes: dupes.names }), dupes.from !== void 0 ? { globalDupesFrom: dupes.from } : {}));
          break;
        }
        case "GET_VAR_TABLE": {
          post(__spreadValues(__spreadValues({ type: "VAR_TABLE" }, rid(msg)), await collectVarTable()));
          break;
        }
        case "UPDATE_VARIABLE": {
          await updateVariable(msg);
          break;
        }
        case "APPLY_VARIABLE": {
          const v = await figma.variables.getVariableByIdAsync(msg.id).catch(() => null);
          if (!v) {
            post({ type: "ERROR", message: "variable not found", op: msg.type, reqId: msg.reqId, code: "deleted" });
            break;
          }
          const r = await applyVariableToNodes(selection().slice(), v, msg.target);
          if (r.applied) commitUndo(figma);
          post({ type: "VARIABLE_APPLIED", reqId: msg.reqId, applied: r.applied, skipped: r.skipped, skipReasons: r.skipReasons, name: v.name, changed: r.changed });
          break;
        }
        case "CREATE_VARIABLE":
        case "DUPLICATE_VARIABLE":
        case "DELETE_VARIABLE": {
          await manualVariableOp(msg);
          break;
        }
        case "IMPORT_PREVIEW": {
          post({ type: "IMPORT_PREVIEW_RESULT", reqId: msg.reqId, rows: await previewImport({ items: msg.items, fields: msg.fields }) });
          break;
        }
        case "IMPORT_APPLY": {
          importCancel = false;
          const r = await applyImport({ items: msg.items, fields: msg.fields }, msg.on, { paid: isPaid(), cancelled: () => importCancel, onProgress: (done, total) => post({ type: "PROGRESS", op: "import", done, total }) });
          importCancel = false;
          if (r.changed) {
            await syncHiding();
            commitUndo(figma);
          }
          post({ type: "IMPORT_RESULT", reqId: msg.reqId, created: r.created, updated: r.updated, skipped: r.skipped, failed: r.failed, canceled: r.canceled });
          if (r.changed) await postPrereq();
          break;
        }
        case "SCAN_UNUSED_VARS": {
          unusedCancel = false;
          const r = await scanUnusedVariables({ onProgress: (done, total) => post({ type: "PROGRESS", op: "unused", done, total }), cancelled: () => unusedCancel });
          post(__spreadValues({ type: "UNUSED_VARS", reqId: msg.reqId, items: r.items, pages: r.pages, layers: r.layers }, r.cancelled ? { cancelled: true } : {}));
          break;
        }
        case "DELETE_VARIABLES": {
          unusedCancel = false;
          const r = await deleteUnusedVariables(msg.ids, { onProgress: (done, total) => post({ type: "PROGRESS", op: "unused-delete", done, total }), cancelled: () => unusedCancel });
          const hidU = r.deleted > 0 ? await syncHiding() : 0;
          if (r.deleted > 0 || hidU) commitUndo(figma);
          post(__spreadValues({ type: "VARIABLES_DELETED", reqId: msg.reqId, deleted: r.deleted, skipped: r.skipped, failed: r.failed }, r.cancelled ? { cancelled: true } : {}));
          if (r.deleted > 0) await postPrereq();
          break;
        }
        case "SET_UI_SIZE": {
          const mode = normalizeUiSize(msg.mode);
          figma.ui.resize(uiWidth(mode), uiHeight(mode));
          post(__spreadProps(__spreadValues({ type: "UI_SIZE" }, rid(msg)), { mode }));
          break;
        }
        case "GET_SETTINGS": {
          let s = SETTINGS_DEFAULT;
          try {
            const raw = await figma.clientStorage.getAsync(SETTINGS_KEY);
            if (raw && typeof raw === "object") {
              const o = raw;
              s = {
                base: typeof o.base === "number" && isFinite(o.base) && o.base > 0 ? o.base : SETTINGS_DEFAULT.base,
                maxDepth: typeof o.maxDepth === "number" && isFinite(o.maxDepth) && o.maxDepth >= 1 ? Math.round(o.maxDepth) : SETTINGS_DEFAULT.maxDepth
              };
            }
          } catch (e) {
          }
          post(__spreadProps(__spreadValues({ type: "SETTINGS" }, rid(msg)), { base: s.base, maxDepth: s.maxDepth }));
          break;
        }
        case "SET_SETTINGS": {
          try {
            await figma.clientStorage.setAsync(SETTINGS_KEY, { base: msg.base, maxDepth: msg.maxDepth });
          } catch (e) {
          }
          break;
        }
        case "GET_VARIABLES": {
          post(__spreadProps(__spreadValues({ type: "VARIABLES" }, rid(msg)), { vars: await collectVars() }));
          break;
        }
        case "GENERATE_DARK_MODE": {
          if (!requirePaid("tokens", msg.reqId)) break;
          let res;
          try {
            res = await generateDarkMode(msg.migrate === true);
          } catch (e) {
            if (darkChangedBeforeError(e)) {
              commitUndo(figma);
              await postPrereq();
              post(__spreadProps(__spreadValues({ type: "VARIABLES" }, rid(msg)), { vars: await collectVars() }));
            }
            throw e;
          }
          const _j = res, { changed } = _j, r = __objRest(_j, ["changed"]);
          post(__spreadValues(__spreadValues({ type: "DARK_MODE_RESULT" }, rid(msg)), r));
          const hidD = r.needMigrate ? 0 : await syncHiding();
          if (changed || hidD) {
            commitUndo(figma);
            await postPrereq();
          }
          if (!r.needMigrate) post(__spreadProps(__spreadValues({ type: "VARIABLES" }, rid(msg)), { vars: await collectVars() }));
          break;
        }
        case "GENERATE_LIGHT_MODE": {
          if (!requirePaid("tokens", msg.reqId)) break;
          let lres;
          try {
            lres = await generateLightFromDark();
          } catch (e) {
            if (darkChangedBeforeError(e)) {
              commitUndo(figma);
              await postPrereq();
              post(__spreadProps(__spreadValues({ type: "VARIABLES" }, rid(msg)), { vars: await collectVars() }));
            }
            throw e;
          }
          const _k = lres, { changed: lChanged } = _k, lr = __objRest(_k, ["changed"]);
          post(__spreadValues(__spreadValues({ type: "LIGHT_MODE_RESULT" }, rid(msg)), lr));
          const hidL = lr.error ? 0 : await syncHiding();
          if (lChanged || hidL) {
            commitUndo(figma);
            await postPrereq();
          }
          post(__spreadProps(__spreadValues({ type: "VARIABLES" }, rid(msg)), { vars: await collectVars() }));
          break;
        }
        case "FIX_USER_ALIASES": {
          if (!requirePaid("tokens", msg.reqId)) break;
          let ures;
          try {
            ures = await fixUserAliases();
          } catch (e) {
            if (darkChangedBeforeError(e)) {
              commitUndo(figma);
              await postPrereq();
            }
            throw e;
          }
          const _l = ures, { changed: uChanged } = _l, ur = __objRest(_l, ["changed"]);
          post(__spreadValues(__spreadValues({ type: "USER_ALIAS_RESULT" }, rid(msg)), ur));
          const hidU = ur.error ? 0 : await syncHiding();
          if (uChanged || hidU) {
            commitUndo(figma);
            await postPrereq();
          }
          break;
        }
      }
    } catch (err) {
      post({ type: "ERROR", message: err instanceof Error ? err.message : String(err), op: msg == null ? void 0 : msg.type, reqId: msg == null ? void 0 : msg.reqId });
    }
  };
  figma.ui.onmessage = async (msg) => {
    const s = Date.now();
    perfLog(`msg ${msg.type} start`);
    try {
      await __onMessage(msg);
    } finally {
      perfLog(`msg ${msg.type} end`, Date.now() - s);
    }
  };
})();
/*! Bundled license information:

@noble/curves/utils.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/abstract/modular.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/abstract/curve.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/abstract/der.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/abstract/weierstrass.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/nist.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)
*/
