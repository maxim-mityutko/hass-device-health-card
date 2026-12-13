export const EDITOR_CSS = `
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
