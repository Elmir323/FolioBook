// Read only the EPUB entries needed by the current screen. Never unpack an
// archive to disk or trust its declared lengths when allocating memory.
const invalid = () => { throw Error('ZIP'); };
const u16 = (v, i) => v.getUint16(i, true);
const u32 = (v, i) => v.getUint32(i, true);
async function view(file, offset, length) {
  if (offset < 0 || offset + length > file.size) invalid();
  return new DataView(await file.slice(offset, offset + length).arrayBuffer());
}
async function inflate(blob, size) {
  let decoder;
  try {
    decoder = new DecompressionStream('deflate-raw');
  } catch {
    // Android System WebView before Chromium 103.
    const { inflateSync } = await import('three/examples/jsm/libs/fflate.module.js');
    return inflateSync(new Uint8Array(await blob.arrayBuffer()), new Uint8Array(size));
  }
  const stream = blob.stream().pipeThrough(decoder).getReader();
  const out = new Uint8Array(size);
  let offset = 0;
  while (true) {
    const {value, done} = await stream.read();
    if (done) break;
    if (offset + value.length > size) {
      await stream.cancel();
      invalid();
    }
    out.set(value, offset);
    offset += value.length;
  }
  if (offset !== size) invalid();
  return out;
}

export async function archive(file) {
  const tail = await view(file, Math.max(0, file.size - 65557), Math.min(file.size, 65557));
  let end = tail.byteLength - 22;
  while (end >= 0 && u32(tail, end) !== 0x06054b50) end--;
  if (end < 0) invalid();
  const count = u16(tail, end + 10);
  const bytes = u32(tail, end + 12);
  if (count > 16000 || bytes > 4 * 1024 * 1024) invalid();
  const directory = await view(file, u32(tail, end + 16), bytes);
  const names = new Map();
  const utf8 = new TextDecoder();
  for (let i = 0, pos = 0; i < count; i++) {
    if (u32(directory, pos) !== 0x02014b50) invalid();
    const n = u16(directory, pos + 28);
    const name = utf8.decode(new Uint8Array(directory.buffer, pos + 46, n));
    names.set(name, pos);
    pos += 46 + n + u16(directory, pos + 30) + u16(directory, pos + 32);
  }
  return async function read(name, limit) {
    const p = names.get(name);
    if (p === undefined || u16(directory, p + 8) & 1) invalid();
    const method = u16(directory, p + 10);
    const compressed = u32(directory, p + 20);
    const size = u32(directory, p + 24);
    const offset = u32(directory, p + 42);
    if (size > limit || compressed > limit || ![0, 8].includes(method)) invalid();
    const header = await view(file, offset, 30);
    if (u32(header, 0) !== 0x04034b50) invalid();
    const start = offset + 30 + u16(header, 26) + u16(header, 28);
    if (start + compressed > file.size) invalid();
    const part = file.slice(start, start + compressed);
    if (method === 8) return inflate(part, size);
    if (compressed !== size) invalid();
    return new Uint8Array(await part.arrayBuffer());
  };
}
