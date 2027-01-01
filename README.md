# ha-beehive-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-beehive-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-beehive-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-beehive-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-beehive-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-beehive-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-beehive-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-beehive-card)](https://github.com/juju35/ha-beehive-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-beehive-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/images/icon.svg" alt="Beehive Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-beehive-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

An illustrated Lovelace card for **beehives**: each hive's weight over the last 30 days and its change in 24 hours, the brood temperature, the humidity and the bees' activity of the day, with an alert when a hive needs a look — a sudden weight loss (a possible swarm), a brood too cold, a sensor that does not answer.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-beehive-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Beehive](#screenshots) | `custom:beehive-card` | The alert banners, the weight curve of the selected hive over 30 days, its weight, 24 h change, brood temperature and humidity, and the activity of the day, under the hives drawn in their meadow. |
| [Beehive mini](#beehive-mini) | `custom:beehive-mini-card` | The banner alone: the weight, the 24 h change and the alert as chips, with a zoom to the full card. |

| Healthy apiary | Possible swarm |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-healthy.png" alt="Healthy apiary" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-swarm.png" alt="Possible swarm" width="400"> |

## Features

- **Up to three hives**, each with its scale (`weight`), its brood temperature, its humidity and, optionally, an entrance counter (`activity`); a pill per hive switches the curve and the figures, a dot on a hive that needs a look
- **Weight over 30 days**: the recorder's daily means of the selected hive's weight as an area curve, its first day, its change over the period and today
- **24 h change**: the weight now against the hourly mean of 24 hours ago — green when the hive gains (a nectar flow), amber on a swarm
- **Key figures**: weight, 24 h change, brood temperature and humidity; tap one to open the sensor's history
- **Activity of the day**: the hourly means of the entrance counter, the current hour highlighted (hidden without a counter)
- **Alerts**: a weight loss of `swarm_drop` kg or more in 24 hours (*Orchard lost 1.8 kg in 24 h — possible swarm*), a brood under `brood_min` °C, a hive whose sensors do not answer; one banner per hive during an alert only, a tap selects that hive. A honey harvest (supers taken off) or a hive moved off its scale is a weight loss too and raises the swarm alert for a day: it goes away by itself once 24 hours have passed
- **Status**: healthy, nectar flow, check a hive, unavailable — the badge's icon and the status pill in its colour
- **Illustrated header**: one to three Langstroth hives with their brood box, supers (`supers`), metal roof and landing board, on their blocks, a scale under each weighed hive and lavender around them; the bees fly around the hives by day while they are active, and are inside at night (the dark theme); a hive needing a look carries an amber mark
- **Auto-discovery**: with `area`, one hive per device holding a weight sensor in that area, with that device's temperature, humidity and activity sensors; without anything set, the devices whose weight sensor is named like a hive
- **Mini card**: the banner alone with the weight (or the total weight of the hives), the 24 h change and the alert as chips; its zoom button opens the full card in place
- Visual editor for both cards, light and dark themes, 22 languages, no external dependency

## Supported integrations

Any weight, temperature, humidity or counter sensor works. Hive scales are usually built on:

| Integration | What the cards show |
|---|---|
| [ESPHome](https://www.home-assistant.io/integrations/esphome/) (built in) | DIY hive scales (HX711 load cells), brood temperature probes (DS18B20), humidity (BME280) and entrance counters |
| [MQTT](https://www.home-assistant.io/integrations/mqtt/) (built in) | Hive scales and monitors that publish over MQTT |
| [ZHA](https://www.home-assistant.io/integrations/zha/) (built in) | Zigbee temperature and humidity sensors in the hive, also through Zigbee2MQTT |

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-beehive-card&category=plugin)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-beehive-card` — Type: **Dashboard**
3. Open **Beehive Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you: `/local/community/ha-beehive-card/ha-beehive-card.js`.

### Manual

1. Download `ha-beehive-card.js` and the `ha-beehive-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-beehive-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/ha-beehive-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Prerequisites

A weight sensor per hive (a hive scale), ideally with a `state_class` so that the recorder keeps its statistics (the 30-day curve and the 24 h change come from them). Temperature, humidity and an entrance counter are optional.

## Configuration

The single-hive options are in the visual editor. In YAML:

```yaml
# One hive
type: custom:beehive-card
weight: sensor.lavender_weight
temperature: sensor.lavender_temperature
humidity: sensor.lavender_humidity
activity: sensor.lavender_bee_activity
```

```yaml
# Several hives (at most three), the outside temperature in the subtitle
type: custom:beehive-card
hives:
  - name: Lavender
    weight: sensor.lavender_weight
    temperature: sensor.lavender_temperature
    humidity: sensor.lavender_humidity
    activity: sensor.lavender_bee_activity
    supers: 2
  - name: Orchard
    weight: sensor.orchard_weight
    temperature: sensor.orchard_temperature
    supers: 1
outside: sensor.outside_temperature
swarm_drop: 1.5
```

```yaml
# Every hive of an area, found by itself; on a phone dashboard
type: custom:beehive-mini-card
area: apiary
```

| Option | Type | Default | Description |
|---|---|---|---|
| `hives` | list | | YAML only: the hives (at most three), each `{ name, weight, temperature, humidity, activity, supers }` |
| `weight` | string | | Both: one hive's weight sensor (kg, g or lb), when `hives` is not set |
| `temperature` | string | | Both: one hive's brood temperature |
| `humidity` | string | | Both: one hive's humidity |
| `activity` | string | | Both: one hive's entrance counter (bees per hour) |
| `supers` | number | `2` | Both: the supers drawn on top of the brood box (0 to 4) |
| `area` | string | | Both: finds the hives in this area (one hive per device holding a weight sensor) |
| `outside` | string | | Both: the outside temperature, in the subtitle |
| `swarm_drop` | number | `1.5` | Both: the weight loss in 24 hours (kg) that raises the swarm alert |
| `brood_min` | number | `32` | Both: under this brood temperature (°C, also with a °F sensor), the brood is too cold |
| `title` | string | `Beehives` | Card title |
| `show_title` | boolean | `true` | Both: show the title |
| `show_subtitle` | boolean | `true` | Both: the number of hives and the outside temperature (one hive: its weight and change) |
| `navigation_path` | string | | Both: a tap on the header opens this dashboard path |
| `show_history` | boolean | `true` | The weight over 30 days |
| `show_activity` | boolean | `true` | The activity of the day |
| `illustration` | boolean | `true` | Both: the illustrated header (`false`: the classic header) |
| `illustration_theme` | string | `auto` | Both: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `animations` | boolean | `true` | Both: the bees fly around the hives. `false` stops everything that moves in this card, its transitions too |
| `zoom` | boolean | `true` | Mini card: the zoom button |
| `language` | string | Home Assistant's | Advanced: one of the [languages](#translations) |

## Screenshots

| Healthy (nectar flow) | Possible swarm | Brood too cold |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-healthy.png" alt="Healthy" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-swarm.png" alt="Possible swarm" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-cold.png" alt="Brood too cold" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-healthy-dark.png" alt="Healthy, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-swarm-dark.png" alt="Possible swarm, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-cold-dark.png" alt="Brood too cold, dark" width="400"> |

| One hive, three supers | Three hives | Sensors not answering |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-one.png" alt="One hive" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-three.png" alt="Three hives" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-offline.png" alt="Sensors not answering" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-one-dark.png" alt="One hive, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-three-dark.png" alt="Three hives, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-offline-dark.png" alt="Sensors not answering, dark" width="400"> |

| Narrow |
|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-narrow.png" alt="Narrow" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-narrow-dark.png" alt="Narrow, dark" width="300"> |

**Bees animation**: by day the bees fly around the hives while they are active (none at night; still with `animations: false`, or when the system asks for reduced motion).

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-bees.gif" alt="Bees animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-bees-dark.gif" alt="Bees animation, dark" width="400"> |

### Beehive mini

| Healthy | Possible swarm | Zoomed in |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-mini-healthy.png" alt="Mini, healthy" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-mini-swarm.png" alt="Mini, possible swarm" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-mini-zoom.png" alt="Mini, zoomed in" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-mini-healthy-dark.png" alt="Mini, healthy, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-mini-swarm-dark.png" alt="Mini, possible swarm, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-beehive-card/main/screenshots/beehive-mini-zoom-dark.png" alt="Mini, zoomed in, dark" width="400"> |

## How it works

- **Hives**: `hives`, else one hive from `weight` / `temperature` / `humidity` / `activity`, else the discovered ones: in `area`, one hive per device holding a weight sensor (kg, g, lb or the `weight` device class), with that device's temperature, humidity and activity sensors; without `area`, the devices whose weight sensor is named like a hive (*hive*, *ruche*, *Beute*, *colmena*…). Hidden and diagnostic entities are left out
- **Weight curve**: the recorder's daily means (`recorder/statistics_during_period`, period `day`) over 30 days
- **24 h change**: the weight now against the hourly mean nearest to 24 hours ago (period `hour`)
- **Activity**: the hourly means of the counter since midnight
- **Alerts**: *swarm* when the 24 h change is a loss of `swarm_drop` kg or more, *brood too cold* under `brood_min`, *unavailable* when none of a hive's sensors answers
- **Refresh**: the card redraws on each change of its sensors; the statistics are fetched again every hour and on a new day
- **Read only**: the card calls no action

## Development

```bash
npm install
npm run build        # stamps the version of package.json into dist/ha-beehive-card.js
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with a mock apiary into screenshots/ (and the GIFs, needs ffmpeg)
```

The source is split into ES modules under `src/shared/` (entry `src/shared/index.js`) and the card in `src/beehive-card.js`; `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves. The **Screenshots** workflow renders the captures on each pull request and commits them to its branch.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from.

### Releasing

1. Bump `version` in `package.json` and run `npm install` (so that `package-lock.json` follows)
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-beehive-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog sections as notes, and attaches `ha-beehive-card.js` and its translation files

## Translations

The cards follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-beehive-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
