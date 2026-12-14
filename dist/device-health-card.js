/* Device Health Card v0.6.1 — generated from TypeScript. Do not edit. */
'use strict';
"use strict";
(() => {
  // src/constants.ts
  var TAG = "device-health-card";
  var isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  var DEFAULT_COLUMNS = [
    { name: "Temperature", entity: "sensor.*_device_temperature", type: "number" },
    { name: "Overheating", entity: "binary_sensor.*_overheating", type: "fault" },
    { name: "Overpowering", entity: "binary_sensor.*_overpowering", type: "fault" },
    { name: "Overvoltage", entity: "binary_sensor.*_overvoltage", type: "fault" },
    { name: "Overcurrent", entity: "binary_sensor.*_overcurrent", type: "fault" }
  ];
  var filterOptions = [
    ["all", "None"],
    ["issues", "Issues"],
    ["critical", "Critical"],
    ["unknown", "Unknown"]
  ];
  var deviceKeys = [
    "id",
    "name",
    "manufacturer",
    "model",
    "area",
    "label",
    "integration"
  ];
  var entityKeys = ["entity", "name", "device_class", "domain", "category"];

  // src/core/matching.ts
  var globCache = /* @__PURE__ */ new Map();
  var globCacheLimit = 512;
  var glob = (value, pattern) => {
    if (typeof value !== "string") {
      return false;
    }
    let regex = globCache.get(pattern);
    if (!regex) {
      const source = pattern.replace(/[\\^$.*+?()[\]{}|]/g, (char) => {
        if (char === "*") {
          return ".*";
        }
        if (char === "?") {
          return ".";
        }
        return "\\" + char;
      });
      regex = new RegExp("^" + source + "$", "i");
      if (globCache.size >= globCacheLimit) {
        globCache.delete(globCache.keys().next().value);
      }
      globCache.set(pattern, regex);
    }
    return regex.test(value);
  };
  var matches = (values, patterns) => values.some((v) => (Array.isArray(patterns) ? patterns : [patterns]).some((p) => glob(v, p)));
  var patternOK = (x) => typeof x === "string" && x.length > 0 || Array.isArray(x) && x.length > 0 && x.every((p) => typeof p === "string" && p.length > 0);
  function resolve(entries, col, states) {
    const multiple = col.match_mode === "multiple", collected = /* @__PURE__ */ new Map();
    for (const rule of col.match) {
      const found = entries.filter((e) => {
        const a = states[e.entity_id]?.attributes ?? {};
        const fields = {
          entity: [e.entity_id],
          name: [e.name, e.original_name, a.friendly_name],
          domain: [e.entity_id.split(".")[0]],
          device_class: [a.device_class ?? e.device_class ?? e.original_device_class],
          category: [e.entity_category]
        };
        return Object.entries(rule).every(([k, v]) => matches(fields[k], v));
      });
      if (multiple) {
        for (const e of found) {
          if (!collected.has(e.entity_id)) {
            collected.set(e.entity_id, e);
          }
        }
        continue;
      }
      if (found.length === 1) {
        return { id: found[0].entity_id };
      }
      if (found.length > 1) {
        return { ambiguous: found.map((e) => e.entity_id) };
      }
    }
    return multiple ? { entries: [...collected.values()] } : {};
  }

  // src/config.ts
  function selector(raw, keys, shortcut, path) {
    const obj = typeof raw === "string" ? { [shortcut]: raw } : raw;
    if (!isObject(obj) || !Object.keys(obj).length || Object.keys(obj).some((k) => !keys.includes(k) || !patternOK(obj[k]))) {
      throw new Error(`${path}: expected a selector with ${keys.join(", ")}`);
    }
    return obj;
  }
  function displayOptions(config) {
    return {
      show_header: config.show_header !== false,
      show_summary: config.show_summary !== false,
      show_search: (config.show_search ?? config.show_controls) !== false,
      show_filters: (config.show_filters ?? config.show_controls) !== false
    };
  }
  function normalize(config) {
    if (!isObject(config)) {
      throw new Error("Expected card configuration");
    }
    const devices = config.devices;
    if (!isObject(devices) || !Array.isArray(devices.include) || !devices.include.length) {
      throw new Error("devices.include must contain at least one device selector");
    }
    if (devices.exclude !== void 0 && !Array.isArray(devices.exclude)) {
      throw new Error("devices.exclude must be a list");
    }
    if (!Array.isArray(config.columns) || !config.columns.length) {
      throw new Error("columns must contain at least one column");
    }
    const ids = /* @__PURE__ */ new Set(["device", "status"]);
    const columns = config.columns.map((c, i) => {
      const path = `columns[${i}]`;
      if (!isObject(c) || typeof c.name !== "string" || !c.name.trim()) {
        throw new Error(`${path}.name is required`);
      }
      const id = c.id ?? `column_${i}`;
      if (typeof id !== "string" || !id || ids.has(id)) {
        throw new Error(`${path}.id must be unique (device and status are reserved)`);
      }
      ids.add(id);
      const type = c.type ?? "value";
      if (!["value", "number", "fault"].includes(type)) {
        throw new Error(`${path}.type must be value, number or fault`);
      }
      const match_mode = c.match_mode ?? "single", multi_layout = c.multi_layout ?? "horizontal";
      if (!["single", "multiple"].includes(match_mode)) {
        throw new Error(`${path}.match_mode must be single or multiple`);
      }
      if (!["horizontal", "vertical", "expandable"].includes(multi_layout)) {
        throw new Error(`${path}.multi_layout must be horizontal, vertical or expandable`);
      }
      const direct = Object.fromEntries(
        entityKeys.filter((k) => k !== "name" && c[k] !== void 0).map((k) => [k, c[k]])
      );
      if (c.match !== void 0 && Object.keys(direct).length) {
        throw new Error(`${path}: use match or inline entity selectors, not both`);
      }
      const rules = c.match ?? [direct];
      if (!Array.isArray(rules) || !rules.length) {
        throw new Error(`${path}.match must be a non-empty list`);
      }
      const match = rules.map((r, j) => selector(r, entityKeys, "entity", `${path}.match[${j}]`));
      const thresholds = c.thresholds;
      if (thresholds !== void 0 && (type !== "number" || !isObject(thresholds) || !Number.isFinite(thresholds.warning) || !Number.isFinite(thresholds.critical) || thresholds.warning >= thresholds.critical)) {
        throw new Error(`${path}.thresholds requires number type and warning < critical`);
      }
      if (c.bar !== void 0 && (type !== "number" || !isObject(c.bar) || !Number.isFinite(c.bar.min) || !Number.isFinite(c.bar.max) || c.bar.min >= c.bar.max)) {
        throw new Error(`${path}.bar requires number type and min < max`);
      }
      if (c.decimals !== void 0 && (type !== "number" || !Number.isInteger(c.decimals) || c.decimals < 0 || c.decimals > 6)) {
        throw new Error(`${path}.decimals must be 0–6 for number columns`);
      }
      if (c.alert_state !== void 0 && (type !== "fault" || !["on", "off"].includes(c.alert_state))) {
        throw new Error(
          `${path}.alert_state must be on or off for fault columns (quote YAML values)`
        );
      }
      return {
        ...c,
        id,
        name: c.name,
        type,
        match,
        match_mode,
        multi_layout,
        required: c.required === true,
        alert_state: c.alert_state ?? "on"
      };
    });
    const inputSort = config.sort;
    const sort = inputSort?.by === "status" ? { ...inputSort, by: "device" } : inputSort ?? { by: "device", direction: "asc" };
    if (!isObject(sort) || !ids.has(sort.by) || !["asc", "desc"].includes(sort.direction ?? "asc")) {
      throw new Error("sort: use a column id or device, and asc/desc");
    }
    const default_filter = config.default_filter ?? "all";
    if (!filterOptions.some(([id]) => id === default_filter)) {
      throw new Error("default_filter must be all, issues, critical or unknown");
    }
    return {
      ...config,
      ...displayOptions(config),
      default_filter,
      title: config.title ?? "Device Health",
      columns,
      sort: { by: sort.by, direction: sort.direction ?? "asc" },
      devices: {
        include: devices.include.map(
          (r, i) => selector(r, deviceKeys, "name", `devices.include[${i}]`)
        ),
        exclude: (devices.exclude ?? []).map(
          (r, i) => selector(r, deviceKeys, "name", `devices.exclude[${i}]`)
        )
      }
    };
  }

  // src/services/integration-metadata.ts
  var integrationCache = /* @__PURE__ */ new WeakMap();
  var registrySignatures = /* @__PURE__ */ new WeakMap();
  var metadataTimeout = 5e3;
  var metadataRetryDelay = 5e3;
  function configEntryIds(device) {
    return [
      ...new Set(
        [
          ...device.config_entries ?? [],
          device.config_entry_id,
          device.primary_config_entry
        ].filter((id) => Boolean(id))
      )
    ];
  }
  function registrySignature(devices) {
    if (!registrySignatures.has(devices)) {
      registrySignatures.set(
        devices,
        JSON.stringify([...new Set(Object.values(devices).flatMap(configEntryIds))].sort())
      );
    }
    return registrySignatures.get(devices);
  }
  function integrationMetadata(hass) {
    if (!hass?.devices || typeof hass.callWS !== "function") {
      return null;
    }
    const key = hass.connection || hass.devices, signature = registrySignature(hass.devices);
    let cached = integrationCache.get(key);
    if (!cached || cached.signature !== signature || cached.result?.failed && Date.now() >= cached.retryAfter) {
      const pending = {
        signature,
        result: null,
        promise: null,
        retryAfter: Infinity
      };
      cached = pending;
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Integration metadata request timed out")),
          metadataTimeout
        );
      });
      cached.promise = Promise.race([
        Promise.resolve().then(() => hass.callWS({ type: "config_entries/get" })),
        timeout
      ]).then((entries) => ({
        entries: new Map(entries.map((e) => [e.entry_id, e])),
        failed: false
      })).catch(() => ({ entries: /* @__PURE__ */ new Map(), failed: true })).then((result) => {
        clearTimeout(timer);
        pending.result = result;
        pending.retryAfter = Date.now() + metadataRetryDelay;
        return result;
      });
      integrationCache.set(key, cached);
    }
    return cached;
  }
  function usableMetadata(owner, request) {
    if (request?.result && !request.result.failed) {
      owner._confirmedMetadata = { signature: request.signature, result: request.result };
      return request.result;
    }
    if (request && owner._confirmedMetadata?.signature === request.signature) {
      return owner._confirmedMetadata.result;
    }
    return request?.result;
  }
  function integrationName(hass, domain) {
    const label = hass.localize?.(`component.${domain}.title`);
    return label && label !== `component.${domain}.title` ? label : {
      shelly: "Shelly",
      tplink_omada: "TP-Link Omada",
      mqtt: "MQTT",
      esphome: "ESPHome"
    }[domain] || domain;
  }
  function deviceIntegrations(hass, device, entries, metadata) {
    const ids = configEntryIds(device);
    const domains = /* @__PURE__ */ new Set();
    for (const id of ids) {
      const entry = metadata?.entries.get(id);
      if (entry?.domain) {
        domains.add(entry.domain);
      }
    }
    for (const entry of entries) {
      if (entry.platform) {
        domains.add(entry.platform);
      }
    }
    return [...domains].sort().map((domain) => ({ domain, name: integrationName(hass, domain) }));
  }

  // src/services/device-registry.ts
  function deviceInfo(hass, config, metadata) {
    const byDevice = /* @__PURE__ */ new Map(), allByDevice = /* @__PURE__ */ new Map();
    for (const [id, entry] of Object.entries(hass.entities)) {
      if (!entry.device_id) {
        continue;
      }
      if (!allByDevice.has(entry.device_id)) {
        allByDevice.set(entry.device_id, []);
      }
      allByDevice.get(entry.device_id).push(entry);
      if (entry.disabled_by) {
        continue;
      }
      if (!byDevice.has(entry.device_id)) {
        byDevice.set(entry.device_id, []);
      }
      byDevice.get(entry.device_id).push({ ...entry, entity_id: id });
    }
    const rows = [];
    for (const [id, device] of Object.entries(hass.devices)) {
      if (device.disabled_by) {
        continue;
      }
      const name = device.name_by_user || device.name || id;
      const area = hass.areas?.[device.area_id ?? ""]?.name || "";
      const labels = (device.labels ?? []).flatMap((l) => [l, hass.labels?.[l]?.name]);
      const integrations = deviceIntegrations(hass, device, allByDevice.get(id) ?? [], metadata);
      const fields = {
        integration: integrations.flatMap((i) => [i.domain, i.name]),
        id: [id],
        name: [name],
        manufacturer: [device.manufacturer],
        model: [device.model, device.model_id],
        area: [area || null, device.area_id],
        label: labels
      };
      const test = (rule) => Object.entries(rule).every(([k, v]) => matches(fields[k], v));
      if (!config.devices.include.some(test) || config.devices.exclude.some(test)) {
        continue;
      }
      rows.push({
        id,
        name,
        area,
        manufacturer: device.manufacturer,
        model: device.model,
        integrations,
        entries: byDevice.get(id) ?? []
      });
    }
    return rows;
  }

  // src/core/diagnostics.ts
  var unavailable = /* @__PURE__ */ new Set(["unavailable", "unknown"]);
  function evaluate(match, col, hass) {
    if (match.ambiguous) {
      return {
        status: "unknown",
        text: "Ambiguous",
        title: `Multiple matches: ${match.ambiguous.join(", ")}`,
        sort: null
      };
    }
    if (!match.id) {
      return {
        status: col.required ? "unknown" : "missing",
        text: col.required ? "Missing" : "—",
        title: col.required ? "Required entity not found" : "No matching entity",
        sort: null
      };
    }
    const id = match.id, s = hass.states[id];
    if (!s || unavailable.has(s.state)) {
      return {
        id,
        status: "unknown",
        text: s?.state === "unknown" ? "Unknown" : "Unavailable",
        title: id,
        sort: null
      };
    }
    if (col.type === "fault") {
      if (!["on", "off"].includes(s.state)) {
        return {
          id,
          status: "unknown",
          text: "Invalid state",
          title: `${id}: ${s.state}`,
          sort: null
        };
      }
      const alert = s.state === col.alert_state;
      return {
        id,
        status: alert ? "critical" : "ok",
        text: alert ? "Fault" : "OK",
        title: `${id}: ${s.state}`,
        sort: alert ? 1 : 0
      };
    }
    if (col.type === "number") {
      const n = typeof s.state === "string" && s.state.trim() !== "" ? Number(s.state) : NaN;
      if (!Number.isFinite(n)) {
        return {
          id,
          status: "unknown",
          text: "Invalid value",
          title: `${id}: ${s.state}`,
          sort: null
        };
      }
      const t = col.thresholds;
      const status = !t ? "neutral" : n >= t.critical ? "critical" : n >= t.warning ? "warning" : "ok";
      const value = col.decimals === void 0 ? String(n) : n.toFixed(col.decimals);
      const text = `${value}${s.attributes?.unit_of_measurement ? " " + s.attributes.unit_of_measurement : ""}`;
      const bar = col.bar ? Math.min(100, Math.max(0, 100 * (n - col.bar.min) / (col.bar.max - col.bar.min))) : void 0;
      return { id, status, text, title: id, sort: n, bar };
    }
    return {
      id,
      status: "neutral",
      text: hass.formatEntityState?.(s) ?? `${s.state}${s.attributes?.unit_of_measurement ? " " + s.attributes.unit_of_measurement : ""}`,
      title: id,
      sort: s.state
    };
  }
  var severity = { critical: 4, warning: 3, unknown: 2, ok: 1, neutral: 1, missing: 0 };
  function evaluateCell(entries, col, hass, match = resolve(entries, col, hass.states)) {
    if (!match.entries?.length) {
      const value = evaluate(match, col, hass);
      return { values: [value], sort: value.sort };
    }
    const values = match.entries.map((e) => ({
      ...evaluate({ id: e.entity_id }, col, hass),
      label: e.name || e.original_name || hass.states[e.entity_id]?.attributes?.friendly_name || e.entity_id
    }));
    const counts = /* @__PURE__ */ new Map();
    for (const v of values) {
      counts.set(v.label, (counts.get(v.label) || 0) + 1);
    }
    for (const v of values) {
      if (counts.get(v.label) > 1) {
        v.label = v.id;
      }
    }
    const valid = values.map((v) => v.sort).filter((v) => v != null);
    const sort = valid.length ? col.type === "value" ? valid[0] : valid.reduce((a, b) => Math.max(a, b)) : null;
    return { values, sort };
  }
  function primaryValue(values, col) {
    return values.reduce(
      (a, b) => severity[b.status] > severity[a.status] || severity[b.status] === severity[a.status] && col.type === "number" && b.sort != null && (a.sort == null || b.sort > a.sort) ? b : a
    );
  }

  // src/core/update-plan.ts
  function makePlan(device, columns, states) {
    const dynamic = columns.map(
      (c) => c.match.some((r) => r.name !== void 0 || r.device_class !== void 0)
    );
    const { entries, ...info } = device;
    return {
      device,
      info,
      dynamic,
      attrs: dynamic.some(Boolean) ? selectorAttributes(entries, states) : null,
      cells: columns.map((c) => makeCellPlan(entries, c, states)),
      row: null
    };
  }
  function selectorAttributes(entries, states) {
    return entries.flatMap((e) => {
      const a = states[e.entity_id]?.attributes;
      return [a?.friendly_name, a?.device_class];
    });
  }
  function sameRefs(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  function selectorAttributesChanged(entries, states, previous) {
    for (let i = 0; i < entries.length; i++) {
      const a = states[entries[i].entity_id]?.attributes;
      if (a?.friendly_name !== previous[2 * i] || a?.device_class !== previous[2 * i + 1]) {
        return true;
      }
    }
    return false;
  }
  function makeCellPlan(entries, col, states) {
    const match = resolve(entries, col, states);
    const ids = match.entries?.map((e) => e.entity_id) ?? (match.id ? [match.id] : []);
    return { match, ids, refs: null, value: null };
  }
  function updatePlan(plan, columns, hass, formatChanged) {
    const states = hass.states;
    let rematch = false;
    if (plan.attrs) {
      rematch = selectorAttributesChanged(plan.device.entries, states, plan.attrs);
      if (rematch) {
        plan.attrs = selectorAttributes(plan.device.entries, states);
      }
    }
    let changed = !plan.row;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      let cell = plan.cells[i];
      if (rematch && plan.dynamic[i]) {
        const previous = cell.value;
        cell = plan.cells[i] = makeCellPlan(plan.device.entries, col, states);
        cell.value = previous;
      }
      if (cell.refs && !(formatChanged && col.type === "value") && cell.ids.every((id, j) => states[id] === cell.refs[j])) {
        continue;
      }
      cell.refs = cell.ids.map((id) => states[id]);
      const value = evaluateCell(plan.device.entries, col, hass, cell.match);
      if (!cell.value || JSON.stringify(cell.value) !== JSON.stringify(value)) {
        cell.value = value;
        changed = true;
      }
    }
    if (changed) {
      plan.row = { ...plan.info, cells: plan.cells.map((c) => c.value) };
    }
    return changed;
  }

  // src/rendering/dom.ts
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    if (text !== void 0) {
      node.textContent = text;
    }
    return node;
  }
  function icon(name) {
    const i = el("ha-icon");
    i.setAttribute("icon", name);
    i.setAttribute("aria-hidden", "true");
    return i;
  }
  var ICONS = {
    ok: "mdi:check-circle-outline",
    critical: "mdi:alert-circle",
    warning: "mdi:alert-outline",
    unknown: "mdi:help-circle-outline",
    neutral: "mdi:minus-circle-outline"
  };

  // src/rendering/cells.ts
  function renderReading(host, parent, r, col, c, showLabel = false) {
    if (showLabel && c.label) {
      const label = el("div", "reading-label", c.label);
      label.title = c.label;
      parent.append(label);
    }
    const value = el(c.id ? "button" : "span", `value ${c.status}`);
    value.title = c.title;
    if (c.id) {
      value.type = "button";
      value.setAttribute(
        "aria-label",
        `${r.name}, ${col.name}${showLabel && c.label ? " (" + c.label + ")" : ""}: ${c.text}`
      );
      value.addEventListener(
        "click",
        () => host.dispatchEvent(
          new CustomEvent("hass-more-info", {
            detail: { entityId: c.id },
            bubbles: true,
            composed: true
          })
        )
      );
    }
    if (col.type === "fault" && ICONS[c.status]) {
      value.append(icon(ICONS[c.status]));
    }
    value.append(el("span", "", c.text));
    parent.append(value);
    if (c.bar !== void 0) {
      const bar = el("div", "bar");
      bar.setAttribute("aria-hidden", "true");
      const fill = el("div", `bar-fill ${c.status}`);
      fill.style.width = `${c.bar}%`;
      bar.append(fill);
      parent.append(bar);
    }
  }
  function renderCell(host, expandedCells, td, r, col, cell) {
    const values = cell.values;
    if (values.length === 1) {
      renderReading(host, td, r, col, values[0]);
      return;
    }
    const reading = (parent, v) => {
      const box = el("div", "reading");
      renderReading(host, box, r, col, v, true);
      parent.append(box);
    };
    if (col.multi_layout === "horizontal" || col.multi_layout === "vertical") {
      const group = el(
        "div",
        `multi-values${col.multi_layout === "vertical" ? " vertical" : ""}`
      );
      values.forEach((v) => reading(group, v));
      td.append(group);
      return;
    }
    const key = JSON.stringify([r.id, col.id]);
    const main = el("div", "expandable-main");
    const primary = primaryValue(values, col);
    reading(main, primary);
    const toggle = el("button", "expand-toggle");
    toggle.type = "button";
    const details = el("div", "expanded-readings");
    values.filter((v) => v !== primary).forEach((v) => reading(details, v));
    const sync = () => {
      const open = expandedCells.has(key);
      details.hidden = !open;
      details.style.display = open ? "" : "none";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute(
        "aria-label",
        `${open ? "Hide" : "Show"} ${values.length - 1} additional ${col.name} readings for ${r.name}`
      );
      toggle.replaceChildren(
        el("span", "", `+${values.length - 1}`),
        icon(open ? "mdi:chevron-up" : "mdi:chevron-down")
      );
    };
    toggle.addEventListener("click", () => {
      if (expandedCells.has(key)) {
        expandedCells.delete(key);
      } else {
        expandedCells.add(key);
      }
      sync();
    });
    sync();
    main.append(toggle);
    td.append(main, details);
  }

  // src/core/filtering.ts
  var predicates = {
    all: () => true,
    issues: (r) => r.cells.some(
      (c) => c.values.some((v) => ["critical", "warning", "unknown"].includes(v.status))
    ),
    critical: (r) => r.cells.some((c) => c.values.some((v) => v.status === "critical")),
    unknown: (r) => r.cells.some((c) => c.values.some((v) => v.status === "unknown"))
  };
  function matchesSearch(r, query) {
    return !query || [
      r.name,
      r.area,
      r.manufacturer,
      r.model,
      ...r.integrations.flatMap((i) => [i.domain, i.name]),
      ...r.cells.flatMap((c) => c.values.flatMap((v) => [v.id, v.label]))
    ].filter(Boolean).join(" ").toLowerCase().includes(query);
  }

  // src/core/sorting.ts
  function sortRows(rows, columns, sort) {
    const selected = sort.by;
    const index = columns.findIndex((c) => c.id === selected);
    const key = (r) => selected === "device" ? r.name : r.cells[index]?.sort;
    const collator = new Intl.Collator(void 0, { numeric: true, sensitivity: "base" });
    rows.sort((a, b) => {
      const x = key(a), y = key(b);
      if (x == null || y == null) {
        return x == null && y == null ? a.name.localeCompare(b.name) : x == null ? 1 : -1;
      }
      const cmp = typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
      return cmp * (sort.direction === "desc" ? -1 : 1) || a.name.localeCompare(b.name);
    });
  }

  // src/rendering/styles.ts
  var CSS = `
  :host { display:block; min-width:0; container-type:inline-size; --dh-ok:var(--success-color,#4caf50); --dh-warning:var(--warning-color,#ff9800); --dh-critical:var(--error-color,#f44336); --dh-unknown:var(--secondary-text-color,#999); }
  ha-card { padding:16px; overflow:hidden; color:var(--primary-text-color); box-sizing:border-box; font-family:inherit; }
  .header,.controls,.summary,.filters { display:flex; align-items:center; flex-wrap:wrap; }
  .header { justify-content:space-between; gap:8px; margin-bottom:14px; }
  .heading { display:flex; align-items:center; gap:10px; font-size:1.25rem; font-weight:600; }
  .heading ha-icon { color:var(--primary-color); --mdc-icon-size:26px; flex-shrink:0; }
  .summary { gap:6px; font-size:.8rem; margin-left:auto; }
  .header[hidden],.heading[hidden],.summary[hidden],.controls[hidden],.search[hidden],.filters[hidden] { display:none; }
  .pill { font-weight:500; padding:3px 8px; border-radius:12px; background:var(--divider-color,rgba(127,127,127,.15)); color:var(--secondary-text-color); }
  .controls { gap:10px; justify-content:space-between; margin-bottom:12px; }
  .search { position:relative; flex:1 1 200px; min-width:160px; }
  .search ha-icon { position:absolute; left:8px; top:50%; transform:translateY(-50%); --mdc-icon-size:18px; color:var(--secondary-text-color); pointer-events:none; }
  .search input { width:100%; min-width:0; box-sizing:border-box; padding:8px 32px; border:1px solid var(--divider-color,rgba(127,127,127,.25)); border-radius:8px; background:var(--card-background-color,transparent); color:var(--primary-text-color); font-family:inherit; font-size:.875rem; outline:none; }
  .search input:focus { border-color:var(--primary-color); box-shadow:0 0 0 1px var(--primary-color); }
  button { font:inherit; cursor:pointer; color:inherit; }
  button:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; }
  .filters { gap:6px; }
  .filter { border:1px solid var(--divider-color,rgba(127,127,127,.25)); background:var(--card-background-color,transparent); color:var(--secondary-text-color); border-radius:16px; font-size:.775rem; font-weight:500; padding:4px 10px; }
  .filter:hover { background:var(--secondary-background-color,rgba(127,127,127,.1)); color:var(--primary-text-color); }
  .filter[aria-pressed=true] { background:var(--primary-color); border-color:var(--primary-color); color:var(--text-primary-color,#fff); }
  .scroll { overflow-x:auto; -webkit-overflow-scrolling:touch; border:1px solid var(--divider-color,rgba(127,127,127,.15)); border-radius:8px; }
  table { border-collapse:collapse; width:100%; min-width:100%; font-size:.875rem; text-align:left; color:var(--primary-text-color); }
  th { background:var(--table-header-background-color,var(--secondary-background-color,rgba(127,127,127,.08))); color:var(--secondary-text-color); font-weight:600; user-select:none; }
  th,td { padding:6px 8px; font-size:.8rem; white-space:nowrap; border-bottom:1px solid var(--divider-color,rgba(127,127,127,.15)); vertical-align:middle; }
  th:first-child,td:first-child { min-width:140px; }
  tr:last-child td { border-bottom:0; }
  th button { background:none; border:0; padding:0; font-weight:inherit; text-align:left; display:inline-flex; align-items:center; gap:4px; }
  th button:hover { color:var(--primary-text-color); }
  th button ha-icon { --mdc-icon-size:16px; color:var(--primary-color); }
  tbody tr:hover { background:var(--table-row-hover-color,rgba(127,127,127,.06)); }
  .device-cell { display:flex; flex-direction:column; gap:2px; max-width:260px; }
  .device { font-size:.875rem; font-weight:500; line-height:1.3; white-space:normal; overflow-wrap:anywhere; }
  a.device { color:var(--primary-text-color); text-decoration:none; text-decoration-color:var(--secondary-text-color); text-underline-offset:2px; align-self:flex-start; max-width:100%; }
  a.device:hover { color:var(--primary-color); text-decoration-line:underline; text-decoration-color:currentColor; }
  a.device:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; border-radius:2px; }
  .area { display:flex; align-items:center; gap:3px; min-width:0; font-size:.75rem; color:var(--secondary-text-color); }
  .area ha-icon { --mdc-icon-size:12px; flex-shrink:0; }
  .area span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .value { display:inline-flex; align-items:center; gap:4px; font-variant-numeric:tabular-nums; }
  button.value { background:transparent; padding:0; border:0; text-align:left; }
  button.value:hover { text-decoration:underline; }
  .value ha-icon { --mdc-icon-size:16px; }
  .ok { color:var(--dh-ok); } .warning { color:var(--dh-warning); } .critical { color:var(--dh-critical); }
  .unknown,.missing { color:var(--dh-unknown); } .missing { opacity:.65; }
  .bar { width:100%; min-width:45px; max-width:80px; height:4px; background:var(--divider-color,rgba(127,127,127,.2)); border-radius:3px; margin-top:2px; overflow:hidden; }
  .bar-fill { height:100%; background:currentColor; border-radius:3px; } .bar-fill.neutral { background:var(--primary-color); }
  .multi-values { display:flex; align-items:flex-start; gap:10px; }
  .reading { min-width:0; }
  .reading-label { font-size:.72rem; color:var(--secondary-text-color); line-height:1.3; max-width:110px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-bottom:2px; }
  .multi-values:not(.vertical) .reading+.reading { border-inline-start:1px solid var(--divider-color,rgba(127,127,127,.15)); padding-inline-start:10px; }
  .multi-values.vertical { flex-direction:column; gap:5px; align-items:stretch; }
  .multi-values.vertical .reading+.reading { border-top:1px solid var(--divider-color,rgba(127,127,127,.15)); padding-top:5px; }
  .expandable-main { display:flex; align-items:center; gap:6px; }
  .expand-toggle { display:inline-flex; align-items:center; gap:2px; font-size:.75rem; border:1px solid var(--divider-color,rgba(127,127,127,.25)); border-radius:8px; padding:2px 5px; background:var(--card-background-color,transparent); color:var(--secondary-text-color); }
  .expand-toggle ha-icon { --mdc-icon-size:12px; }
  .expand-toggle:hover { color:var(--primary-text-color); }
  .expanded-readings { display:grid; gap:5px; margin-top:5px; padding-top:5px; border-top:1px solid var(--divider-color,rgba(127,127,127,.15)); }
  .expanded-readings .reading-label { max-width:180px; }
  .metadata-notice { color:var(--secondary-text-color); font-size:.75rem; margin-bottom:8px; }
  .metadata-notice[hidden] { display:none; }
  .empty { color:var(--secondary-text-color); padding:12px; text-align:center; }
  @container (max-width:500px) { ha-card { padding:12px; } .filter { min-height:28px; } .controls { gap:8px; } }
`;

  // src/device-health-card.ts
  var DeviceHealthCard = class extends HTMLElement {
    constructor() {
      super();
      this._needsIntegration = false;
      this._registry = null;
      this._rows = [];
      this._devices = [];
      this._plans = [];
      this.attachShadow({ mode: "open" });
      this._query = "";
      this._filter = "all";
      this._expandedCells = /* @__PURE__ */ new Set();
      this._renderedRows = /* @__PURE__ */ new Map();
      this._headerKey = null;
      const style = el("style");
      style.textContent = CSS;
      this._card = el("ha-card");
      this.shadowRoot.append(style, this._card);
      this._header = el("div", "header");
      const heading = this._heading = el("div", "heading");
      this._title = el("span");
      heading.append(icon("mdi:heart-pulse"), this._title);
      this._summary = el("div", "summary");
      this._summary.setAttribute("aria-label", "Device count");
      this._header.append(heading, this._summary);
      this._controls = el("div", "controls");
      const search = this._search = el("label", "search");
      this._input = el("input");
      this._input.type = "search";
      this._input.placeholder = "Search devices, areas…";
      this._input.setAttribute("aria-label", "Search devices");
      this._input.addEventListener("input", () => {
        this._query = this._input.value.toLowerCase();
        this._renderTable();
      });
      search.append(icon("mdi:magnify"), this._input);
      this._filters = el("div", "filters");
      this._filterButtons = /* @__PURE__ */ new Map();
      for (const [id, label] of [
        ["all", "All"],
        ["issues", "Issues"],
        ["critical", "Critical"],
        ["unknown", "Unknown"]
      ]) {
        const b = el("button", "filter", label);
        b.type = "button";
        b.title = {
          all: "All selected devices",
          issues: "At least one warning, critical or unknown sensor finding",
          critical: "At least one critical threshold or active fault",
          unknown: "At least one unavailable, unknown, ambiguous, invalid or required missing sensor"
        }[id];
        b.addEventListener("click", () => {
          this._filter = id;
          this._renderTable();
        });
        this._filterButtons.set(id, b);
        this._filters.append(b);
      }
      this._controls.append(search, this._filters);
      this._scroll = el("div", "scroll");
      this._table = el("table");
      this._table.setAttribute("aria-label", "Device health");
      this._thead = el("thead");
      this._tbody = el("tbody");
      this._table.append(this._thead, this._tbody);
      this._scroll.append(this._table);
      this._message = el("div", "empty");
      this._metadataNotice = el("div", "metadata-notice");
      this._metadataNotice.hidden = true;
      this._metadataNotice.setAttribute("role", "status");
      this._card.append(
        this._header,
        this._controls,
        this._metadataNotice,
        this._scroll,
        this._message
      );
    }
    static getConfigElement() {
      return document.createElement("device-health-card-editor");
    }
    static getStubConfig() {
      return {
        title: "Device Health",
        devices: { include: [{ manufacturer: "Shelly" }] },
        columns: DEFAULT_COLUMNS.map((c) => ({ ...c }))
      };
    }
    setConfig(config) {
      const previous = this._config;
      this._config = normalize(config);
      this._expandedCells.clear();
      if (!previous || previous.default_filter !== this._config.default_filter || !this._config.show_filters || !previous.show_filters) {
        this._filter = this._config.default_filter;
      }
      if (!this._config.show_search) {
        this._query = "";
        this._input.value = "";
      }
      this._needsIntegration = [
        ...this._config.devices.include,
        ...this._config.devices.exclude
      ].some((r) => r.integration !== void 0);
      this._sort = { ...this._config.sort };
      this._registry = null;
      this._rows = [];
      this._renderedRows.clear();
      this._tbody.replaceChildren();
      this._headerKey = null;
      this._update();
    }
    set hass(hass) {
      this._hass = hass;
      this._update();
    }
    _loadIntegrations(h) {
      const request = integrationMetadata(h);
      if (request !== this._integrationRequest) {
        this._integrationRequest = request;
        if (request && !request.result) {
          request.promise.then(() => {
            if (this._integrationRequest === request) {
              this._registry = null;
              this._update();
            }
          }).catch((error) => {
            console.error(
              "Device Health Card: Failed to update integration metadata",
              error
            );
          });
        }
      }
      return usableMetadata(this, request);
    }
    getCardSize() {
      return Math.max(3, Math.ceil(((this._rows?.length ?? 0) * 50 + 120) / 50));
    }
    getGridOptions() {
      return { columns: 12, min_columns: 6, rows: "auto" };
    }
    _update() {
      if (!this._config) {
        return;
      }
      const { title, show_header, show_summary, show_search, show_filters } = this._config;
      if (this._visibilityConfig !== this._config) {
        this._visibilityConfig = this._config;
        this._title.textContent = title;
        this._heading.hidden = !show_header;
        this._summary.hidden = !show_summary;
        this._header.hidden = !show_header && !show_summary;
        this._search.hidden = !show_search;
        this._filters.hidden = !show_filters;
        this._controls.hidden = !show_search && !show_filters;
      }
      const h = this._hass;
      if (!h?.devices || !h?.entities || !h?.states) {
        this._metadataNotice.hidden = true;
        this._registry = null;
        this._scroll.hidden = true;
        this._message.hidden = false;
        this._message.textContent = "Waiting for Home Assistant device and entity registries…";
        return;
      }
      const metadata = this._loadIntegrations(h);
      const needsIntegration = this._needsIntegration;
      if (needsIntegration && this._integrationRequest && !metadata) {
        this._metadataNotice.hidden = true;
        this._registry = null;
        this._scroll.hidden = true;
        this._message.hidden = false;
        this._message.textContent = "Loading integration metadata…";
        return;
      }
      if (needsIntegration && metadata?.failed) {
        this._metadataNotice.hidden = true;
        this._registry = null;
        this._scroll.hidden = true;
        this._message.hidden = false;
        this._message.textContent = "Integration metadata unavailable. Check Home Assistant permissions or reload the dashboard.";
        return;
      }
      const notice = needsIntegration && metadata && !metadata.failed && this._integrationRequest?.result !== metadata;
      if (this._metadataNotice.hidden === Boolean(notice)) {
        this._metadataNotice.hidden = !notice;
      }
      if (notice) {
        const message = this._integrationRequest?.result?.failed ? "Integration refresh failed; using cached integration metadata." : "Refreshing integration metadata; using cached integration metadata.";
        if (this._metadataNotice.textContent !== message) {
          this._metadataNotice.textContent = message;
        }
      }
      const registry = [
        h.devices,
        h.entities,
        h.areas,
        h.labels,
        metadata,
        h.language,
        h.locale,
        h.localize
      ];
      const rebuild = !this._registry || !sameRefs(registry, this._registry);
      if (rebuild) {
        this._devices = deviceInfo(h, this._config, metadata);
        this._registry = registry;
        this._plans = this._devices.map((d) => makePlan(d, this._config.columns, h.states));
      }
      const format = [h.formatEntityState, h.language, h.locale, h.config?.unit_system];
      const formatChanged = !this._format || !sameRefs(format, this._format);
      this._format = format;
      let changed = rebuild;
      for (const plan of this._plans) {
        if (updatePlan(plan, this._config.columns, h, formatChanged)) {
          changed = true;
        }
      }
      if (!changed) {
        return;
      }
      this._rows = this._plans.map((p) => p.row);
      this._renderTable();
    }
    _renderTable() {
      if (!this._config || !this._registry) {
        return;
      }
      const rows = this._rows ?? [];
      const summary = `Total: ${rows.length}`;
      if (this._summary.textContent !== summary) {
        this._summary.replaceChildren(el("span", "pill neutral", summary));
      }
      for (const [key, b] of this._filterButtons) {
        const pressed = String(key === this._filter), text = `${key[0].toUpperCase() + key.slice(1)} (${rows.filter(predicates[key]).length})`;
        if (b.getAttribute("aria-pressed") !== pressed) {
          b.setAttribute("aria-pressed", pressed);
        }
        if (b.textContent !== text) {
          b.textContent = text;
        }
      }
      const filtered = rows.filter(
        (r) => predicates[this._filter](r) && matchesSearch(r, this._query)
      );
      const columns = this._config.columns;
      const headers = [{ id: "device", name: "Device" }, ...columns];
      const selected = this._sort.by;
      sortRows(filtered, columns, this._sort);
      const headerKey = JSON.stringify(this._sort);
      if (this._headerKey !== headerKey) {
        const hr = el("tr");
        headers.forEach((c) => {
          const th = el("th");
          th.scope = "col";
          const active = selected === c.id;
          th.setAttribute(
            "aria-sort",
            active ? this._sort.direction === "asc" ? "ascending" : "descending" : "none"
          );
          const b = el("button", "", c.name);
          b.type = "button";
          if (active) {
            b.setAttribute(
              "aria-label",
              c.name + (this._sort.direction === "asc" ? " ↑" : " ↓")
            );
            b.append(
              icon(this._sort.direction === "asc" ? "mdi:arrow-up" : "mdi:arrow-down")
            );
          }
          b.addEventListener("click", () => {
            this._sort = {
              by: c.id,
              direction: active && this._sort.direction === "asc" ? "desc" : "asc"
            };
            this._renderTable();
            this._thead.querySelectorAll("button")[headers.indexOf(c)]?.focus();
          });
          th.append(b);
          hr.append(th);
        });
        this._thead.replaceChildren(hr);
        this._headerKey = headerKey;
      }
      const visible = new Set(filtered.map((r) => r.id));
      for (const [id, item] of this._renderedRows) {
        if (!visible.has(id)) {
          item.tr.remove();
          this._renderedRows.delete(id);
        }
      }
      let cursor = this._tbody.firstChild;
      for (const r of filtered) {
        let item = this._renderedRows.get(r.id);
        if (!item) {
          const tr2 = el("tr");
          tr2.append(el("td"));
          for (let i = 0; i < columns.length; i++) {
            tr2.append(el("td"));
          }
          item = { tr: tr2, row: null };
          this._renderedRows.set(r.id, item);
        }
        const { tr, row: previous } = item;
        if (previous !== r) {
          if (!previous || previous.name !== r.name || previous.area !== r.area || JSON.stringify(previous.integrations) !== JSON.stringify(r.integrations)) {
            const device = tr.children[0], cell = el("div", "device-cell");
            const link = el("a", "device", r.name);
            link.href = `/config/devices/device/${encodeURIComponent(r.id)}`;
            cell.append(link);
            device.title = [
              r.name,
              ...r.integrations.map((i) => `${i.name} (${i.domain})`),
              r.id
            ].join(" · ");
            if (r.area) {
              const area = el("div", "area");
              area.append(icon("mdi:map-marker-outline"), el("span", "", r.area));
              cell.append(area);
            }
            device.replaceChildren(cell);
          }
          r.cells.forEach((c, i) => {
            if (!previous || previous.name !== r.name || previous.cells[i] !== c) {
              const td = tr.children[i + 1];
              td.replaceChildren();
              renderCell(this, this._expandedCells, td, r, columns[i], c);
            }
          });
          item.row = r;
        }
        if (tr !== cursor) {
          this._tbody.insertBefore(tr, cursor);
        } else {
          cursor = cursor.nextSibling;
        }
      }
      this._scroll.hidden = filtered.length === 0;
      this._message.hidden = filtered.length > 0;
      const message = rows.length ? "No devices match the current search or filter." : "No devices match devices.include / devices.exclude.";
      if (this._message.textContent !== message) {
        this._message.textContent = message;
      }
    }
  };

  // src/editor/controls.ts
  function button(text, action, cls = "", disabled = false) {
    const b = el("button", cls, text);
    b.type = "button";
    b.disabled = disabled;
    b.addEventListener("click", action);
    return b;
  }
  function field(label, control) {
    const wrap = el("label", "field");
    wrap.append(el("span", "", label), control);
    return wrap;
  }
  function input(label, value, change, type = "text") {
    const i = el("input");
    i.type = type;
    i.value = value ?? "";
    if (type === "number") {
      i.step = "any";
    }
    i.addEventListener(
      "change",
      () => type === "number" ? change(i.value === "" ? null : Number(i.value)) : change(i.value)
    );
    return field(label, i);
  }
  function select(label, value, options, change) {
    const s = el("select");
    s.setAttribute("aria-label", label);
    setOptions(s, options, value);
    s.addEventListener("change", () => change(s.value));
    return field(label, s);
  }
  function setOptions(s, options, value) {
    s.replaceChildren(
      ...options.map(([v, name]) => {
        const o = el("option", "", name);
        o.value = v;
        return o;
      })
    );
    s.value = value ?? "";
  }
  function check(label, value, change) {
    const l = el("label", "check");
    const i = el("input");
    i.type = "checkbox";
    i.checked = !!value;
    i.addEventListener("change", () => change(i.checked));
    l.append(i, el("span", "", label));
    return l;
  }

  // src/editor/picker.ts
  function picker(labelText, placeholder, choices, onPick, emptyText) {
    const picker2 = el("div", "picker"), input2 = el("input");
    input2.type = "search";
    input2.placeholder = placeholder;
    const label = field(labelText, input2);
    const popup = el("div", "picker-popup");
    popup.hidden = true;
    const heading = el("div", "picker-heading");
    heading.setAttribute("role", "status");
    const results = el("div", "picker-results");
    popup.append(heading, results);
    const hide = () => {
      popup.hidden = true;
    };
    const render = () => {
      const q = input2.value.trim().toLowerCase();
      results.replaceChildren();
      popup.hidden = false;
      const matches2 = choices().filter((item) => item.search.toLowerCase().includes(q));
      heading.textContent = matches2.length > 30 ? `Showing 30 of ${matches2.length} matches — type to narrow` : `${matches2.length} ${matches2.length === 1 ? "match" : "matches"}`;
      for (const item of matches2.slice(0, 30)) {
        const resultButton = button("", () => onPick(item.value));
        resultButton.append(el("span", "result-name", item.name));
        if (item.details) {
          resultButton.append(el("span", "hint", item.details));
        }
        results.append(resultButton);
      }
      if (!matches2.length) {
        results.append(el("p", "hint", emptyText));
      }
    };
    input2.addEventListener("focus", render);
    input2.addEventListener("input", render);
    input2.addEventListener("click", () => {
      if (popup.hidden) {
        render();
      }
    });
    picker2.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        input2.focus();
        hide();
      }
    });
    picker2.addEventListener("focusout", (e) => {
      if (!picker2.contains(e.relatedTarget)) {
        hide();
      }
    });
    picker2.append(label, popup);
    return picker2;
  }

  // src/editor/styles.ts
  var EDITOR_CSS = `
  :host { display:block; color:var(--primary-text-color); font:inherit; }
  * { box-sizing:border-box; }
  .editor { display:grid; gap:8px; }
  section, .column, .rule { border:1px solid var(--divider-color,#9995); border-radius:9px; padding:8px; display:grid; gap:7px; min-width:0; }
  details.panel { border:1px solid var(--divider-color,#9995); border-radius:9px; min-width:0; }
  details.panel > summary { cursor:pointer; padding:8px; font-size:15px; font-weight:600; overflow-wrap:anywhere; }
  details.panel[open] > summary { border-bottom:1px solid var(--divider-color,#9995); }
  details.panel > section, details.panel > .column-body { border:0; padding:8px; display:grid; gap:7px; min-width:0; }
  .column { padding:0; display:block; }
  .picker { display:grid; gap:5px; min-width:0; }
  .rule-actions { display:grid; gap:6px; min-width:0; }
  .or-divider { display:flex; align-items:center; gap:8px; color:var(--secondary-text-color); font-size:11px; }
  .or-divider::before,.or-divider::after { content:''; flex:1; border-top:1px solid var(--divider-color,#9995); }
  .picker-popup { min-width:0; border:1px solid var(--primary-color,#009ac7); border-radius:8px; padding:6px; background:var(--primary-background-color,#fff); background-image:linear-gradient(var(--card-background-color,#fff),var(--card-background-color,#fff)); box-shadow:0 3px 10px rgba(0,0,0,.24); }
  .picker-popup[hidden] { display:none; }
  .picker-heading { font-size:11px; font-weight:500; color:var(--secondary-text-color); padding:2px 3px 6px; border-bottom:1px solid var(--divider-color,#9995); margin-bottom:5px; }
  .picker-results { display:flex; flex-direction:column; gap:4px; max-height:220px; min-width:0; overflow:auto; }
  .picker-results button { flex:none; width:100%; min-width:0; height:auto; min-height:30px; text-align:left; display:flex; flex-direction:column; align-items:flex-start; gap:2px; padding:5px 8px; line-height:1.35; }
  .picker-results button:hover, .picker-results button:focus-visible { background:var(--secondary-background-color,#8882); border-color:var(--primary-color,#009ac7); }
  .picker-results button > span { min-width:0; max-width:100%; overflow-wrap:anywhere; }
  .picker-results .result-name { font-weight:500; }
  .picker-results .hint { line-height:1.35; }
  .picker-results[hidden] { display:none; }
  .column { background:var(--secondary-background-color,transparent); }
  .rule { padding:6px; background:var(--card-background-color,transparent); }
  h3,h4,p { margin:0; } h3 { font-size:16px; } h4 { font-size:14px; }
  .hint { color:var(--secondary-text-color); font-size:12px; line-height:1.45; }
  .line { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
  .line > .grow { flex:1 1 140px; min-width:0; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:7px; }
  .column-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
  label.field { display:grid; gap:4px; font-size:12px; color:var(--secondary-text-color); min-width:0; }
  label.field[hidden] { display:none; }
  input:not([type=checkbox]), select, textarea { width:100%; min-width:0; color:var(--primary-text-color); background:var(--card-background-color,var(--primary-background-color,#fff)); border:1px solid var(--divider-color,#999); border-radius:6px; padding:6px; font:inherit; font-size:14px; }
  input:not([type=checkbox]), select { height:30px; padding:3px 6px; font-size:13px; line-height:18px; }
  textarea { resize:vertical; min-height:32px; }
  input:focus,select:focus,textarea:focus,button:focus-visible { outline:2px solid var(--primary-color); outline-offset:1px; }
  button { font:inherit; font-size:12px; cursor:pointer; padding:5px 8px; border:1px solid var(--divider-color,#999); color:var(--primary-text-color); background:var(--card-background-color,transparent); border-radius:6px; }
  button { min-height:30px; line-height:18px; }
  button.add { color:var(--primary-color); } button.remove { color:var(--error-color,#c33); } button:disabled { opacity:.45; cursor:default; }
  .check { display:flex; align-items:center; gap:6px; font-size:13px; }
  input[type=checkbox] { accent-color:var(--primary-color); width:17px; height:17px; margin:0; }
  .error { border-left:3px solid var(--error-color,#c33); padding:6px; color:var(--error-color,#c33); font-size:13px; }
  .error[hidden] { display:none; }
  .rule-field { display:grid; grid-template-columns:minmax(85px, .7fr) minmax(100px, 1.3fr) auto; align-items:end; gap:6px; }
  .rule-field button { margin-bottom:0; }
  @media(max-width:420px) { section,.column { padding:8px; } .rule-field { grid-template-columns:1fr auto; } .rule-field > label:first-child { grid-column:1/-1; } }
`;

  // src/device-health-card-editor.ts
  var clone = (value) => JSON.parse(JSON.stringify(value));
  var DeviceHealthCardEditor = class extends HTMLElement {
    constructor() {
      super();
      this._emitted = null;
      this._coverage = [];
      this._sortSelect = null;
      this.attachShadow({ mode: "open" });
      const style = el("style");
      style.textContent = EDITOR_CSS;
      this._expanded = /* @__PURE__ */ new Set();
      this._root = el("div", "editor");
      this.shadowRoot.append(style, this._root);
    }
    setConfig(config) {
      const signature = JSON.stringify(config);
      if (signature === this._emitted) {
        this._received = signature;
        return;
      }
      if (signature === this._received && this._emitted === null) {
        return;
      }
      this._received = signature;
      this._emitted = null;
      this._draft = clone(config);
      this._draft.devices ??= { include: [] };
      this._draft.devices.include ??= [];
      this._draft.columns ??= [];
      delete this._draft.show_status;
      if (this._draft.show_controls !== void 0) {
        const options = displayOptions(this._draft);
        this._draft.show_search = options.show_search;
        this._draft.show_filters = options.show_filters;
        delete this._draft.show_controls;
      }
      if (this._draft.sort?.by === "status") {
        this._draft.sort.by = "device";
      }
      this._render();
    }
    set hass(hass) {
      const registry = [hass?.devices, hass?.entities, hass?.areas, hass?.labels];
      const changed = !this._registry || registry.some((r, i) => r !== this._registry[i]);
      this._hass = hass;
      this._registry = registry;
      const request = integrationMetadata(hass);
      if (request !== this._integrationRequest) {
        this._integrationRequest = request;
        if (request && !request.result) {
          request.promise.then(() => {
            if (this._integrationRequest === request && this._draft) {
              this._render();
            }
          }).catch((error) => {
            console.error(
              "Device Health Card: Failed to refresh editor integration metadata",
              error
            );
          });
        }
      }
      if (changed && this._draft) {
        this._render();
      }
    }
    _panel(key, title, body, cls = "") {
      const details = el("details", `panel ${cls}`);
      details._panelKey = key;
      details.open = this._expanded.has(key);
      details.append(el("summary", "", title), body);
      return details;
    }
    _section(_title, hint) {
      const s = el("section");
      if (hint) {
        s.append(el("p", "hint", hint));
      }
      return s;
    }
    _deviceChoices() {
      const h = this._hass;
      if (!h?.devices || !h?.entities) {
        return [];
      }
      return deviceInfo(
        h,
        { devices: { include: [{ name: "*" }], exclude: [] } },
        usableMetadata(this, this._integrationRequest)
      ).sort(
        (a, b) => a.name.localeCompare(b.name) || a.integrations.map((i) => i.domain).join().localeCompare(b.integrations.map((i) => i.domain).join())
      );
    }
    _deviceDetails(d) {
      if (!d) {
        return "Device no longer available";
      }
      return [
        d.integrations.length ? d.integrations.map((i) => i.name + (i.name === i.domain ? "" : ` (${i.domain})`)).join(", ") : "Integration unknown",
        d.area,
        d.model
      ].filter(Boolean).join(" · ");
    }
    _devicePicker(onPick, excluded) {
      return picker(
        "Select an existing device",
        "Type a device name or integration…",
        () => this._deviceChoices().filter((d) => !excluded.has(d.id)).map((d) => ({
          value: d.id,
          name: d.name,
          details: this._deviceDetails(d),
          search: [d.name, this._deviceDetails(d), d.id].join(" ")
        })),
        onPick,
        "No matching devices."
      );
    }
    _ruleActions(picker2, button2) {
      const actions = el("div", "rule-actions");
      actions.append(picker2, el("div", "or-divider", "or"), button2);
      return actions;
    }
    _change(rebuild = false) {
      if (rebuild) {
        this._render();
      } else {
        this._refresh();
      }
      let config;
      try {
        normalize(this._draft);
        config = clone(this._draft);
      } catch {
        return;
      }
      const signature = JSON.stringify(config);
      if (signature === (this._emitted ?? this._received)) {
        return;
      }
      this._emitted = signature;
      this.dispatchEvent(
        new CustomEvent("config-changed", {
          detail: { config },
          bubbles: true,
          composed: true
        })
      );
    }
    _matchedDevices() {
      const h = this._hass, d = this._draft.devices;
      if (!h?.devices || !h?.entities) {
        return null;
      }
      try {
        return deviceInfo(
          h,
          {
            devices: {
              include: d.include.map(
                (r) => selector(r, deviceKeys, "name", "Device selector")
              ),
              exclude: (d.exclude ?? []).map(
                (r) => selector(r, deviceKeys, "name", "Device exclusion")
              )
            }
          },
          usableMetadata(this, this._integrationRequest)
        );
      } catch {
        return null;
      }
    }
    _sortOptions() {
      return [
        ["device", "Device"],
        ...this._draft.columns.map(
          (c, i) => [c.id ?? `column_${i}`, c.name || `Column ${i + 1}`]
        )
      ];
    }
    _refresh() {
      if (!this._error) {
        return;
      }
      try {
        normalize(this._draft);
        this._error.hidden = true;
      } catch (e) {
        this._error.hidden = false;
        this._error.textContent = `${e.message}. Changes are not applied until the configuration is valid.`;
      }
      if (this._sortSelect) {
        setOptions(this._sortSelect, this._sortOptions(), this._draft.sort?.by ?? "device");
      }
      const devices = this._matchedDevices();
      const metadata = usableMetadata(this, this._integrationRequest);
      this._deviceCount.textContent = this._integrationRequest && !metadata ? "Loading integration metadata…" : metadata?.failed ? "Integration metadata unavailable; integration filtering may not work." : devices === null ? "Device matching preview unavailable." : `${devices.length} matching device${devices.length === 1 ? "" : "s"}${devices.length ? ": " + devices.slice(0, 8).map((d) => d.name).join(", ") + (devices.length > 8 ? "…" : "") : ""}`;
      this._coverage.forEach(({ column, node }) => {
        if (devices === null) {
          node.textContent = "";
          return;
        }
        try {
          const rules = this._columnRules(column).map(
            (r) => selector(r, entityKeys, "entity", "Entity selector")
          );
          const results = devices.map(
            (d) => resolve(
              d.entries,
              { match: rules, match_mode: column.match_mode },
              this._hass?.states ?? {}
            )
          );
          if (column.match_mode === "multiple") {
            node.textContent = `${results.filter((r) => r.entries.length).length}/${devices.length} devices matched; ${results.reduce((n, r) => n + r.entries.length, 0)} matching entities.`;
            return;
          }
          node.textContent = `${results.filter((r) => r.id).length}/${devices.length} devices matched; ${results.filter((r) => r.ambiguous).length} ambiguous.`;
        } catch {
          node.textContent = "Complete the entity selector to preview matches.";
        }
      });
    }
    _sampleOptions(devices) {
      const opts = [];
      if (!devices) {
        return opts;
      }
      for (const d of [...devices].sort((a, b) => a.name.localeCompare(b.name))) {
        for (const e of [...d.entries].sort((a, b) => a.entity_id.localeCompare(b.entity_id))) {
          const name = e.original_name || e.name;
          const domain = e.entity_id.split(".")[0];
          const details = [d.name, this._deviceDetails(d), e.entity_id].filter(Boolean).join(" · ");
          const search = [
            name,
            details,
            domain,
            this._hass?.states?.[e.entity_id]?.attributes?.friendly_name
          ].filter(Boolean).join(" ");
          if (name) {
            opts.push({
              value: { name, domain },
              name: `${name} (match by name)`,
              details,
              search
            });
          }
          opts.push({
            value: { entity: e.entity_id },
            name: `${e.entity_id} (exact ID)`,
            details: [d.name, this._deviceDetails(d), name].filter(Boolean).join(" · "),
            search
          });
        }
      }
      return opts;
    }
    _rule(raw, keys, shortcut, update, remove, move) {
      const rule = typeof raw === "string" ? { [shortcut]: raw } : raw;
      const rows = Object.entries(rule).flatMap(
        ([key, value]) => (Array.isArray(value) ? value : [value]).map((pattern) => ({ key, pattern }))
      );
      if (!rows.length) {
        rows.push({ key: shortcut, pattern: "" });
      }
      const commit = (rebuild) => {
        const grouped = /* @__PURE__ */ new Map();
        for (const { key, pattern } of rows) {
          if (!grouped.has(key)) {
            grouped.set(key, []);
          }
          grouped.get(key).push(pattern);
        }
        update(
          Object.fromEntries(
            [...grouped].map(([key, patterns]) => [
              key,
              patterns.length === 1 ? patterns[0] : patterns
            ])
          ),
          rebuild
        );
      };
      const box = el("div", "rule");
      const heading = el("div", "line");
      heading.append(el("span", "hint grow", "Same field: OR. Different fields: AND."));
      if (move) {
        heading.append(
          button("↑", () => move(-1), "", !move.up),
          button("↓", () => move(1), "", !move.down)
        );
      }
      heading.append(button("Remove rule", remove, "remove"));
      box.append(heading);
      rows.forEach((row, index) => {
        const line = el("div", "rule-field");
        line.append(
          select(
            "Match field",
            row.key,
            keys.map((k) => [k, k]),
            (next) => {
              row.key = next;
              commit(true);
            }
          )
        );
        let customPattern;
        if (keys === deviceKeys && ["integration", "area", "label"].includes(row.key)) {
          const kind = row.key;
          const title = kind[0].toUpperCase() + kind.slice(1);
          const options = kind === "integration" ? [
            ...new Map(
              this._deviceChoices().flatMap(
                (d) => d.integrations.map(
                  (i) => [i.domain, i.name]
                )
              )
            ).entries()
          ] : Object.entries(
            this._hass?.[kind === "area" ? "areas" : "labels"] ?? {}
          ).map(([id, item]) => [id, item.name || id]);
          options.sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
          const exact = options.find(([id]) => id === row.pattern);
          const named = options.filter(([, name]) => name === row.pattern);
          const custom = ":custom:";
          const selected = exact?.[0] ?? (named.length === 1 ? named[0][0] : row.pattern ? custom : "");
          customPattern = input(`Custom ${kind} pattern`, row.pattern, (v) => {
            row.pattern = v;
            commit(false);
          });
          customPattern.hidden = selected !== custom;
          line.append(
            select(
              title,
              selected,
              [
                ["", `Select ${kind}…`],
                ...options.map(
                  ([id, name]) => [
                    id,
                    kind === "integration" && name !== id ? `${name} (${id})` : name
                  ]
                ),
                [custom, "Custom pattern…"]
              ],
              (v) => {
                if (v === custom) {
                  customPattern.hidden = false;
                  customPattern.querySelector("input").focus();
                  return;
                }
                row.pattern = v;
                commit(true);
              }
            )
          );
        } else {
          line.append(
            input("Pattern", row.pattern, (v) => {
              row.pattern = v;
              commit(false);
            })
          );
        }
        line.append(
          button(
            "Remove field",
            () => {
              rows.splice(index, 1);
              commit(true);
            },
            "remove",
            rows.length === 1
          )
        );
        box.append(line);
        if (customPattern) {
          box.append(customPattern);
        }
      });
      box.append(
        button(
          "+ Add match field",
          () => {
            rows.push({ key: rows.at(-1).key, pattern: "" });
            commit(true);
          },
          "add"
        )
      );
      return box;
    }
    _deviceRules(section, key) {
      const list = this._draft.devices[key] ?? [];
      const choices = this._deviceChoices();
      list.forEach((rule, index) => {
        if (isObject(rule) && Object.keys(rule).length === 1 && typeof rule.id === "string" && !/[?*]/.test(rule.id)) {
          const d = choices.find((d2) => d2.id === rule.id);
          const box = el("div", "rule");
          const line = el("div", "line");
          const info = el("div", "grow");
          info.append(
            el("h4", "", d?.name ?? "Unknown device"),
            el("p", "hint", this._deviceDetails(d))
          );
          info.title = rule.id;
          line.append(
            info,
            button(
              "Remove device",
              () => {
                list.splice(index, 1);
                this._change(true);
              },
              "remove"
            )
          );
          box.append(line);
          section.append(box);
        } else {
          section.append(
            this._rule(
              rule,
              deviceKeys,
              "name",
              (next, rebuild) => {
                list[index] = next;
                this._change(rebuild);
              },
              () => {
                list.splice(index, 1);
                this._change(true);
              }
            )
          );
        }
      });
      const picker2 = this._devicePicker(
        (id) => {
          this._draft.devices[key] = list;
          list.push({ id });
          this._change(true);
        },
        new Set(
          list.filter(
            (r) => isObject(r) && Object.keys(r).length === 1 && typeof r.id === "string"
          ).map((r) => r.id)
        )
      );
      section.append(
        this._ruleActions(
          picker2,
          button(
            "+ Add wildcard / rule",
            () => {
              this._draft.devices[key] = list;
              list.push({ name: "" });
              this._change(true);
            },
            "add"
          )
        )
      );
    }
    _columnRules(c) {
      return c.match ?? [
        Object.fromEntries(
          entityKeys.filter((k) => k !== "name" && c[k] !== void 0).map((k) => [k, c[k]])
        )
      ];
    }
    _writeRules(c, rules) {
      for (const k of entityKeys) {
        if (k !== "name") {
          delete c[k];
        }
      }
      c.match = rules;
    }
    _materializeIds() {
      this._draft.columns.forEach((c, i) => {
        c.id ??= `column_${i}`;
      });
    }
    _column(c, index) {
      const cols = this._draft.columns, box = el("div", "column-body"), head = el("div", "line");
      const move = (delta) => {
        this._materializeIds();
        const [item] = cols.splice(index, 1);
        cols.splice(index + delta, 0, item);
        this._change(true);
      };
      head.append(
        button("↑ Move up", () => move(-1), "", index === 0),
        button("↓ Move down", () => move(1), "", index === cols.length - 1),
        button(
          "Remove",
          () => {
            this._materializeIds();
            if (this._draft.sort?.by === c.id) {
              this._draft.sort.by = "device";
            }
            cols.splice(index, 1);
            this._change(true);
          },
          "remove"
        )
      );
      box.append(head);
      const general = el("div", "column-fields");
      general.append(
        input("Column name", c.name, (v) => {
          c.name = v;
          box.parentElement.querySelector("summary").textContent = `Column ${index + 1} · ${v || "Unnamed"}`;
          this._change();
        }),
        select(
          "Display type",
          c.type ?? "value",
          [
            ["value", "Value"],
            ["number", "Number"],
            ["fault", "Fault / OK"]
          ],
          (v) => {
            c.type = v;
            if (v !== "number") {
              delete c.thresholds;
              delete c.bar;
              delete c.decimals;
            }
            if (v !== "fault") {
              delete c.alert_state;
            }
            this._change(true);
          }
        )
      );
      box.append(general);
      const matching = el("div", "column-fields");
      matching.append(
        select(
          "Match mode",
          c.match_mode ?? "single",
          [
            ["single", "Single entity"],
            ["multiple", "Multiple entities"]
          ],
          (v) => {
            c.match_mode = v;
            this._change(true);
          }
        )
      );
      if (c.match_mode === "multiple") {
        matching.append(
          select(
            "Multiple entity layout",
            c.multi_layout ?? "horizontal",
            [
              ["horizontal", "Horizontal"],
              ["vertical", "Vertical"],
              ["expandable", "Expandable"]
            ],
            (v) => {
              c.multi_layout = v;
              this._change();
            }
          )
        );
      }
      box.append(matching);
      box.append(
        check("Required sensor (flag if missing)", c.required === true, (v) => {
          c.required = v;
          this._change();
        })
      );
      if (c.type === "fault") {
        box.append(
          select(
            "Fault when state is",
            c.alert_state ?? "on",
            [
              ["on", "On"],
              ["off", "Off"]
            ],
            (v) => {
              c.alert_state = v;
              this._change();
            }
          )
        );
      }
      if (c.type === "number") {
        box.append(
          input(
            "Decimal places (blank = HA default)",
            c.decimals,
            (v) => {
              if (v === null) {
                delete c.decimals;
              } else {
                c.decimals = v;
              }
              this._change();
            },
            "number"
          )
        );
        box.append(
          check("Color by warning / critical thresholds", !!c.thresholds, (v) => {
            if (v) {
              c.thresholds = { warning: null, critical: null };
            } else {
              delete c.thresholds;
            }
            this._change(true);
          })
        );
        if (c.thresholds) {
          const g = el("div", "grid");
          for (const k of ["warning", "critical"]) {
            g.append(
              input(
                k === "warning" ? "Warning ≥" : "Critical ≥",
                c.thresholds[k],
                (v) => {
                  c.thresholds[k] = v;
                  this._change();
                },
                "number"
              )
            );
          }
          box.append(
            g,
            el("p", "hint", "Use limits appropriate for the device and reported unit.")
          );
        }
        box.append(
          check("Show progress bar", !!c.bar, (v) => {
            if (v) {
              c.bar = { min: 0, max: 100 };
            } else {
              delete c.bar;
            }
            this._change(true);
          })
        );
        if (c.bar) {
          const g = el("div", "grid");
          for (const k of ["min", "max"]) {
            g.append(
              input(
                k === "min" ? "Bar minimum" : "Bar maximum",
                c.bar[k],
                (v) => {
                  c.bar[k] = v;
                  this._change();
                },
                "number"
              )
            );
          }
          box.append(g);
        }
      }
      box.append(
        el("h4", "", "Entity matching"),
        el(
          "p",
          "hint",
          c.match_mode === "multiple" ? "All matching rules contribute entities, without duplicates. Each reading is evaluated independently. A required column needs at least one match." : "Each rule can match a different sensor type or naming convention. Rules are tried in order for each device; the first matching rule is used. Multiple matches within a rule are ambiguous."
        )
      );
      const rules = this._columnRules(c);
      rules.forEach((r, i) => {
        const shift = (delta) => {
          const [item] = rules.splice(i, 1);
          rules.splice(i + delta, 0, item);
          this._writeRules(c, rules);
          this._change(true);
        };
        shift.up = i > 0;
        shift.down = i < rules.length - 1;
        box.append(
          this._rule(
            r,
            entityKeys,
            "entity",
            (next, rebuild) => {
              rules[i] = next;
              this._writeRules(c, rules);
              this._change(rebuild);
            },
            () => {
              rules.splice(i, 1);
              this._writeRules(c, rules);
              this._change(true);
            },
            shift
          )
        );
      });
      const sample = picker(
        "Add rule from an existing entity",
        "Type an entity name, ID or device…",
        () => this._sampleOptions(this._matchedDevices()),
        (rule) => {
          const empty = rules.findIndex(
            (r) => isObject(r) && (!Object.keys(r).length || Object.keys(r).length === 1 && r.entity === "")
          );
          if (empty !== -1) {
            rules[empty] = rule;
          } else {
            rules.push(rule);
          }
          this._writeRules(c, rules);
          this._change(true);
        },
        "No matching entities on the selected devices."
      );
      box.append(
        this._ruleActions(
          sample,
          button(
            "+ Add matching rule",
            () => {
              rules.push({ entity: "" });
              this._writeRules(c, rules);
              this._change(true);
            },
            "add"
          )
        )
      );
      const coverage = el("p", "hint");
      this._coverage.push({ column: c, node: coverage });
      box.append(coverage);
      return this._panel(c, `Column ${index + 1} · ${c.name || "Unnamed"}`, box, "column");
    }
    _render() {
      const d = this._draft;
      if (!d) {
        return;
      }
      for (const panel of this._root.querySelectorAll("details.panel")) {
        if (panel.open) {
          this._expanded.add(panel._panelKey);
        } else {
          this._expanded.delete(panel._panelKey);
        }
      }
      this._coverage = [];
      this._sortSelect = null;
      this._error = el("div", "error");
      this._error.setAttribute("role", "alert");
      const general = this._section("General");
      general.append(
        input("Title", d.title ?? "Device Health", (v) => {
          d.title = v;
          this._change();
        })
      );
      const checks = el("div", "line");
      for (const [key, label] of [
        ["show_header", "Show header"],
        ["show_summary", "Show device count"],
        ["show_search", "Show search"],
        ["show_filters", "Show filters"]
      ]) {
        checks.append(
          check(label, d[key] !== false, (v) => {
            d[key] = v;
            this._change();
          })
        );
      }
      general.append(checks);
      const sort = el("div", "grid");
      const by = select(
        "Default sort column",
        d.sort?.by ?? "device",
        this._sortOptions(),
        (v) => {
          d.sort = { ...d.sort, by: v, direction: d.sort?.direction ?? "asc" };
          this._change();
        }
      );
      this._sortSelect = by.querySelector("select");
      sort.append(
        by,
        select(
          "Sort direction",
          d.sort?.direction ?? "asc",
          [
            ["asc", "Ascending"],
            ["desc", "Descending"]
          ],
          (v) => {
            d.sort = { ...d.sort, by: d.sort?.by ?? "device", direction: v };
            this._change();
          }
        )
      );
      general.append(
        sort,
        select("Default filter", d.default_filter ?? "all", filterOptions, (v) => {
          d.default_filter = v;
          this._change();
        }),
        el(
          "p",
          "hint",
          "Applied when the card opens, even if filters are hidden. None shows all selected devices."
        )
      );
      const devices = this._section(
        "Devices",
        "Include rules are ORed; exclusions override includes. Use * and ? as wildcards, or pick an exact device."
      );
      const includes = el("section"), excludes = el("section");
      this._deviceRules(includes, "include");
      this._deviceRules(excludes, "exclude");
      devices.append(
        this._panel("include", "Include devices", includes),
        this._panel("exclude", "Exclude devices", excludes)
      );
      this._deviceCount = el("p", "hint");
      devices.append(this._deviceCount);
      const columns = this._section(
        "Columns",
        "Each device has one row. Choose the sensors and display type for each column. Changing type clears options that do not apply."
      );
      d.columns.forEach((c, i) => columns.append(this._column(c, i)));
      columns.append(
        button(
          "+ Add column",
          () => {
            this._materializeIds();
            const used = new Set(d.columns.map((c) => c.id));
            let n = d.columns.length;
            while (used.has(`column_${n}`)) {
              n++;
            }
            const column = {
              id: `column_${n}`,
              name: "New column",
              type: "value",
              match: [{ entity: "" }]
            };
            d.columns.push(column);
            this._expanded.add(column);
            this._change(true);
          },
          "add"
        )
      );
      this._root.replaceChildren(
        this._error,
        this._panel("general", "General", general),
        this._panel("devices", "Devices", devices),
        this._panel("columns", "Columns", columns)
      );
      this._refresh();
    }
  };

  // src/index.ts
  if (!customElements.get(TAG)) {
    customElements.define("device-health-card-editor", DeviceHealthCardEditor);
    customElements.define(TAG, DeviceHealthCard);
    const host = window;
    host.customCards = host.customCards || [];
    host.customCards.push({
      type: TAG,
      name: "Device Health Card",
      description: "Device-centric diagnostic table with configurable sensor columns, wildcard discovery and a visual editor.",
      preview: true
    });
  }
})();
