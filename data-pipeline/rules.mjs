// 받은 자료를 앱이 읽는 모양으로 바꾸는 규칙. 네트워크를 쓰지 않아 테스트할 수 있다.
export const num = (v) => {
  const n = Number(String(v ?? '').replaceAll(',', ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};
export const dash = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;

/** 채소·과일: 소매만, 가장 새 조사일에서 열흘 안의 것만. 철이 지난 품목은 몇 달·몇 년 전 값이 그대로 남아 온다 */
export function produce(rows) {
  const list = rows
    .filter((r) => r.se_cd === '01' && /^\d{8}$/.test(r.exmn_ymd) && num(r.exmn_dd_prc))
    // 고기와 우유는 멈춘 값이라 축산물품질평가원 것을 쓴다
    .filter((r) => !/쇠고기|돼지|닭|계란|우유/.test(r.item_nm))
    .map((r) => ({
      id: `${r.item_cd}-${r.vrty_cd}-${r.grd_cd}-${r.unit_sz}${r.unit}`,
      name: `${r.item_nm}/${r.vrty_nm}`,
      unit: `${r.unit_sz}${r.unit}`,
      kind: r.ctgry_nm,
      day: dash(r.exmn_ymd),
      now: num(r.exmn_dd_prc),
      month: num(r.mm1_bfr_prc),
      year: num(r.yy1_bfr_prc),
    }));
  const newest = list.map((p) => p.day).sort().at(-1);
  return list.filter((p) => days(p.day, newest) <= 10);
}

const UNIT = { '원/100g': '100g', '원/Kg': '1kg', '원/kg': '1kg', '원/10구': '10구', '원/30구': '30구', '원/1L': '1L' };

/** 고기·계란 한 날치. 평년 줄은 버린다 */
export function meat(items) {
  return items
    .filter((r) => /^\d{8}$/.test(r.standYmd) && num(r.ntslPrc))
    .map((r) => {
      const grade = /구분없음/.test(r.grdNm ?? '구분없음') ? '' : `(${r.grdNm})`;
      return { id: `${r.judgeKind}-${r.itemCd}${grade}`, name: `${r.judgeKindNm}/${r.itemNm}${grade}`, unit: UNIT[r.unit] ?? r.unit.replace(/^원\//, ''), kind: '축산물', day: dash(r.standYmd), now: num(r.ntslPrc) };
    });
}

export function joinMeat(now, month, year) {
  const at = (list, id) => list.find((p) => p.id === id)?.now ?? null;
  return now.map((p) => ({ ...p, month: at(month, p.id), year: at(year, p.id) }));
}

/** 대형마트 이름. 이 두 곳만 매장이 여럿 조사된다 */
export function chainOf(store) {
  if (store.entpTypeCode === 'LM' && store.entpName.includes('이마트')) return '이마트';
  if (/하나로|농협/.test(store.entpName)) return '하나로마트';
  return null;
}

export function median(list) {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** 상품 하나의 마트별 가운데값. 매장 다섯 곳이 안 되면 뺀다 */
export function shops(rows, chains) {
  const by = {};
  for (const r of rows) {
    const c = chains.get(r.entpId);
    const v = num(r.goodPrice);
    if (c && v) (by[c] ??= []).push(v);
  }
  return Object.entries(by)
    .filter(([, v]) => v.length >= 5)
    .map(([shop, v]) => ({ shop, price: median(v), stores: v.length }))
    .sort((a, b) => a.price - b.price);
}

/** 올리기 전에 거르는 것. 문제가 있으면 까닭을 돌려준다 */
export function problem(next, prev) {
  if (next.prices.length < 60) return `시세가 너무 적다: ${next.prices.length}`;
  if (!next.prices.some((p) => p.kind === '축산물')) return '고기 값이 없다';
  if (new Set(next.prices.map((p) => p.name + p.unit)).size !== next.prices.length) return '같은 이름이 두 번 있다';
  if (next.prices.some((p) => !(p.now > 0) || !/^\d{4}-\d\d-\d\d$/.test(p.day))) return '값이나 날짜가 이상하다';
  if (prev && next.prices.length < prev.prices.length / 2) return '지난번의 절반도 안 된다';
  return null;
}
