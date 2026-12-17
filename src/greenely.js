// -----------------------------------------------------------------------------
// Greenely cloud client.
//
// Greenely has no public API: this client speaks the one its own mobile app
// uses (login with the account e-mail and password, then a bearer token). The
// payloads are parsed defensively because the shape is not documented and can
// change without notice. The token lives in memory only; the password is never
// logged.
// -----------------------------------------------------------------------------

export const DEFAULT_BASE_URL = 'https://api2.greenely.com';

const REQUEST_TIMEOUT_MS = 15_000;

export class GreenelyError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'GreenelyError';
    this.status = status;
  }
}

const toNumber = (value) => {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

// "2026-12-17" in Swedish time: the day a Greenely customer lives in. The
// "sv-SE" locale formats dates as YYYY-MM-DD.
export const dayKey = (date) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });

/**
 * Turn the different shapes a time series can take into `[{ start: Date,
 * value: number }]`, sorted by time: an array of points, or a map keyed by
 * timestamp. `valueKeys` lists the property names that may hold the value.
 */
export function parseSeries(payload, valueKeys) {
  const root = payload?.data ?? payload;
  const entries = Array.isArray(root)
    ? root
    : Object.entries(root && typeof root === 'object' ? root : {}).map(([key, value]) =>
        value && typeof value === 'object'
          ? { timestamp: key, ...value }
          : { timestamp: key, value },
      );
  const points = [];
  for (const entry of entries) {
    const time = entry?.timestamp ?? entry?.start ?? entry?.from ?? entry?.date ?? entry?.time;
    const start = new Date(time);
    const raw = [...valueKeys, 'value'].map((key) => entry?.[key]).find((v) => v !== undefined);
    const value = toNumber(raw);
    if (!Number.isNaN(start.getTime()) && value !== null) {
      points.push({ start, value });
    }
  }
  return points.sort((a, b) => a.start - b.start);
}

export const parsePrices = (payload) =>
  parseSeries(payload, ['price', 'spot_price', 'price_per_kwh']);
export const parseConsumption = (payload) =>
  parseSeries(payload, ['usage', 'consumption', 'kwh', 'energy']);

/** Facilities (homes) of the account, as `[{ id, name }]`. */
export function parseFacilities(payload) {
  const list = Array.isArray(payload) ? payload : (payload?.facilities ?? payload?.data ?? []);
  return list
    .map((item) => {
      const id = item?.id ?? item?.facility_id ?? item?.parameters?.facility_id;
      if (id === undefined || id === null) {
        return null;
      }
      const name = item.name ?? item.address ?? item.street_address ?? `Facility ${id}`;
      return { id: String(id), name: String(name) };
    })
    .filter(Boolean);
}

const HOUR_MS = 3_600_000;
const startOfHour = (date) => Math.floor(date.getTime() / HOUR_MS) * HOUR_MS;

/**
 * Reduce the day series to the values the devices publish. Hourly points
 * are assumed: the point of the current hour is the one starting in it.
 */
export function summarize({ prices, consumption, now }) {
  const hour = startOfHour(now);
  const priceAt = (time) => prices.find((p) => startOfHour(p.start) === time)?.value ?? null;
  const today = dayKey(now);
  const todays = consumption.filter((c) => dayKey(c.start) === today && c.start <= now);
  const lastFull = consumption.filter((c) => startOfHour(c.start) < hour).at(-1);
  return {
    spotPrice: priceAt(hour),
    nextHourPrice: priceAt(hour + HOUR_MS),
    consumptionToday: todays.length
      ? Math.round(todays.reduce((sum, c) => sum + c.value, 0) * 1000) / 1000
      : null,
    consumptionLastHour: lastFull ? lastFull.value : null,
  };
}

export class GreenelyClient {
  constructor(
    { email, password },
    { fetchImpl = globalThis.fetch, baseUrl = DEFAULT_BASE_URL } = {},
  ) {
    this.email = email;
    this.password = password;
    this.fetch = fetchImpl;
    this.baseUrl = baseUrl;
    this.token = null;
  }

  async #send(path, options = {}) {
    let response;
    try {
      response = await this.fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers: {
          Accept: 'application/json',
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...options.headers,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new GreenelyError(`Greenely is unreachable (${err.message})`);
    }
    return response;
  }

  async login() {
    if (!this.email || !this.password) {
      throw new GreenelyError('E-mail and password are required');
    }
    const response = await this.#send('/v1/login', {
      method: 'POST',
      body: JSON.stringify({ email: this.email, password: this.password }),
    });
    if (!response.ok) {
      throw new GreenelyError(
        response.status === 401 || response.status === 400 || response.status === 403
          ? 'Greenely refused the e-mail or the password'
          : `Greenely login failed (HTTP ${response.status})`,
        response.status,
      );
    }
    const body = await response.json();
    const token = body?.jwt ?? body?.token ?? body?.access_token;
    if (!token) {
      throw new GreenelyError('Greenely login answered without a token');
    }
    this.token = token;
  }

  async #get(path, retried = false) {
    if (!this.token) {
      await this.login();
    }
    const response = await this.#send(path, {
      headers: { Authorization: `JWT ${this.token}` },
    });
    if (response.status === 401 && !retried) {
      this.token = null;
      return this.#get(path, true);
    }
    if (!response.ok) {
      throw new GreenelyError(`Greenely answered HTTP ${response.status}`, response.status);
    }
    return response.json();
  }

  async getFacilities() {
    return parseFacilities(await this.#get('/v1/facilities'));
  }

  async getSpotPrices(facilityId, date) {
    const id = encodeURIComponent(facilityId);
    return parsePrices(await this.#get(`/v1/facilities/${id}/spot_price?date=${dayKey(date)}`));
  }

  async getConsumption(facilityId, date) {
    const id = encodeURIComponent(facilityId);
    const day = dayKey(date);
    return parseConsumption(
      await this.#get(`/v2/facilities/${id}/consumption?from=${day}&to=${day}&resolution=hourly`),
    );
  }

  /** The values of one facility for `now`. Prices include tomorrow's when out. */
  async readFacility(facilityId, now = new Date()) {
    const tomorrow = new Date(now.getTime() + 24 * HOUR_MS);
    const [today, next, consumption] = await Promise.all([
      this.getSpotPrices(facilityId, now),
      // Tomorrow's prices come out in the afternoon: before, the call may fail
      // or answer empty, which only leaves the next-hour price unknown late in
      // the evening.
      this.getSpotPrices(facilityId, tomorrow).catch(() => []),
      this.getConsumption(facilityId, now),
    ]);
    return summarize({ prices: [...today, ...next], consumption, now });
  }
}
