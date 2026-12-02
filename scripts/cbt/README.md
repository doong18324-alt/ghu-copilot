# CBT 문항 추가 절차

1. 진행 현황: `node scripts/cbt/check.mjs $PWD/src/webapps/cbt-data.js` (직종별 문항 수, 중복·형식 오류 수)
2. 목표: `scripts/cbt/targets.json` (최신 기출 문항 수의 10배)
3. 개념 기준: 각 직종 `src/webapps/cbt/<id>8.js` 이후 파일은 최신 기출 전 문항의 출제 개념을 따라 쓴 문항이다. 새 문항은 이 개념들을 다른 사례·다른 보기·다른 정답 방향으로 변형해 쓴다.
4. 새 파일은 `src/webapps/cbt/<id><번호>.js`로 만들고 `src/webapps/cbt/index.js`에 import와 배열을 추가한다.
5. 보기 순서 균형: `cd src/webapps/cbt && node ../../../scripts/cbt/balance.mjs <새파일>.js`
6. `check` 결과 bad 0, `npm run build` 성공일 때만 커밋한다.

규칙: 국시원 기출 원문(문장, 보기, 사례)을 옮기지 않는다. 확신이 없는 수치·법령 조문은 쓰지 않는다. 계산 문항은 코드로 다시 계산해 확인한다. em-dash를 쓰지 않는다. 해설은 존댓말 문어체.
