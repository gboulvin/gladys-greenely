// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The work
// lives in src/. Handlers are registered BEFORE connect().
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { GreenelyService } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = new GreenelyService(gladys);
service.setConfig(normalizeConfig());

// Cloud-only integration: no local channel, so GLADYS_PREFER_LOCAL is unused.

// --- Discovery: one device per home of the Greenely account ------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(await service.discover());
});

// --- Polling at the user's interval -------------------------------------------
gladys.onPoll(async (device) => {
  try {
    await service.poll(device);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    // Never log the credentials: the message of GreenelyError holds none.
    logger.error(`onPoll failed for ${device.external_id}: ${err.message}`);
    await gladys.setConnectionStatus(false, { en: err.message }).catch(() => {});
    throw err;
  }
});

// --- Manifest action: "Test the connection" button ----------------------------
gladys.onAction('test_login', async () => {
  const count = await service.testLogin();
  return {
    en: `Connected to Greenely: ${count} home(s) found.`,
    fr: `Connecté à Greenely : ${count} logement(s) trouvé(s).`,
    de: `Mit Greenely verbunden: ${count} Zuhause gefunden.`,
    es: `Conectado a Greenely: ${count} vivienda(s) encontrada(s).`,
  };
});

// --- Scene actions -------------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, service }));
}

// --- Dashboard widgets ---------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service }),
    );
  }
}

// --- Configuration updated by the user -----------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.setConfig(normalizeConfig(newConfig));
  refreshWidgets(gladys);
});

// --- Connection lifecycle ------------------------------------------------------
gladys.on('connected', async () => {
  try {
    service.setConfig(normalizeConfig(await gladys.getConfig()));
    if (service.hasCredentials) {
      await gladys.publishDiscoveredDevices(await service.discover());
      await gladys.setConnectionStatus(true);
    } else {
      await gladys.setConnectionStatus(false, {
        en: 'Enter your Greenely e-mail and password.',
        fr: 'Saisissez votre e-mail et votre mot de passe Greenely.',
        de: 'Gib deine Greenely-E-Mail und dein Passwort ein.',
        es: 'Introduce tu correo y contraseña de Greenely.',
      });
    }
    refreshWidgets(gladys);
  } catch (err) {
    logger.error(`Post-connection initialization failed: ${err.message}`);
    await gladys.setConnectionStatus(false, { en: err.message }).catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Greenely integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
