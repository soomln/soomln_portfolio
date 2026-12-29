// Creates the content file and a page skeleton for a new project.
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WorksError } from './works.mjs';

const TEMPLATE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../templates/project.html');
const exists = (file) => access(file).then(() => true, () => false);

async function nextOrder(dir) {
  const orders = [0];
  for (const file of (await readdir(dir)).filter((name) => name.endsWith('.json'))) {
    try {
      const { order } = JSON.parse(await readFile(path.join(dir, file), 'utf8'));
      if (Number.isInteger(order)) orders.push(order);
    } catch {
      // a broken file is reported by `npm run works`
    }
  }
  return Math.max(...orders) + 1;
}

export async function createWork(root, slug) {
  if (typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) {
    throw new WorksError(['작품 이름은 영문 소문자, 숫자, -만 쓸 수 있습니다. 예: npm run new -- my-shop']);
  }
  const content = `content/projects/${slug}.json`;
  const page = `project-${slug}.html`;
  for (const file of [content, page]) {
    if (await exists(path.join(root, file))) throw new WorksError([`${file}: 이미 있는 파일입니다.`]);
  }

  const dir = path.join(root, 'content/projects');
  await mkdir(dir, { recursive: true });
  const html = await readFile(TEMPLATE, 'utf8');
  const work = {
    order: await nextOrder(dir),
    slug,
    title: '',
    shortTitle: '',
    tag: '',
    year: new Date().getFullYear(),
    description: '',
    tools: [],
    thumbnail: '',
    thumbnailAlt: '',
    ogImage: '',
  };
  await writeFile(path.join(root, content), `${JSON.stringify(work, null, 2)}\n`, { flag: 'wx' });
  await writeFile(path.join(root, page), html, { flag: 'wx' });
  return [content, page];
}
