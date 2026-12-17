// -----------------------------------------------------------------------------
// Device type: GREENELY FACILITY (one per home of the account).
// Read-only sensors refreshed by polling: spot price and consumption.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'facility';

// Feature keys, forever: Gladys keys history and dashboards on them.
export const FEATURE = {
  SPOT_PRICE: 'spot-price',
  NEXT_HOUR_PRICE: 'next-hour-price',
  CONSUMPTION_TODAY: 'consumption-today',
  CONSUMPTION_LAST_HOUR: 'consumption-last-hour',
};

// Which summary value feeds which feature.
export const FEATURE_VALUES = {
  [FEATURE.SPOT_PRICE]: 'spotPrice',
  [FEATURE.NEXT_HOUR_PRICE]: 'nextHourPrice',
  [FEATURE.CONSUMPTION_TODAY]: 'consumptionToday',
  [FEATURE.CONSUMPTION_LAST_HOUR]: 'consumptionLastHour',
};

// The Swedish spot price is published in SEK/kWh: Gladys has no krona unit,
// so the price features carry none (the docs state it).
const priceFeature = (ids, key, name) => ({
  name,
  external_id: ids.feature(key),
  category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
  type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
  min: -1000,
  max: 1000,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

const consumptionFeature = (ids, key, name) => ({
  name,
  external_id: ids.feature(key),
  category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
  type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.ENERGY,
  unit: DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
  min: 0,
  max: 100000,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

/**
 * Discovery payload of one facility. `facility.id` is the id Greenely gives
 * the home: it is the platform id the external ids are built from.
 */
export function buildFacilityDevice(gladys, facility) {
  const ids = gladys.externalIds(DEVICE_TYPE, facility.id);
  return {
    name: `Greenely ${facility.name}`,
    external_id: ids.device,
    // The poll runs once a minute at most; the user's own interval is applied
    // by the poller (see createPoller in ./index.js).
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      priceFeature(ids, FEATURE.SPOT_PRICE, 'Spot price'),
      priceFeature(ids, FEATURE.NEXT_HOUR_PRICE, 'Spot price next hour'),
      consumptionFeature(ids, FEATURE.CONSUMPTION_TODAY, 'Consumption today'),
      consumptionFeature(ids, FEATURE.CONSUMPTION_LAST_HOUR, 'Consumption last hour'),
    ],
  };
}
