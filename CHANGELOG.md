# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-17

### Added

- First version of the Greenely integration, created from the Gladys JavaScript template.
- Cloud connection to a Greenely account (Sweden only): one device per home with the spot price, the next-hour price, the consumption of the day and of the last hour.
- Scene triggers _Price low_ and _Price high_, fired when the spot price crosses a configurable threshold.
- Scene action _Refresh Greenely data_, dashboard widget _Greenely_ and a _Test the connection_ button.
- Descriptions, manifest texts and documentation in English, French, German and Spanish; a cover image drawn for the integration.

### Removed

- The demonstration devices, scene trigger, action and widget of the template, and the Open-Meteo example.

[Unreleased]: https://github.com/gboulvin/gladys-greenely/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-greenely/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-greenely/releases/tag/v1.1.0
