# Soomln — Web Publisher Portfolio 2026

웹 퍼블리셔 최수민의 포트폴리오 사이트입니다.
Figma로 디자인하고 HTML / Sass / 바닐라 JavaScript로 직접 구현했습니다.

**사이트 보기 → https://soomln.github.io/soomln_portfolio/**

> PC(1440px 기준)와 휴대폰, 태블릿 화면을 모두 지원합니다. 커서 인터랙션은 PC에서 볼 수 있습니다.

## 프로젝트

| No. | 프로젝트 | 내용 | 도구 |
|---|---|---|---|
| 01 | [CallBack 취업 준비 플랫폼](project-callback.html) | 팀 프로젝트. 메인 페이지, 헤더·푸터, 공통 컴포넌트와 Git 관리 담당 | Next.js · React · Sass |
| 02 | [Soomln 포트폴리오 웹사이트](project-portfolio.html) | 이 사이트. WebGL 연기 배경과 커서 인터랙션 | Figma · Sass · WebGL |
| 03 | [DAYLONG 수분 세럼 상세페이지](project-daylong.html) | 속건조 직장인의 하루를 따라가는 화장품 상세페이지 (11개 섹션) | Figma · Photoshop · AI 이미지 |
| 04 | [ROLL 36 하프넥 니트 상세페이지](project-roll36.html) | 필름 한 롤 콘셉트의 남녀 공용 니트 상세페이지 (6개 섹션) | Figma · Photoshop · AI 이미지 |

DAYLONG과 ROLL 36은 포트폴리오를 위한 **가상 브랜드**이며, 상세페이지 속 수치·후기·사이즈는 예시 데이터입니다.

## 주요 기능

- **WebGL 연기 배경**: 셰이더로 연기를 실시간 생성하고, 커서가 지나간 자리의 연기가 흩어집니다.
- **인터랙션**: 커스텀 커서, 스크롤 등장 애니메이션, 마우스 패럴랙스, 마그네틱 버튼, 스크롤 진행 바
- **케이스 스터디 페이지**: 프로젝트마다 기획 의도, 디자인 시스템, 860px 상세페이지 전체 보기, 작업 과정을 정리했습니다.

## 기술 스택

- HTML5, Sass(SCSS), JavaScript (라이브러리 없음)
- WebGL2 셰이더 (`js/marble.js`)
- 디자인: Figma, Photoshop

## 폴더 구조

```
index.html                메인 페이지 (6개 섹션)
project-*.html            프로젝트별 케이스 스터디 페이지
scss/
  abstracts/              색·폰트 토큰, u() 함수(1440 기준 → 화면 비율), mixin
  base/ layout/           리셋, 기본 타이포, 섹션 공통
  components/             커서, 버튼
  utilities/              스크롤 등장 애니메이션
  sections/               메인 페이지 01 hero ~ 06 contact
  pages/                  케이스 스터디 페이지
  responsive/             휴대폰·태블릿 화면 (899px 이하)
content/projects/         작품 내용 파일 (작품 하나 = 파일 하나)
scripts/                  내용 파일을 HTML에 반영하는 스크립트
tests/                    자동 테스트
css/main.css              Sass 빌드 결과물 (직접 수정하지 않음)
js/main.js                커서, 스크롤 등장, 패럴랙스, 마그네틱 버튼
js/marble.js              WebGL 연기 배경
assets/img/               이미지 (프로젝트별 폴더)
docs/                     기획서, 와이어프레임
```

## 로컬에서 실행하기

```bash
npm install      # 처음 한 번
npm run dev      # Sass 자동 빌드 + http://localhost:5173 서버 실행 (종료: Ctrl + C)
```

> `index.html`을 더블클릭해서(file://) 열면 브라우저 보안 정책 때문에 WebGL 효과가 꺼지고 정적인 배경이 보입니다.

## 작품 추가하기

1. `npm run new -- 작품이름` — 내용 파일과 상세 페이지 틀을 만듭니다. 이름은 영문 소문자, 숫자, 하이픈으로 씁니다.
2. `content/projects/작품이름.json`과 `project-작품이름.html`을 채우고 이미지를 넣습니다. `[작성: …]` 칸이 남아 있으면 다음 단계에서 알려 줍니다.
3. `npm run build` — 메인 카드, 작품 번호, 다음 작품 링크, 공유 정보를 한 번에 반영합니다.
4. `npm test` — 페이지 구조와 스크립트를 검사합니다.
5. GitHub의 `main`에 올리면 사이트에 반영됩니다.

## 출처

- 폰트: Anton, Montserrat, Pretendard, Cormorant Garamond, DM Mono (모두 SIL Open Font License)
- 아이콘: Lucide (ISC), Tabler Icons (MIT)
- 상세페이지 이미지: Google Gemini · ChatGPT로 생성한 뒤 Photoshop으로 합성·보정

© 2026 Soomln. All rights reserved.
