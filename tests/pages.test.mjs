import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFile(path.join(root, file), 'utf8');
const pages = (await readdir(root)).filter((file) => file === 'index.html' || /^project-.+\.html$/.test(file));
const site = 'https://soomln.github.io/soomln_portfolio/';

for (const page of pages) {
  test(`${page}: 기본 구조와 공유 정보`, async () => {
    const html = await read(page);
    for (const tag of ['header', 'main']) assert.match(html, new RegExp(`<${tag}[ >]`));
    assert.match(html, /<body[^>]*>\s*<a class="skip-link" href="#main">본문 바로가기<\/a>/);
    assert.match(html, /<main[^>]*id="main"/);
    assert.equal(html.match(/<h1[ >]/g).length, 1);
    for (const p of ['title', 'description', 'image', 'url']) assert.match(html, new RegExp(`property="og:${p}"`));
    const image = html.match(/property="og:image" content="([^"]+)"/)[1];
    assert.ok(image.startsWith(`${site}assets/`), image);
    assert.doesNotMatch(html, /\[작성|초안입니다/);
    await access(path.join(root, image.slice(site.length)));
    assert.doesNotMatch(html, /web designer|웹 ?디자이너/i);
  });
}

test('메인의 header와 footer는 main 밖에 있다', async () => {
  const html = await read('index.html');
  assert.ok(html.indexOf('<header') < html.indexOf('<main'));
  assert.ok(html.indexOf('<footer') > html.indexOf('</main>'));
});

test('상세 페이지의 목차와 다음 작품은 이름 있는 nav다', async () => {
  for (const page of [...pages.filter((file) => file !== 'index.html'), 'scripts/templates/project.html']) {
    const html = await read(page);
    assert.match(html, /<nav class="case-next" aria-label="다음 작품"/, page);
    if (html.includes('class="case-index"')) {
      assert.match(html, /<nav aria-label="상세페이지 목차">\s*<ol class="case-index"/, page);
    }
  }
});

test('새 작품 틀에도 본문 바로가기가 있다', async () => {
  const html = await read('scripts/templates/project.html');
  assert.match(html, /<a class="skip-link" href="#main">본문 바로가기<\/a>/);
  assert.match(html, /<main[^>]*id="main"/);
});

test('README와 package.json에 옛 직무 문구가 없다', async () => {
  for (const file of ['README.md', 'package.json']) assert.doesNotMatch(await read(file), /web designer|웹 ?디자이너/i, file);
});
