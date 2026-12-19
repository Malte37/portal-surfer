// Erzeugt Platzhalter-PWA-Icons (Portal-Ring) ohne Abhängigkeiten.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function icon(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const mix = (a, b, t) => a + (b - a) * t;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;
      const r = Math.hypot(u, v);
      const ang = Math.atan2(v, u);
      // Hintergrund dunkelviolett
      let col = [10, 6, 20];
      // Portal-Inneres: Leuchten
      const glow = Math.max(0, 1 - r / 0.3) * 0.5;
      col = col.map((c, i) => c + glow * [120, 40, 200][i]);
      // Ring: Orange → Cyan je nach Winkel
      const ringD = Math.abs(r - 0.3);
      const t = (Math.sin(ang) + 1) / 2;
      const ringCol = [mix(255, 63, t), mix(123, 232, t), mix(0, 255, t)];
      const ring = Math.max(0, 1 - ringD / 0.045);
      const halo = Math.max(0, 1 - ringD / 0.12) * 0.35;
      col = col.map((c, i) => c * (1 - ring) + ringCol[i] * ring + ringCol[i] * halo);
      // Board-Strich in der Mitte
      if (Math.abs(v - 0.08) < 0.025 && Math.abs(u) < 0.2) col = [255, 255, 255];
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.max(0, Math.min(255, Math.round(col[i])));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', icon(192));
writeFileSync('public/icons/icon-512.png', icon(512));
writeFileSync('public/icons/apple-touch-icon.png', icon(180));
console.log('Icons geschrieben');
