import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GreenelyClient,
  GreenelyError,
  parseConsumption,
  parseFacilities,
  parsePrices,
  summarize,
} from '../src/greenely.js';
import { normalizeConfig } from '../src/config.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

// A fake network: answers by path, records the calls.
function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    const path = new URL(url).pathname + new URL(url).search;
    calls.push({ path, options });
    const route = Object.entries(routes).find(([prefix]) => path.startsWith(prefix));
    return route ? route[1](options) : json({}, 404);
  };
  return { fetchImpl, calls };
}

const NOW = new Date('2026-12-17T10:30:00Z'); // 11:30 in Stockholm
const prices = [
  { timestamp: '2026-12-17T09:00:00Z', price: 0.8 },
  { timestamp: '2026-12-17T10:00:00Z', price: 1.25 },
  { timestamp: '2026-12-17T11:00:00Z', price: 2.5 },
];
const usage = [
  { timestamp: '2026-12-17T08:00:00Z', usage: 1 },
  { timestamp: '2026-12-17T09:00:00Z', usage: 0.5 },
  { timestamp: '2026-12-17T10:00:00Z', usage: 0.25 },
];

test('parsers accept arrays and maps, and drop broken points', () => {
  assert.equal(parsePrices({ data: prices }).length, 3);
  const map = parsePrices({ '2026-12-17T10:00:00Z': { price: '1,5' }, bad: { price: 1 } });
  assert.deepEqual(
    map.map((p) => p.value),
    [1.5],
  );
  assert.equal(parseConsumption([{ timestamp: '2026-12-17T10:00:00Z', kwh: 2 }])[0].value, 2);
  assert.deepEqual(parseFacilities({ facilities: [{ id: 7, address: 'Storgatan 1' }, {}] }), [
    { id: '7', name: 'Storgatan 1' },
  ]);
});

test('summarize picks the current and next hour and sums the day', () => {
  const result = summarize({
    prices: parsePrices(prices),
    consumption: parseConsumption(usage),
    now: NOW,
  });
  assert.equal(result.spotPrice, 1.25);
  assert.equal(result.nextHourPrice, 2.5);
  assert.equal(result.consumptionToday, 1.75);
  assert.equal(result.consumptionLastHour, 0.5);
});

test('summarize leaves unknown values null', () => {
  const result = summarize({ prices: [], consumption: [], now: NOW });
  assert.deepEqual(result, {
    spotPrice: null,
    nextHourPrice: null,
    consumptionToday: null,
    consumptionLastHour: null,
  });
});

test('the client logs in once, then reuses the token', async () => {
  const { fetchImpl, calls } = fakeFetch({
    '/v1/login': () => json({ jwt: 'tok' }),
    '/v1/facilities': () => json([{ id: 1, name: 'Home' }]),
  });
  const client = new GreenelyClient({ email: 'a@b.se', password: 'pw' }, { fetchImpl });
  await client.getFacilities();
  await client.getFacilities();
  assert.equal(calls.filter((c) => c.path === '/v1/login').length, 1);
  assert.equal(calls.at(-1).options.headers.Authorization, 'JWT tok');
});

test('the client logs in again after a 401', async () => {
  let first = true;
  const { fetchImpl, calls } = fakeFetch({
    '/v1/login': () => json({ jwt: 'tok' }),
    '/v1/facilities': () => {
      if (first) {
        first = false;
        return json({}, 401);
      }
      return json([{ id: 1 }]);
    },
  });
  const client = new GreenelyClient({ email: 'a@b.se', password: 'pw' }, { fetchImpl });
  assert.equal((await client.getFacilities()).length, 1);
  assert.equal(calls.filter((c) => c.path === '/v1/login').length, 2);
});

test('a refused login says so without leaking the password', async () => {
  const { fetchImpl } = fakeFetch({ '/v1/login': () => json({}, 401) });
  const client = new GreenelyClient({ email: 'a@b.se', password: 'secret-pw' }, { fetchImpl });
  await assert.rejects(client.login(), (err) => {
    assert.ok(err instanceof GreenelyError);
    assert.ok(!err.message.includes('secret-pw'));
    return true;
  });
});

test('missing credentials are refused before any request', async () => {
  const { fetchImpl, calls } = fakeFetch({});
  await assert.rejects(new GreenelyClient({ email: '', password: '' }, { fetchImpl }).login());
  assert.equal(calls.length, 0);
});

test('readFacility reads prices (today and tomorrow) and consumption', async () => {
  const { fetchImpl } = fakeFetch({
    '/v1/login': () => json({ jwt: 'tok' }),
    '/v1/facilities/9/spot_price?date=2026-12-17': () => json(prices),
    '/v1/facilities/9/spot_price?date=2026-12-18': () => json({}, 404),
    '/v2/facilities/9/consumption': () => json(usage),
  });
  const client = new GreenelyClient({ email: 'a@b.se', password: 'pw' }, { fetchImpl });
  const values = await client.readFacility('9', NOW);
  assert.equal(values.spotPrice, 1.25);
  assert.equal(values.consumptionToday, 1.75);
});

test('normalizeConfig forces types and a one-minute floor', () => {
  const config = normalizeConfig({
    email: ' a@b.se ',
    poll_frequency: '10',
    low_price_threshold: 'x',
  });
  assert.equal(config.email, 'a@b.se');
  assert.equal(config.poll_frequency, 60);
  assert.equal(config.low_price_threshold, 0);
});
