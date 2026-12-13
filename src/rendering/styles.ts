export const CSS = `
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
