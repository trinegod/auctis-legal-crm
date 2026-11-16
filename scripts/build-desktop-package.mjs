import { build } from 'esbuild';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, extname, join, relative, resolve, sep, basename } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const output = join(root, 'handoff/desktop/AUCTIS-Desktop');
const documents = [];
let video;
for (let index = 2; index < process.argv.length; index += 1) {
  const flag = process.argv[index];
  const value = process.argv[++index];
  if (!value || !['--document', '--video'].includes(flag)) {
    throw new Error(
      'Usage: node scripts/build-desktop-package.mjs [--document path] [--video path]',
    );
  }
  const path = resolve(root, value);
  if (!path.startsWith(`${root}${sep}`))
    throw new Error('Handoff inputs must be inside this project.');
  if (flag === '--document') documents.push(path);
  else video = path;
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const escapeHTML = (text) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'))?.[1];
const sources = new Map();
async function readBuild(path) {
  const bytes = await readFile(path);
  sources.set(relative(dist, path).split(sep).join('/'), sha256(bytes));
  return bytes;
}
function localAsset(reference, from) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference)) {
    throw new Error(`External build asset is not portable: ${reference}`);
  }
  const clean = decodeURIComponent(reference.split(/[?#]/)[0]);
  const path = resolve(reference.startsWith('/') ? dist : dirname(from), clean.replace(/^\//, ''));
  if (!path.startsWith(`${dist}${sep}`)) throw new Error(`Asset escapes dist: ${reference}`);
  return path;
}
const mime = (path) =>
  ({
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
  })[extname(path).toLowerCase()];
async function dataURI(path) {
  const type = mime(path);
  if (!type) throw new Error(`Unsupported inline asset type: ${path}`);
  return `data:${type};base64,${(await readBuild(path)).toString('base64')}`;
}
async function inlineCSS(path) {
  let css = (await readBuild(path)).toString('utf8');
  if (/@import\b/i.test(css)) throw new Error('CSS imports must be bundled before packaging.');
  for (const match of [...css.matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/g)].reverse()) {
    if (/^(data:|#)/i.test(match[2])) continue;
    const replacement = `url("${await dataURI(localAsset(match[2], path))}")`;
    css = css.slice(0, match.index) + replacement + css.slice(match.index + match[0].length);
  }
  if (/<\/style/i.test(css)) throw new Error('Unexpected style closing tag in bundled CSS.');
  return css;
}

let html = (await readBuild(join(dist, 'index.html'))).toString('utf8');
const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["'][^"']+["'][^>]*>\s*<\/script>/gi)];
if (scripts.length !== 1)
  throw new Error(`Expected one Vite entry script, found ${scripts.length}.`);
const entry = localAsset(attr(scripts[0][0], 'src'), join(dist, 'index.html'));
await readBuild(entry);
const bundled = await build({
  entryPoints: [entry],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  legalComments: 'inline',
  metafile: true,
});
if (
  bundled.outputFiles.length !== 1 ||
  Object.values(bundled.metafile.outputs).some((item) => item.imports.length)
) {
  throw new Error('Portable JavaScript must be one classic script without external imports.');
}
for (const input of Object.keys(bundled.metafile.inputs)) await readBuild(resolve(input));
html = html.replace(scripts[0][0], '');
for (const match of [...html.matchAll(/<link\b[^>]*>/gi)]) {
  const relation = attr(match[0], 'rel');
  const href = attr(match[0], 'href');
  if (relation === 'stylesheet') {
    const css = await inlineCSS(localAsset(href, join(dist, 'index.html')));
    html = html.replace(match[0], () => `<style>${css}</style>`);
  } else if (relation === 'icon')
    html = html.replace(
      match[0],
      `<link rel="icon" href="${await dataURI(localAsset(href, join(dist, 'index.html')))}" />`,
    );
  else if (relation === 'modulepreload') html = html.replace(match[0], '');
  else throw new Error(`Unreviewed link resource in portable build: ${relation}`);
}
const policy =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
html = html.replace(
  '<head>',
  `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
);
html = html.replace(
  '</body>',
  () =>
    `<script>${bundled.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>\n  </body>`,
);
if (
  /<script\b[^>]*\bsrc=|<link\b[^>]*rel=["'](?:stylesheet|modulepreload)|type=["']module["']/i.test(
    html,
  )
) {
  throw new Error('Portable output still references external executable resources.');
}

await mkdir(output, { recursive: true });
await writeFile(join(output, 'AUCTIS.html'), html);
const extras = [];
for (const path of documents) {
  if (!['.pdf', '.docx', '.html', '.txt'].includes(extname(path).toLowerCase()))
    throw new Error(`Unsupported handoff document: ${path}`);
  const destination = join(output, 'documents', basename(path));
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(path, destination);
  extras.push({ name: basename(path), path: `documents/${basename(path)}` });
}
if (video) {
  if (!['.webm', '.mp4'].includes(extname(video).toLowerCase()))
    throw new Error('Video must be WebM or MP4.');
  const destination = join(output, 'video', basename(video));
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(video, destination);
  extras.push({ name: 'Watch the captioned walkthrough', path: `video/${basename(video)}` });
}
const extraLinks = extras.length
  ? `<section><h2>Included presentation</h2><ul>${extras.map((item) => `<li><a href="${escapeHTML(item.path)}">${escapeHTML(item.name)}</a></li>`).join('')}</ul></section>`
  : '';
await writeFile(
  join(output, 'START-HERE.html'),
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AUCTIS — Start here</title>
<style>*{box-sizing:border-box}body{margin:0;background:#0b1321;color:#e5edf9;font:16px/1.65 system-ui,sans-serif}main{max-width:920px;margin:0 auto;padding:64px 32px}small{color:#edc47e;letter-spacing:1px}h1{font-size:42px;line-height:1.15;letter-spacing:-1.2px}p{color:#b6c6de}a{color:#a9c8ff}a:focus-visible{outline:3px solid #a9c8ff;outline-offset:5px}.open{display:inline-block;background:#346ce3;color:white;text-decoration:none;padding:14px 22px;border-radius:6px;margin:14px 0 28px;font-weight:600}section{border-top:1px solid #35435b;padding-top:20px;margin-top:24px}li{margin-bottom:12px}h2{font-size:21px}</style></head>
<body><main><small>AUCTIS · DESKTOP FRONTEND PROTOTYPE</small><h1>Reasoning you can inspect.</h1><p>Explore a fictional legal question, inspect the underlying conditions and sources, and compare different assumptions.</p><a class="open" href="AUCTIS.html">Open AUCTIS demo →</a>
<section><h2>Open from your desktop</h2><ol><li>Extract the whole ZIP into a folder. Do not open the HTML from inside the ZIP preview.</li><li>Open this START-HERE.html file in Chrome or Edge. If another app opens it, right-click and choose Open With → your browser.</li><li>Select Open AUCTIS demo above. AUCTIS.html also opens directly.</li></ol><p>No installation, terminal, Node.js, server or internet connection is required. This is a portable browser prototype, not a native executable.</p></section>
<section><h2>What to explore</h2><p>Use the guided walkthrough and color guide in the app. Select a condition to inspect it, follow an argument to its source, then change a fictional input in Scenario Lab. Compare the baseline and use Restore baseline to reset.</p><p>Only the two fictional scenario choices may be saved in this browser. File-based browser storage can vary, especially after moving the folder or using private browsing. The demo always remains usable if storage is unavailable.</p></section>
${extraLinks}<section><h2>Optional online links</h2><p>When you have an internet connection, you can also <a href="https://trinegod.github.io/auctis-legal-crm/" target="_blank" rel="noopener noreferrer">open the hosted demo</a> or <a href="https://github.com/trinegod/auctis-legal-crm" target="_blank" rel="noopener noreferrer">view the public source repository</a>. These links open only when selected; the desktop demo above works offline.</p></section><section><h2>Keep the limits visible</h2><p>Hypothetical demo data. Zero verified authorities. Attorney review required. The separate Python research prototype is not connected. No client document uploads or live research services are included.</p></section></main></body></html>`,
);
await writeFile(
  join(output, 'README.txt'),
  'AUCTIS desktop frontend prototype\n\n1. Extract the whole ZIP.\n2. Open START-HERE.html in Chrome or Edge.\n3. Select Open AUCTIS demo.\n\nAUCTIS.html can also be opened directly. No install, Node.js, server or internet is needed. This is browser software, not an .exe or native app.\n\nHypothetical data only. Zero verified authorities. Attorney review required. No Python research connection. Browser file storage may vary; reset is always available.\n',
);

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map(async (entry) =>
        entry.isDirectory()
          ? listFiles(join(directory, entry.name))
          : [join(directory, entry.name)],
      ),
    )
  ).flat();
}
const files = [];
const expected = new Set([
  'AUCTIS.html',
  'START-HERE.html',
  'README.txt',
  ...extras.map((item) => item.path),
]);
for (const file of (await listFiles(output)).sort()) {
  if (file === join(output, 'package-manifest.json')) continue;
  const portablePath = relative(output, file).split(sep).join('/');
  if (!expected.has(portablePath))
    throw new Error(
      `Unexpected file in generated package: ${portablePath}. Review it before rebuilding; stale handoff assets are never silently shipped.`,
    );
  const bytes = await readFile(file);
  files.push({ path: portablePath, bytes: bytes.length, sha256: sha256(bytes) });
}
await writeFile(
  join(output, 'package-manifest.json'),
  JSON.stringify(
    {
      kind: 'portable-browser-prototype',
      app: 'AUCTIS.html',
      launcher: 'START-HERE.html',
      buildSources: Object.fromEntries(sources),
      files,
      notes:
        'No runtime server or developer tools required. No external executable resources. Recipient browser behavior is tested separately; this build manifest is not a test result.',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `Built ${relative(root, output)}/AUCTIS.html (${Buffer.byteLength(html)} bytes). ${extras.length} presentation files included. No ZIP created.`,
);
