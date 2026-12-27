// 시세·고기·마트 값을 받아 앱이 읽는 파일 하나로 만든다.
//   node data-pipeline/build.mjs --out <파일> [--prev <지난 파일>]
// 인증키는 환경 변수 DATA_GO_KR_PRICE_KEY 나 ../.env 에서 읽고, 화면과 파일에 남기지 않는다.
// 부르는 횟수: 시세 1, 고기 약 40, 마트 약 20. 하루 한도(10,000 / 1,000 / 2,000)보다 훨씬 적다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { chainOf, dash, joinMeat, meat, problem, produce, shops } from './rules.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : process.argv[i + 1]; };
const envFile = join(import.meta.dirname, '../../.env');
const raw = process.env.DATA_GO_KR_PRICE_KEY ?? (existsSync(envFile) ? /^DATA_GO_KR_PRICE_KEY=(\S+)/m.exec(readFileSync(envFile, 'utf8'))?.[1] : null);
if (!raw) throw new Error('DATA_GO_KR_PRICE_KEY 가 없다');
const key = encodeURIComponent(decodeURIComponent(raw));

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`${url}&serviceKey=${key}`, { signal: AbortSignal.timeout(20000) });
      const text = await res.text();
      if (!res.ok) throw new Error(`${res.status}`);
      return text;
    } catch (e) {
      if (i === 2) throw new Error(`받지 못함 ${url.split('?')[0]} ${e.message}`);
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
}
const unescape = (s) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');
/** 겹치지 않는 단순한 XML 목록만 읽는다 */
const list = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => Object.fromEntries([...m[1].matchAll(/<(\w+)>([^<]*)<\/\1>/g)].map((f) => [f[1], unescape(f[2])])));
/** 여섯 개씩만 함께 부른다 */
async function pool(items, run) {
  const out = [];
  for (let i = 0; i < items.length; i += 6) out.push(...(await Promise.all(items.slice(i, i + 6).map(run))));
  return out;
}
const kst = new Date(Date.now() + 9 * 3600000);
const back = (from, n) => new Date(from.getTime() - n * 86400000);
const ymd = (d) => d.toISOString().slice(0, 10).replaceAll('-', '');

// 1. 채소·과일·쌀·생선
const at = JSON.parse(await get('https://apis.data.go.kr/B552845/recent/price?pageNo=1&numOfRows=1000&returnType=json')).response;
if (at.header.resultCode !== '0') throw new Error(`시세 ${at.header.resultMsg}`);
if (at.body.totalCount > 1000) throw new Error('시세가 한 쪽을 넘었다');
const green = produce(at.body.items.item);

// 2. 고기·계란. 이 서버는 https 를 받지 않는다. 쉬는 날은 값이 없어 하루씩 거슬러 간다
const MEAT = [['4301', '22'], ['4301', '36'], ['4301', '40'], ['4304', '25'], ['4304', '27'], ['4304', '28'], ['4304', '68'], ['4401', '37'], ['4401', '31'], ['9901', '99'], ['9903', '21'], ['9903', '23']];
const dayMeat = async (day, set = MEAT) =>
  meat((await pool(set, ([k, i]) => get(`http://data.ekape.or.kr/openapi-data/service/user/grade/consumerPriceDaily?standYmd=${day}&judgeKind=${k}&itemCd=${i}`))).flatMap((x) => list(x, 'item')).filter((r) => r.standYmd === day));
async function lastMeat(from) {
  for (let n = 0; n < 10; n++) {
    const day = ymd(back(from, n));
    if ((await dayMeat(day, [['4304', '27']])).length) return dayMeat(day);
  }
  return [];
}
const nowMeat = await lastMeat(kst);
const base = nowMeat[0] ? new Date(`${nowMeat[0].day}T00:00:00Z`) : kst;
const [monthMeat, yearMeat] = [await lastMeat(back(base, 30)), await lastMeat(back(base, 364))];
const red = joinMeat(nowMeat, monthMeat, yearMeat);

// 3. 마트(참가격). 격주 금요일 조사이고 일주일쯤 뒤에 올라온다
const MART = 'https://apis.data.go.kr/B551919/ProductPriceInfoService/';
const GOODS = [
  { id: 'tofu', good: '966', name: '두부', brand: '행복한콩 찌개두부', size: '300g' },
  { id: 'miso', good: '332', name: '된장', brand: '해찬들 재래식 된장', size: '1kg' },
  { id: 'gochujang', good: '638', name: '고추장', brand: '해찬들 태양초 우리쌀 고추장', size: '1kg' },
  { id: 'soy', good: '1385', name: '진간장', brand: '진간장 금F3', size: '860mL' },
  { id: 'sprout', good: '1395', name: '콩나물', brand: '행복한콩 안심아삭 콩나물', size: '380g' },
  { id: 'egg', good: '1075', name: '계란', brand: 'CJ 1등급 깨끗한 계란', size: '15개' },
  { id: 'sesame', good: '225', name: '참기름', brand: '오뚜기 참기름', size: '320mL' },
  { id: 'oil', good: '254', name: '식용유', brand: '해표 식용유', size: '900mL' },
  { id: 'pancake', good: '243', name: '부침가루', brand: '오뚜기 부침가루', size: '1kg' },
  { id: 'milk', good: '224', name: '우유', brand: '서울우유 흰우유', size: '1L' },
];
const chains = new Map(list(await get(`${MART}getStoreInfoSvc.do?a=1`), 'iros.openapi.service.vo.entpInfoVO').map((s) => [s.entpId, chainOf(s)]));
const friday = back(kst, (kst.getUTCDay() + 2) % 7);
const ask = async (g, day) => list(await get(`${MART}getProductPriceInfoSvc?goodInspectDay=${day}&goodId=${g.good}`), 'iros.openapi.service.vo.goodPriceVO');
let mart = null;
for (let w = 0; w < 5 && !mart; w++) {
  const day = ymd(back(friday, w * 7));
  if (!(await ask(GOODS[1], day)).length) continue;
  const got = await pool(GOODS, async (g) => ({ id: g.id, name: g.name, brand: g.brand, size: g.size, shops: shops(await ask(g, day), chains) }));
  mart = { day: dash(day), goods: got.filter((g) => g.shops.length) };
}

const next = { made: kst.toISOString().slice(0, 10), prices: [...green, ...red], mart };
const prevFile = arg('prev');
const why = problem(next, prevFile && existsSync(prevFile) ? JSON.parse(readFileSync(prevFile, 'utf8')) : null);
if (why) throw new Error(why);
const line = (x) => JSON.stringify(x);
writeFileSync(arg('out'), `{"made":"${next.made}",\n"mart":${line(mart)},\n"prices":[\n${next.prices.map(line).join(',\n')}\n]}\n`);
// 일부가 비어도 올리되, 무엇이 비었는지 실행 기록에 남긴다
if (!mart) console.log('::warning::마트 값을 받지 못했다');
console.log(`시세 ${green.length}, 고기 ${red.length}(${nowMeat[0]?.day}), 마트 ${mart?.goods.length ?? 0}(${mart?.day ?? '없음'})`);
