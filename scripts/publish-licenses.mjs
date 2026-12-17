import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'apps', 'land');
const source = join(output, '3rdpartylicenses.txt');
if (!existsSync(source)) {
  console.error('3rdpartylicenses.txt was not generated; run a production build first.');
  process.exit(1);
}
copyFileSync(source, join(output, 'browser', '3rdpartylicenses.txt'));
console.log('Published 3rdpartylicenses.txt with the site.');
