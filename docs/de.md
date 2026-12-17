# Greenely

Spotpreis und Stromverbrauch Ihres Greenely-Kontos (Schweden).

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **Greenely** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffne den Tab **Konfiguration**, gib **E-Mail** und **Passwort** deines Greenely-Kontos ein und klicke auf **Verbindung testen**. Optional: das Aktualisierungsintervall (standardmäßig 15 Minuten) und zwei Preisschwellen in SEK/kWh für die Szenen-Auslöser (0 schaltet einen Auslöser aus).

Greenely hat keine öffentliche API: Die Integration nutzt die der Greenely-Mobile-App, die sich ohne Vorankündigung ändern kann. Dein Passwort bleibt in Gladys und wird nur an Greenely gesendet.

## Nutzung

Starte eine **Suche**: Jedes Zuhause deines Kontos erscheint als Gerät mit vier Sensoren: Spotpreis, Spotpreis der nächsten Stunde (SEK/kWh, ohne Einheit, da Gladys keine Kronen-Einheit kennt), Verbrauch heute und Verbrauch der letzten Stunde (kWh). Füge sie deinen Dashboards hinzu.

## Szenen und Dashboards

- **Auslöser**: _Preis niedrig_ und _Preis hoch_ starten einmal, wenn der Spotpreis die jeweilige Schwelle überschreitet (Variablen: Preis, Schwelle).
- **Aktion**: _Greenely-Daten aktualisieren_ liest die Werte sofort und liefert Spotpreis und Tagesverbrauch.
- **Widget**: _Greenely_ zeigt Spotpreis und Verbrauch live, das Preisniveau und eine Schaltfläche zum Aktualisieren.

## Hilfe

Fragen oder Probleme? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-greenely/issues).
