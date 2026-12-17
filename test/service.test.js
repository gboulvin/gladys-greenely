import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { GreenelyService, priceBand } from '../src/devices/index.js';
import { buildFacilityDevice } from '../src/devices/facility.js';
import { normalizeConfig } from '../src/config.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';

const NOW = new Date('2026-12-17T10:30:00Z');

// A client whose spot price is driven by the test.
function setup(configOverrides = {}) {
  const gladys = createFakeGladys();
  const state = { price: 1.5, calls: 0 };
  const client = {
    login: async () => {},
    getFacilities: async () => [{ id: '42', name: 'Storgatan 1' }],
    readFacility: async () => {
      state.calls += 1;
      return {
        spotPrice: state.price,
        nextHourPrice: 2,
        consumptionToday: 3.5,
        consumptionLastHour: 0.4,
      };
    },
  };
  const service = new GreenelyService(gladys, { createClient: () => client });
  service.setConfig(
    normalizeConfig({
      email: 'a@b.se',
      password: 'pw',
      low_price_threshold: 1,
      high_price_threshold: 3,
      ...configOverrides,
    }),
  );
  return { gladys, service, state };
}

test('Gladys accepts the discovery payload and every feature is complete', async () => {
  const { gladys, service } = setup();
  const devices = await service.discover();
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  for (const feature of devices[0].features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.name}: ${key}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('the external id comes from the Greenely facility id, not from its name', () => {
  const gladys = createFakeGladys();
  const a = buildFacilityDevice(gladys, { id: '42', name: 'Home' });
  const b = buildFacilityDevice(gladys, { id: '42', name: 'Renamed' });
  assert.equal(a.external_id, b.external_id);
});

test('discover without credentials fails with a clear message', async () => {
  const { service } = setup({ email: '', password: '' });
  await assert.rejects(service.discover(), /e-mail and password/);
});

test('refresh publishes every state', async () => {
  const { gladys, service } = setup();
  await service.discover();
  await service.refresh('42', NOW);
  assert.equal(gladys.fake.states.length, 4);
});

test('price triggers fire on a transition only, never on the first read or a repeat', async () => {
  const { gladys, service, state } = setup();
  await service.discover();
  await service.refresh('42', NOW);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read: no event');

  state.price = 0.5;
  await service.refresh('42', NOW);
  await service.refresh('42', NOW);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'one event for the drop');
  assert.equal(gladys.fake.sceneEvents[0].key, 'price_low');
  assert.equal(gladys.fake.sceneEvents[0].data.price, 0.5);

  state.price = 2;
  await service.refresh('42', NOW);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'back to normal fires nothing');

  state.price = 3.2;
  await service.refresh('42', NOW);
  assert.equal(gladys.fake.sceneEvents.at(-1).key, 'price_high');
});

test('priceBand ignores disabled thresholds', () => {
  const config = normalizeConfig();
  assert.equal(priceBand(0.01, config), 'normal');
  assert.equal(priceBand(null, config), null);
});

test('the poller applies the user interval', async () => {
  const { service, state } = setup({ poll_frequency: 900 });
  const [device] = await service.discover();
  const t0 = NOW.getTime();
  assert.equal(await service.poll(device, t0), true);
  assert.equal(await service.poll(device, t0 + 60_000), false);
  assert.equal(await service.poll(device, t0 + 900_000 - 10_000), true, 'within the tolerance');
  assert.equal(state.calls, 2);
  assert.equal(await service.poll({ external_id: 'other' }, t0 + 5_000_000), false);
});

test('testLogin resolves the number of homes', async () => {
  const { service } = setup();
  assert.equal(await service.testLogin(), 1);
});

test('refresh_data returns the declared outputs', async () => {
  const { gladys, service } = setup();
  const [device] = await service.discover();
  const out = await SCENE_ACTIONS.refresh_data(gladys, { fields: {}, service });
  assert.deepEqual(out, { refreshed: true, spot_price: 1.5, consumption_today: 3.5 });
  const one = await SCENE_ACTIONS.refresh_data(gladys, {
    fields: { device: device.external_id },
    service,
  });
  assert.equal(one.refreshed, true);
  await assert.rejects(
    SCENE_ACTIONS.refresh_data(gladys, { fields: { device: 'nope' }, service }),
    /Unknown/,
  );
});

test('the widget content is valid, empty or filled', async () => {
  const { gladys, service } = setup();
  const widget = WIDGETS[STATUS_WIDGET];
  const get = () => widget.get(gladys, { settings: {}, language: 'en', units: 'metric', service });
  assert.deepEqual(validateWidgetContent(await get()), []);

  const [device] = await service.discover();
  await service.refresh('42', NOW);
  const content = await get();
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(device.features.map((f) => f.external_id));
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
});

test('the widget refresh button works and unknown actions fail', async () => {
  const { gladys, service, state } = setup();
  await service.discover();
  const widget = WIDGETS[STATUS_WIDGET];
  const message = await widget.action(gladys, { actionKey: 'refresh', params: {}, service });
  assert.ok(message.en.length <= 200);
  assert.equal(state.calls, 1);
  await assert.rejects(widget.action(gladys, { actionKey: 'x', params: {}, service }), /Unknown/);
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
