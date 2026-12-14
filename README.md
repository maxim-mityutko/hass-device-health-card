# Device Health Card

A configurable Home Assistant dashboard (Lovelace) card for monitoring the health of heterogeneous devices in a compact, sortable table. Select devices individually or by registry-based rules, then choose which diagnostic sensors to display for each device. New matching devices appear automatically.

> **Built entirely with AI:** This project is fully built with AI. Its implementation, tests, and documentation were generated with AI under human direction, with feedback from real-world use. Automated tests are not a substitute for reviewing the code and validating it in your own Home Assistant installation.

![Device Health Card showing example diagnostic readings](images/device-health-card.png)

_Example rendered with simulated Home Assistant data._

## Features

- **Device discovery:** Select devices by friendly name, manufacturer, model, integration, area, label, registry ID, or wildcard patterns.
- **Flexible columns:** Display temperatures, signal strength, binary faults, firmware versions, or other entity readings in a single row per device.
- **Multiple readings:** Collect several sensors in one cell using horizontal, vertical, or expandable layouts.
- **Diagnostics:** Configurable numeric thresholds, progress bars, fault polarity, and required-sensor checks.
- **Search and filters:** Find devices quickly and show only warnings, critical findings, or unknown readings; configure the default filter independently of visible controls.
- **Visual editor:** Searchable device and entity pickers, registry dropdowns, matching previews, and collapsible configuration sections.
- **Navigation:** Click device names to open their device pages or click individual readings to open their entity information dialogs.
- **Lightweight:** Native Web Components, theme-aware styling, cached matching, incremental updates, and no external runtime dependencies or backend integration.

## Installation

### HACS

### Option 1: Direct link (My Home Assistant)

Click the badge below to open the repository directly in HACS on your Home Assistant instance:

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=maxim-mityutko&repository=hass-device-health-card&category=plugin)

### Option 2: Add Custom Repository manually in HACS

1. Open **HACS** in your Home Assistant instance.
2. Click the three-dots menu (**⋮**) in the top right corner and select **Custom repositories**.
3. Enter the repository URL:

   ```text
   https://github.com/maxim-mityutko/hass-device-health-card
   ```

4. Select **Dashboard** (or _Plugin_) as the category.
5. Click **Add**.
6. Search for **Device Health Card** in HACS, click on it, and select **Download**.
7. Refresh your browser (or press `Ctrl + F5`) when prompted.

### Manual installation

1. Download `device-health-card.js` from the repository's Releases page or use [`dist/device-health-card.js`](dist/device-health-card.js). Keep the accompanying [LICENSE](LICENSE) notice with redistributed copies.
2. Copy it to `/config/www/device-health-card.js` on your Home Assistant host. If `www` did not exist previously, a Home Assistant restart may be needed to expose it.
3. Navigate to **Settings → Dashboards → Resources** (enable Advanced Mode if necessary) and add a resource:

   - URL: `/local/device-health-card.js?v=1`
   - Resource type: **JavaScript module**

4. Refresh the browser. Edit your dashboard and choose **Add card → Device Health Card**.

For YAML-managed dashboard resources, register the equivalent resource under `lovelace.resources` in `configuration.yaml`:

```yaml
lovelace:
  resources:
    - url: /local/device-health-card.js?v=1
      type: module
```

When upgrading manually, replace the file and change the query string of the existing resource to bypass stale browser caches. Do not register another copy. To recover from a frontend problem, rename the JavaScript file via independent configuration access and reopen Home Assistant in a private browser window.

## Usage

### Visual configuration

The visual editor is organized into three collapsible sections:

| Section | Settings                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------- |
| General | Title, header/icon, device count, search, filters, default filter and sorting                                    |
| Devices | Include/exclude rules, existing device picker, registry dropdowns and device matching preview                    |
| Columns | Column name, display type, entity matching, multiple-reading layout, thresholds, required sensors and formatting |

Search the device picker using a friendly name, integration, area, model, or registry ID. Search the entity picker by entity name, ID, device, or integration. The editor offers exact entity IDs and reusable name/domain rules. Exact IDs identify only that entity. Incomplete configuration drafts are not applied; correct validation errors before saving.

### YAML configuration

The following example monitors diagnostic temperatures and overheating on Shelly devices and devices named `SLZB-*`:

```yaml
type: custom:device-health-card
title: Device Health
devices:
  include:
    - integration: shelly
    - name: "SLZB-*"
columns:
  - id: temperature
    name: Temperature
    type: number
    match_mode: multiple
    multi_layout: horizontal
    match:
      - entity: "sensor.*_device_temperature"
      - entity: "sensor.*_core_chip_temp"
      - entity: "sensor.*_zigbee_chip_temp"
    decimals: 1
    bar: {min: 0, max: 100}
  - name: Overheating
    entity: "binary_sensor.*_overheating"
    type: fault
sort: {by: temperature, direction: desc}
```

See the [complete configuration example](examples/configuration.yaml). Adapt patterns to your actual entities. Thresholds, when configured, must be appropriate for the device and reported unit; none are inferred from the manufacturer.

## Configuration reference

### General options

| Option            | Type    | Default         | Description                                                                     |
| ----------------- | ------- | --------------- | ------------------------------------------------------------------------------- |
| `type`            | string  | Required        | `custom:device-health-card`                                                     |
| `title`           | string  | `Device Health` | Card title                                                                      |
| `devices.include` | list    | Required        | Non-empty list of device selectors                                              |
| `devices.exclude` | list    | `[]`            | Device exclusion rules; override inclusion                                      |
| `columns`         | list    | Required        | Non-empty list of diagnostic columns                                            |
| `show_header`     | boolean | `true`          | Show title and icon                                                             |
| `show_summary`    | boolean | `true`          | Show total device count                                                         |
| `show_search`     | boolean | `true`          | Show search independently of filters                                            |
| `show_filters`    | boolean | `true`          | Show filter buttons independently of search                                     |
| `default_filter`  | string  | `all`           | `all` (None), `issues`, `critical`, `unknown`; applies even with hidden buttons |
| `sort.by`         | string  | `device`        | Device name or column ID                                                        |
| `sort.direction`  | string  | `asc`           | `asc` or `desc`                                                                 |

Legacy `show_controls` remains supported as the fallback for both search and filter visibility. Explicit options take precedence. Legacy `show_status` is ignored, and sorting by `status` falls back to `device`.

### Device selection

Use a device name pattern (string) or an object containing one or more selector fields:

| Field          | Matches                                           |
| -------------- | ------------------------------------------------- |
| `id`           | Device registry ID                                |
| `name`         | User-assigned name, falling back to registry name |
| `manufacturer` | Manufacturer                                      |
| `model`        | Model or model ID                                 |
| `integration`  | Integration domain or display name                |
| `area`         | Area name or ID                                   |
| `label`        | Label name or ID                                  |

Patterns are case-insensitive, whole-string wildcards: `*` matches any number of characters and `?` matches one. Regular expressions are not supported. Separate rules are ORed, different fields in a rule are ANDed, and multiple patterns for the same field are ORed. Exclusions override inclusion. Devices are deduplicated by registry ID, not name. Disabled devices and entities are skipped where the frontend registry exposes that information.

```yaml
devices:
  include:
    - integration: shelly
      area: [Office, Study]
    - name: "SLZB-*"
    - label: "Monitor Health"
  exclude:
    - name: "Test *"
```

The visual editor stores newly selected exact devices, areas, and labels using registry IDs. Name-based patterns remain supported, and the registry dropdowns offer a custom pattern option.

### Columns

| Option                | Type         | Default      | Description                                                                                       |
| --------------------- | ------------ | ------------ | ------------------------------------------------------------------------------------------------- |
| `name`                | string       | Required     | Column label                                                                                      |
| `id`                  | string       | `column_N`   | Stable sort identifier, generated automatically in the editor; `device` and `status` are reserved |
| `type`                | string       | `value`      | `value`, `number`, or `fault`                                                                     |
| `entity`              | pattern/list | —            | Inline entity ID matching shortcut                                                                |
| `match`               | list         | —            | Ordered list of entity selectors; cannot be combined with inline selectors                        |
| `match_mode`          | string       | `single`     | `single` or `multiple`                                                                            |
| `multi_layout`        | string       | `horizontal` | `horizontal`, `vertical`, or `expandable`                                                         |
| `required`            | boolean      | `false`      | Report Missing when no entity matches                                                             |
| `decimals`            | integer      | Unspecified  | Number columns only; 0–6                                                                          |
| `thresholds.warning`  | number       | —            | Inclusive warning threshold                                                                       |
| `thresholds.critical` | number       | —            | Inclusive critical threshold; greater than warning                                                |
| `bar.min` / `bar.max` | number       | —            | Number column progress bar bounds; min must be below max                                          |
| `alert_state`         | string       | `on`         | Fault state: `"on"` or `"off"`; quote YAML values                                                 |

Each column requires a matching selector. In a `match` rule, the available fields are `entity` (entity ID), `name` (registry or friendly name), `domain`, `device_class`, and `category`. As with device rules, different fields are ANDed and same-field alternatives are ORed. Inline `entity`, `domain`, `device_class` and `category` selectors are also supported. Use `match` for name-based selectors to avoid ambiguity with the column label.

Single mode uses the first rule matching at least one entity on each device. If that rule matches more than one, the cell reads **Ambiguous** rather than choosing an entity arbitrarily. Matching is scoped to the device registry association.

Display types:

- **Value:** Display a state using Home Assistant's formatter when available, without diagnostic threshold coloring.
- **Number:** Numeric sorting, optional decimal rounding, thresholds and progress bar. Limits are inclusive ascending thresholds in the sensor's reported unit; there is no unit conversion. Without thresholds, valid values are neutral. Bars are visual only.
- **Fault / OK:** `on` is critical and `off` is OK by default. Invert this with `alert_state: "off"`. Other states are Unknown.

### Multiple entities per column

`match_mode: multiple` collects every matching entity across all rules, deduplicating by entity ID. It works for all three display types. Each reading is evaluated independently with the column's settings.

| Layout       | Behavior                                                                   |
| ------------ | -------------------------------------------------------------------------- |
| `horizontal` | Side-by-side readings with labels (default)                                |
| `vertical`   | Stacked readings with labels                                               |
| `expandable` | Most severe reading by default, with a button revealing the other readings |

In expandable mode, priority is critical, warning, unknown, then normal/neutral. For equally severe numeric readings, the highest value is shown; otherwise the first match wins. Hidden readings still contribute to filters. A single reading retains its compact appearance, and duplicate labels are disambiguated by entity ID. The `required` option requires at least one match, not a match for every rule. All readings share the same column thresholds, formatting and fault polarity; per-entity overrides are not supported.

Numeric and fault cells sort by the highest valid reading (fault = 1, OK = 0); value cells sort by the first valid reading. Missing sort values appear last in either direction. Search includes all matched IDs and labels.

### Diagnostic filters

Filters are based on individual sensor findings rather than an inferred overall device health status.

| Sensor condition                                   | Issues | Critical | Unknown |
| -------------------------------------------------- | :----: | :------: | :-----: |
| Warning threshold reached, below critical          |  Yes   |    —     |    —    |
| Critical threshold reached                         |  Yes   |   Yes    |    —    |
| Active binary fault                                |  Yes   |   Yes    |    —    |
| Entity unavailable or state object absent          |  Yes   |    —     |   Yes   |
| Entity state unknown                               |  Yes   |    —     |   Yes   |
| Ambiguous matching in single mode                  |  Yes   |    —     |   Yes   |
| Invalid numeric value or binary state              |  Yes   |    —     |   Yes   |
| Required sensor missing                            |  Yes   |    —     |   Yes   |
| Optional sensor missing                            |   —    |    —     |    —    |
| Valid reading without thresholds or normal reading |   —    |    —     |    —    |

**All / None** displays every selected device. **Issues** includes all warnings, Critical and Unknown findings. **Critical** means confirmed active faults or critical numeric threshold violations. **Unknown** means a reading cannot be evaluated or an expected sensor is missing. A device is counted once in each applicable filter, and the counts are independent of search. Critical and Unknown may overlap. Optional absent readings are shown as a dash and do not contribute to any diagnostic filter.

Default filters are applied even when their buttons are hidden. Manual selections persist during state updates. Hiding filter buttons restores the configured default; hiding search clears any active search query. Clicking a column header sorts the table, and clicking it again reverses the order. The card scrolls horizontally when necessary.

## Compatibility and privacy

Device Health Card is a frontend-only card. It uses Home Assistant's frontend device/entity registries and state objects and makes a read-only request over the existing authenticated WebSocket connection for integration metadata. It does not call device-control services, store history, or send data to external services. It relies on Home Assistant replacing updated state and registry objects rather than mutating them in place. The minimum compatible HA version has not yet been established; live Home Assistant and HACS testing are still required.

## Contributing

The implementation is modular TypeScript, built into a single JavaScript file for Home Assistant. See [CONTRIBUTING.md](CONTRIBUTING.md) for development, testing and release instructions.

## Acknowledgements and license

The card layout and styling were inspired by the excellent [Battery Notes Card](https://github.com/vitals5/battery-notes-card) by vitals5.

Device Health Card is distributed under the [MIT license](LICENSE).
