const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const STATIC_ENTRIES = [
  'index.html',
  path.join('css', 'style.css'),
  path.join('js', 'app.js')
];

function buildStatic(targetDir = distDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  for (const relPath of STATIC_ENTRIES) {
    const srcPath = path.join(rootDir, relPath);
    const destPath = path.join(targetDir, relPath);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
  }
  return STATIC_ENTRIES.length;
}

if (require.main === module) {
  const count = buildStatic();
  console.log(`Built ${count} JanRaj static assets to ${distDir}`);
}

module.exports = { buildStatic };
