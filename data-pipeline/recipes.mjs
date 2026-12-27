// 식약처 조리식품 레시피 DB(COOKRCP01, 이용허락범위 제한 없음)를 recipes/raw.json 으로 받는다.
//   node data-pipeline/recipes.mjs      열쇠: 환경 변수 FOODSAFETY_API_KEY 나 ../.env
// 한 열쇠로 두 번을 함께 부르면 INFO-500(접속 중인 인증키)이 난다. 그래서 차례로 받는다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const envFile = join(root, '../.env');
const key = (process.env.FOODSAFETY_API_KEY ?? (existsSync(envFile) ? /^FOODSAFETY_API_KEY=(\S+)/m.exec(readFileSync(envFile, 'utf8'))?.[1] : '') ?? '').trim();
if (!key) throw new Error('FOODSAFETY_API_KEY 가 없다');
const rows = new Map();
let total = Infinity;
for (let from = 1; from <= total; from += 600) {
  for (let i = 0; ; i++) {
    const res = await fetch(`http://openapi.foodsafetykorea.go.kr/api/${key}/COOKRCP01/json/${from}/${from + 599}`, { signal: AbortSignal.timeout(60000) });
    const got = JSON.parse(await res.text()).COOKRCP01;
    if (got.row) {
      total = Number(got.total_count);
      for (const r of got.row) rows.set(r.RCP_SEQ, r);
      break;
    }
    if (i === 4) throw new Error(`받지 못함 ${got.RESULT?.CODE}`);
    await new Promise((r) => setTimeout(r, 8000));
  }
}
if (rows.size < total) throw new Error(`빠진 요리가 있다 ${rows.size}/${total}`);
mkdirSync(join(root, 'recipes'), { recursive: true });
writeFileSync(join(root, 'recipes/raw.json'), JSON.stringify([...rows.values()]));
console.log(`요리 ${rows.size}가지`);
