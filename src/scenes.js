// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Declared in the
// manifest `scene_actions`, handled here by the same key, registered by
// index.js with `gladys.onSceneAction`. Scene TRIGGERS are fired by the
// service (src/devices/index.js) when the spot price crosses a threshold.
//
// Never fire a scene event as a consequence of a received action: a scene bound
// to that event would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Refresh now, instead of waiting for the next poll. `device` is optional:
  // empty means every home of the account. Outputs are the values of the
  // first home read (scalars only, keys the manifest declares).
  async refresh_data(gladys, { fields, service }) {
    logger.info('Scene action refresh_data');
    await service.discoverIfNeeded();
    const wanted = fields.device ? service.facilityIdOf({ external_id: fields.device }) : undefined;
    if (fields.device && wanted === undefined) {
      throw new Error('Unknown Greenely device');
    }
    const results = (await service.refreshAll()).filter(
      ({ facility }) => wanted === undefined || facility.id === wanted,
    );
    const values = results[0]?.values ?? {};
    return {
      refreshed: results.length > 0,
      ...(values.spotPrice !== null && values.spotPrice !== undefined
        ? { spot_price: values.spotPrice }
        : {}),
      ...(values.consumptionToday !== null && values.consumptionToday !== undefined
        ? { consumption_today: values.consumptionToday }
        : {}),
    };
  },
};
