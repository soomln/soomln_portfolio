import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { buildWorks, replaceBlock, WorksError } from '../scripts/lib/works.mjs';

const roots = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

const read = (root, file) => readFile(path.join(root, file), 'utf8');
const htmlFiles = (count) => ['index.html', ...Array.from({ length: count }, (_, i) => `project-w${i + 1}.html`)];

/** A small site in a temp folder. `override` changes the first project. */
async function makeSite({ count, eol = '\n', override = {} }) {
  const root = await mkdtemp(path.join(tmpdir(), 'works-'));
  roots.push(root);
  await mkdir(path.join(root, 'content/projects'), { recursive: true });
  await mkdir(path.join(root, 'assets/img'), { recursive: true });
  const write = (file, lines) => writeFile(path.join(root, file), lines.join(eol));

  await write('index.html', [
    '<p class="works__count"><!-- auto:count -->( 00 )<!-- /auto:count --></p>',
    '<ul>',
    '  <!-- auto:works -->',
    '  <!-- /auto:works -->',
    '</ul>',
    '<p>손으로 쓴 글</p>',
    '',
  ]);
  for (let n = 1; n <= count; n++) {
    await writeFile(path.join(root, `assets/img/w${n}.jpg`), 'x');
    await write(`project-w${n}.html`, [
      '<head>',
      '  <!-- auto:head -->',
      '  <!-- /auto:head -->',
      '</head>',
      '<span><!-- auto:index -->?<!-- /auto:index --></span>',
      '<p><!-- auto:label -->?<!-- /auto:label --></p>',
      '<!-- auto:next -->?<!-- /auto:next -->',
      '',
    ]);
    const work = {
      order: n,
      slug: `w${n}`,
      title: `작품 ${n}`,
      shortTitle: `WORK ${n}`,
      tag: 'DETAIL PAGE',
      year: 2026,
      description: `설명 ${n}`,
      tools: ['HTML', 'SASS'],
      thumbnail: `assets/img/w${n}.jpg`,
      thumbnailAlt: `그림 ${n}`,
      ogImage: `assets/img/w${n}.jpg`,
      ...(n === 1 ? override : {}),
    };
    await writeFile(path.join(root, `content/projects/w${n}.json`), JSON.stringify(work, null, 2));
  }
  return root;
}

test('order 순서로 카드 번호와 작품 수를 만든다', async () => {
  const root = await makeSite({ count: 4, override: { order: 9 } });
  await buildWorks(root);
  const html = await read(root, 'index.html');
  assert.deepEqual([...html.matchAll(/work-card__num">(\d+)</g)].map((m) => m[1]), ['01', '02', '03', '04']);
  assert.deepEqual([...html.matchAll(/href="project-(w\d)\.html"/g)].map((m) => m[1]), ['w2', 'w3', 'w4', 'w1']);
  assert.match(html, /<!-- auto:count -->\( 04 \)<!--/);
  assert.match(html, /손으로 쓴 글/);
});

test('작품이 4개보다 적을 때만 COMING SOON과 다음 번호를 보인다', async () => {
  const three = await makeSite({ count: 3 });
  const four = await makeSite({ count: 4 });
  await buildWorks(three);
  await buildWorks(four);
  assert.match(await read(three, 'index.html'), /works__soon-top"><span>NEXT<\/span><span>04</);
  assert.doesNotMatch(await read(four, 'index.html'), /works__soon/);
});

test('다음 작품으로 이어지고 마지막은 처음으로 돌아간다', async () => {
  const root = await makeSite({ count: 3 });
  await buildWorks(root);
  assert.match(await read(root, 'project-w1.html'), /href="project-w2\.html"[^>]*>WORK 2\. /);
  assert.match(await read(root, 'project-w3.html'), /href="project-w1\.html"[^>]*>WORK 1\. /);
});

test('상세 페이지의 번호, 제목, 공유 정보를 채운다', async () => {
  const root = await makeSite({ count: 2 });
  await buildWorks(root);
  const html = await read(root, 'project-w2.html');
  assert.match(html, /<title>작품 2 — Project 02 · Soomln<\/title>/);
  assert.match(html, /auto:index -->PROJECT 02<!--/);
  assert.match(html, /auto:label -->PROJECT 02 — DETAIL PAGE<!--/);
  assert.match(html, /<meta name="description" content="설명 2" \/>/);
  assert.match(html, /property="og:image" content="https:\/\/soomln\.github\.io\/soomln_portfolio\/assets\/img\/w2\.jpg"/);
  assert.match(html, /property="og:url" content="https:\/\/soomln\.github\.io\/soomln_portfolio\/project-w2\.html"/);
});

test('특수문자를 글자 그대로 보여 준다', async () => {
  const root = await makeSite({ count: 1, override: { description: 'A <b> & "c" $& $1' } });
  await buildWorks(root);
  const escaped = 'A &lt;b&gt; &amp; &quot;c&quot; $&amp; $1';
  assert.ok((await read(root, 'index.html')).includes(escaped));
  assert.ok((await read(root, 'project-w1.html')).includes(escaped));
});

test('CRLF를 유지하고 두 번째 실행에서는 바뀌는 파일이 없다', async () => {
  for (const eol of ['\r\n', '\n']) {
    const root = await makeSite({ count: 2, eol });
    assert.deepEqual((await buildWorks(root)).changed.sort(), htmlFiles(2).sort());
    const html = await read(root, 'index.html');
    if (eol === '\r\n') assert.doesNotMatch(html, /[^\r]\n/);
    else assert.doesNotMatch(html, /\r/);
    assert.deepEqual((await buildWorks(root)).changed, []);
  }
});

test('썸네일 위치는 적었을 때만 넣는다', async () => {
  const root = await makeSite({ count: 2, override: { thumbnailPosition: '82% center' } });
  await buildWorks(root);
  assert.equal((await read(root, 'index.html')).match(/style="object-position: 82% center"/g).length, 1);
  assert.equal((await read(root, 'index.html')).match(/object-position/g).length, 1);
});

const put = (file, text) => (root) => writeFile(path.join(root, file), text);
const drop = (file) => (root) => rm(path.join(root, file));
const broken = [
  ['JSON 문법 오류', {}, put('content/projects/w1.json', '{ "order": 1, '), ['w1.json', 'JSON']],
  ['내용이 목록인 JSON', {}, put('content/projects/w1.json', '[]'), ['w1.json', 'JSON']],
  ['빈 title', { title: '  ' }, null, ['w1.json', 'title']],
  ['빈 tools', { tools: [] }, null, ['w1.json', 'tools']],
  ['숫자가 아닌 order', { order: '첫째' }, null, ['w1.json', 'order']],
  ['겹치는 order', { order: 2 }, null, ['w1.json', 'w2.json', 'order']],
  ['겹치는 slug', { slug: 'w2' }, null, ['w1.json', 'w2.json', 'slug']],
  ['폴더를 벗어나는 slug', { slug: '../x' }, null, ['w1.json', 'slug']],
  ['없는 썸네일', { thumbnail: 'assets/img/none.jpg' }, null, ['w1.json', 'assets/img/none.jpg']],
  ['없는 공유 이미지', { ogImage: 'assets/img/none.jpg' }, null, ['w1.json', 'assets/img/none.jpg']],
  ['대소문자가 다른 이미지', { thumbnail: 'assets/img/W1.JPG' }, null, ['w1.json', 'assets/img/W1.JPG', '대소문자']],
  ['폴더를 벗어나는 이미지', { thumbnail: '../w1.jpg' }, null, ['w1.json', 'thumbnail']],
  ['쓸 수 없는 썸네일 위치', { thumbnailPosition: 'center; color: red' }, null, ['w1.json', 'thumbnailPosition']],
  ['없는 상세 페이지', {}, drop('project-w1.html'), ['project-w1.html']],
  ['표시가 없는 메인', {}, put('index.html', '<!-- auto:works --><!-- /auto:works -->'), ['index.html', 'count']],
];
for (const [name, override, damage, expected] of broken) {
  test(`${name}: 이유를 알리고 아무 파일도 바꾸지 않는다`, async () => {
    const root = await makeSite({ count: 2, override });
    await damage?.(root);
    const snapshot = () => Promise.all(htmlFiles(2).map((file) => read(root, file).catch(() => null)));
    const before = await snapshot();
    await assert.rejects(buildWorks(root), (error) => {
      assert.ok(error instanceof WorksError);
      const text = error.problems.join('\n');
      for (const part of expected) assert.ok(text.includes(part), `"${part}" 없음: ${text}`);
      return true;
    });
    assert.deepEqual(await snapshot(), before);
  });
}

test('상세 페이지에 [작성: …] 칸이 남아 있으면 멈춘다', async () => {
  const root = await makeSite({ count: 2 });
  const before = await read(root, 'index.html');
  await writeFile(path.join(root, 'project-w1.html'), `${await read(root, 'project-w1.html')}<p>[작성: 역할]</p>`);
  await assert.rejects(buildWorks(root), (error) => {
    assert.ok(error instanceof WorksError);
    assert.match(error.message, /project-w1\.html.*\[작성/);
    return true;
  });
  assert.equal(await read(root, 'index.html'), before);
});

test('작품 파일이 하나도 없으면 카드를 지우지 않고 멈춘다', async () => {
  const root = await makeSite({ count: 0 });
  await assert.rejects(buildWorks(root), WorksError);
});

test('같은 표시가 두 번 있으면 바꾸지 않는다', () => {
  const twice = '<!-- auto:a -->1<!-- /auto:a --><!-- auto:a -->2<!-- /auto:a -->';
  assert.throws(() => replaceBlock(twice, 'a', 'x'), /a/);
});
