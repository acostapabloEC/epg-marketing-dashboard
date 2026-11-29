/**
 * collect_newsletter_data.mjs — saves the week's Instagram + YouTube numbers (this week AND the
 * prior week, for week-over-week trends) so the newsletter build can read them without calling
 * Hootsuite itself (Hootsuite refresh tokens are single-use: only THIS job may talk to Hootsuite).
 * Usage: node collect_newsletter_data.mjs <startDate> <endDate> <outFile.json>
 * Runs in the same job and token chain as the weekly YouTube/Instagram update.
 */
import { spawnSync } from 'child_process';
import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const [start, end, outFile] = process.argv.slice(2);
if (!start || !end || !outFile) { console.error('Usage: node collect_newsletter_data.mjs <start> <end> <out.json>'); process.exit(2); }

const iso = d => d.toISOString().slice(0, 10);
const shift = (s, days) => iso(new Date(new Date(s + 'T00:00:00Z').getTime() + days * 86400000));
const prevStart = shift(start, -7), prevEnd = shift(end, -7);

function pull(script, s, e) {
  const r = spawnSync('node', [path.join(__dirname, script), s, e, '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${script} ${s}..${e} failed: ${(r.stderr || r.stdout).slice(-400)}`);
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

const out = { week: { start, end }, collectedAt: new Date().toISOString(), instagram: {}, youtube: {} };
for (const [key, script] of [['instagram', 'instagram_report.mjs'], ['youtube', 'youtube_report.mjs']]) {
  out[key].current = pull(script, start, end);
  try { out[key].previous = pull(script, prevStart, prevEnd); } catch (e) { out[key].previous = null; console.error(`prior week ${key}: ${e.message}`); }
}
mkdirSync(path.dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`Saved ${outFile}`);
