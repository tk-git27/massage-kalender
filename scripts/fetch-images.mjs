// Lädt frei lizenzierte Tierfotos von Wikimedia Commons nach images/tiere/
// und schreibt Urheber und Lizenz nach images/tiere.json.
// Läuft per GitHub Action ("Tierfotos laden"), braucht Node 20+.
// Vorhandene Fotos bleiben, ausgeschlossene werden ersetzt, fehlende ergänzt.
import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises';

const PER_ANIMAL = Number(process.env.PER_ANIMAL || 40);
const DIR = 'images/tiere';
const UA = 'massage-kalender-image-fetcher/1.0 (private, non-commercial)';
const QUERIES = {
  elch: ['moose calf', 'moose cow and calf', 'bull moose', 'moose in forest', 'moose wildlife refuge', 'moose grazing',
         'moose wading', 'moose national park', 'moose in snow', 'Alces alces', 'Alces alces calf', 'moose portrait']
};
const MUST = { elch: /moose|alces|elch|elk/i, kuh: /calf|calves|kalb|k\u00e4lber|cow|cattle|rind|vache|veau|heifer|hereford|holstein|highland/i, hund: /golden/i };
const DENY = /chief|woman|women|girl|\bman\b|indian|LCCN|gospel|manuscript|still life|painting|watercolou?r|portrait of a|two guns|kuster|denmark|\bmap\b|gaur|bison|buffalo|yak|elephant|whale|giraffe|seal|reindeer|caribou|statue|sculpture|toy|plush|zoo|tiergarten|wildpark|enclosure|captive|road|street|highway|parking|town|city|downtown|house|yard|fence|car\b|truck|sign|crossing|airport|hunter|hunting|antler shed|mount\b|taxiderm|crash|dead|moose (creek|lake|flats|pass|jaw|head|mountain|factory|landing|river|meadow fire)|mushroom|landing strip|commisary|fire\b|biking|recreating|chase|brush|liljefors|google art|smithsonian|spires|sunset|dtmoose/i;
const stem = t => t.replace(/^File:/, '').split(',')[0].replace(/\.[a-z]+$/i, '').replace(/[ _-]*(edit\d*|\(\d+\)|\d+)$/i, '').replace(/\s+\d+(,|$).*/, '').toLowerCase();
// Gemeinfreie Fotos zuerst (ohne Namensnennung), sonst CC BY / BY-SA mit dezenter Namensnennung.
const FREE = /^(cc0|cc[- ]zero|public domain|pd\b|cc by(-sa)? ?[0-9.]+)/i;
const strip = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

const excluded = new Set((await readFile('images/ausschliessen.txt', 'utf8').catch(() => ''))
  .split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')));
let pool = JSON.parse(await readFile('images/tiere.json', 'utf8').catch(() => '[]'));
for (const p of pool.filter(p => excluded.has(p.file) || excluded.has(p.title))) {
  await unlink(`${DIR}/${p.file}`).catch(() => {});
}
const newTitles = pool.filter(p => excluded.has(p.file) && !excluded.has(p.title)).map(p => p.title);
pool = pool.filter(p => !excluded.has(p.file) && !excluded.has(p.title));
if (newTitles.length) {
  // Dateinamen durch Titel ersetzen, damit dasselbe Foto beim nächsten Lauf nicht wiederkommt.
  const lines = (await readFile('images/ausschliessen.txt', 'utf8')).split('\n').filter(l => !/^[a-z]+-\d+-[a-z0-9]+\.jpg$/.test(l.trim()));
  await writeFile('images/ausschliessen.txt', [...lines.filter(Boolean), ...newTitles].join('\n') + '\n');
  newTitles.forEach(t => excluded.add(t));
}
const known = new Set(pool.map(p => p.title));
const stems = new Set(pool.map(p => stem(p.title)));
await mkdir(DIR, { recursive: true });

async function api(params) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

for (const [animal, queries] of Object.entries(QUERIES)) {
  let have = pool.filter(p => p.animal === animal).length;
  for (const q of queries) {
    if (have >= PER_ANIMAL) break;
    const res = await api({
      action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: '50',
      gsrsearch: `${q} filetype:bitmap`,
      prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '900'
    });
    const pages = (res.query?.pages || []).sort((a, b) => a.index - b.index);
    for (const pg of pages) {
      if (have >= PER_ANIMAL) break;
      const ii = pg.imageinfo?.[0]; if (!ii) continue;
      const md = ii.extmetadata || {};
      const license = strip(md.LicenseShortName?.value);
      if (known.has(pg.title) || excluded.has(pg.title)) continue;
      if (ii.mime !== 'image/jpeg' || ii.width < 900 || ii.height < 600) continue;
      if (!FREE.test(license) || md.NonFree?.value === 'true') continue;
      if (!MUST[animal].test(pg.title) || DENY.test(pg.title) || stems.has(stem(pg.title))) continue;
      if (/map|range|skull|carcass|hunt|meat|slaughter|diagram|stamp|logo|drawing|illustration|museum/i.test(pg.title)) continue;
      const file = `${animal}-${String(have + 1).padStart(2, '0')}-${Date.now().toString(36)}.jpg`;
      const img = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } });
      if (!img.ok) continue;
      await writeFile(`${DIR}/${file}`, Buffer.from(await img.arrayBuffer()));
      pool.push({
        file, animal, title: pg.title,
        author: strip(md.Artist?.value) || 'unbekannt',
        license, licenseUrl: md.LicenseUrl?.value || '',
        source: ii.descriptionurl
      });
      known.add(pg.title); stems.add(stem(pg.title)); have++;
      console.log(animal, have, pg.title, license);
    }
  }
  if (have < PER_ANIMAL) console.warn(`Nur ${have} Fotos für ${animal} gefunden.`);
}
await writeFile('images/tiere.json', JSON.stringify(pool, null, 1) + '\n');
console.log(`Fertig: ${pool.length} Fotos.`);
