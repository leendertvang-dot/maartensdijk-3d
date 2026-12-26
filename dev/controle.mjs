// Controleer dezelfde bundel als de lokale server zonder bestanden naar public te schrijven.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { bouwopties } from './bouwopties.mjs';

const { outputFiles } = await build(bouwopties);
for (const naam of ['index.html', 'werkplaats.js']) {
  const bestand = outputFiles.find((f) => f.path.replaceAll('\\', '/').endsWith('/dev/' + naam));
  assert.ok(bestand?.contents.length, 'Ontbreekt in de werkplaats: ' + naam);
}
console.log('Werkplaats gebundeld');
for (const proef of ['modellen', 'test', 'tabbladen']) {
  execFileSync(process.execPath, ['dev/' + proef + '.mjs'], { cwd: bouwopties.absWorkingDir, stdio: 'inherit' });
}
