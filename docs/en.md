# Greenely

Spot price and energy use from your Greenely account (Sweden).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Greenely** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **e-mail** and **password** of your Greenely account, then press **Test the connection**. Optional: the refresh interval (15 minutes by default) and two price thresholds in SEK/kWh for the scene triggers (0 turns a trigger off).

Greenely has no public API: the integration uses the one of the Greenely mobile app, which can change without notice. Your password stays in Gladys and is only sent to Greenely.

## Usage

Run a **discovery**: each home of your account appears as a device with four sensors: spot price, spot price of the next hour (SEK/kWh, shown without a unit because Gladys has no krona unit), consumption today and consumption of the last hour (kWh). Add them to your dashboards.

## Scenes and dashboards

- **Triggers**: _Price low_ and _Price high_ fire once when the spot price crosses the matching threshold (variables: price, threshold).
- **Action**: _Refresh Greenely data_ reads the values now and returns the spot price and the consumption of the day.
- **Widget**: _Greenely_ shows the live spot price and consumption, the price level and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-greenely/issues).
