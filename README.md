# family-pot-data

요리 미니앱이 읽는 식재료 가격 파일. GitHub Actions 가 날마다 여러 번(새벽·낮) 공공 자료를 받아 `gh-pages` 의 `data/today.json` 하나로 다듬는다.

- 앱이 읽는 주소: https://koreandragons.github.io/family-pot-data/data/today.json
- `made` 받은 날, `prices` 전국 소매 평균(`now` 최근 조사값, `month` 한 달 전, `year` 작년 같은 때, `day` 조사일), `mart` 마트별 가운데 가격
- 규칙은 `data-pipeline/rules.mjs`, 테스트는 `npm test`

## 자료 출처 (공공데이터포털)

- 한국농수산식품유통공사 최근일자 도·소매가격정보 (15156063)
- 축산물품질평가원 축산물유통정보, 일자별 소비자가격 (15000577)
- 한국소비자원 생필품 가격 정보, 참가격 (15158701, 공공누리 제1유형: 출처표시)

전국 평균이나 조사 매장의 가운데 값이라 실제 매장 가격과 다를 수 있다.

## 레시피 사진

`gh-pages` 의 `photos/` 에는 식품의약품안전처 조리식품의 레시피 DB(COOKRCP01, 이용허락범위 제한 없음) 사진을 작게 줄여 둔다. `<번호>.webp` 는 완성 사진, `<번호>-s.webp` 는 단계 사진을 위에서 아래로 이어 붙인 것이다. 날마다 도는 작업은 사진을 건드리지 않는다.

```
node data-pipeline/recipes.mjs                    # 레시피 원본 → recipes/raw.json (열쇠 FOODSAFETY_API_KEY)
npm i --no-save sharp && node data-pipeline/photos.mjs   # 사진 → photos/ (이미 있는 것은 건너뛴다)
```
