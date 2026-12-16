// Bundles the static demo into one folder that any file host can serve.
// Usage: node scripts/static-demo/build.mjs <output folder>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const app = fileURLToPath(new URL('../../', import.meta.url));
const out = process.argv[2];
if (!out) throw new Error('Give an output folder.');
// esbuild ships with the workspace's tooling.
const store = join(app, '../../node_modules/.pnpm');
const version = readdirSync(store)
  .filter((name) => /^esbuild@0\.2[5-9]/.test(name))
  .at(-1);
const { build } = await import(
  pathToFileURL(createRequire(join(store, version, 'node_modules/x.js')).resolve('esbuild')).href
);

mkdirSync(out, { recursive: true });
const stubs = join(app, 'scripts/static-demo/stubs');
/** Points the site's server-only modules at small stand-ins, so its real pages run in a browser. */
const standIns = {
  name: 'preview-stand-ins',
  setup(b) {
    const to = (filter, path) => b.onResolve({ filter }, () => ({ path: join(stubs, path) }));
    to(/(^|\/)payload\.config$/, 'payload.ts');
    to(/^payload$/, 'payload.ts');
    to(/^@\/lib\/cms\/page$/, 'cms-page.ts');
    to(/^@\/components\/CmsRichText$/, 'rich-text.tsx');
    to(/^@\/lib\/public-trees\/load$/, 'trees-load.ts');
    to(/^next\/navigation$/, 'navigation.ts');
  },
};
await build({
  plugins: [standIns],
  entryPoints: [join(app, 'scripts/static-demo/main.tsx')],
  outfile: join(out, 'app.js'),
  bundle: true,
  minify: true,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  tsconfig: join(app, 'tsconfig.json'),
  nodePaths: [join(app, 'node_modules')],
  // Plain-browser stand-ins for the two Next.js components the pages use.
  alias: {
    'next/link': join(app, 'scripts/static-demo/link.tsx'),
    'next/image': join(app, 'scripts/static-demo/image.tsx'),
  },
});
const css = [
  'src/app/globals.css',
  'src/app/premium.css',
  'src/app/heirloom.css',
  'src/app/polish.css',
  'src/app/marketing.css',
]
  .map((file) => readFileSync(join(app, file), 'utf8').replace(/@import 'tailwindcss';/, ''))
  .join('\n');
writeFileSync(
  join(out, 'app.css'),
  `*,*::before,*::after{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column}
:root{--font-display:'Marcellus';--font-body:'Figtree'}
${css}
.static-demo{width:100%;padding:20px clamp(12px,2vw,32px) 60px}
.static-demo__notice{font-size:13px;color:var(--muted)}
.static-demo__notice a{color:var(--moss)}\n.static-demo nav[aria-label=Views] button[aria-pressed=false]{background:transparent;color:var(--foreground);border-color:var(--line);box-shadow:none}
.static-demo__family{max-width:620px;margin:12px 0}
.static-demo__showcase{display:grid;gap:clamp(24px,4vw,48px);margin:20px 0 28px}\n.static-demo .profile-bar{top:8px}
.static-demo__family select{width:100%}
.static-demo .archive-breadcrumb{display:none}
.static-demo main.workspace{padding:0;margin:0;max-width:none}
`,
);
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Genealogy Platform — interactive preview</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&family=Figtree:wght@400..800&display=swap">
<link rel="stylesheet" href="app.css">
</head>
<body class="min-h-full flex flex-col">
<div id="root"></div>
<script src="app.js"></script>
</body>
</html>
`,
);
console.log('built', out);
