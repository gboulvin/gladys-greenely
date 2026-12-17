// -----------------------------------------------------------------------------
// Greenely service: the facilities of the account, their refresh, and the scene
// events fired when the spot price crosses a threshold. One instance serves
// the entry point, the scene actions and the widget.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { GreenelyClient } from '../greenely.js';
import { buildFacilityDevice, DEVICE_TYPE, FEATURE, FEATURE_VALUES } from './facility.js';

const logger = createLogger({ name: 'greenely' });

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const PRICE_LOW_TRIGGER = 'price_low';
export const PRICE_HIGH_TRIGGER = 'price_high';
export const SCENE_TRIGGER_KEYS = [PRICE_LOW_TRIGGER, PRICE_HIGH_TRIGGER];

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 900 s interval does not slip to 960 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/** Which price band a spot price is in, given the thresholds (0 = disabled). */
export function priceBand(price, config) {
  if (price === null) {
    return null;
  }
  if (config.low_price_threshold > 0 && price <= config.low_price_threshold) {
    return 'low';
  }
  if (config.high_price_threshold > 0 && price >= config.high_price_threshold) {
    return 'high';
  }
  return 'normal';
}

export class GreenelyService {
  constructor(gladys, { createClient = (credentials) => new GreenelyClient(credentials) } = {}) {
    this.gladys = gladys;
    this.createClient = createClient;
    this.config = null;
    this.client = null;
    this.facilities = [];
    // facility id -> { values, updatedAt, band }
    this.snapshots = new Map();
    this.lastReads = new Map();
  }

  setConfig(config) {
    const changed =
      !this.config ||
      config.email !== this.config.email ||
      config.password !== this.config.password;
    this.config = config;
    if (changed) {
      this.client = null;
    }
  }

  get hasCredentials() {
    return Boolean(this.config?.email && this.config?.password);
  }

  #client() {
    if (!this.hasCredentials) {
      throw new Error('Set the Greenely e-mail and password first.');
    }
    this.client ??= this.createClient({
      email: this.config.email,
      password: this.config.password,
    });
    return this.client;
  }

  /** Discovery: the facilities of the account, as device payloads. */
  async discover() {
    this.facilities = await this.#client().getFacilities();
    logger.info(`Found ${this.facilities.length} facility(ies)`);
    return this.facilities.map((facility) => buildFacilityDevice(this.gladys, facility));
  }

  async discoverIfNeeded() {
    if (this.facilities.length === 0) {
      await this.discover();
    }
  }

  /** Check the credentials, resolve the number of facilities found. */
  async testLogin() {
    const client = this.#client();
    await client.login();
    return (await client.getFacilities()).length;
  }

  facilityIdOf(device) {
    return this.facilities.find(
      (facility) => this.gladys.externalIds(DEVICE_TYPE, facility.id).device === device.external_id,
    )?.id;
  }

  /** Features of a facility, for the widget tiles. Null when unknown. */
  featureIds(facilityId) {
    const ids = this.gladys.externalIds(DEVICE_TYPE, facilityId);
    return Object.fromEntries(Object.values(FEATURE).map((key) => [key, ids.feature(key)]));
  }

  /**
   * Read a facility, publish its states and fire the price triggers.
   * Resolves the values read (null where Greenely has no data yet).
   */
  async refresh(facilityId, now = new Date()) {
    const values = await this.#client().readFacility(facilityId, now);
    const ids = this.gladys.externalIds(DEVICE_TYPE, facilityId);
    const states = Object.entries(FEATURE_VALUES)
      .filter(([, valueKey]) => values[valueKey] !== null)
      .map(([featureKey, valueKey]) => ({
        device_feature_external_id: ids.feature(featureKey),
        state: values[valueKey],
      }));
    if (states.length > 0) {
      await this.gladys.publishStates(states);
    }
    const previous = this.snapshots.get(facilityId);
    const band = priceBand(values.spotPrice, this.config);
    this.snapshots.set(facilityId, { values, updatedAt: now, band });
    // One event per TRANSITION into a band: never one per poll. No event on
    // the first read, which only tells where the price is, not that it moved.
    if (previous?.band && band !== previous.band) {
      await this.#fireBand(ids.device, band, values.spotPrice);
    }
    return values;
  }

  async #fireBand(deviceId, band, price) {
    const trigger = { low: PRICE_LOW_TRIGGER, high: PRICE_HIGH_TRIGGER }[band];
    if (!trigger) {
      return;
    }
    const threshold =
      band === 'low' ? this.config.low_price_threshold : this.config.high_price_threshold;
    await this.gladys.publishSceneEvent(trigger, { device: deviceId, price, threshold });
  }

  /** Refresh every facility; one failing home does not stop the others. */
  async refreshAll(now = new Date()) {
    await this.discoverIfNeeded();
    const results = [];
    for (const facility of this.facilities) {
      results.push({ facility, values: await this.refresh(facility.id, now) });
    }
    return results;
  }

  /** `onPoll` dispatcher at the user's interval. Resolves true when read. */
  async poll(device, now = Date.now()) {
    if (this.hasCredentials) {
      await this.discoverIfNeeded();
    }
    const facilityId = this.facilityIdOf(device);
    if (facilityId === undefined) {
      return false;
    }
    const lastRead = this.lastReads.get(facilityId);
    if (
      lastRead !== undefined &&
      now - lastRead < this.config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await this.refresh(facilityId, new Date(now));
    this.lastReads.set(facilityId, now);
    return true;
  }
}
