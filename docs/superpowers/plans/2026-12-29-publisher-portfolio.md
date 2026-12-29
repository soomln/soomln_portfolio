# 퍼블리셔 취업용 포트폴리오 개선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 지금 포트폴리오를 모든 화면에서 읽히고, 작품 추가가 자동이며, CallBack이 담긴 웹 퍼블리셔용 사이트로 만든다.

**Architecture:** 정적 HTML과 Sass 구조를 유지한다. Node 스크립트가 `content/projects/*.json`을 읽어 HTML의 `auto` 표시 사이만 바꾼다. 상세 페이지 반응형은 기존 `data-mobile` 방식의 Sass 파일 하나로 추가한다.

**Tech Stack:** HTML, Sass, 바닐라 JavaScript, Node 24 (`node:test`). 새 런타임 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-12-29-publisher-portfolio-design.md`

## Global Constraints

- 브랜치는 `feature/publisher-portfolio`. push와 `main` 병합은 사용자가 완성 화면을 보고 승인한 뒤에만 한다.
- 모바일 규칙은 `<html data-mobile>`과 899px 이하에서만 적용한다. 단위는 `u()`, 휴대폰 기준 폭은 390.
- 320, 390, 768, 1024, 1440px에서 페이지 가로 스크롤이 없다. 899px 이하에서 글자 13px 이상, 본문 16px 이상, 누르는 영역 44px 이상.
- PC 1440px 화면은 스펙에서 바꾸기로 한 부분 외에 전과 같다.
- 스크립트는 `<!-- auto:이름 -->`과 `<!-- /auto:이름 -->` 사이만 바꾼다. 문제가 하나라도 있으면 아무 파일도 쓰지 않는다. 오류 문구는 한국어다.
- `css/main.css`는 직접 고치지 않고 `npm run build`로 만든다.
- CallBack에서 팀원의 기능을 본인 작업으로 쓰지 않고, 팀원 이름과 확인되지 않은 수치를 싣지 않는다.
- 공개 주소: `https://soomln.github.io/soomln_portfolio/`

## Review Focus

1. Windows 줄바꿈(CRLF) HTML → 줄바꿈 방식이 유지되고, 두 번째 실행에서 바뀌는 파일이 없다. (Task 2)
2. 설명에 `<`, `&`, `"`, `$&`가 있음 → 글자 그대로 보인다. (Task 2)
3. JSON 문법 오류나 빈 값 → 파일 이름과 항목을 알려 주고 HTML은 그대로다. (Task 2)
4. 작품이 5개 이상 → 카드가 섹션 아래 줄과 겹치거나 잘리지 않는다. (Task 3)
5. 320px 휴대폰의 긴 영문 제목 → 화면 밖으로 나가지 않는다. (Task 4)

---

### Task 1: 기존 모바일 작업 저장

**Files:**
- Commit: `index.html`, `css/main.css`, `js/marble.js`, `scss/main.scss`, `scss/responsive/_home-mobile.scss`, `docs/charwell-credits.md`

**Interfaces:**
- Produces: 이후 작업의 기준 커밋, 비교용 PC 화면 (스크래치패드 `before/`)

- [ ] **Step 1:** `npm run build` 후 `git diff --stat`이 빌드 전과 같은지 확인한다. Expected: CSS가 이미 최신이라 차이 없음.
- [ ] **Step 2:** 1440×1024에서 메인 6개 섹션과 상세 페이지 3개의 화면을 저장한다. 움직임은 `prefers-reduced-motion`으로 멈춘다.
- [ ] **Step 3: Commit** 두 개로 나눈다.

```bash
git add index.html css/main.css js/marble.js scss/main.scss scss/responsive
git commit -m "feat: 메인 페이지 모바일 화면 추가"
git add docs/charwell-credits.md
git commit -m "docs: CHARWELL 출처 기록 추가"
```

---

### Task 2: 작품 자동화 스크립트

**Files:**
- Create: `scripts/lib/works.mjs`, `scripts/works.mjs`, `tests/works.test.mjs`
- Modify: `package.json`

**Interfaces:**
- Produces:
  - `escapeHtml(text: string): string`
  - `replaceBlock(html: string, name: string, content: string): string` — 표시가 정확히 한 쌍이 아니면 `Error`
  - `loadWorks(root: string): Promise<{ works: Work[], problems: string[] }>` — `order` 순
  - `renderCards(works: Work[]): string`, `renderHead(work: Work, number: string): string`
  - `buildWorks(root: string): Promise<{ changed: string[] }>` — 문제가 있으면 `WorksError` (`.problems: string[]`)
  - `Work`: `order, slug, title, shortTitle, tag, year, description, tools[], thumbnail, thumbnailAlt, ogImage, thumbnailPosition?`
  - 표시 이름: 메인 `works`, `count` / 상세 `head`, `index`, `label`, `next`

- [ ] **Step 1: 실패하는 테스트 작성.** 임시 폴더에 작은 사이트를 만드는 `makeSite({ count, eol, override })` 도우미를 쓴다.

```js
test('order 순서로 카드 번호와 작품 수를 만든다', async () => {
  const root = await makeSite({ count: 4 });
  await buildWorks(root);
  const html = await read(root, 'index.html');
  assert.deepEqual([...html.matchAll(/work-card__num">(\d+)</g)].map((m) => m[1]), ['01', '02', '03', '04']);
  assert.match(html, /\( 04 \)/);
});
test('작품이 4개보다 적을 때만 COMING SOON과 다음 번호를 보인다', async () => {
  const three = await makeSite({ count: 3 }), four = await makeSite({ count: 4 });
  await buildWorks(three); await buildWorks(four);
  assert.match(await read(three, 'index.html'), /works__soon-top"><span>NEXT<\/span><span>04</);
  assert.doesNotMatch(await read(four, 'index.html'), /works__soon/);
});
test('다음 작품으로 이어지고 마지막은 처음으로 돌아간다', async () => {
  const root = await makeSite({ count: 3 });
  await buildWorks(root);
  assert.match(await read(root, 'project-w1.html'), /href="project-w2\.html"/);
  assert.match(await read(root, 'project-w3.html'), /href="project-w1\.html"/);
});
test('특수문자를 글자 그대로 보여 준다', async () => {
  const root = await makeSite({ count: 1, override: { description: 'A <b> & "c" $& $1' } });
  await buildWorks(root);
  assert.ok((await read(root, 'index.html')).includes('A &lt;b&gt; &amp; &quot;c&quot; $&amp; $1'));
});
test('CRLF를 유지하고 두 번째 실행에서는 바뀌는 파일이 없다', async () => {
  const root = await makeSite({ count: 2, eol: '\r\n' });
  await buildWorks(root);
  assert.doesNotMatch(await read(root, 'index.html'), /[^\r]\n/);
  assert.deepEqual((await buildWorks(root)).changed, []);
});
```

문제 상황은 표 하나로 검사한다. 각 경우에 `WorksError`가 나고, `problems`에 파일 이름과 항목이 있으며, 모든 HTML이 실행 전과 같아야 한다.

| 경우 | 문구에 포함 |
|---|---|
| JSON 문법 오류 | `w1.json`, `JSON` |
| `title`이 빈 문자열 | `w1.json`, `title` |
| `order` 중복 | 두 파일 이름, `order` |
| `slug` 중복 | 두 파일 이름, `slug` |
| `slug`에 `../x` | `slug` |
| 없는 썸네일 / OG 이미지 | 이미지 경로 |
| 없는 상세 페이지 | `project-w1.html` |
| `count` 표시 삭제 | `index.html`, `count` |

- [ ] **Step 2:** `node --test "tests/*.test.mjs"` → Expected: `works.mjs`를 찾지 못해 FAIL
- [ ] **Step 3: 구현.** 모든 결과를 메모리에서 만든 뒤 문제가 없을 때만 쓴다. `slug`는 `/^[a-z0-9-]+$/`. 치환은 함수형 replacer로 해서 `$&`를 해석하지 않는다. 카드 마크업은 지금 `index.html`의 `.work-card`, `.works__soon`과 같고, `thumbnailPosition`은 `style="object-position: …"`로 넣는다. `head`는 `<title>{title} — Project NN · Soomln</title>`과 `description`, `og:type/title/description/image/url` 메타다.
- [ ] **Step 4:** `package.json` 스크립트를 바꾼다.

```json
"works": "node scripts/works.mjs",
"sass": "sass scss/main.scss css/main.css --no-source-map",
"build": "npm run sass && npm run works",
"new": "node scripts/new-work.mjs",
"test": "node --test \"tests/*.test.mjs\""
```

- [ ] **Step 5:** `npm test` → Expected: 모두 PASS
- [ ] **Step 6: Commit** `feat: 작품 내용 파일로 카드와 링크 자동 생성`

---

### Task 3: 기존 작품 3개를 자동화로 옮기기

**Files:**
- Create: `content/projects/portfolio.json`, `daylong.json`, `roll36.json`, `assets/img/og/portfolio.jpg`, `daylong.jpg`, `roll36.jpg`, `home.jpg`, `scripts/new-work.mjs`, `scripts/lib/new-work.mjs`, `tests/new-work.test.mjs`
- Modify: `index.html`, `project-*.html`, `scss/sections/_works.scss`

**Interfaces:**
- Consumes: Task 2의 `buildWorks`, 표시 이름
- Produces: `createWork(root: string, slug: string): Promise<string[]>` — 만든 파일 경로

- [ ] **Step 1:** 지금 카드의 문구를 그대로 JSON으로 옮긴다. `order`는 portfolio 1, daylong 2, roll36 3. `portfolio`의 `thumbnailPosition`은 `82% center`. 카드별 `opacity` 차이는 `.work-card__img` 기본값을 0.9로 통일해 없앤다.
- [ ] **Step 2:** OG 이미지는 각 표지와 메인 첫 화면을 1200×630 JPG로 가운데 맞춰 자른다. Expected: 각 300KB 이하.
- [ ] **Step 3:** HTML에 `auto` 표시를 넣고 `npm run build`를 두 번 실행한다. Expected: 첫 실행 뒤 카드 문구와 링크가 전과 같고, 두 번째는 `바뀐 파일 없음`.
- [ ] **Step 4: Works 섹션 높이.** PC에서 `height: auto; min-height: u(1024); padding-bottom: u(74)`로 바꾼다. 그리드는 문서 흐름에 두고(`margin-top: u(306)`, 폭 `u(1404)`), 하단 줄과 글자는 아래 기준(`bottom: u(55)`, `u(14)`)으로 놓는다. 모바일 규칙은 전과 같은 화면이 나와야 한다.
- [ ] **Step 5:** 임시로 작품 5개를 만들어 1440px에서 둘째 줄이 하단 줄과 겹치지 않는지 본 뒤 임시 파일을 지운다. 3개일 때 섹션 높이는 전과 같다.
- [ ] **Step 6: `createWork` 테스트 → 구현.** 검사할 것: `content/projects/<slug>.json`과 `project-<slug>.html`을 만든다. `order`는 가장 큰 값 + 1. 둘 중 하나라도 있으면 오류를 내고 아무것도 만들지 않는다. 만든 뒤 내용을 채우지 않고 `buildWorks`를 실행하면 빈 항목 이름을 알려 준다.
- [ ] **Step 7:** `npm test` PASS, 1440px 화면을 `before/`와 비교. Commit `feat: 기존 작품을 내용 파일로 전환하고 새 작품 명령 추가`

---

### Task 4: 상세 페이지 반응형

**Files:**
- Create: `scss/responsive/_case-mobile.scss`
- Modify: `scss/main.scss` (마지막에 `@use "responsive/case-mobile"`), `project-*.html` (`<html lang="ko" data-mobile>`), `scss/sections/_works.scss`

- [ ] **Step 1: 실패 확인.** 390px에서 상세 페이지 3개의 가장 작은 글자를 잰다. Expected: 13px 미만 (지금 본문 약 5px).
- [ ] **Step 2: `_case-mobile.scss` 작성.** 값은 390 기준 `type(굵기, 크기, 줄높이)`다.

| 대상 | 규칙 |
|---|---|
| `.case-header` | 여백 `u(12) u(20)`, `type(500, 14, 20)`, 링크 최소 44×44px |
| `.case-page`, `.case-end` | 좌우 여백 `u(20)`, `.case-end` 바깥 여백 `u(-20)` |
| `.case-hero` | 위 여백 `u(104)`, 제목 `type(400, 68, 70)`, 소개 `type(500, 18, 29)` |
| `.case-meta` | 1열, 항목마다 아래 구분선, `dt` 13px, `dd` 17px |
| `.case-section` | `display: block`, 위 여백 `u(96)`, 머리 `position: static`, 제목 `type(400, 60, 62)` |
| `.case-lead` / `.case-text` | `type(700, 24, 34)` / `type(400, 17, 29)`, `--small`은 14px |
| `.case-steps`, `.case-issues`, `.case-compare`, `.case-gallery`, `.case-type` | 1열, 680px부터 2열, 설명 16px |
| `.case-palette` | 2열, 칩 높이 `u(96)`, 글자 13px |
| `.case-index` | 가로 스크롤 한 줄, 항목 높이 44px, 줄바꿈 없음 |
| `.case-viewer` | 폭 100% |
| `.case-code` | 여백 `u(20)`, 코드 14px, `pre` 안에서만 가로 스크롤 |
| `.case-end` | 제목 `type(400, 72, 74)`, 본문 `type(500, 17, 30)` |
| `.case-next` | 세로로 쌓기, 제목 `type(400, 44, 48)` |

그리드 칸은 `minmax(0, 1fr)`로 해서 긴 내용이 화면을 밀지 않게 한다. 600~899px 좌우 여백은 40px다.

- [ ] **Step 3: 900~1199px 카드 글자.** `.work-card__desc`, `__tools`, `__meta`에 `max(12px, …)`를 쓰고 `__thumb` 높이를 `u(400)`으로 줄인다.
- [ ] **Step 4: 확인.** 5개 폭 × 4개 페이지에서 `scrollWidth <= innerWidth`, 화면 밖 글자 없음, Global Constraints의 글자와 누르는 영역 기준을 잰다. 320px에서 `HYDRA SERUM.`, `PORTFOLIO.`가 화면 안에 있다. 390px 화면을 눈으로 본다.
- [ ] **Step 5:** 1440px가 `before/`와 같은지 비교. Commit `feat: 상세 페이지 모바일 화면 추가`

---

### Task 5: 마크업과 직무 문구

**Files:**
- Create: `tests/pages.test.mjs`, `scss/components/_skip-link.scss`
- Modify: `index.html`, `project-*.html`, `README.md`, `scss/main.scss`, `scss/sections/_hero.scss`, `scss/responsive/_home-mobile.scss`

- [ ] **Step 1: 실패하는 테스트 작성.** 실제 HTML 파일을 읽어 검사한다.

```js
for (const page of pages) {
  test(`${page}: 기본 구조와 공유 정보`, async () => {
    const html = await readFile(page, 'utf8');
    for (const tag of ['header', 'main']) assert.match(html, new RegExp(`<${tag}[ >]`));
    assert.match(html, /<a class="skip-link" href="#main">본문 바로가기<\/a>/);
    assert.match(html, /<main[^>]*id="main"/);
    for (const p of ['title', 'description', 'image', 'url']) assert.match(html, new RegExp(`property="og:${p}"`));
    assert.match(html, /og:image" content="https:\/\/soomln\.github\.io\/soomln_portfolio\/assets\/img\/og\//);
    assert.doesNotMatch(html, /web designer|웹 ?디자이너/i);
  });
}
test('메인의 header와 footer는 main 밖에 있다', async () => {
  const html = await readFile('index.html', 'utf8');
  assert.ok(html.indexOf('<header') < html.indexOf('<main'));
  assert.ok(html.indexOf('<footer') > html.indexOf('</main>'));
});
```

- [ ] **Step 2:** `npm test` → Expected: 새 테스트 FAIL
- [ ] **Step 3: 마크업.** `.page`를 바깥 `<div>`로 옮기고 그 안에 `<header class="site-header">`(로고, 연도), `<main id="main">`(섹션 01~05), `<footer>`(Contact)를 둔다. `.site-header`는 지금 좌표에 절대 배치하고, 모바일에서는 첫 화면의 위 여백으로 자리를 비운다. 상세 페이지의 목차와 다음 작품은 `<nav aria-label="상세페이지 목차">`, `<nav aria-label="다음 작품">`으로 감싼다.
- [ ] **Step 4: 문구.** 스펙 8절 표대로 바꾼다. 도구 순서는 HTML / CSS, JavaScript, Figma, Photoshop, Illustrator, Notion이고 번호도 다시 매긴다. 포트폴리오 상세 소개의 "첫 번째 프로젝트로 만들었습니다"는 순서가 바뀌므로 "직접 디자인하고 구현했습니다"로 고친다.
- [ ] **Step 5:** `npm test` PASS. 1440px와 390px에서 로고, 연도, Contact 위치가 전과 같은지 비교. Commit `feat: 마크업 구조와 공유 정보 보완, 퍼블리셔 문구 적용`

---

### Task 6: CallBack 추가

**Files:**
- Create: `content/projects/callback.json`, `project-callback.html`, `assets/img/callback/`, `assets/img/og/callback.jpg`
- Modify: `content/projects/*.json` (`order`), `README.md`

- [ ] **Step 1:** 배포된 사이트를 로그인 없이 열어 메인, 헤더, 푸터, 공통 컴포넌트를 1440px와 390px로 캡처한다. 공지 팝업의 팀원 이름 등 개인정보가 보이는 화면은 쓰지 않는다.
- [ ] **Step 2:** 공개 저장소에서 스펙 7절의 작업 4가지에 해당하는 본인 커밋의 변경 내용을 읽는다. 확인한 것만 문제와 해결로 쓴다.
- [ ] **Step 3:** `npm run new -- callback`으로 만들고 채운다. 구성은 OVERVIEW(팀 결과) → MY ROLE(담당 부분) → SCREENS → PROBLEM & SOLUTION → WHAT I LEARNED다. 배포 사이트와 GitHub 링크를 넣는다. `TYPE`은 `팀 프로젝트`.
- [ ] **Step 4:** WHAT I LEARNED와 어려웠던 점은 사용자에게 물어 채운다. 답을 받기 전에는 공개 준비가 끝난 것으로 보지 않는다.
- [ ] **Step 5:** `order`를 CallBack 1, 포트폴리오 2, DAYLONG 3, ROLL 36 4로 바꾸고 `npm run build`. Expected: `( 04 )`, COMING SOON 없음, 다음 작품 링크 4개가 순서대로 이어짐.
- [ ] **Step 6:** Task 4 Step 4의 확인을 새 페이지에도 한다. `npm test` PASS. Commit `feat: CallBack 팀 프로젝트 추가`

---

### Task 7: 전체 확인과 전달

**Files:**
- Modify: `README.md` (작품 추가 방법, 폴더 구조, 모바일 지원)

- [ ] **Step 1:** `npm test`, `npm run build` 두 번. Expected: 모두 PASS, 두 번째 빌드에서 바뀐 파일 없음.
- [ ] **Step 2:** 5개 폭 × 5개 페이지의 넘침, 글자, 누르는 영역, 콘솔 오류, 깨진 링크와 이미지를 확인한다.
- [ ] **Step 3:** `npx --yes html-validate`로 5개 페이지를 검사한다. 오류는 고치고, 표기 방식만 다른 규칙은 이유를 적는다.
- [ ] **Step 4:** 키보드 Tab 이동과 본문 바로가기, 동작 줄이기 설정을 확인한다.
- [ ] **Step 5:** README를 고치고 Commit `docs: 작품 추가 방법 정리`. 전체 변경을 검토받는다.
- [ ] **Step 6:** PC와 휴대폰 화면, CallBack 문구 전체를 사용자에게 보여 주고 공개 여부를 묻는다. 승인 뒤에만 `main`에 합치고 push한다. 공개 후 실제 주소에서 다시 확인한다.

## 진행 기록

- Task 1 완료: `78f1ca3`, `92fa534`. 비교용 화면 20장은 스크래치패드 `before/`에 있다.
- Task 2 완료: 테스트 24개 통과, 실제 작품 3개로 만든 카드가 지금 마크업과 같음을 복사본에서 확인.
  - 결정: `build`에 `works`를 연결하는 일과 `sass`, `new` 명령은 Task 3으로 옮긴다. 작품 파일이 생기기 전에는 `npm run build`가 실패하기 때문이다.
  - 결정: 이미지 이름의 대소문자가 실제 파일과 다르면 막는다. PC에서는 보여도 GitHub Pages에서는 깨지기 때문이다.
- Task 3 완료: 작품 3개를 내용 파일로 전환. 1440px와 390px 화면이 전과 같고, 의도한 첫 카드 사진 밝기(0.85 → 0.9)만 다르다.
  - 결정: 메인 공유 이미지 `home.jpg`는 Task 5에서 만든다. 지금 첫 화면에 `WEB DESIGNER`가 보이기 때문이다.
  - Task 5에 추가: 포트폴리오 상세 페이지의 표지와 화면 이미지, `assets/img/og/portfolio.jpg`에도 옛 직무 문구가 있으므로 문구를 바꾼 뒤 다시 찍는다.
  - 결정: 작품이 두 줄이 될 때 줄 간격은 `u(56)`으로 한다.
- Task 4 완료: 상세 페이지 3개의 모바일 화면. 4개 페이지 × 5개 폭(320·390·768·1024·1440)에서 가로 넘침과 잘린 글자가 없고, 899px 이하에서 본문 16px 이상, 작은 글자 13px 이상, 누르는 영역 44px 이상이다.
  - 결정: 320px에서도 기준을 지키도록 `type-mobile` 믹스인으로 글자의 최소 크기를 정했다. 메인 페이지 모바일에도 적용했다.
  - 결정: 제목 크기는 표의 값보다 조금 줄였다(표지 68 → 62). 320px에서 `HYDRA SERUM.`이 한 줄에 들어가야 하기 때문이다.
  - 고친 버그: WebGL을 못 쓰는 환경에서 `.case-end`가 흰 바탕에 흰 글자로 나왔다. 어두운 배경을 넣었다. 1440px 비교에서 이 부분만 전과 다르다.
  - 남은 점: 900~1199px 상세 페이지는 데스크톱 비율을 그대로 써서 작은 글자가 8.5px까지 줄어든다. 계획 범위 밖이라 그대로 두었다.
- Task 5 완료: `header`·`main`·`footer`·`nav` 구조, 본문 바로가기, 공유 정보, 직무 문구. 테스트 37개 통과, 5개 폭 점검 통과. 로고와 연도, Contact 위치는 전과 같다.
  - 새로 찍은 이미지: `case/cover.jpg`, `section-01·02·03·05.jpg`, `og/portfolio.jpg`, `og/home.jpg`. `work-portfolio.jpg`와 `section-06.jpg`에는 옛 문구가 없어 그대로 두었다.
  - 결정: `case/figma-about.png`는 디자인 당시의 Figma 시안이므로 `WEB DESIGNER`가 보여도 고치지 않는다.
  - 결정: About의 `WEB PUBLISHER`가 아래 선보다 길어져 글자 간격을 -1에서 -1.4로 줄였다.
  - 결정: 모바일이 생겨 사실과 달라진 문구(README의 PC 권장, 포트폴리오 상세의 "데스크톱 웹")를 함께 고쳤다.
  - Task 6에서 할 일: CallBack 카드가 생기면 `section-04.jpg`를 다시 찍고 README 작품 표를 고친다.
- Task 6 완료: CallBack을 첫 번째 작품으로 추가. 테스트 38개 통과, 5개 페이지 × 5개 폭 점검 통과. 다른 상세 페이지는 작품 번호와 다음 작품 링크, 포트폴리오의 WORKS 화면만 바뀌었다.
  - 본문은 사용자의 답변(어려웠던 점, 배운 점, Git 관리자로 한 일)과 사용자 커밋으로 확인한 내용만 썼다. 다른 기능은 팀원이 구현했다고 밝혔다.
  - 결정: 공지 팝업에 팀원 정보가 있어 팝업을 닫고 찍었다. PORTFOLIO와 HOW IT WORKS 구역은 데이터를 불러오지 못해 이미지로 쓰지 않았다.
  - 결정: 팀 작품이 생겨 WORKS 소개 문장을 "기획, 디자인, 퍼블리싱에 직접 참여한 작업들을 소개합니다."로 바꿨다.
  - 남은 점: CallBack 배포 사이트의 데이터 서버(Supabase) 주소에 연결되지 않아 기업 추천과 포트폴리오 목록이 비어 보인다. 포트폴리오 저장소 밖의 문제다.
- Task 7 점검 완료(공개 전): 테스트 39개, html-validate 오류 0, 5개 페이지 × 5개 폭, 링크·이미지·키보드·동작 줄이기·콘솔 점검 통과. 1440px 화면은 Task 6과 같다.
  - 전체 검토: Critical 0, Important 1, Minor 6. 모두 고쳤다.
    - 휴대폰에서 CallBack 화면 이미지를 옆으로 밀어 크게 볼 수 있다.
    - 휴대폰 상세 페이지의 상단 메뉴에 흰 배경을 넣어 본문과 겹쳐 보이지 않는다.
    - 큰 제목을 화면 낭독기가 붙여 읽지 않는다.
    - `[작성: …]` 칸이 남은 페이지는 빌드가 막는다. 공유 이미지는 `assets/` 아래 어디에 두어도 된다.
    - 소스에 남은 초안 메모와 옛 안내 주석을 정리했다.
  - 남은 점: 제목 글꼴(Anton)을 받지 못한 동안에는 휴대폰 메인의 큰 제목이 화면보다 6~7px 넓다. 글꼴이 뜨면 정상이라 그대로 두었다.
  - 남은 일: 사용자가 승인하면 `main`에 합치고 push한 뒤 실제 주소에서 다시 확인한다.
