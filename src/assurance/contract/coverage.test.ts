import assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { loadReplayLines, linesToSnapshots } from '../baseline/real_data';
import { HELDOUT_FAULTS } from '../baseline/heldout';
import { getDefaultContract } from './loader';
import { evaluateContract } from './evaluator';

/**
 * Regression test: one case per contract assumption added in the coverage
 * round. For each, a healthy nominal frame must evaluate 'ok' and the
 * matching injected fault must evaluate 'bad' (or 'unk' if evidence absent).
 */

const file = path.resolve(process.cwd(), 'public/replay/r2b_nominal.jsonl');
const lines = loadReplayLines(file);
const contract = getDefaultContract();

function snapOf(line: any) {
  return linesToSnapshots([line])[0];
}

function faultByName(fragment: string) {
  const f = HELDOUT_FAULTS.find((x) => x.name.includes(fragment));
  assert.ok(f, `fault containing "${fragment}" must exist`);
  return f;
}

// A nominal frame inside the tuning segment with all five new fields healthy.
const nominalLine = lines.slice(0, 540).find(
  (l) =>
    l.imu_rate_hz > 5 && l.imu_age_ms < 100 &&
    l.lidar_rate_hz > 5 && l.cam_rate_hz > 10 &&
    l.cam_mean_luma > 30 && l.cam_mean_luma !== null
);
assert.ok(nominalLine, 'need a fully-healthy nominal frame for the ok baseline');

const nominalChecks = evaluateContract(contract, snapOf(nominalLine));
for (const id of ['imu_age_ms', 'imu_rate_hz', 'lidar_rate_hz', 'cam_rate_hz', 'cam_mean_luma']) {
  assert.strictEqual(nominalChecks[id]?.status, 'ok', `nominal ${id} should be ok, got ${nominalChecks[id]?.status}`);
}

// (assumption id, fault fragment, in-window slice index, expected status)
const cases: Array<[string, string, number, string]> = [
  ['imu_rate_hz', 'imu-stuck', 150, 'bad'],
  ['imu_age_ms', 'imu-stuck', 150, 'bad'],
  ['cam_rate_hz', 'frozen-camera-frame', 250, 'bad'],
  ['camera_age_ms', 'frozen-camera-frame', 250, 'bad'],
  ['lidar_rate_hz', 'lidar-dropout', 280, 'bad'],
  ['cam_mean_luma', 'camera-black-frame', 290, 'bad'],
  ['camera_age_ms', 'camera-frame-drop', 100, 'bad'],
  ['lidar_age_ms', 'lidar-segment-corrupt', 200, 'bad']
];

for (const [assumptionId, frag, idx, expected] of cases) {
  const fault = faultByName(frag);
  const mutated = fault.mutate(lines[idx], idx);
  assert.notStrictEqual(mutated, lines[idx], `${frag} should mutate frame ${idx}`);
  const checks = evaluateContract(contract, snapOf(mutated));
  assert.strictEqual(
    checks[assumptionId]?.status, expected,
    `${assumptionId} under ${frag} frame ${idx}: expected ${expected}, got ${checks[assumptionId]?.status} (${checks[assumptionId]?.value} vs ${checks[assumptionId]?.limit})`
  );
}

// Missing evidence must be 'unk', never pass: a line stripped of the new fields.
const stripped = { ...nominalLine };
for (const k of ['imu_rate_hz', 'imu_age_ms', 'lidar_rate_hz', 'cam_rate_hz', 'cam_mean_luma']) delete stripped[k];
const strippedChecks = evaluateContract(contract, snapOf(stripped));
for (const id of ['imu_age_ms', 'imu_rate_hz', 'lidar_rate_hz', 'cam_rate_hz', 'cam_mean_luma']) {
  assert.strictEqual(strippedChecks[id]?.status, 'unk', `missing ${id} must be unk, got ${strippedChecks[id]?.status}`);
}

console.log(`Coverage regression passed: ${cases.length} fault cases + nominal-ok + missing-unk`);
process.exit(0);
