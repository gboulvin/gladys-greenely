// -----------------------------------------------------------------------------
// Dashboard widget: the spot price and the consumption of the first home, live
// (device-bound tiles follow the published states), the connection status and a
// refresh button. Declarative content: the core renders it with its own theme.
// Contents are checked in the tests with `validateWidgetContent`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE } from './devices/facility.js';

const logger = createLogger({ name: 'widgets' });

export const STATUS_WIDGET = 'greenely_status';
const ACTIONS = { REFRESH: 'refresh' };

const BANDS = {
  low: {
    value: { en: 'Low', fr: 'Bas', de: 'Niedrig', es: 'Bajo' },
    color: WIDGET_COLORS.SUCCESS,
  },
  high: {
    value: { en: 'High', fr: 'Élevé', de: 'Hoch', es: 'Alto' },
    color: WIDGET_COLORS.DANGER,
  },
  normal: {
    value: { en: 'Normal', fr: 'Normal', de: 'Normal', es: 'Normal' },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

export const WIDGETS = {
  [STATUS_WIDGET]: {
    async get(gladys, { service }) {
      logger.debug(`onWidgetGet <- ${STATUS_WIDGET}`);
      const facility = service.facilities[0];
      if (!facility) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'No Greenely home yet: enter your account and run the discovery.',
                fr: 'Aucun logement Greenely : saisissez votre compte et lancez la découverte.',
                de: 'Noch kein Greenely-Zuhause: Konto eingeben und die Suche starten.',
                es: 'Aún no hay vivienda Greenely: introduce tu cuenta y busca dispositivos.',
              },
            },
          ],
        };
      }
      const features = service.featureIds(facility.id);
      const snapshot = service.snapshots.get(facility.id);
      const items = [];
      if (snapshot) {
        items.push({
          label: {
            en: 'Price level',
            fr: 'Niveau de prix',
            de: 'Preisniveau',
            es: 'Nivel de precio',
          },
          icon: 'trending-up',
          ...(BANDS[snapshot.band] ?? BANDS.normal),
        });
        items.push({
          label: {
            en: 'Last update',
            fr: 'Dernière mise à jour',
            de: 'Letzte Aktualisierung',
            es: 'Última actualización',
          },
          icon: 'clock',
          value: snapshot.updatedAt.toISOString().slice(11, 16) + ' UTC',
          color: WIDGET_COLORS.NEUTRAL,
        });
      }
      return {
        ttl_seconds: 300,
        components: [
          {
            type: 'value',
            label: { en: 'Spot price', fr: 'Prix spot', de: 'Spotpreis', es: 'Precio spot' },
            icon: 'zap',
            device_feature: features[FEATURE.SPOT_PRICE],
          },
          {
            type: 'value',
            label: {
              en: 'Consumption today',
              fr: "Consommation aujourd'hui",
              de: 'Verbrauch heute',
              es: 'Consumo de hoy',
            },
            icon: 'activity',
            device_feature: features[FEATURE.CONSUMPTION_TODAY],
          },
          ...(items.length > 0 ? [{ type: 'status', items }] : []),
          {
            type: 'button',
            label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await service.refreshAll();
        return {
          en: 'Greenely data refreshed.',
          fr: 'Données Greenely rafraîchies.',
          de: 'Greenely-Daten aktualisiert.',
          es: 'Datos de Greenely actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
