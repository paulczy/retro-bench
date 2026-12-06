// Prints the GitHub release notes for one version: node scripts/release-notes.mjs <version> <commit>
// The What's New items dated after the previous release's day, up to this commit's day (src/data/whatsnew.js),
// then the commit subjects since the previous release tag. Days are US Central, as in scripts/version.mjs.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import vm from 'node:vm';

const [ver, sha] = process.argv.slice(2);
if (!/^v0\.\d{5}\.\d+$/.test(ver || '') || !sha) { console.error('usage: release-notes.mjs v0.YYDDD.N <commit>'); process.exit(1); }
const git = c => execSync(`git ${c}`, { encoding: 'utf8' }).trim();
const day = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const num = v => v.slice(1).split('.').map(Number);
const older = (a, b) => { const x = num(a), y = num(b); return x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2]; };

const prev = git('tag --list').split('\n').filter(t => /^v0\.\d{5}\.\d+$/.test(t) && older(t, ver))
  .sort((a, b) => (older(a, b) ? 1 : -1))[0];
const thisDay = day(git(`log -1 --format=%cI ${sha}`));
const prevDay = prev ? day(git(`log -1 --format=%cI ${prev}`)) : '';

const ctx = { RCS: {} };
vm.runInNewContext(readFileSync(new URL('../src/data/whatsnew.js', import.meta.url), 'utf8'), ctx);
/* a later release on the same day repeats that day's entry only if it changed whatsnew.js */
const touched = prev && git(`diff --name-only ${prev} ${sha} -- src/data/whatsnew.js`) !== '';
const news = (ctx.RCS.whatsnew || []).filter(r => r.date <= thisDay && (r.date > prevDay || (r.date === prevDay && r.date === thisDay && touched)));

const out = [];
if (news.length) {
  out.push("## What's new", '');
  for (const r of news) for (const it of r.items) out.push(`- **${it.title}**: ${it.text}`);
  out.push('');
}
const log = git(`log --no-merges --format=%s ${prev ? `${prev}..` : ''}${sha}`);
out.push('## Commits', '', ...log.split('\n').filter(Boolean).map(s => `- ${s}`), '');
if (prev) out.push(`**Full changes**: https://github.com/paulczy/retro-bench/compare/${prev}...${ver}`);
console.log(out.join('\n'));
