// v56 (2026-12-20): junta os ~50 scripts e as ~40 folhas de estilo do index.html em um arquivo de cada
// (js/app.<hash>.js e css/app.<hash>.css). O nome muda quando o conteúdo muda, então o navegador pode guardar
// esses arquivos por um ano (vercel.json) sem nunca mostrar uma versão velha.
// Roda só no build da Vercel (ou à mão com uma pasta de saída): `node scripts/build-bundle.mjs <pasta>`.
// Os arquivos originais continuam no repositório e o index.html do repositório não muda.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const dir = process.argv[2] || new URL('../public', import.meta.url).pathname;
const html = readFileSync(join(dir, 'index.html'), 'utf8');
// ficam de fora: intro.js (precisa rodar logo no começo do <body>), config.js (gerado no build) e os CSS da
// abertura (intro, loading e fontes), que precisam chegar primeiro
const FICA = new Set(['js/intro.js', 'css/intro.css', 'css/loading.css', 'css/fontes.css']);
const reJS = /<script src="(js\/[\w.-]+\.js)"><\/script>\n?/g, reCSS = /<link rel="stylesheet" href="(css\/[\w.-]+\.css)">\n?/g;
const js = [...html.matchAll(reJS)].map(m => m[1]).filter(f => !FICA.has(f));
const css = [...html.matchAll(reCSS)].map(m => m[1]).filter(f => !FICA.has(f));
if (js.length < 10 || css.length < 10) throw new Error(`index.html inesperado: ${js.length} js, ${css.length} css`);

let esbuild = null;
try { esbuild = await import('esbuild'); } catch { console.log('esbuild não encontrado: junta os arquivos sem compactar'); }
async function mini(code, loader){
  if (!esbuild) return code;
  // sem "format": os nomes do topo de cada script continuam globais, como antes
  const r = await esbuild.transform(code, { loader, minify: true, charset: 'utf8', legalComments: 'none' });
  return r.code;
}
// cada script termina com ';' para um não grudar no próximo
const jsCode = await mini(js.map(f => `/* ${f} */\n${readFileSync(join(dir, f), 'utf8')}\n;`).join('\n'), 'js');
const cssCode = await mini(css.map(f => readFileSync(join(dir, f), 'utf8')).join('\n'), 'css');
const h = s => createHash('sha256').update(s).digest('hex').slice(0, 10);
const jsName = `js/app.${h(jsCode)}.js`, cssName = `css/app.${h(cssCode)}.css`;
writeFileSync(join(dir, jsName), jsCode); writeFileSync(join(dir, cssName), cssCode);

let firstJS = true, firstCSS = true;
const out = html
  .replace(reJS, (m, f) => FICA.has(f) ? m : firstJS ? (firstJS = false, `<script src="${jsName}"></script>\n`) : '')
  .replace(reCSS, (m, f) => FICA.has(f) ? m : firstCSS ? (firstCSS = false, `<link rel="stylesheet" href="${cssName}">\n`) : '');
writeFileSync(join(dir, 'index.html'), out);
// v60: o service worker passa a guardar os arquivos deste pacote, e o cache antigo é trocado quando o pacote muda
try {
  const swPath = join(dir, 'sw.js'), sw = readFileSync(swPath, 'utf8');
  const novo = sw.replace("const VERSAO = 'dev';", `const VERSAO = '${h(jsCode + cssCode + out)}';`)
    .replace("const PRE = ['./',", `const PRE = ['./', '${jsName}', '${cssName}',`);
  if (novo === sw) throw new Error('marcadores não encontrados');
  writeFileSync(swPath, novo);
} catch (e) { console.log('sw.js não atualizado:', e.message); }
console.log(`${js.length} scripts -> ${jsName} (${(jsCode.length / 1024).toFixed(0)} KB); ${css.length} css -> ${cssName} (${(cssCode.length / 1024).toFixed(0)} KB)`);
