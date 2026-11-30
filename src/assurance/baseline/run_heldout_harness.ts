/**
 * Runner: held-out baseline validation -> docs/results/phase6_heldout.md
 * Usage: pnpm exec tsx src/assurance/baseline/run_heldout_harness.ts [input.jsonl] [output.md] [startFrame] [segmentLabel]
 * Defaults reproduce the datacenter held-out run (frames 540-900).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadReplayLines } from './real_data';
import { HELDOUT_START, runHeldoutHarness, formatHeldoutResults } from './heldout';

const inFile = path.resolve(process.cwd(), process.argv[2] ?? 'public/replay/r2b_nominal.jsonl');
const outFile = path.resolve(process.cwd(), process.argv[3] ?? 'docs/results/phase6_heldout.md');
const startFrame = Number(process.argv[4] ?? HELDOUT_START);
const segmentLabel = process.argv[5];

if (!fs.existsSync(inFile)) {
  console.error(`Missing ${inFile} — run tools/generate_replay.sh first.`);
  process.exit(1);
}

const lines = loadReplayLines(inFile);
const slice = lines.slice(startFrame);
const results = runHeldoutHarness(slice, segmentLabel);
const intro = process.argv[6] ? process.argv[6].split(' | ') : undefined;
const md = formatHeldoutResults(results, intro);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, md);
console.log(`Wrote ${outFile}`);
console.log(md);
