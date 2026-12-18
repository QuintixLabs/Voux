/*
  scripts/build.js

  Bundles and minifies the frontend into dist/ with hashed filenames.
  Any script or stylesheet an HTML page loads with ?v=%APP_VERSION% is built.

  npm run build   always builds, fails on errors
  npm start       runs this with --if-needed: skips when dist/ is up to date,
                  and never blocks startup (the server falls back to public/)
*/

const fs = require('fs');
const path = require('path');
const {
  ROOT_DIR,
  PUBLIC_DIR,
  DIST_DIR,
  MANIFEST_PATH,
  computeSourceHash,
  inlineIcons,
  loadBuiltAssets
} = require('../src/utils/build/assets');

const IF_NEEDED = process.argv.includes('--if-needed');

function findEntries() {
  const modules = new Set();
  const plain = new Set();

  const htmlDir = path.join(PUBLIC_DIR, 'html');
  fs.readdirSync(htmlDir)
    .filter((file) => file.endsWith('.html'))
    .forEach((file) => {
      const html = fs.readFileSync(path.join(htmlDir, file), 'utf8');
      const tags = html.match(/<(?:script|link)\b[^>]*>/g) || [];
      tags.forEach((tag) => {
        const match = tag.match(/(?:src|href)="([^"?]+)\?v=%APP_VERSION%"/);
        if (!match) return;
        const isModule = /\btype="module"/.test(tag);
        (isModule ? modules : plain).add(match[1]);
      });
    });

  return { modules: [...modules], plain: [...plain] };
}

// /js/dashboard/index.js -> dashboard, /js/layout/nav/nav.js -> nav
function entryName(url) {
  const { dir, name } = path.posix.parse(url);
  return name === 'index' ? path.posix.basename(dir) : name;
}

const inlineIconsPlugin = {
  name: 'inline-icons',
  setup(pluginBuild) {
    pluginBuild.onLoad({ filter: /\.(js|css)$/ }, (args) => ({
      contents: inlineIcons(fs.readFileSync(args.path, 'utf8')),
      loader: path.extname(args.path).slice(1)
    }));
  }
};

async function build() {
  const esbuild = require('esbuild');
  const sourceHash = computeSourceHash();
  const { modules, plain } = findEntries();
  const files = {};

  const run = async (urls, options) => {
    const result = await esbuild.build({
      absWorkingDir: ROOT_DIR,
      entryPoints: urls.map((url) => ({
        in: path.join(PUBLIC_DIR, url),
        out: entryName(url)
      })),
      entryNames: '[name]-[hash]',
      outdir: DIST_DIR,
      minify: true,
      metafile: true,
      plugins: [inlineIconsPlugin],
      logLevel: 'warning',
      ...options
    });
    Object.entries(result.metafile.outputs).forEach(([output, meta]) => {
      const source = `/${path.posix.relative('public', meta.entryPoint)}`;
      files[source] = `/${output}`;
    });
  };

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  await run(modules, { bundle: true, format: 'esm' });
  // Classic scripts and CSS have no imports, so they only get minified
  await run(plain, { bundle: false });

  // Written last so a half-finished build is never used
  fs.writeFileSync(
    MANIFEST_PATH,
    `${JSON.stringify({ sourceHash, files }, null, 2)}\n`
  );
  console.log(`Built ${Object.keys(files).length} frontend files into dist/`);
}

if (!IF_NEEDED || !loadBuiltAssets()) {
  build().catch((error) => {
    if (IF_NEEDED) {
      console.warn(
        'Frontend build failed, using the files in public/ instead:',
        error.message
      );
      return;
    }
    console.error(error);
    process.exitCode = 1;
  });
}
