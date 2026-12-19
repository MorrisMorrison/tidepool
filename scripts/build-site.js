// Assemble the static site into _site/.
import { cpSync, rmSync, writeFileSync } from 'node:fs';

const at = (path) => new URL(`../${path}`, import.meta.url);

rmSync(at('_site'), { recursive: true, force: true });
for (const [from, to] of [['web', '_site'], ['src', '_site/src'], ['data', '_site/data']]) {
  cpSync(at(from), at(to), { recursive: true });
}
writeFileSync(at('_site/.nojekyll'), '');
console.log('Built _site/');
