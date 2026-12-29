// Reads content/projects/*.json and fills the <!-- auto:name --> blocks in the HTML.
// Everything outside those blocks is written by hand and never touched.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const SITE_URL = 'https://soomln.github.io/soomln_portfolio/';
const COLUMNS = 4; // cards in one desktop row
const TEXT_FIELDS = ['title', 'shortTitle', 'tag', 'description', 'thumbnail', 'thumbnailAlt', 'ogImage'];
const IMAGE_FIELDS = ['thumbnail', 'ogImage'];

export class WorksError extends Error {
  constructor(problems) {
    super(problems.join('\n'));
    this.name = 'WorksError';
    this.problems = problems;
  }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

const pad = (number) => String(number).padStart(2, '0');
const pageOf = (work) => `project-${work.slug}.html`;
const isText = (value) => typeof value === 'string' && value.trim() !== '';

/** Replaces what is between one pair of markers, keeping the file's line endings and indentation. */
export function replaceBlock(html, name, content) {
  const open = `<!-- auto:${name} -->`;
  const close = `<!-- /auto:${name} -->`;
  const start = html.indexOf(open);
  const end = html.indexOf(close);
  const once = start === html.lastIndexOf(open) && end === html.lastIndexOf(close);
  if (start < 0 || end < start || !once) {
    throw new Error(`"${open}" … "${close}" 표시가 정확히 한 쌍 있어야 합니다.`);
  }

  let inner = content;
  if (content.includes('\n')) {
    const eol = html.includes('\r\n') ? '\r\n' : '\n';
    const indent = html.slice(html.lastIndexOf('\n', start) + 1, start).match(/^[ \t]*/)[0];
    const lines = content.split('\n').map((line) => (line ? indent + line : line));
    inner = eol + lines.join(eol) + eol + indent;
  }
  return html.slice(0, start + open.length) + inner + html.slice(end);
}

/** 'ok' | 'missing' | 'case'. GitHub Pages is case-sensitive, Windows is not. */
async function findFile(root, file) {
  let dir = root;
  let result = 'ok';
  for (const part of file.split('/')) {
    const names = await readdir(dir).catch(() => []);
    let match = part;
    if (!names.includes(part)) {
      match = names.find((name) => name.toLowerCase() === part.toLowerCase());
      if (!match) return 'missing';
      result = 'case';
    }
    dir = path.join(dir, match);
  }
  return result;
}

async function checkWork(root, work, file) {
  const problems = [];
  const add = (field, reason) => problems.push(`${file}: ${field} — ${reason}`);

  if (!Number.isInteger(work.order) || work.order < 1) add('order', '1 이상의 정수를 적어 주세요.');
  if (!Number.isInteger(work.year)) add('year', '연도를 숫자로 적어 주세요.');
  for (const field of TEXT_FIELDS) {
    if (!isText(work[field])) add(field, '내용이 비어 있습니다.');
  }
  if (!Array.isArray(work.tools) || !work.tools.length || !work.tools.every(isText)) {
    add('tools', '도구 이름을 하나 이상 목록으로 적어 주세요.');
  }
  if (work.thumbnailPosition !== undefined && !/^[a-z0-9.% -]+$/i.test(work.thumbnailPosition)) {
    add('thumbnailPosition', '"82% center"처럼 위치만 적어 주세요.');
  }

  for (const field of IMAGE_FIELDS) {
    const image = work[field];
    if (!isText(image)) continue;
    if (!/^assets\//.test(image) || /\\|(^|\/)\.\.?(\/|$)/.test(image)) {
      add(field, `assets/로 시작하는 경로를 적어 주세요. (지금: ${image})`);
      continue;
    }
    const found = await findFile(root, image);
    if (found === 'missing') add(field, `이미지를 찾을 수 없습니다: ${image}`);
    if (found === 'case') add(field, `이미지 이름의 대소문자가 실제 파일과 다릅니다: ${image}`);
  }

  if (!isText(work.slug) || !/^[a-z0-9-]+$/.test(work.slug)) {
    add('slug', '영문 소문자, 숫자, -만 쓸 수 있습니다.');
  } else if ((await findFile(root, pageOf(work))) !== 'ok') {
    add('slug', `상세 페이지가 없습니다: ${pageOf(work)}`);
  }
  return problems;
}

/** Projects in display order, plus every problem found in the content files. */
export async function loadWorks(root) {
  const dir = path.join(root, 'content/projects');
  const files = (await readdir(dir).catch(() => [])).filter((name) => name.endsWith('.json')).sort();
  if (!files.length) return { works: [], problems: ['content/projects: 작품 파일(.json)이 없습니다.'] };

  const problems = [];
  const entries = [];
  for (const file of files) {
    let work;
    try {
      work = JSON.parse((await readFile(path.join(dir, file), 'utf8')).replace(/^\uFEFF/, ''));
    } catch (error) {
      problems.push(`${file}: JSON 형식이 올바르지 않습니다. 쉼표와 따옴표를 확인해 주세요. (${error.message})`);
      continue;
    }
    if (!work || typeof work !== 'object' || Array.isArray(work)) {
      problems.push(`${file}: JSON 전체를 { }로 감싸 주세요.`);
      continue;
    }
    problems.push(...(await checkWork(root, work, file)));
    entries.push({ file, work });
  }

  for (const field of ['order', 'slug']) {
    const seen = new Map();
    for (const { file, work } of entries) {
      if (work[field] === undefined) continue;
      if (seen.has(work[field])) {
        problems.push(`${seen.get(work[field])}, ${file}: ${field}가 겹칩니다. (${work[field]})`);
      } else {
        seen.set(work[field], file);
      }
    }
  }
  return { works: entries.map((entry) => entry.work).sort((a, b) => a.order - b.order), problems };
}

function renderCard(work, number) {
  const position = work.thumbnailPosition ? ` style="object-position: ${escapeHtml(work.thumbnailPosition)}"` : '';
  return `<li class="work-card" data-reveal>
  <a class="work-card__link" href="${pageOf(work)}" data-cursor="view">
    <div class="work-card__thumb">
      <img
        class="work-card__img"${position}
        src="${escapeHtml(work.thumbnail)}" loading="lazy" decoding="async"
        alt="${escapeHtml(work.thumbnailAlt)}"
      />
      <span class="work-card__tag">${escapeHtml(work.tag)}</span>
      <span class="work-card__arrow">↗</span>
      <span class="work-card__num">${number}</span>
    </div>
    <div class="work-card__meta"><span>PROJECT ${number}</span><span>${work.year}</span></div>
    <h3 class="work-card__title">${escapeHtml(work.title)}</h3>
    <p class="work-card__desc">${escapeHtml(work.description)}</p>
    <p class="work-card__tools">${escapeHtml(work.tools.join(' · '))}</p>
  </a>
</li>`;
}

const renderSoon = (works) => `<li class="works__soon" data-reveal>
  <div class="works__soon-top"><span>NEXT</span><span>${pad(works.length + 1)}</span></div>
  <p class="works__soon-title">COMING<br />SOON.</p>
  <div class="works__soon-bottom">
    <p>브랜드 프로모션 페이지를<br />준비하고 있습니다.</p>
    <span>UPDATE · ${Math.max(...works.map((work) => work.year))}</span>
  </div>
</li>`;

export function renderCards(works) {
  const items = works.map((work, i) => renderCard(work, pad(i + 1)));
  if (works.length < COLUMNS) items.push(renderSoon(works));
  return items.join('\n');
}

export function renderHead(work, number) {
  const title = escapeHtml(`${work.title} — Project ${number} · Soomln`);
  const description = escapeHtml(work.description);
  return `<title>${title}</title>
<meta name="description" content="${description}" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:image" content="${SITE_URL}${escapeHtml(encodeURI(work.ogImage))}" />
<meta property="og:url" content="${SITE_URL}${pageOf(work)}" />`;
}

const renderNext = (work) =>
  `<a class="case-next__title" href="${pageOf(work)}" data-cursor="hover">${escapeHtml(work.shortTitle)}. <span aria-hidden="true">→</span></a>`;

/** Builds every page in memory first; writes only when nothing is wrong. */
export async function buildWorks(root) {
  const { works, problems } = await loadWorks(root);
  if (problems.length) throw new WorksError(problems);

  const pages = [['index.html', { works: renderCards(works), count: `( ${pad(works.length)} )` }]];
  works.forEach((work, i) => {
    const number = pad(i + 1);
    pages.push([pageOf(work), {
      head: renderHead(work, number),
      index: `PROJECT ${number}`,
      label: `PROJECT ${number} — ${escapeHtml(work.tag)}`,
      next: renderNext(works[(i + 1) % works.length]),
    }]);
  });

  const writes = [];
  for (const [file, blocks] of pages) {
    const before = await readFile(path.join(root, file), 'utf8').catch(() => null);
    if (before === null) {
      problems.push(`${file}: 파일을 읽을 수 없습니다.`);
      continue;
    }
    const blank = before.match(/\[작성[^\]\n]*\]?/);
    if (blank) problems.push(`${file}: 채우지 않은 칸이 있습니다: ${blank[0]}`);
    let after = before;
    for (const [name, content] of Object.entries(blocks)) {
      try {
        after = replaceBlock(after, name, content);
      } catch (error) {
        problems.push(`${file}: ${error.message}`);
      }
    }
    if (after !== before) writes.push([file, after]);
  }
  if (problems.length) throw new WorksError(problems);

  for (const [file, html] of writes) await writeFile(path.join(root, file), html);
  return { changed: writes.map(([file]) => file) };
}
