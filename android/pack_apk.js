// ZipArchiveEntry 读写模拟：Java ZipArchive 会校验本地头大小与 CRC。
// 改为：用 Java 工具重新做“存储式”打包无法保留原条目，所以这里直接修复本地头里的 CRC/大小。

const fs = require('fs');
const path = require('path');

const [, , unsignedApk, dexFile, assetsDir, outApk] = process.argv;

function crc32(buf) {
  if (!crc32.table) {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    crc32.table = t;
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = crc32.table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('EOCD not found');
  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const entries = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central dir at ' + p);
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    entries.push({ name, method, csize, usize, localOff });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

const src = fs.readFileSync(unsignedApk);
const entries = readZip(src);

const chunks = [];
const central = [];
let offset = 0;

function putEntry(name, data, method) {
  const nb = Buffer.from(name, 'utf8');
  const crc = crc32(data);
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(0x0800, 6);
  lh.writeUInt16LE(0, 8);          // method 0 (stored)
  lh.writeUInt16LE(0, 10);
  lh.writeUInt16LE(0, 12);
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(data.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(nb.length, 26);
  lh.writeUInt16LE(0, 28);
  chunks.push(lh, nb, data);

  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0x0800, 8);
  cd.writeUInt16LE(0, 10);
  cd.writeUInt16LE(0, 12);
  cd.writeUInt16LE(0, 14);
  cd.writeUInt32LE(crc, 16);
  cd.writeUInt32LE(data.length, 20);
  cd.writeUInt32LE(data.length, 24);
  cd.writeUInt16LE(nb.length, 28);
  cd.writeUInt16LE(0, 30);
  cd.writeUInt16LE(0, 32);
  cd.writeUInt16LE(0, 34);
  cd.writeUInt16LE(0, 36);
  cd.writeUInt32LE(0, 38);
  cd.writeUInt32LE(offset, 42);
  central.push(cd, nb);
  offset += 30 + nb.length + data.length;
  void method;
}

// 原条目：读出解压后数据（用 zlib，保证 CRC 正确）
const zlib = require('zlib');
for (const e of entries) {
  const lh = e.localOff;
  const nameLen = src.readUInt16LE(lh + 26);
  const extraLen = src.readUInt16LE(lh + 28);
  const start = lh + 30 + nameLen + extraLen;
  const raw = src.subarray(start, start + e.csize);
  const data = e.method === 8 ? zlib.inflateRawSync(raw) : Buffer.from(raw);
  putEntry(e.name, data);
}

putEntry('classes.dex', fs.readFileSync(dexFile));

function walk(dir, prefix) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name);
    if (f.isDirectory()) walk(full, prefix + '/' + f.name);
    else putEntry(prefix + '/' + f.name, fs.readFileSync(full));
  }
}
walk(assetsDir, 'assets');

const cdStart = offset;
const cdBuf = Buffer.concat(central);
const total = central.length / 2;
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(total, 8);
eocd.writeUInt16LE(total, 10);
eocd.writeUInt32LE(cdBuf.length, 12);
eocd.writeUInt32LE(cdStart, 16);
eocd.writeUInt16LE(0, 20);

fs.writeFileSync(outApk, Buffer.concat([...chunks, cdBuf, eocd]));
console.log('packed', outApk, 'entries=', total);
