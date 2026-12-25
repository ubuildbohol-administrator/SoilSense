import test from 'node:test';
import assert from 'node:assert/strict';
import { POST, normalize } from '../api/analyze.js';

const reading = { soilDetected: true, soilType: 'Loam', healthScore: 140, ph: 6.54, nitrogen: 50, phosphorus: 30, potassium: 80, summary: 's', composition: 'c', crops: [{ name: 'Beans', compatibility: 80 }], tips: [{ title: 't', detail: 'd' }] };
const post = (body, headers = { 'sec-fetch-site': 'same-origin' }) => POST(new Request('http://x/api/analyze', { method: 'POST', headers, body: JSON.stringify(body) }));
const image = 'data:image/jpeg;base64,AAAA';
const reply = (d) => Response.json({ choices: [{ message: { content: JSON.stringify(d) } }] });

test('normalize clamps, rounds and rejects junk', () => {
  const r = normalize(reading);
  assert.equal(r.healthScore, 100);
  assert.equal(r.ph, 6.5);
  assert.equal(normalize({ ...reading, soilType: 'Moon' }).soilType, 'Unknown');
  assert.deepEqual(normalize({ soilDetected: false }), { soilDetected: false });
  assert.throws(() => normalize({ ...reading, ph: null }));
  assert.throws(() => normalize({}));
});

test('handler', async (t) => {
  t.mock.method(console, 'error', () => {});
  delete process.env.GEMINI_API_KEY;
  assert.equal((await post({ image })).status, 503);
  process.env.GEMINI_API_KEY = 'test';
  assert.equal((await post({ image }, {})).status, 403);
  assert.equal((await post({ image: 'https://evil.test/a.jpg' })).status, 400);
  assert.equal((await post({ image: image + 'A'.repeat(3_000_000) })).status, 413);

  const replies = [new Response('busy', { status: 429 }), reply(reading)];
  const mock = t.mock.method(globalThis, 'fetch', async () => replies.shift());
  const ok = await post({ image });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).soilType, 'Loam');
  assert.equal(mock.mock.callCount(), 2);

  mock.mock.mockImplementation(async () => new Response('busy', { status: 429 }));
  assert.equal((await post({ image })).status, 429);
  mock.mock.mockImplementation(async () => reply({ nonsense: 1 }));
  assert.equal((await post({ image })).status, 502);
});

const good = { soilDetected: true, soilType: 'Clay', healthScore: 40, ph: 6.8, nitrogen: 1, phosphorus: 1, potassium: 1 };
const scan = () => POST(new Request('http://x/', { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' }, body: JSON.stringify({ image: 'data:image/jpeg;base64,AAAA' }) }));
const mockModels = (t, replies) => {
  process.env.GEMINI_API_KEY = 'test';
  t.mock.method(console, 'error', () => {});
  return t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    const reply = replies.shift();
    if (reply === 'stall') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    return reply === 'good' ? Response.json({ choices: [{ message: { content: JSON.stringify(good) } }] }) : new Response('busy', { status: reply });
  });
};

test('busy models fall through to the next try', async (t) => {
  const calls = mockModels(t, [503, 503, 'good']);
  assert.equal((await scan()).status, 200);
  assert.equal(calls.mock.callCount(), 3);
});

test('reports quota and outage once every try fails', async (t) => {
  mockModels(t, [503, 503, 503, 503, 429, 503, 503, 503]);
  assert.equal((await scan()).status, 502);
  assert.equal((await scan()).status, 429);
});

test('a stalled model is overtaken after 4 seconds', async (t) => {
  const calls = mockModels(t, ['stall', 'good']);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reply = scan();
  while (!calls.mock.callCount()) await new Promise(setImmediate);
  await new Promise(setImmediate);
  t.mock.timers.tick(4_000);
  assert.equal((await reply).status, 200);
  assert.ok(calls.mock.calls[0].arguments[1].signal.aborted);
});
