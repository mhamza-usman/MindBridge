/**
 * HTTP-semantics tests, in-process: invokes each API route's exported handler
 * directly and asserts on the Response (status, content-type, first SSE
 * frame). No dev server, no sockets — stable in CI. The SSE byte stream is
 * still exercised end-to-end inside each route handler.
 */
import assert from 'node:assert';

async function readFirstChunk(res: Response): Promise<string> {
  const reader = res.body!.getReader();
  const { value } = await reader.read();
  await reader.cancel();
  return new TextDecoder().decode(value);
}

async function firstSseJson(res: Response): Promise<any> {
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/);
  const chunk = await readFirstChunk(res);
  assert.ok(chunk.startsWith('data: '), 'expected an SSE data frame');
  return JSON.parse(chunk.slice(6).trim());
}

const mockReq = () => ({ signal: new AbortController().signal }) as any;
const params = (scenario: string) => ({ params: Promise.resolve({ scenario }) }) as any;

async function runTests() {
  console.log('Running HTTP route tests (in-process)...');

  // GET /api/replay/[scenario]
  const { GET: replayGET } = await import('../../app/api/replay/[scenario]/route');
  const frame = await firstSseJson(await replayGET(mockReq(), params('r2b_nominal')));
  assert.strictEqual(typeof frame.t, 'number');
  assert.ok(frame.cam_age_ms !== undefined, 'replay frame carries sensor ages');
  assert.strictEqual((await replayGET(mockReq(), params('bogus'))).status, 404);

  // GET /api/telemetry/[scenario]
  const { GET: telGET } = await import('../../app/api/telemetry/[scenario]/route');
  const tframe = await firstSseJson(await telGET(mockReq(), params('r2b_telemetry')));
  assert.strictEqual(tframe.source, 'r2b_replay_telemetry', 'telemetry labelled replay, not live');
  assert.strictEqual((await telGET(mockReq(), params('bogus'))).status, 404);

  // GET /api/fleet/stream
  const { GET: fleetGET } = await import('../../app/api/fleet/stream/route');
  const fframe = await firstSseJson(await fleetGET(mockReq()));
  assert.strictEqual(fframe.robots.length, 1, 'fleet stream: exactly one real robot');
  assert.strictEqual(fframe.robots[0].robot_id, 'r2b-01');
  assert.strictEqual(fframe.rollout.to_version, 'Not in dataset');

  // CopilotKit/AG-UI routes contain top-level await and can't be imported
  // under tsx's CJS transform; they are covered by `pnpm smoke` instead.

  console.log('All HTTP route tests passed!');
  process.exit(0);
}

runTests().catch((e) => { console.error(e); process.exit(1); });
