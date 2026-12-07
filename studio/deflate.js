// deflate-raw (RFC 1951), fixed Huffman. Folosit când lipsește CompressionStream.
const LEN = [
  [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 0],
  [11, 1], [13, 1], [15, 1], [17, 1], [19, 2], [23, 2], [27, 2], [31, 2],
  [35, 3], [43, 3], [51, 3], [59, 3], [67, 4], [83, 4], [99, 4], [115, 4],
  [131, 5], [163, 5], [195, 5], [227, 5], [258, 0]
];
const DIST = [
  [1, 0], [2, 0], [3, 0], [4, 0], [5, 1], [7, 1], [9, 2], [13, 2],
  [17, 3], [25, 3], [33, 4], [49, 4], [65, 5], [97, 5], [129, 6], [193, 6],
  [257, 7], [385, 7], [513, 8], [769, 8], [1025, 9], [1537, 9], [2049, 10], [3073, 10],
  [4097, 11], [6145, 11], [8193, 12], [12289, 12], [16385, 13], [24577, 13]
];

class BitWriter {
  constructor() {
    this.bytes = [];
    this.buf = 0;
    this.n = 0;
  }
  write(value, bits) {
    this.buf |= (value & ((1 << bits) - 1)) << this.n;
    this.n += bits;
    while (this.n >= 8) {
      this.bytes.push(this.buf & 255);
      this.buf >>>= 8;
      this.n -= 8;
    }
  }
  huff(code, bits) {
    let rev = 0;
    for (let i = 0; i < bits; i += 1) rev = (rev << 1) | ((code >>> i) & 1);
    this.write(rev, bits);
  }
  finish() {
    if (this.n) this.bytes.push(this.buf & 255);
    return Uint8Array.from(this.bytes);
  }
}

function symbolCode(sym) {
  if (sym <= 143) return [sym + 48, 8];
  if (sym <= 255) return [sym + 256, 9];
  if (sym === 256) return [0, 7];
  if (sym <= 279) return [sym - 256, 7];
  return [sym - 88, 8];
}

function writeSymbol(out, sym) {
  const [code, bits] = symbolCode(sym);
  out.huff(code, bits);
}

function writeLength(out, length) {
  let index = LEN.length - 1;
  for (let i = 0; i < LEN.length - 1; i += 1) {
    if (length < LEN[i + 1][0]) {
      index = i;
      break;
    }
  }
  writeSymbol(out, 257 + index);
  const extra = LEN[index][1];
  if (extra) out.write(length - LEN[index][0], extra);
}

function writeDistance(out, distance) {
  let index = DIST.length - 1;
  for (let i = 0; i < DIST.length - 1; i += 1) {
    if (distance < DIST[i + 1][0]) {
      index = i;
      break;
    }
  }
  out.huff(index, 5);
  const extra = DIST[index][1];
  if (extra) out.write(distance - DIST[index][0], extra);
}

export function deflateRaw(input) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  const out = new BitWriter();
  out.write(1, 1);
  out.write(1, 2);
  const head = new Map();
  let i = 0;
  while (i < data.length) {
    let bestLen = 0;
    let bestDist = 0;
    if (i + 2 < data.length) {
      const key = data[i] | (data[i + 1] << 8) | (data[i + 2] << 16);
      const chain = head.get(key) || [];
      const from = Math.max(0, chain.length - 24);
      for (let c = chain.length - 1; c >= from; c -= 1) {
        const j = chain[c];
        const dist = i - j;
        if (dist < 1 || dist > 32768) continue;
        let len = 0;
        const max = Math.min(258, data.length - i);
        while (len < max && data[j + len] === data[i + len]) len += 1;
        if (len > bestLen) {
          bestLen = len;
          bestDist = dist;
        }
      }
      chain.push(i);
      if (chain.length > 48) chain.shift();
      head.set(key, chain);
    }
    if (bestLen >= 3) {
      writeLength(out, bestLen);
      writeDistance(out, bestDist);
      i += bestLen;
    } else {
      writeSymbol(out, data[i]);
      i += 1;
    }
  }
  writeSymbol(out, 256);
  return out.finish();
}

class BitReader {
  constructor(bytes) {
    this.bytes = bytes;
    this.i = 0;
    this.buf = 0;
    this.n = 0;
  }
  bit() {
    if (!this.n) {
      this.buf = this.i < this.bytes.length ? this.bytes[this.i] : 0;
      this.i += 1;
      this.n = 8;
    }
    const bit = this.buf & 1;
    this.buf >>>= 1;
    this.n -= 1;
    return bit;
  }
  bits(count) {
    let value = 0;
    for (let i = 0; i < count; i += 1) value |= this.bit() << i;
    return value;
  }
  huffBits(count) {
    let value = 0;
    for (let i = 0; i < count; i += 1) value = (value << 1) | this.bit();
    return value;
  }
}

function readFixed(reader) {
  const bit = reader.bit.bind(reader);
  // Read Huffman MSB-first by peeking bits one at a time into a growing code.
  let code = 0;
  for (let n = 1; n <= 9; n += 1) {
    code = (code << 1) | bit();
    if (n === 7) {
      if (code <= 23) return code + 256;
    } else if (n === 8) {
      if (code >= 48 && code <= 191) return code - 48;
      if (code >= 192 && code <= 199) return code - 192 + 280;
    } else if (n === 9) {
      if (code >= 400 && code <= 511) return code - 256;
    }
  }
  return 256;
}

function readLength(reader, symbol) {
  const index = symbol - 257;
  const [base, extra] = LEN[index];
  return base + (extra ? reader.bits(extra) : 0);
}

function readDistance(reader) {
  const index = reader.huffBits(5);
  const [base, extra] = DIST[index];
  return base + (extra ? reader.bits(extra) : 0);
}

export async function compressRaw(input) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch { /* cade pe varianta locală */ }
  }
  return deflateRaw(data);
}

export async function decompressRaw(input) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (typeof DecompressionStream === 'function') {
    try {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch { /* cade pe varianta locală */ }
  }
  return inflateRaw(data);
}

export function inflateRaw(input) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  const reader = new BitReader(data);
  const out = [];
  let bfinal = 0;
  while (!bfinal) {
    bfinal = reader.bit();
    const type = reader.bits(2);
    if (type !== 1) throw new Error('block');
    for (;;) {
      const symbol = readFixed(reader);
      if (symbol < 256) {
        out.push(symbol);
        continue;
      }
      if (symbol === 256) break;
      const length = readLength(reader, symbol);
      const distance = readDistance(reader);
      for (let i = 0; i < length; i += 1) out.push(out[out.length - distance]);
    }
  }
  return Uint8Array.from(out);
}
