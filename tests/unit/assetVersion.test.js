import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createVersioner, contentHash, HASH_LENGTH } from '../../scripts/asset-version.js';

function site(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sensus-ver-'));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const html = '<link rel="stylesheet" href="css/main.css"><script type="module" src="js/main.js"></script>';

test('contentHash is short, hex and stable', () => {
  assert.match(contentHash('a'), new RegExp(`^[0-9a-f]{${HASH_LENGTH}}$`));
  assert.equal(contentHash('a'), contentHash('a'));
  assert.notEqual(contentHash('a'), contentHash('b'));
});

test('versions HTML, CSS @import and JS imports, and is idempotent', () => {
  const dir = site({
    'css/main.css': "@import url('https://fonts.example/css2?family=X');\n@import url('base.css');\n",
    'css/base.css': 'body{color:red}',
    'js/main.js': "import { a } from './ui/a.js';\n",
    'js/ui/a.js': "import { b } from '../config.js';\nexport const a = b;\n",
    'js/config.js': 'export const b = 1;\n',
  });
  const v = createVersioner(dir);
  const once = v.versionHtml(html, path.join(dir, 'index.html'));
  assert.match(once, /href="css\/main\.css\?v=[0-9a-f]{10}"/);
  assert.match(once, /src="js\/main\.js\?v=[0-9a-f]{10}"/);
  assert.match(read(dir, 'css/main.css'), /@import url\('base\.css\?v=[0-9a-f]{10}'\)/);
  assert.match(read(dir, 'css/main.css'), /fonts\.example\/css2\?family=X/);
  assert.match(read(dir, 'js/ui/a.js'), /from '\.\.\/config\.js\?v=[0-9a-f]{10}'/);
  const again = createVersioner(dir).versionHtml(once, path.join(dir, 'index.html'));
  assert.equal(again, once);
});

test('a change in a nested file changes the top-level URL', () => {
  const dir = site({ 'css/main.css': "@import url('base.css');", 'css/base.css': 'a{}', 'js/main.js': '' });
  const first = createVersioner(dir).versionHtml(html, path.join(dir, 'index.html'));
  fs.writeFileSync(path.join(dir, 'css/base.css'), 'a{color:blue}');
  const second = createVersioner(dir).versionHtml(first, path.join(dir, 'index.html'));
  assert.notEqual(first.match(/main\.css\?v=(\w+)/)[1], second.match(/main\.css\?v=(\w+)/)[1]);
});

test('rejects references outside public/ and missing files', () => {
  const dir = site({ 'css/main.css': "@import url('../../secret.css');", 'js/main.js': "import x from './nope.js';" });
  const v = createVersioner(dir);
  assert.throws(() => v.hashOf(path.join(dir, 'css/main.css')), /fuera de public/);
  assert.throws(() => v.hashOf(path.join(dir, 'js/main.js')), /inexistente/);
});

test('versions imports inside inline module scripts', () => {
  const dir = site({ 'js/ui/x.js': 'export const x = 1;' });
  const out = createVersioner(dir).versionHtml("<script type=\"module\">import { x } from './js/ui/x.js';</script>", path.join(dir, 'p.html'));
  assert.match(out, /from '\.\/js\/ui\/x\.js\?v=[0-9a-f]{10}'/);
});
