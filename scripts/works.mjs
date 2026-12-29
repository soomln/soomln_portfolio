// npm run works — content/projects/*.json 내용을 HTML에 반영합니다.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWorks, WorksError } from './lib/works.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  const { changed } = await buildWorks(root);
  console.log(changed.length ? `반영했습니다: ${changed.join(', ')}` : '바뀐 파일 없음');
} catch (error) {
  if (!(error instanceof WorksError)) throw error;
  console.error('작품을 반영하지 못했습니다. 바뀐 파일은 없습니다.\n');
  for (const problem of error.problems) console.error(`- ${problem}`);
  process.exitCode = 1;
}
