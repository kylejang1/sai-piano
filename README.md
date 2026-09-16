# 사이 — 피아노와 시창 연습

실제 그랜드 피아노 음원과 악보로 음정 및 시창을 연습하는 정적 웹앱입니다.

- 음정 연습: 기준음 → 위쪽 음 → 기준음 → 아래쪽 음. 예: C4 → E4 → C4 → A♭3.
- 방향 선택: 위→아래, 위만, 아래만, 한 음. 랜덤 선택은 선택한 음정을 유지하고 기준음만 바꿉니다.
- 랜덤 시창: 24개 장·단조(단조는 화성단음계), 3/4·4/4·6/8, 4마디, 모든 난이도는 한 옥타브 음역입니다. 전공은 임시표를 포함한 반음계 진행·점8분음표·당김음과 쉼표를 조합하고 으뜸음으로 마칩니다.
- 기본 화성은 랜덤입니다. 전종지 기능을 유지하면서 여러 전속·속화음과 V7을 조합합니다. I–IV–V–I / I–ii–V–I / I–vi–V–I와 대응 단조 화성도 선택할 수 있습니다. 마디별 코드 표기와 선택 가능한 피아노 반주를 제공합니다.
- 6/8의 BPM은 점4분음표 기준입니다. 음가·쉼표에 따라 다음 음의 시작 시점을 맞추며, 피아노 여음은 음정 연습과 동일하게 2.8초 유지합니다. 화면은 오디오 시계에 맞춰 갱신합니다.
- 피아노 샘플 재생과 악보·건반 강조, 첫 음 듣기, 정답 듣기, 음역·빠르기 조절.
- 접을 수 있는 옵션(휴대폰에서 기본 접힘), 내부 스크롤 없는 네 마디 악보와 하단 통합 버튼.
- 휴대폰·태블릿 반응형 화면, 스크롤 건반, 키보드 접근성.

## 로컬 실행과 검증

Node.js 22 이상과 Python 3를 사용합니다. 패키지 설치는 필요 없습니다.

```sh
npm test
npm start
```

브라우저에서 http://127.0.0.1:8765 를 엽니다. ES 모듈·샘플 파일을 사용하므로 HTML 파일 더블클릭 대신 서버를 사용합니다.

## 배포

GitHub Actions 및 Git 연동 자동 배포는 사용하지 않습니다. `vercel.json`의 `git.deploymentEnabled`는 `false`입니다.
승인된 변경을 로컬에서 검증하고 커밋·푸시한 다음, 연결된 `sai-piano` 프로젝트에 CLI로 직접 배포합니다.

```sh
npm test
npx vercel@59.19.0 deploy --prod --yes --scope kylejang
```

`index.html`, `styles.css`, `music.js`, `app.js`, `assets/`, `vendor/`가 웹앱입니다. 외부 CDN 없이 같은 출처에서 음원·악보 라이브러리를 제공합니다. `.vercel/`은 커밋하지 않습니다.

## 음원·악보 라이선스

- Salamander Grand Piano, Yamaha C5, Alexander Holm, CC BY 3.0. Tonejs/audio 저장소의 MP3 파일을 수정 없이 포함하고 실행 시 음높이·음량·여음을 조절합니다.
- VexFlow 5.0.0 Bravura bundle, MIT. Bravura / Academico fonts, SIL OFL.
- 출처와 원본 라이선스는 `credits.html`, `assets/piano/SOURCE-LICENSE.txt`, `vendor/*LICENSE*`에서 확인할 수 있습니다.
