// Contrôle des icônes : node scripts/check-icons.mjs
//  1. chaque valeur de ICON_MAP existe dans Font Awesome Pro (style solide, ou régulier pour « r: ») ;
//  2. chaque nom d'icône utilisé dans <mc-icon name="…"> et dans les tables `icon: '…'` a une entrée dans ICON_MAP.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..', 'src', 'app');
const mapFile = fs.readFileSync(path.join(src, 'shared', 'ui', 'icon', 'icon-map.ts'), 'utf8');
const entries = [...mapFile.matchAll(/^\s*([a-z0-9_]+):\s*'([^']+)'/gm)].map((m) => [m[1], m[2]]);
const map = new Map(entries);

// Métadonnées Font Awesome : on les lit dans l'application de référence (non copiées dans Medicure).
const metaPath = process.env.FA_METADATA ?? 'C:/Users/HP VICTUS/Documents/malamine/frontend/public/vendor/fontawesome/metadata/icons.json';
const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
let bad = 0;
for (const [name, value] of entries) {
  const regular = value.startsWith('r:');
  const fa = regular ? value.slice(2) : value;
  const info = meta[fa];
  const style = regular ? 'regular' : 'solid';
  if (!info || !info.styles.includes(style)) {
    console.log(`ICÔNE FA INTROUVABLE (${style}) : ${name} → ${fa}`);
    bad++;
  }
}

// Usages dans le code.
const used = new Map();
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(html|ts)$/.test(e.name) && !/\.spec\.ts$/.test(e.name) && !p.endsWith('icon-map.ts')) {
      const s = fs.readFileSync(p, 'utf8');
      for (const m of s.matchAll(/<mc-icon[^>]*\sname="([a-z0-9_]+)"/g)) used.set(m[1], p);
      // Expressions [name]="…" : on ignore les littéraux comparés (=== 'x') et on garde ceux d'un ? : ou d'un ??.
      for (const m of s.matchAll(/<mc-icon[^>]*\[name\]="([^"]+)"/g)) {
        for (const q of m[1].matchAll(/'([a-z][a-z0-9_]*)'/g)) {
          const before = m[1].slice(Math.max(0, q.index - 4), q.index);
          if (!/[=!]=\s?$/.test(before)) used.set(q[1], p);
        }
      }
      for (const m of s.matchAll(/\bicon\w*\s*[:=]\s*'([a-z][a-z0-9_]*)'/g)) used.set(m[1], p);
    }
  }
};
walk(src);
for (const [name, file] of used) {
  if (!map.has(name)) {
    console.log(`SANS CORRESPONDANCE : ${name}  (${path.relative(src, file)})`);
    bad++;
  }
}
console.log(`${entries.length} icônes dans ICON_MAP, ${used.size} noms utilisés, ${bad} problème(s).`);
process.exit(bad ? 1 : 0);
