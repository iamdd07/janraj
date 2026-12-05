const fs = require('fs');
const path = require('path');

/**
 * Loads key=value pairs from root .env into process.env.
 * Supports UTF-8 BOM, optional `export ` prefix, quoted values, and empty parent env fallback.
 */
function loadEnv(envPath = path.join(__dirname, '..', '.env')) {
  if (!fs.existsSync(envPath)) {
    return { loaded: false, envPath, keysLoaded: [] };
  }

  const rawContent = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = rawContent.split(/\r?\n/);
  const keysLoaded = [];

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) {
      line = line.slice(7).trim();
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();

    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    } else {
      const commentIdx = val.indexOf(' #');
      if (commentIdx !== -1) val = val.slice(0, commentIdx).trim();
    }

    if (key && (!process.env[key] || String(process.env[key]).trim() === '')) {
      process.env[key] = val;
      keysLoaded.push(key);
    }
  }

  return { loaded: true, envPath, keysLoaded };
}

module.exports = { loadEnv };
