import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chainOf, joinMeat, meat, problem, produce, shops } from '../data-pipeline/rules.mjs';

test('받은 자료 다듬기: 도매와 멈춘 값, 평년 줄, 매장이 적은 마트를 뺀다', () => {
  const row = { se_cd: '01', item_cd: '211', vrty_cd: '06', grd_cd: '04', unit: '포기', unit_sz: '1', ctgry_nm: '채소류', item_nm: '배추', vrty_nm: '월동', exmn_ymd: '20261224', exmn_dd_prc: '3246', yy1_bfr_prc: '4866' };
  const got = produce([row, { ...row, se_cd: '02' }, { ...row, vrty_nm: '봄', exmn_ymd: '20260723' }, { ...row, item_nm: '쇠고기' }]);
  assert.deepEqual(got.map((p) => [p.name, p.unit, p.day, p.now, p.month, p.year]), [['배추/월동', '1포기', '2026-12-24', 3246, null, 4866]]);
  const pork = { judgeKind: '4304', itemCd: '27', judgeKindNm: '돼지', itemNm: '삼겹살', grdNm: '구분없음', ntslPrc: '2692', unit: '원/100g', standYmd: '20261223' };
  const now = meat([pork, { ...pork, standYmd: '평년' }]);
  assert.equal(now.length, 1);
  assert.deepEqual(joinMeat(now, [], meat([{ ...pork, ntslPrc: '2600' }])).map((p) => [p.name, p.unit, p.month, p.year]), [['돼지/삼겹살', '100g', null, 2600]]);
  assert.equal(chainOf({ entpName: '이마트연수점', entpTypeCode: 'LM' }), '이마트');
  assert.equal(chainOf({ entpName: '롯데슈퍼', entpTypeCode: 'SM' }), null);
  const chains = new Map([['1', '이마트'], ['2', '하나로마트']]);
  const at = (entpId, goodPrice) => ({ entpId, goodPrice });
  assert.deepEqual(shops([...[1, 2, 3, 4, 100].map((v) => at('1', `${v}`)), at('2', '5')], chains), [{ shop: '이마트', price: 3, stores: 5 }]);
  assert.ok(problem({ prices: [] }, null));
});
