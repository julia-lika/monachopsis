import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Scripts clássicos (sem type="module") dividem o mesmo escopo global: um
// `const`/`let`/`class` de topo repetido em dois deles faz o segundo arquivo
// inteiro falhar ao carregar (SyntaxError), e o componente dele some do jogo.
const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('src/index.html', root), 'utf8');
const classic = [...html.matchAll(/<script(?![^>]*type="module")[^>]*src="(js\/[^"?]+)/g)].map((m) => m[1]);

test('scripts clássicos não repetem nomes de topo', () => {
  const seen = new Map();
  const clashes = [];
  classic.forEach((path) => {
    const source = readFileSync(new URL(`src/${path}`, root), 'utf8');
    for (const [, name] of source.matchAll(/^(?:const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      if (seen.has(name) && seen.get(name) !== path) clashes.push(`${name}: ${seen.get(name)} e ${path}`);
      else seen.set(name, path);
    }
  });
  assert.deepEqual(clashes, []);
});
