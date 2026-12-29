import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { createWork } from '../scripts/lib/new-work.mjs';
import { buildWorks, replaceBlock, WorksError } from '../scripts/lib/works.mjs';

const roots = [];
after(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))));

async function makeRoot(orders = []) {
  const root = await mkdtemp(path.join(tmpdir(), 'new-work-'));
  roots.push(root);
  await mkdir(path.join(root, 'content/projects'), { recursive: true });
  for (const order of orders) {
    await writeFile(path.join(root, `content/projects/old${order}.json`), JSON.stringify({ order }));
  }
  return root;
}
const exists = (file) => access(file).then(() => true, () => false);

test('내용 파일과 상세 페이지를 만들고 맨 뒤 순서를 준다', async () => {
  const root = await makeRoot([1, 7, 3]);
  assert.deepEqual(await createWork(root, 'my-shop'), ['content/projects/my-shop.json', 'project-my-shop.html']);
  const work = JSON.parse(await readFile(path.join(root, 'content/projects/my-shop.json'), 'utf8'));
  assert.equal(work.order, 8);
  assert.equal(work.slug, 'my-shop');
});

test('만든 상세 페이지에는 자동화 표시와 공통 구성이 모두 있다', async () => {
  const root = await makeRoot();
  await createWork(root, 'shop');
  const html = await readFile(path.join(root, 'project-shop.html'), 'utf8');
  for (const name of ['head', 'index', 'label', 'next']) assert.doesNotThrow(() => replaceBlock(html, name, 'x'));
  for (const title of ['OVERVIEW.', 'MY ROLE.', 'PROBLEM.', 'LEARNED']) assert.ok(html.includes(title), title);
  assert.match(html, /<html lang="ko" data-mobile>/);
});

test('이미 있는 이름이면 아무것도 만들지 않는다', async () => {
  for (const [file, other] of [
    ['content/projects/shop.json', 'project-shop.html'],
    ['project-shop.html', 'content/projects/shop.json'],
  ]) {
    const root = await makeRoot();
    await writeFile(path.join(root, file), '원래 내용');
    await assert.rejects(createWork(root, 'shop'), (error) => error instanceof WorksError && error.message.includes(file));
    assert.equal(await readFile(path.join(root, file), 'utf8'), '원래 내용');
    assert.equal(await exists(path.join(root, other)), false);
  }
});

test('쓸 수 없는 이름은 거절한다', async () => {
  const root = await makeRoot();
  for (const slug of [undefined, '', '../x', 'My Shop', '한글']) await assert.rejects(createWork(root, slug), WorksError);
  assert.deepEqual(await readdir(path.join(root, 'content/projects')), []);
});

test('내용을 채우기 전에는 빈 항목을 알려 준다', async () => {
  const root = await makeRoot();
  await createWork(root, 'shop');
  await assert.rejects(buildWorks(root), (error) => {
    for (const field of ['title', 'shortTitle', 'tag', 'description', 'tools', 'thumbnail', 'thumbnailAlt', 'ogImage']) {
      assert.ok(error.problems.some((problem) => problem.startsWith(`shop.json: ${field} `)), field);
    }
    return true;
  });
});
