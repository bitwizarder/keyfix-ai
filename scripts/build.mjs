import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));

const sharedFiles = [
  '_locales',
  'icons',
  'fonts',
  'about.css',
  'about.html',
  'about.js',
  'background.js',
  'content.css',
  'content.js',
  'keyboard.js',
  'language.js',
  'popup.css',
  'popup.html',
  'popup.js'
];

async function buildTarget(target) {
  if (!['chromium', 'firefox'].includes(target)) {
    throw new Error(`Unsupported build target: ${target}`);
  }

  const manifestPath = path.join(root, 'manifests', `${target}.json`);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.version = packageJson.version;

  const outputDir = path.join(root, 'dist', target);
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  for (const entry of sharedFiles) {
    await cp(path.join(root, entry), path.join(outputDir, entry), { recursive: true });
  }

  await writeFile(
    path.join(outputDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8'
  );

  console.log(`Built ${target} extension: dist/${target}`);
}

const target = process.argv[2] || 'all';
if (target === 'all') {
  await buildTarget('chromium');
  await buildTarget('firefox');
} else {
  await buildTarget(target);
}
