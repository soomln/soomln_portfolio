// npm run new -- <이름> — 새 작품의 내용 파일과 상세 페이지 뼈대를 만듭니다.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWork } from './lib/new-work.mjs';
import { WorksError } from './lib/works.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  const files = await createWork(root, process.argv[2]);
  console.log(`만들었습니다:\n${files.map((file) => `- ${file}`).join('\n')}`);
  console.log('\n빈 항목과 [작성: …] 부분을 채운 뒤 npm run build를 실행해 주세요.');
} catch (error) {
  if (!(error instanceof WorksError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
