import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Versionado por contenido: el servidor sirve CSS y JS con caché "immutable" de un año, así que cada
// referencia lleva ?v=<hash>. El hash de un archivo incluye los hashes de lo que importa, de modo que un
// cambio en una hoja o módulo profundo cambia también la URL de main.css / main.js. Es idempotente.

const CSS_IMPORT = /@import\s+url\((['"]?)([\w./-]+\.css)(?:\?v=[0-9a-f]+)?\1\)/g;
const JS_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[\w./-]+\.js)(?:\?v=[0-9a-f]+)?\2/g;
const HTML_REF = /\b(href|src)="((?:\.\.\/)*(?:css|js)\/[\w./-]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"/g;

export const HASH_LENGTH = 10;

export function contentHash(text) {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, HASH_LENGTH);
}

function insideRoot(root, file) {
  const rel = path.relative(root, file);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export function createVersioner(publicDir) {
  const root = path.resolve(publicDir);
  const memo = new Map();

  function resolveRef(fromDir, ref) {
    const target = path.resolve(fromDir, ref);
    if (!insideRoot(root, target)) throw new Error(`Referencia fuera de public/: ${ref}`);
    if (!fs.existsSync(target)) throw new Error(`Referencia inexistente: ${ref}`);
    return target;
  }

  function hashOf(file, stack = new Set()) {
    if (memo.has(file)) return memo.get(file);
    if (stack.has(file)) throw new Error(`Importación circular: ${path.relative(root, file)}`);
    stack.add(file);
    const dir = path.dirname(file);
    const src = fs.readFileSync(file, 'utf8');
    const out = file.endsWith('.css')
      ? src.replace(CSS_IMPORT, (_m, q, ref) => `@import url(${q}${ref}?v=${hashOf(resolveRef(dir, ref), stack)}${q})`)
      : src.replace(JS_IMPORT, (_m, pre, q, ref) => `${pre}${q}${ref}?v=${hashOf(resolveRef(dir, ref), stack)}${q}`);
    if (out !== src) fs.writeFileSync(file, out);
    stack.delete(file);
    const hash = contentHash(out);
    memo.set(file, hash);
    return hash;
  }

  function versionHtml(html, htmlFile) {
    const dir = path.dirname(path.resolve(htmlFile));
    return html
      .replace(HTML_REF, (_m, attr, ref) => `${attr}="${ref}?v=${hashOf(resolveRef(dir, ref))}"`)
      // Módulos en línea (<script type="module">) que importan archivos locales.
      .replace(JS_IMPORT, (_m, pre, q, ref) => `${pre}${q}${ref}?v=${hashOf(resolveRef(dir, ref))}${q}`);
  }

  return { hashOf, versionHtml };
}
