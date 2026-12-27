// 레시피 사진을 작게 줄여 photos/ 에 둔다. 완성 사진 <번호>.webp, 단계 사진은 위에서 아래로 이어 붙인 한 장 <번호>-s.webp.
//   npm i --no-save sharp && node data-pipeline/photos.mjs
// 원본은 한 장에 200~800KB 라 앱에서 바로 부르기에 무겁다. 이미 만든 것은 건너뛴다. 식약처 서버에는 네 장씩만 부른다.
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

const root = join(import.meta.dirname, '..');
const out = join(root, 'photos');
mkdirSync(out, { recursive: true });
const rows = JSON.parse(readFileSync(join(root, 'recipes/raw.json'), 'utf8'));
const FRAME = { width: 320, height: 213 };

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url.replace(/^http:/, 'https:'), { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (i === 2) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
}
const save = async (image, file) => {
  await image.toFile(`${file}.part`);
  renameSync(`${file}.part`, file);
};

let next = 0;
let made = 0;
const bad = [];
async function worker() {
  while (next < rows.length) {
    const r = rows[next++];
    const main = join(out, `${r.RCP_SEQ}.webp`);
    const strip = join(out, `${r.RCP_SEQ}-s.webp`);
    try {
      if (!existsSync(main)) {
        // 완성 사진이 깨진 요리는 다른 한 장으로 대신한다
        const read = async (url) => { const image = sharp(await get(url)); await image.metadata(); return image; };
        const src = await read(r.ATT_FILE_NO_MAIN || r.ATT_FILE_NO_MK).catch(() => read(r.ATT_FILE_NO_MK));
        const { width, height } = await src.metadata();
        const side = Math.min(480, width, height);
        await save(src.resize(side, side, { fit: 'cover' }).flatten({ background: '#fff' }).webp({ quality: 72 }), main);
      }
      const steps = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, '0')).filter((n) => r[`MANUAL${n}`]?.trim());
      if (steps.length && !existsSync(strip)) {
        const frames = [];
        for (const n of steps) {
          const buf = r[`MANUAL_IMG${n}`] ? await get(r[`MANUAL_IMG${n}`]).then((b) => sharp(b).resize({ ...FRAME, fit: 'cover' }).flatten({ background: '#fff' }).png().toBuffer()).catch(() => null) : null;
          if (!buf) bad.push(`${r.RCP_SEQ} ${n}`);
          frames.push(buf);
        }
        const composite = frames.flatMap((input, i) => (input ? [{ input, left: 0, top: i * FRAME.height }] : []));
        await save(sharp({ create: { width: FRAME.width, height: FRAME.height * steps.length, channels: 3, background: '#eef2f3' } }).composite(composite).webp({ quality: 66 }), strip);
      }
      made += 1;
      if (made % 100 === 0) console.log(made);
    } catch (e) {
      bad.push(`${r.RCP_SEQ} ${r.RCP_NM} ${e.message}`);
    }
  }
}
await Promise.all([1, 2, 3, 4].map(worker));
console.log(`끝 ${made}/${rows.length}`, bad.length ? `못 받은 것 ${bad.length}: ${bad.slice(0, 40).join(' | ')}` : '빠진 것 없음');
