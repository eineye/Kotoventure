/** i18n/tl5/<name>.tsv (en\tja\tzh\tes[\tvi\tth]) → i18n/ui-<name>.tsv (key\ten) + i18n/tl/<lang>-<name>.tsv */
import { readFileSync, writeFileSync } from 'fs';
import { basename } from 'path';
import { fnv, normalise } from '../src/i18n/translate';
const file = process.argv[2];
const name = basename(file, '.tsv');
const en: string[] = [];
const LANGS = ['ja', 'zh', 'es', 'vi', 'th'];
const tl: Record<string, string[]> = { ja: [], zh: [], es: [], vi: [], th: [] };
for (const line of readFileSync(file, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const [e, ...cols] = line.split('\t');
  if (cols.length < 3) throw new Error('bad row: ' + line);
  const k = fnv(normalise(e));
  en.push(`${k}\t${e}`);
  LANGS.forEach((l, i) => cols[i] && tl[l].push(`${k}\t${cols[i]}`));
}
writeFileSync(`i18n/ui-${name}.tsv`, en.join('\n') + '\n');
for (const l of LANGS) if (tl[l].length) writeFileSync(`i18n/tl/${l}-${name}.tsv`, tl[l].join('\n') + '\n');
console.log(name, en.length);
