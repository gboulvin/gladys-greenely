// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module only provides defaults and normalizes the object
// received from the SDK, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // Seconds between two refreshes. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 900,
  // Spot price thresholds in SEK/kWh. 0 disables the matching scene trigger.
  low_price_threshold: 0,
  high_price_threshold: 0,
};

/**
 * Merge the user config with the defaults and force the types (a form can
 * send numbers as strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const number = (key) => {
    const value = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  };
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    poll_frequency: Math.max(60, number('poll_frequency')),
    low_price_threshold: number('low_price_threshold'),
    high_price_threshold: number('high_price_threshold'),
  };
}
