import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp, parseTrustProxy } from './app.js'

async function withApp(options, run) {
  const server = createApp(options).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    return await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

/** A reel model that fails the test if anything touches the database. */
const forbiddenModel = new Proxy({}, { get: (_target, property) => { throw new Error(`database touched: ${String(property)}`) } })

test('GET /api/health answers 200 with exactly { status: "ok" }', async () => {
  await withApp({ ReelModel: forbiddenModel }, async (base) => {
    const response = await fetch(`${base}/api/health`)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /application\/json/)
    assert.deepEqual(await response.json(), { status: 'ok' })
  })
})

test('the health check needs no token and no database', async () => {
  await withApp({ ReelModel: forbiddenModel }, async (base) => {
    for (let call = 0; call < 3; call += 1) assert.equal((await fetch(`${base}/api/health`)).status, 200)
  })
})

test('the health check is read-only: other methods are not served', async () => {
  await withApp({ ReelModel: forbiddenModel }, async (base) => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      assert.equal((await fetch(`${base}/api/health`, { method })).status, 404, method)
    }
  })
})

test('the health check leaks nothing about the server', async () => {
  await withApp({ ReelModel: forbiddenModel }, async (base) => {
    const response = await fetch(`${base}/api/health`)
    assert.equal(response.headers.get('x-powered-by'), null)
    assert.deepEqual(Object.keys(await response.json()), ['status'])
  })
})

test('parseTrustProxy accepts non-negative integers only', () => {
  assert.equal(parseTrustProxy('1'), 1)
  assert.equal(parseTrustProxy('0'), 0)
  assert.equal(parseTrustProxy('12'), 12)
  for (const value of [undefined, null, '', ' ', '-1', '1.5', '1e1', '0x1', ' 2', '2 ', 'true', 'false', 'loopback', '10.0.0.1', 'NaN', 'Infinity', '9'.repeat(30), 1, true, {}]) {
    assert.equal(parseTrustProxy(value), undefined, JSON.stringify(value))
  }
})

test('TRUST_PROXY sets the number of trusted proxy hops', () => {
  assert.equal(createApp({ trustProxy: '1' }).get('trust proxy'), 1)
  assert.equal(createApp({ trustProxy: '2' }).get('trust proxy'), 2)
})

test('an invalid or missing TRUST_PROXY is ignored and the default is kept', () => {
  const untouched = createApp({ trustProxy: undefined }).get('trust proxy')
  for (const value of ['', 'true', '-1', '1.5', 'loopback', 'abc']) {
    assert.equal(createApp({ trustProxy: value }).get('trust proxy'), untouched, value)
  }
})

test('the app reads TRUST_PROXY from the environment by default', () => {
  const original = process.env.TRUST_PROXY
  process.env.TRUST_PROXY = '1'
  try {
    assert.equal(createApp().get('trust proxy'), 1)
  } finally {
    if (original === undefined) delete process.env.TRUST_PROXY
    else process.env.TRUST_PROXY = original
  }
})

test('behind one trusted proxy the client address comes from X-Forwarded-For', async () => {
  const seen = []
  const app = createApp({ trustProxy: '1' })
  app.get('/ip', (request, response) => { seen.push(request.ip); response.json({}) })
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    await fetch(`http://127.0.0.1:${server.address().port}/ip`, { headers: { 'X-Forwarded-For': '203.0.113.9' } })
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
  assert.deepEqual(seen, ['203.0.113.9'])
})

test('without TRUST_PROXY a spoofed X-Forwarded-For is ignored', async () => {
  const seen = []
  const app = createApp({ trustProxy: undefined })
  app.get('/ip', (request, response) => { seen.push(request.ip); response.json({}) })
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  try {
    await fetch(`http://127.0.0.1:${server.address().port}/ip`, { headers: { 'X-Forwarded-For': '203.0.113.9' } })
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
  assert.notEqual(seen[0], '203.0.113.9')
})
