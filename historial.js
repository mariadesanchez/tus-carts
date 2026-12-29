// Tus Carts · historial de precios de un producto (compartido por todas las apps, como nav-carts.js).
// tcHistorial.boton(ean, nombre, img) → botoncito "📈" que abre el modal.
// tcHistorial.abrir(ean, nombre, img) → modal con el gráfico del precio en cada tienda y el resumen.
// Lee la tabla historial_precios de Supabase con la sesión de la app (window.tcSb).
// Links desde el mail: ?hist=<código de barras> abre el modal al entrar (aunque haya que iniciar sesión antes).
(function(){
  if (window.tcHistorial) return;
  const DIAS = 30;   // con la inflación, más atrás no sirve como referencia
  // Tiendas con las que ya no trabajamos: su historial viejo no se muestra ni se usa en el análisis
  const FUERA = new Set(['oncity']);
  const NOMBRES = {
    coto: 'Coto', carrefour: 'Carrefour', dia: 'Día', changomas: 'ChangoMás', jumbo: 'Jumbo', vea: 'Vea', disco: 'Disco',
    farmacity: 'Farmacity', farmaonline: 'Farmaonline', simplicity: 'Simplicity', pigmento: 'Pigmento', gpsfarma: 'GPS Farma',
    juleriaque: 'Juleriaque', rouge: 'Rouge', andromaco: 'Andrómaco', bago: 'Nutricia Bagó',
    naldo: 'Naldo', cetrogar: 'Cetrogar', fravega: 'Frávega', samsung: 'Samsung', motorola: 'Motorola', rodo: 'Rodó', ipoint: 'iPoint', macstation: 'MacStation',
    cebra: 'Cebra', kinderland: 'Kinderland', brickstore: 'Brickstore', sporting: 'Sporting', grid: 'Grid', dexter: 'Dexter', moov: 'Moov', stockcenter: 'Stock Center',
  };
  const PALETA = ['#E2367F', '#1E9BFF', '#16A34A', '#F59E0B', '#7C3AED', '#0D9488', '#DC2626', '#64748B', '#DB2777', '#2563EB'];
  const nom = k => NOMBRES[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : '');
  const fmt = n => '$ ' + Math.round(n).toLocaleString('es-AR');
  const ddmm = iso => { const [, m, d] = String(iso).split('-'); return d + '/' + m; };
  const dia = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5);
  const hoyIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  const css = `
  .tch-btn{appearance:none;border:1.5px solid var(--line,#e5e0ea);background:var(--card,#fff);color:var(--ink,#1b2140);font:inherit;font-size:12.5px;font-weight:700;
    border-radius:999px;padding:3px 10px 3px 8px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;margin-top:6px;line-height:1.3;white-space:nowrap}
  .tch-btn svg{width:15px;height:15px;fill:none;stroke:var(--sec2,#E2367F);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  .tch-btn:hover{border-color:var(--sec2,#E2367F)}
  .ln .tch-ln{grid-column:1 / -1;justify-self:start;margin-top:2px}
  .tch-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(20,12,24,.55);display:flex;align-items:center;justify-content:center;padding:16px;animation:tchIn .15s ease}
  @keyframes tchIn{from{opacity:0}to{opacity:1}}
  .tch-m{position:relative;width:min(560px,100%);max-height:min(88vh,760px);overflow:auto;background:var(--card,#fff);color:var(--ink,#1b2140);border-radius:22px;
    box-shadow:0 20px 60px rgba(0,0,0,.35);padding:18px 18px 16px}
  .tch-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:50%;border:0;background:var(--line,#eee);color:var(--ink,#222);font-size:17px;cursor:pointer}
  .tch-hd{display:flex;gap:12px;align-items:center;padding-right:40px}
  .tch-ph{flex:none;width:64px;height:64px;border-radius:12px;background:#fff;border:1px solid var(--line,#eee);display:grid;place-items:center;overflow:hidden}
  .tch-ph img{max-width:90%;max-height:90%;object-fit:contain}
  .tch-t{font-weight:800;font-size:16.5px;line-height:1.25}
  .tch-s{color:var(--muted,#777);font-size:13px;margin-top:2px}
  .tch-res{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0 6px}
  .tch-k{background:var(--bg,#f7f4fa);border-radius:14px;padding:9px 6px;text-align:center;min-width:0}
  .tch-k small{display:block;white-space:nowrap;color:var(--muted,#777);font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:.03em}
  .tch-k b{display:block;font-size:16px;margin-top:2px;white-space:nowrap}
  .tch-k em{display:block;font-style:normal;color:var(--muted,#777);font-size:11.5px}
  .tch-k.low b{color:#15803d}
  .tch-k.high b{color:#be185d}
  .tch-g{margin-top:8px;width:100%;height:auto;display:block;overflow:visible}
  .tch-g text{font:12px system-ui,sans-serif;fill:var(--muted,#777)}
  .tch-ley{display:flex;flex-wrap:wrap;gap:6px 12px;margin:6px 0 4px;font-size:13px}
  .tch-ley span{display:inline-flex;align-items:center;gap:6px}
  .tch-ley i{width:12px;height:12px;border-radius:50%;display:inline-block}
  .tch-tab{width:100%;border-collapse:collapse;margin-top:10px;font-size:13.5px}
  .tch-tab th{text-align:left;color:var(--muted,#777);font-weight:600;font-size:12px;padding:6px 4px;border-bottom:1px solid var(--line,#eee)}
  .tch-tab td{padding:7px 4px;border-bottom:1px solid var(--line,#eee)}
  .tch-tab td:not(:first-child){white-space:nowrap}
  .tch-tab td:not(:first-child),.tch-tab th:not(:first-child){text-align:right}
  .tch-tab .of{color:#be185d;font-size:11.5px;font-weight:700}
  .tch-n{color:var(--muted,#777);font-size:12.5px;margin-top:10px;line-height:1.4}
  .tch-msg{padding:26px 10px;text-align:center;color:var(--muted,#777)}
  .tch-voz{appearance:none;border:0;cursor:pointer;flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;
    background:linear-gradient(180deg,#F25C9B,#E2367F);color:#fff;box-shadow:0 3px 0 #b3165d;padding:0;margin-top:8px}
  .tch-voz:active{transform:translateY(2px);box-shadow:0 1px 0 #b3165d}
  .tch-voz.on{background:linear-gradient(180deg,#6b6878,#4b4858);box-shadow:0 3px 0 #33313d}
  .tch-voz svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .tch-exp{background:var(--bg,#f7f4fa);border-radius:14px;padding:12px 14px;margin-top:8px;font-size:14.5px;line-height:1.55}
  .tch-exp p{margin:0 0 8px}.tch-exp p:last-child{margin:0}
  .tch-exp p.rec{font-weight:700;color:var(--ink,#1b2140);border-top:1px dashed var(--line,#ddd);padding-top:8px}
  .tch-exp p.hab{background:color-mix(in srgb,#E2367F 14%,transparent);border-radius:8px;padding:2px 6px;margin-left:-6px;margin-right:-6px}
  .mejores-btn{appearance:none;cursor:pointer;display:inline-flex;align-items:center;gap:7px;margin:10px 0 2px;padding:8px 14px;border-radius:999px;
    border:2px solid color-mix(in srgb,var(--sec2,#E2367F) 45%,transparent);background:color-mix(in srgb,var(--sec2,#E2367F) 10%,var(--card,#fff));
    color:var(--ink,#1b2140);font:inherit;font-weight:800;font-size:14px}
  .ahorros-btn.apagado{display:none !important}
  .ahorros-btn{background:#FFFBEA !important;color:#7A5A00 !important;border-color:#F5C518 !important;margin-left:6px}
  .mejores-btn svg{width:18px;height:18px;fill:none;stroke:var(--sec2,#E2367F);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .tcm-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin:14px 0 4px}
  .tcm-tile{appearance:none;cursor:pointer;text-align:left;font:inherit;color:var(--ink,#1b2140);background:var(--card,#fff);border-radius:16px;padding:10px 12px;
    border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));border-bottom-width:5px}
  .tcm-tile b{display:block;font-size:24px;line-height:1;font-weight:900}
  .tcm-tile span{display:block;font-size:12.5px;line-height:1.2;font-weight:700;margin-top:4px;color:var(--muted,#777)}
  .tcm-tile.ok b{color:#5E8F2A}.tcm-tile.esp b{color:#D3125F}
  .tcm-sec{display:flex;align-items:center;gap:8px;font-size:15.5px;font-weight:900;margin:18px 2px 8px;color:var(--ink,#1b2140)}
  .tcm-sec i{font-style:normal;font-size:12px;font-weight:800;border-radius:999px;padding:2px 9px;background:color-mix(in srgb,var(--ink,#000) 8%,var(--card,#fff));color:var(--ink,#1b2140)}
  .tcm-c{background:var(--card,#fff);border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));border-bottom-width:5px;border-radius:18px;
    padding:12px;margin:0 0 10px;cursor:pointer;display:grid;grid-template-columns:74px 1fr;gap:6px 14px;align-items:start}
  .tcm-c.con-sel{position:relative;padding-right:40px}
  .tcm-sel{position:absolute;top:12px;right:12px;width:22px;height:22px;margin:0;accent-color:#E0115F;cursor:pointer}
  .tcm-rub{margin:16px 2px 6px;font-weight:900;font-size:15px;color:#7B3FB0;letter-spacing:.2px}
  .tcm-pbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 12px;padding:10px 12px;border-radius:14px;background:#FFF4F8;border:1.5px solid #F6C9DC}
  .tcm-pnota{flex-basis:100%;font-size:13.5px;color:#6B6478}
  .tcm-all{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;cursor:pointer}
  .tcm-all input{width:20px;height:20px;margin:0;accent-color:#E0115F}
  .tcm-pall{border:0;border-radius:12px;padding:10px 14px;background:linear-gradient(180deg,#FF5C9A,#E0115F);box-shadow:0 3px 0 #A80A47;color:#fff;font:inherit;font-weight:800;font-size:14px;cursor:pointer}
  .tcm-pall:active{transform:translateY(2px);box-shadow:0 1px 0 #A80A47}
  @media (prefers-color-scheme:dark){.tcm-pbar{background:transparent}}
  .tcm-c .tch-ph{width:74px;height:74px;border-radius:14px;grid-row:span 2}
  .tcm-c > .tcm-pr,.tcm-c > .tcm-w{grid-column:1 / -1}
  .tcm-n{font-weight:800;font-size:15.5px;line-height:1.3}
  .tcm-m{display:block;font-size:12px;font-weight:600;color:#6B6478;margin-top:2px}
  .tcm-st{justify-self:start;font-size:12.5px;font-weight:800;border-radius:999px;padding:3px 10px}
  button.tcm-pb{border:0;font:inherit;font-size:13.5px;font-weight:800;padding:7px 14px;cursor:pointer;color:#fff;background:linear-gradient(180deg,#F472B6,#E83E8C);box-shadow:0 3px 0 #B8236A;text-align:left}
  button.tcm-pb:active{transform:translateY(2px);box-shadow:0 1px 0 #B8236A}
  button.tcm-pb:disabled,.tcb-pend:disabled{opacity:1;cursor:default}
  button.tcm-pb.on{background:linear-gradient(180deg,#A5D16B,#6FAE3A);box-shadow:0 3px 0 #4F8A25;color:#fff}
  .tcm-st.ok{background:#E8F5D9;color:#4A7A1E}.tcm-st.esp{background:#FFE3EE;color:#D3125F}.tcm-st.sin{background:color-mix(in srgb,var(--ink,#000) 8%,var(--card,#fff));color:var(--muted,#777)}
  .tcm-pr{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}
  .tcm-v{display:inline-block;padding:5px 12px;border-radius:12px;font-size:18px;font-weight:900;white-space:nowrap;
    background:color-mix(in srgb,var(--ink,#000) 8%,var(--card,#fff));color:var(--ink,#1b2140);border-bottom:4px solid color-mix(in srgb,var(--ink,#000) 18%,var(--card,#fff))}
  .tcm-v.mejor{background-color:#7CB342;background-image:linear-gradient(#A5D16B,#7CB342);color:#fff;border-bottom-color:#5E8F2A}
  .tcm-v.mejor::before{content:"✓ "}
  .tcm-v.chico{font-size:15.5px;padding:4px 10px}
  /* Precio de hoy cuando no es el mejor de los últimos 30 días (hay que esperar): en rojo */
  .tcm-v.rojo{background:#FDE4E4;color:#C62828;border-bottom-color:#EBAAAA}
  .tcm-w .rojo-t{color:#C62828;font-weight:700}
  .tcm-w .verde-t{color:#3F7A12;font-weight:700}
  @media (prefers-color-scheme:dark){.tcm-v.rojo{background:#4A1F22;color:#FF8A80;border-bottom-color:#7A3035}.tcm-w .rojo-t{color:#FF8A80}.tcm-w .verde-t{color:#9CCC65}}
  [data-theme=dark] .tcm-v.rojo{background:#4A1F22;color:#FF8A80;border-bottom-color:#7A3035}[data-theme=dark] .tcm-w .rojo-t{color:#FF8A80}[data-theme=dark] .tcm-w .verde-t{color:#9CCC65}
  .tcm-dos{grid-column:1 / -1;margin:6px 0 2px;border:1px solid #F3C6D9;border-radius:12px;overflow:hidden;font-size:15px}
  .tcm-dos > div{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:7px 12px}
  .tcm-dos > div + div{border-top:1px dashed #F3C6D9;background:#FFF4F8}
  .tcm-dos b{font-size:17px;font-weight:900;white-space:nowrap}
  .tcm-dos .esp-p{color:#B5306A}
  .tcm-dos small{display:block;padding:0 12px 8px;background:#FFF4F8;font-size:12.5px;color:var(--muted,#777);line-height:1.35}
  [data-theme=dark] .tcm-dos > div + div,[data-theme=dark] .tcm-dos small{background:transparent}[data-theme=dark] .tcm-dos .esp-p{color:#FF7FB0}
  @media (prefers-color-scheme:dark){.tcm-dos > div + div,.tcm-dos small{background:transparent}.tcm-dos .esp-p{color:#FF7FB0}}
  .tcm-w{font-size:13px;color:var(--muted,#777);line-height:1.35}
  .tcm-w b{color:var(--ink,#1b2140)}
  .tcm-w s{text-decoration-thickness:1.5px;white-space:nowrap}
  .tcm-tip{grid-column:1 / -1;border-top:1px dashed var(--line,#ddd);padding-top:8px;margin-top:4px;font-size:13.5px;font-weight:700;line-height:1.45;color:var(--ink,#1b2140)}
  .tcm-more{grid-column:1 / -1;justify-self:end;font-size:13px;font-weight:800;color:var(--grape,#E2367F)}
  .mejores-btn .copa{width:22px;height:22px;stroke:none}
  .bajos-btn{margin-left:6px}
  .tch-back{appearance:none;border:0;background:none;color:var(--sec2,#E2367F);font:inherit;font-weight:800;font-size:13.5px;cursor:pointer;padding:0 0 10px}
  .tcs{margin-top:18px;border-top:2px solid var(--line,#eee);padding-top:12px}
  .tcs-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .tcs-h b{font-size:15.5px;font-weight:900}.tcs-h span{font-size:12.5px;color:var(--muted,#777);font-weight:600}
  .tch-tab .tcs-best{color:#15803d;font-weight:900}
  .tcs .tch-tab td{white-space:normal}
  .tcs .tch-tab td .tch-s{white-space:nowrap}
  .tcb-card{margin:14px 0 4px;background:var(--card,#fff);border:3px solid #F5C518;border-radius:18px;padding:14px 16px}
  .tcb-t{font-weight:800;font-size:15px}
  .tcb-tk{margin:10px 0 4px;padding:12px 14px;border-radius:14px;background:rgba(127,127,127,.07);border:1px dashed var(--line,#e6e0ea)}
  .tcb-tkr{display:flex;justify-content:space-between;gap:10px;align-items:baseline;font-size:15px;padding:4px 0}
  .tcb-tkr b{white-space:nowrap;font-size:16px}
  .tcb-tkr.desc,.tcb-tkr.desc b{color:#15803d}
  [data-theme=dark] .tcb-tkr.desc,[data-theme=dark] .tcb-tkr.desc b{color:#4ade80}
  @media (prefers-color-scheme:dark){ .tcb-tkr.desc,.tcb-tkr.desc b{color:#4ade80} .tcb-pagar{border-top-color:rgba(255,255,255,.6)} }
  .tcb-pagar{display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin-top:6px;padding-top:8px;border-top:2px solid var(--ink,#1b2140);font-weight:900}
  .tcb-pagar span{font-size:16px}.tcb-pagar b{font-size:30px;white-space:nowrap}
  .tcb-pct{display:inline-flex;align-items:baseline;gap:2px;margin-top:10px;padding:7px 14px;border-radius:999px;color:#fff;font-size:14.5px;font-weight:700;background:linear-gradient(180deg,#8BC34A,#5E9E2E);box-shadow:0 3px 0 #4A7F22}
  .tcb-pct b{font-size:20px;font-weight:900}
  .tcb-esp{margin:10px 0 2px;padding:9px 12px;border-radius:12px;background:#FFF4E0;border:1px solid #F2C98A;color:#7A4500;font-size:14px;line-height:1.45}
  .tcb-sin{margin-top:8px}
  .tcb-falta{margin:6px 0 0;padding-left:18px;font-size:13.5px;line-height:1.45}.tcb-falta li{margin:3px 0}
  .tcb-tot{font-size:30px;font-weight:900;margin:4px 0 6px;color:#15803d}
  [data-theme=dark] .tcb-tot{color:#4ade80}
  .tcb-r b,.tcm-w b,.tcm-up,.tcm-ok{white-space:nowrap}
  .tcb-r{font-size:14px;color:var(--muted,#777)}.tcb-r b{color:var(--ink,#1b2140)}
  .tcb-ah{display:inline-block;margin:10px 0 6px;padding:7px 14px;border-radius:12px;font-weight:900;font-size:15.5px;color:#fff;
    background-color:#7CB342;background-image:linear-gradient(#A5D16B,#7CB342);border-bottom:4px solid #5E8F2A}
  .tcb-li{display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:6px 0;border-top:1px dashed var(--line,#eee);margin-top:6px}
  .tcb-li b{color:#15803d;white-space:nowrap}[data-theme=dark] .tcb-li b{color:#4ade80}
  .tcb-av{margin:8px 0 6px;padding:9px 12px;border-radius:12px;background:#FFF4E0;border:2px solid #F2C98A;border-bottom-width:4px;color:#7A4500;font-size:13.5px;line-height:1.4}
  .tcb-av b{display:block;color:#A35F00;font-size:14.5px;margin-bottom:2px}
  .tcb-buy{grid-column:1 / -1;justify-self:start;display:inline-flex;align-items:center;gap:9px;margin-top:6px;padding:4px 2px;border:0;background:none;color:var(--ink,#1b2140);font:inherit;font-weight:800;font-size:14.5px;cursor:pointer}
  .tcb-buy .bx{width:24px;height:24px;flex:none;display:inline-grid;place-items:center;border:2.5px solid #9AA3B5;border-radius:7px;background:#fff;color:transparent;font-size:16px;line-height:1}
  .tcb-buy.on .bx{background:#22B062;border-color:#22B062;color:#fff}.tcb-buy.on{color:#15803d}.tcb-buy:disabled{opacity:.6}
  .tcb-ah-link{display:block;width:100%;margin:10px 0 0;padding:9px 12px;border-radius:12px;border:2px solid #F5C518;background:#FFFBEA;color:#7A5A00;font-weight:800;font-size:14px;cursor:pointer;text-align:left}
  .tca-tot{font-size:34px;font-weight:900;color:#15803d;margin:2px 0}
  .tca-sel{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
  .tca-dia{margin:14px 0 4px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#888)}
  .tca-it{display:grid;grid-template-columns:44px 1fr auto;gap:4px 10px;align-items:center;padding:8px 0;border-top:1px dashed var(--line,#eee)}
  .tca-it img{width:44px;height:44px;object-fit:contain;border-radius:8px;background:#fff}
  .tca-it small{display:block;color:var(--muted,#888);font-size:12.5px}
  .tca-it b.ah{color:#15803d;white-space:nowrap}
  .tca-x{border:0;background:none;color:var(--muted,#999);font-size:12px;text-decoration:underline;cursor:pointer;padding:0}
  .tcb-stk,.tcb-mej{grid-column:1 / -1}
  .tcb-pend{grid-column:1 / -1;justify-self:stretch;margin-top:8px;padding:11px 16px;border-radius:14px;border:0;color:#fff;font:inherit;font-weight:800;font-size:14.5px;line-height:1.3;cursor:pointer;text-align:center;
    background:linear-gradient(180deg,#F472B6,#E83E8C);box-shadow:0 4px 0 #B8236A,0 6px 14px rgba(232,62,140,.25);text-shadow:0 1px 0 rgba(0,0,0,.12)}
  .tcb-pend:active{transform:translateY(2px);box-shadow:0 2px 0 #B8236A}
  .tcb-pend.on{background:linear-gradient(180deg,#A5D16B,#6FAE3A);box-shadow:0 4px 0 #4F8A25,0 6px 14px rgba(111,174,58,.25);opacity:1}
  .tcb-stk{margin:6px 0 2px;padding:10px 14px;border-radius:14px;background:#E7F5DC;border:2px solid #9CCB7A;color:#2F5F12;font-size:14px;font-weight:600;line-height:1.5}
  .tcb-stk .stk-b{font-size:15.5px;font-weight:800;color:#3D7A17}
  .tcb-stk .stk-c b{color:#15803d;font-size:15.5px}
  .tcb-li.tcb-ls{display:block;border-top:0;margin-top:0;padding-top:0;color:#7A3FA0;font-size:13px}
  .tcb-mej{margin:6px 0 2px;padding:7px 10px;border-radius:10px;background:#FFF4E0;border:1px solid #F2C98A;color:#7A4500;font-size:13px;line-height:1.4}
  .tcb-li.tcb-lm{display:block;border-top:0;margin-top:0;padding-top:0;color:#A35F00;font-size:13px}
  .tcb-chip small{font-size:11.5px;font-weight:700;opacity:.7}
  .tcb-suc{display:inline-block;padding:1px 7px;border-radius:8px;background:#E6F0FF;color:#1D4ED8;font-size:11.5px;font-weight:800;white-space:nowrap}
  .tcb-gh{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:14px 4px 6px;padding:8px 12px;border-radius:12px;
    background:color-mix(in srgb,var(--grape,#FF2E7E) 8%,var(--card,#fff));font-size:13px;color:var(--muted,#666)}
  .tcb-gh b{font-size:15px;color:var(--ink,#1b2140)}
  .tcb-info{color:var(--muted,#777);font-size:13px}
  .tcb-lb{appearance:none;width:100%;background:none;border:0;border-top:1px dashed var(--line,#eee);font:inherit;color:inherit;text-align:left;cursor:pointer}
  .tcb-lb .tcb-ver{font-style:normal;color:var(--grape,#E2367F);font-weight:800;margin-left:4px}.tcb-lb.on{background:color-mix(in srgb,var(--grape,#FF2E7E) 7%,transparent);border-radius:8px}
  .tct-mas2{appearance:none;display:block;margin:12px auto 0;font:inherit;font-size:14px;font-weight:800;cursor:pointer;background:none;border:0;color:var(--grape,#E2367F)}
  .tcb-chips{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0 2px}
  .tcb-chip{appearance:none;font:inherit;cursor:pointer;font-size:13.5px;font-weight:800;padding:6px 13px;border-radius:999px;color:var(--ink,#1b2140);
    background:var(--card,#fff);border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));border-bottom-width:4px}
  .tcb-chip.on{background:var(--grape,#FF2E7E);border-color:#C81D62;color:#fff}
  .tcb-of{display:inline-block;padding:1px 8px;border-radius:8px;background:#FF2E7E;color:#fff;font-size:12px;font-weight:800;white-space:nowrap}
  .tcb-row{display:flex;gap:12px;align-items:center;background:var(--card,#fff);border:2px solid color-mix(in srgb,var(--grape,#FF2E7E) 16%,var(--line,#eee));
    border-bottom-width:5px;border-radius:18px;padding:10px 12px;margin-bottom:9px;cursor:pointer}
  .tcb-row .tch-ph{width:60px;height:60px}
  .tcb-b{min-width:0;flex:1;display:grid;gap:4px}
  .tch-tip{position:absolute;pointer-events:none;background:var(--ink,#222);color:var(--card,#fff);font-size:12px;border-radius:8px;padding:5px 8px;white-space:nowrap;transform:translate(-50%,-110%)}
  `;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // Copa dorada (botón y título de "Mejores precios")
  const COPA = '<svg class="copa" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><defs><linearGradient id="tcOro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE27A"/><stop offset=".55" stop-color="#F5B921"/><stop offset="1" stop-color="#C98A06"/></linearGradient></defs>'
    + '<path fill="url(#tcOro)" stroke="#A86F00" stroke-width="1.1" stroke-linejoin="round" d="M6 3h12v2h3v2.2a4.3 4.3 0 0 1-3.6 4.2A6 6 0 0 1 13 15.8V18h3.2v3H7.8v-3H11v-2.2a6 6 0 0 1-4.4-4.4A4.3 4.3 0 0 1 3 7.2V5h3V3zm0 4H5v.2c0 .9.5 1.7 1.2 2.1A6.6 6.6 0 0 1 6 8V7zm12 0v1c0 .4 0 .9-.2 1.3.7-.4 1.2-1.2 1.2-2.1V7h-1z"/>'
    + '<path d="M9 5.5v3.2a3 3 0 0 0 1.4 2.5" fill="none" stroke="#FFF6C9" stroke-width="1.3" stroke-linecap="round" opacity=".9"/></svg>';
  const BAJA = '<svg class="copa" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#22B062"/><path d="M12 6.5v9M8 12l4 4 4-4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/></svg>';
  // Gráficos de historial ocultos por ahora: la app ya analiza las ofertas pasadas y futuras y se las dice al usuario
  const GRAFICOS = false;
  function boton(ean, nombre, img){
    if (!GRAFICOS) return document.createDocumentFragment();
    if (!ean || !/^\d{6,14}$/.test(String(ean))) return document.createDocumentFragment();
    const b = el('button', 'tch-btn'); b.type = 'button'; b.innerHTML = ICO + '<span>Historial</span>';
    b.title = 'Ver el historial de precios'; b.setAttribute('aria-label', 'Historial de precios de ' + (nombre || 'este producto'));
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); abrir(ean, nombre, img); });
    return b;
  }

  async function sesion(){
    const sb = window.tcSb; if (!sb) return null;
    try { const { data } = await sb.auth.getSession(); return data && data.session ? sb : null; } catch (e) { return null; }
  }

  let abierto = null;
  function cerrar(){ callar(); if (abierto) { abierto.remove(); abierto = null; document.removeEventListener('keydown', esc); } }
  function esc(e){ if (e.key === 'Escape') cerrar(); }

  async function abrir(ean, nombre, img, volver){
    cerrar();
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div', 'tch-hd'), ph = el('div', 'tch-ph'), tx = el('div');
    if (img) { const i = el('img'); i.src = img; i.alt = ''; i.onerror = () => { ph.textContent = '🛒'; }; ph.appendChild(i); } else ph.textContent = '🛒';
    const t = el('div', 'tch-t', nombre || 'Producto'), s = el('div', 'tch-s', 'Historial de precios · código ' + ean);
    tx.append(t, s); hd.append(ph, tx);
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Buscando el historial…'));
    if (volver) { const bk = el('button', 'tch-back', '← Volver a Mejores precios'); bk.type = 'button'; bk.addEventListener('click', volver); m.append(x, bk, hd, cuerpo); }
    else m.append(x, hd, cuerpo);
    ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov); abierto = ov; x.focus();

    const sb = await sesion();
    if (!sb) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Ingresá a tu cuenta para ver el historial de precios.')); return; }
    const desde = new Date(Date.now() - DIAS * 864e5).toISOString().slice(0, 10);
    const [{ data, error }, sepaR] = await Promise.all([
      sb.from('historial_precios').select('super,fecha,hasta,precio,precio_promo,promo,nombre')
        .eq('ean', String(ean)).gte('hasta', desde).order('fecha', { ascending: true }).limit(2000),
      sb.from('sepa_precios').select('cadena,fecha,precio,precio_min,precio_max,promo_precio,promo,sucursales,nombre').eq('ean', String(ean)).then(r => r, () => ({ data: [] })),
    ]);
    const sepa = ((sepaR && sepaR.data) || []).filter(r => r.precio > 0 && !FUERA.has(r.cadena));
    if (abierto !== ov) return;
    cuerpo.innerHTML = '';
    if (error) { cuerpo.appendChild(el('div', 'tch-msg', 'No se pudo leer el historial. Probá de nuevo en un rato.')); return; }
    const filas = (data || []).filter(r => (r.precio_promo || r.precio) > 0 && !FUERA.has(r.super));
    if (!filas.length) cuerpo.appendChild(el('div', 'tch-msg', 'Todavía no hay historial online de este producto. Se empieza a guardar todos los días desde que está en una lista.'));
    if ((!nombre || nombre === 'Producto') && (filas.length || sepa.length)) { const n = filas.length ? filas[filas.length - 1].nombre : sepa[0].nombre; if (n) t.textContent = n; }
    if (filas.length) pintar(cuerpo, filas, desde);
    if (sepa.length) pintarSepa(cuerpo, sepa);
  }

  function pintar(cuerpo, filas, desde){
    const hoy = hoyIso();
    const porT = new Map();
    filas.forEach(r => { if (!porT.has(r.super)) porT.set(r.super, []); porT.get(r.super).push(r); });
    const tiendas = [...porT.keys()];
    const v = r => (r.precio_promo && r.precio_promo < r.precio - 0.5 ? r.precio_promo : r.precio);
    // Resumen: hoy (lo último visto, el más barato), mínimo y máximo del período
    let min = null, max = null;
    filas.forEach(r => { const p = v(r); if (!min || p < min.p) min = { p, r }; if (!max || p > max.p) max = { p, r }; });
    const ultimos = tiendas.map(k => { const rs = porT.get(k); return { k, r: rs[rs.length - 1] }; });
    const fin = ultimos.reduce((a, b) => (a > b.r.hasta ? a : b.r.hasta), '');
    const actuales = ultimos.filter(u => u.r.hasta === fin).sort((a, b) => v(a.r) - v(b.r));
    const act = actuales[0];
    const res = el('div', 'tch-res');
    const kpi = (cls, tit, val, sub) => { const k = el('div', 'tch-k ' + cls); k.append(el('small', '', tit), el('b', '', val), el('em', '', sub)); res.appendChild(k); };
    kpi('', fin === hoy ? 'Hoy' : 'Último (' + ddmm(fin) + ')', fmt(v(act.r)), nom(act.k));
    kpi('low', 'Más bajo', fmt(min.p), nom(min.r.super) + ' · ' + ddmm(min.r.fecha));
    kpi('high', 'Más alto', fmt(max.p), nom(max.r.super) + ' · ' + ddmm(max.r.fecha));
    cuerpo.appendChild(res);
    const ini0 = filas.reduce((a, r) => (r.fecha < a ? r.fecha : a), filas[0].fecha);
    const partes = explicar(filas, porT, v, fin, ini0 < desde ? desde : ini0, act, min, max);
    if (partes.length) {
      const vb = el('button', 'tch-voz'); vb.type = 'button';
      const exp = el('div', 'tch-exp'); exp.hidden = true;
      partes.forEach(pt => { const p = el('p', pt.rec ? 'rec' : '', pt.txt); exp.appendChild(p); });
      const icoOn = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
      const icoOff = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
      const pintarB = on => { vb.classList.toggle('on', on); vb.innerHTML = on ? icoOff : icoOn; const t = on ? 'Detener' : 'Escuchar la explicación'; vb.title = t; vb.setAttribute('aria-label', t); };
      pintarB(false);
      vb.addEventListener('click', () => {
        exp.hidden = false;
        if (hablando()) { callar(); pintarB(false); return; }
        const ok = decir(partes, exp, () => pintarB(false));
        pintarB(ok);
      });
      const hd0 = abierto && abierto.querySelector('.tch-hd > div:last-child'); if (hd0) hd0.appendChild(vb); else cuerpo.appendChild(vb);
      cuerpo.appendChild(exp);
    }

    // Gráfico: un escalón por tienda (el precio se mantiene desde "fecha" hasta "hasta"; si no se vio, la línea se corta)
    const ini = filas.reduce((a, r) => (r.fecha < a ? r.fecha : a), filas[0].fecha), d0 = dia(ini < desde ? desde : ini), d1 = Math.max(dia(fin), d0 + 1);
    const W = 380, H = 210, L = 54, R = 8, T = 10, B = 24;
    const span = max.p - min.p || max.p * .1 || 1, ymin = Math.max(0, min.p - span * .12), ymax = max.p + span * .12;
    const X = d => L + (d - d0) / (d1 - d0) * (W - L - R), Y = p => T + (1 - (p - ymin) / (ymax - ymin)) * (H - T - B);
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'tch-g'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Gráfico del precio en cada tienda desde el ' + ddmm(ini));
    const add = (tag, at, txt) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([a, b]) => e.setAttribute(a, b)); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
    for (let i = 0; i <= 3; i++) {
      const p = ymin + (ymax - ymin) * i / 3, y = Y(p);
      add('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': .12 });
      add('text', { x: L - 6, y: y + 4, 'text-anchor': 'end' }, fmt(p).replace('$ ', '$'));
    }
    const nT = Math.min(4, d1 - d0);
    for (let i = 0; i <= nT; i++) {
      const d = Math.round(d0 + (d1 - d0) * i / nT), iso = new Date(d * 864e5).toISOString().slice(0, 10);
      add('text', { x: X(d), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === nT ? 'end' : 'middle' }, ddmm(iso));
    }
    const ley = el('div', 'tch-ley');
    tiendas.forEach((k, i) => {
      const c = PALETA[i % PALETA.length], rs = porT.get(k);
      let dpath = '', prevFin = null;
      rs.forEach(r => {
        const a = Math.max(dia(r.fecha), d0), b = r.hasta === fin ? dia(fin) : dia(r.hasta) + 1, y = Y(v(r));
        if (b < d0) return;
        const xa = X(a), xb = X(Math.min(Math.max(b, a), d1));
        dpath += (prevFin !== null && prevFin >= a - 1 ? ` L${xa.toFixed(1)},${y.toFixed(1)}` : ` M${xa.toFixed(1)},${y.toFixed(1)}`) + ` L${Math.max(xb, xa + 3).toFixed(1)},${y.toFixed(1)}`;
        prevFin = dia(r.hasta);
        if (r.precio_promo && r.precio_promo < r.precio - 0.5) add('circle', { cx: xa, cy: y, r: 3.2, fill: c });
      });
      add('path', { d: dpath, fill: 'none', stroke: c, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      const s = el('span'); const dot = el('i'); dot.style.background = c; s.append(dot, nom(k)); ley.appendChild(s);
    });
    cuerpo.append(ley, svg);

    // Tabla por tienda: precio actual, el más bajo y cuántas veces estuvo en oferta
    const tab = el('table', 'tch-tab'), th = el('tr');
    ['Tienda', 'Último', 'Más bajo', 'Ofertas'].forEach(h => th.appendChild(el('th', '', h)));
    const thead = el('thead'); thead.appendChild(th); tab.appendChild(thead);
    const tb = el('tbody');
    ultimos.sort((a, b) => v(a.r) - v(b.r)).forEach(u => {
      const rs = porT.get(u.k), mn = rs.reduce((a, r) => (v(r) < v(a) ? r : a), rs[0]);
      const tr = el('tr'), td1 = el('td'); td1.appendChild(el('b', '', nom(u.k)));
      if (u.r.hasta !== fin) td1.appendChild(el('div', 'tch-s', 'visto hasta el ' + ddmm(u.r.hasta)));
      const td2 = el('td', '', fmt(v(u.r)));
      if (u.r.precio_promo && u.r.precio_promo < u.r.precio - 0.5) { td2.appendChild(document.createElement('br')); td2.appendChild(el('span', 'of', String(u.r.promo || 'oferta').split(' · ')[0])); }
      const td3 = el('td', '', fmt(v(mn))); td3.appendChild(el('div', 'tch-s', ddmm(mn.fecha)));
      tr.append(td1, td2, td3, el('td', '', String(rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length)));
      tb.appendChild(tr);
    });
    tab.appendChild(tb); cuerpo.appendChild(tab);
    const desdeTxt = ddmm(ini);
    cuerpo.appendChild(el('div', 'tch-n', `Precios online guardados todos los días desde el ${desdeTxt}. Los puntos marcan los días con oferta. Precio con la oferta aplicada (en promos de “llevando N”, el precio por unidad llevando N).`));
  }

  // Precio en las sucursales de cada cadena, de la base oficial Precios Claros (SEPA): mediana entre sucursales de CABA y GBA
  function pintarSepa(cuerpo, rows){
    const fecha = rows.reduce((a, r) => (r.fecha > a ? r.fecha : a), '');
    const sec = el('div', 'tcs');
    const h = el('div', 'tcs-h'); h.append(el('b', '', '📍 Precio en sucursal'), el('span', '', 'Precios Claros · ' + ddmm(fecha)));
    sec.appendChild(h);
    const tab = el('table', 'tch-tab'), th = el('tr');
    ['Cadena', 'Precio', 'Con promo'].forEach(x => th.appendChild(el('th', '', x)));
    const thead = el('thead'); thead.appendChild(th); tab.appendChild(thead);
    const tb = el('tbody');
    rows.forEach(sepaFix);
    const efectivo = r => (r.promo_precio && r.promo_precio < r.precio ? r.promo_precio : r.precio);
    const mejor = Math.min(...rows.map(efectivo));
    rows.slice().sort((a, b) => a.precio - b.precio).forEach(r => {
      const tr = el('tr'), td1 = el('td'); td1.appendChild(el('b', '', nom(r.cadena)));
      td1.appendChild(el('div', 'tch-s', r.sucursales + (r.sucursales === 1 ? ' sucursal' : ' sucursales')));
      const td2 = el('td', !r.promo_precio && r.precio <= mejor + 0.5 ? 'tcs-best' : '', fmt(r.precio));
      if (r.precio_max > r.precio_min + 0.5) td2.appendChild(el('div', 'tch-s', fmt(r.precio_min) + '–' + fmt(r.precio_max).replace('$ ', '')));
      const td3 = el('td');
      if (r.promo_precio) { td3.appendChild(el('b', r.promo_precio <= mejor + 0.5 ? 'tcs-best' : '', fmt(r.promo_precio))); if (r.promo) td3.appendChild(el('div', 'tch-s', r.promo)); }
      else td3.textContent = '—';
      tr.append(td1, td2, td3); tb.appendChild(tr);
    });
    tab.appendChild(tb); sec.appendChild(tab);
    sec.appendChild(el('div', 'tch-n', 'Precio de lista típico (mediana) en las sucursales de CABA y Gran Buenos Aires, y la mejor promo informada. Puede diferir del precio online. Fuente: Precios Claros – SEPA, Secretaría de Comercio (datos abiertos, CC BY 4.0).'));
    cuerpo.appendChild(sec);
  }

  // ---------- Siempre los mejores precios de una lista ----------
  let ultMejores = null;
  // Precios Claros (SEPA): la mejor OFERTA de cada producto en cada cadena desde "desde" (sucursal, solo promos válidas)
  async function leerSepaMin(sb, eans, desde) {
    const sepaMin = new Map();   // ean|cadena -> { p, a, b, promo }
    try {
      for (let i = 0; i < eans.length; i += 25) {
        for (let off = 0; off < 20000; off += 1000) {
          const { data, error } = await sb.from('sepa_historial').select('ean,cadena,fecha,precio,promo_precio,promo').in('ean', eans.slice(i, i + 25)).gte('fecha', desde).order('fecha').range(off, off + 999);
          if (error) throw error;
          (data || []).forEach(r => {
            if (FUERA.has(r.cadena)) return; sepaFix(r);
            if (!(r.promo_precio > 0)) return;   // solo ofertas (sepaFix ya descartó las que no sirven)
            const p = r.promo_precio, pct = r.precio > p ? 1 - p / r.precio : 0;
            const k = r.ean + '|' + r.cadena, m = sepaMin.get(k);
            if (!m || pct > m.pct + 0.005) sepaMin.set(k, { p, reg: r.precio, pct, a: r.fecha, b: r.fecha, promo: r.promo || '' });
            else if (Math.abs(pct - m.pct) <= 0.005 && dia(r.fecha) <= dia(m.b) + 1) m.b = r.fecha;
          });
          if (!data || data.length < 1000) break;
        }
      }
    } catch (e) { /* sin SEPA: se usa solo el historial online */ }
    return sepaMin;
  }

  async function leerHistorial(sb, eans, desde){
    const filas = [];
    for (let i = 0; i < eans.length; i += 25) {
      const lote = eans.slice(i, i + 25);
      for (let off = 0; off < 20000; off += 1000) {
        const { data, error } = await sb.from('historial_precios').select('ean,super,fecha,hasta,precio,precio_promo,promo,nombre')
          .in('ean', lote).gte('hasta', desde).order('fecha', { ascending: true }).range(off, off + 999);
        if (error) throw error;
        filas.push(...(data || []).filter(r => !FUERA.has(r.super)));
        if (!data || data.length < 1000) break;
      }
    }
    return filas;
  }
  function analizar(rs){
    const v = r => (r.precio_promo && r.precio_promo < r.precio - 0.5 ? r.precio_promo : r.precio);
    rs = rs.filter(r => v(r) > 0);
    if (!rs.length) return null;
    const min = Math.min(...rs.map(v)), fin = rs.reduce((a, r) => (r.hasta > a ? r.hasta : a), '');
    // Ventanas en las que estuvo a su precio más bajo (o casi: hasta 1% arriba), por tienda, juntando días seguidos
    const vent = [];
    rs.filter(r => v(r) <= min * 1.01 + 0.5).sort((a, b) => (a.super > b.super ? 1 : a.super < b.super ? -1 : a.fecha < b.fecha ? -1 : 1)).forEach(r => {
      const u = vent[vent.length - 1];
      if (u && u.k === r.super && dia(r.fecha) <= dia(u.b) + 1) { if (r.hasta > u.b) u.b = r.hasta; u.p = Math.min(u.p, v(r)); }
      else vent.push({ k: r.super, a: r.fecha, b: r.hasta, p: v(r) });
    });
    vent.sort((a, b) => a.p - b.p || (a.a < b.a ? -1 : 1));
    const hoyRs = rs.filter(r => r.hasta === fin).sort((a, b) => v(a) - v(b));
    const hoy = hoyRs[0] ? { k: hoyRs[0].super, p: v(hoyRs[0]), of: hoyRs[0].precio_promo && hoyRs[0].precio_promo < hoyRs[0].precio - 0.5 } : null;
    // Tienda que más días lo tuvo más barato
    const tiendas = [...new Set(rs.map(r => r.super))], dias = {};
    const d0 = dia(rs.reduce((a, r) => (r.fecha < a ? r.fecha : a), rs[0].fecha)), d1 = dia(fin);
    let tot = 0;
    for (let d = d0; d <= d1; d++) {
      let m = null;
      tiendas.forEach(k => { const r = rs.find(x => x.super === k && dia(x.fecha) <= d && d <= dia(x.hasta)); if (r && (!m || v(r) < m.p - 0.5)) m = { k, p: v(r) }; });
      if (m) { dias[m.k] = (dias[m.k] || 0) + 1; tot++; }
    }
    const lider = Object.entries(dias).sort((a, b) => b[1] - a[1])[0];
    const maxR = rs.reduce((a, r) => (v(r) > v(a) ? r : a), rs[0]);
    const max = v(maxR), nOf = rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length;
    return { min, max, maxR, nOf, vent, hoy, fin, actual: fin >= isoDe(dia(hoyIso()) - 1), lider: lider && tiendas.length > 1 ? { k: lider[0], d: lider[1], tot } : null, nT: tiendas.length };
  }
  const rangoCorto = (a, b) => a === b ? 'el ' + ddmm(a) : 'del ' + ddmm(a) + ' al ' + ddmm(b);

  // ---------- Mis ahorros reales (tabla compras) ----------
  const hoyLocal = () => { const d = new Date(Date.now() - 3 * 3600e3); return d.toISOString().slice(0, 10); };
  // Compras de hoy, compartidas entre "Siempre los mejores precios" y "Comparar precios": se marcan en uno y se ven en el otro
  let comprasHoy = null;   // { dia, map, prom }
  function comprasDeHoy(sb){
    const dia = hoyLocal();
    if (comprasHoy && comprasHoy.dia === dia) return comprasHoy.prom;
    const map = new Map();
    const prom = (async () => {
      try { const r = await sb.from('compras').select('id,super,ean').eq('fecha', dia); (r.data || []).forEach(x => map.set(x.super + '|' + x.ean, x.id)); } catch (e) { }
      return map;
    })();
    comprasHoy = { dia, map, prom };
    return prom;
  }
    // Botón "✓ Lo compré" para usar desde la app (Comparar precios): fila = { super, ean, nombre, imagen, cantidad, pagado, normal, promo }
  function compreBoton(fila){
    if (!COMPRAS_ACTIVAS) { const v = el('span'); v.hidden = true; return v; }
    const b = botonCompre(null, fila);
    sesion().then(sb => sb && comprasDeHoy(sb)).then(m => { if (m) { b._compradas = m; b._pintar(); } });
    return b;
  }
  // "Lo compré" y "Mis ahorros" quedan apagados hasta que se defina la carga de compras con tickets / QR / mails
  const COMPRAS_ACTIVAS = false;
  function botonCompre(compradas, fila){
    if (!COMPRAS_ACTIVAS) { const v = el('span'); v.hidden = true; return v; }
    const b = el('button', 'tcb-buy'); b.type = 'button'; b._compradas = compradas; b.dataset.k = fila.super + '|' + fila.ean;
    b.setAttribute('role', 'checkbox');
    const key = fila.super + '|' + fila.ean, pintar = () => { const m = b._compradas, on = !!(m && m.has(key)); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
      b.innerHTML = '<span class="bx">✓</span><span></span>'; b.lastChild.textContent = on ? 'Comprado hoy' : 'Lo compré'; };
    b._pintar = pintar; pintar();
    b.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      const sb = await sesion(); const compradas = b._compradas; if (!sb || !compradas) return;
      b.disabled = true;
      try {
        if (compradas.has(key)) {
          const r = await sb.from('compras').delete().eq('id', compradas.get(key)); if (r.error) throw r.error;
          compradas.delete(key);
        } else {
          const r = await sb.from('compras').upsert(Object.assign({ fecha: hoyLocal(), app: 'super' }, fila), { onConflict: 'user_id,fecha,super,ean' }).select('id').single();
          if (r.error) throw r.error;
          compradas.set(key, r.data.id);
        }
      } catch (err) { console.warn('compras', err); b.textContent = /compras|PGRST205|404/.test(String(err && (err.message || err.code))) ? 'Falta crear la tabla de compras' : 'No se pudo guardar'; b.disabled = false; return; }
      b.disabled = false;
      document.querySelectorAll('.tcb-buy').forEach(o => { if (o.dataset.k === key && o._pintar) o._pintar(); });
    });
    b.addEventListener('keydown', e => e.stopPropagation());
    return b;
  }
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  async function misAhorros(volver, mesSel){
    cerrar();
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div'); hd.style.paddingRight = '40px';
    hd.append(el('div', 'tch-t', '💰 Mis ahorros'), el('div', 'tch-s', 'Lo que marcaste "✓ Lo compré" en Siempre los mejores precios, contra el precio normal de cada súper ese día'));
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Sumando tus compras…'));
    m.append(x, hd, cuerpo); ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc); document.body.appendChild(ov); abierto = ov;
    const sb = await sesion();
    if (!sb) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Ingresá a tu cuenta para ver tus ahorros.')); return; }
    const desde = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 7) + '-01';
    const r = await sb.from('compras').select('id,fecha,super,ean,nombre,imagen,cantidad,pagado,normal,promo').gte('fecha', desde).order('fecha', { ascending: false }).order('creado', { ascending: false }).limit(5000);
    if (abierto !== ov) return;
    cuerpo.innerHTML = '';
    if (r.error) { cuerpo.appendChild(el('div', 'tch-msg', /compras|PGRST205/.test(r.error.message + r.error.code) ? 'Todavía no está creada la tabla de compras.' : 'No se pudieron leer tus compras.')); return; }
    const rows = r.data || [];
    if (volver) { const v = el('button', 'tct-mas2', '‹ Volver a Siempre los mejores precios'); v.type = 'button'; v.addEventListener('click', volver); cuerpo.appendChild(v); }
    if (!rows.length) { cuerpo.appendChild(el('div', 'tch-msg', 'Todavía no marcaste compras. En "Siempre los mejores precios", tocá "✓ Lo compré" en cada producto que compres y acá vas a ver cuánto ahorraste.')); return; }
    const mesHoy = hoyLocal().slice(0, 7), anio = mesHoy.slice(0, 4);
    const meses = [...new Set(rows.map(x => x.fecha.slice(0, 7)))];
    if (meses.indexOf(mesHoy) < 0) meses.unshift(mesHoy);
    const sel = mesSel || mesHoy;
    const suma = xs => xs.reduce((a, y) => ({ p: a.p + Number(y.pagado), n: a.n + Number(y.normal) }), { p: 0, n: 0 });
    const delMes = rows.filter(y => y.fecha.slice(0, 7) === sel), t = suma(delMes), ta = suma(rows.filter(y => y.fecha.slice(0, 4) === anio));
    const nomMes = k => MESES_L[Number(k.slice(5, 7)) - 1] + (k.slice(0, 4) !== anio ? ' ' + k.slice(0, 4) : '');
    const chips = el('div', 'tca-sel');
    meses.forEach(k => { const b = el('button', 'tcb-chip' + (k === sel ? ' on' : ''), nomMes(k)); b.type = 'button'; b.addEventListener('click', () => misAhorros(volver, k)); chips.appendChild(b); });
    const card = el('div', 'tcb-card');
    card.appendChild(el('div', 'tcb-t', 'Ahorraste en ' + nomMes(sel)));
    const tot = el('div', 'tca-tot'); tot.textContent = fmt(t.n - t.p); card.appendChild(tot);
    const r0 = el('div', 'tcb-r'); r0.append('Pagaste ', el('b', '', fmt(t.p)), ' por compras que a precio normal salían ', el('b', '', fmt(t.n)) , t.n > 0 ? ' (' + Math.round((t.n - t.p) / t.n * 100) + '% menos)' : ''); card.appendChild(r0);
    const porS = {}; delMes.forEach(y => { const z = porS[y.super] || (porS[y.super] = { p: 0, n: 0, c: 0 }); z.p += Number(y.pagado); z.n += Number(y.normal); z.c++; });
    Object.entries(porS).sort((a, b) => (b[1].n - b[1].p) - (a[1].n - a[1].p)).forEach(([k, z]) => {
      const li = el('div', 'tcb-li'); li.append(el('span', '', nom(k) + ' · ' + z.c + (z.c === 1 ? ' producto' : ' productos')), el('b', '', fmt(z.n - z.p))); card.appendChild(li);
    });
    const r2 = el('div', 'tcb-ah'); r2.textContent = 'En lo que va de ' + anio + ': ahorraste ' + fmt(ta.n - ta.p); card.appendChild(r2);
    cuerpo.append(chips, card);
    let dia = '';
    delMes.forEach(y => {
      if (y.fecha !== dia) { dia = y.fecha; const [, mm, dd] = y.fecha.split('-'); cuerpo.appendChild(el('div', 'tca-dia', dd + '/' + mm)); }
      const it = el('div', 'tca-it'), ph = el('div');
      if (y.imagen) { const i = el('img'); i.src = y.imagen; i.alt = ''; i.onerror = () => { i.remove(); }; ph.appendChild(i); } else ph.textContent = '🛒';
      const tx = el('div'); tx.append(el('div', '', y.nombre || y.ean));
      const sm = el('small', '', nom(y.super) + (Number(y.cantidad) > 1 ? ' · ' + Number(y.cantidad) + ' unidades' : '') + ' · pagaste ' + fmt(y.pagado) + (y.promo ? ' (' + y.promo + ')' : ''));
      tx.appendChild(sm);
      const q = el('button', 'tca-x', 'quitar'); q.type = 'button';
      q.addEventListener('click', async () => { if (!confirm('¿Quitar esta compra de tus ahorros?')) return; const d = await sb.from('compras').delete().eq('id', y.id); if (!d.error) { if (comprasHoy && y.fecha === comprasHoy.dia) comprasHoy.map.delete(y.super + '|' + y.ean); misAhorros(volver, sel); } });
      tx.appendChild(q);
      const ah = Number(y.normal) - Number(y.pagado);
      it.append(ph, tx, el('b', 'ah', ah > 0.5 ? '−' + fmt(ah) : '—'));
      cuerpo.appendChild(it);
    });
  }

  async function mejores(items, titulo, opts){
    cerrar();
    const prods = []; const vistos = new Set();
    (items || []).forEach(it => { const e = String(it.ean || '').replace(/\D/g, ''); if (/^\d{6,14}$/.test(e) && !vistos.has(e)) { vistos.add(e); prods.push({ ean: e, name: it.name || it.nombre || 'Producto', img: it.img || it.imagen || '', qty: Math.max(1, parseInt(it.qty || it.cantidad, 10) || 1) }); } });
    const ov = el('div', 'tch-ov'), m = el('div', 'tch-m'); m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    const x = el('button', 'tch-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    const hd = el('div'); const tt = el('div', 'tch-t'); tt.innerHTML = COPA + ' Siempre los mejores precios'; tt.style.display = 'flex'; tt.style.alignItems = 'center'; tt.style.gap = '8px';
    hd.append(tt, el('div', 'tch-s', (titulo ? titulo + ' · ' : '') + prods.length + (prods.length === 1 ? ' producto' : ' productos') + ' · últimos ' + DIAS + ' días'));
    hd.style.paddingRight = '40px';
    const cuerpo = el('div'); cuerpo.appendChild(el('div', 'tch-msg', 'Analizando el historial de cada producto…'));
    m.append(x, hd, cuerpo); ov.appendChild(m);
    ov.addEventListener('click', e => { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov); abierto = ov;
    const volver = () => mejores(items, titulo);
    if (!prods.length) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Esta lista no tiene productos con código de barras.')); return; }
    const sb = await sesion();
    if (!sb) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'Ingresá a tu cuenta para ver los mejores precios.')); return; }
    const desde = new Date(Date.now() - DIAS * 864e5).toISOString().slice(0, 10);
    const clave = prods.map(p => p.ean).join(',');
    let filas;
    if (ultMejores && ultMejores.clave === clave && Date.now() - ultMejores.t < 5 * 60e3) filas = ultMejores.filas;
    else {
      try { filas = await leerHistorial(sb, prods.map(p => p.ean), desde); } catch (e) { if (abierto === ov) { cuerpo.innerHTML = ''; cuerpo.appendChild(el('div', 'tch-msg', 'No se pudo leer el historial. Probá de nuevo en un rato.')); } return; }
      ultMejores = { clave, filas, t: Date.now() };
    }
    if (abierto !== ov) return;
    const sepaMin = await leerSepaMin(sb, prods.map(p => p.ean), desde);
    if (abierto !== ov) return;
    const porE = new Map(); filas.forEach(r => { if (!porE.has(r.ean)) porE.set(r.ean, []); porE.get(r.ean).push(r); });
    opts = opts || {}; opts._compradas = COMPRAS_ACTIVAS ? await comprasDeHoy(sb) : null;
    if (abierto !== ov) return;
    cuerpo.innerHTML = '';
    const caja = ahorroPorTienda(prods, porE, sepaMin, volver, opts);
    if (caja.childElementCount) cuerpo.appendChild(caja);
    else cuerpo.appendChild(el('div', 'tch-msg', 'Todavía no hay precios de hoy para estos productos. Se guardan todos los días desde que están en la lista.'));
  }

  // Precio por kilo o litro, calculado con el tamaño del nombre ("500 ml", "170 g", "6 x 1,5 L") y el precio de hoy
  function porMedida(nombre, precio){
    const t = String(nombre || '').toLowerCase().replace(/,/g, '.');
    const m = t.match(/(?:(\d+)\s*x\s*)?(\d+(?:\.\d+)?)\s*(kgs?|kilos?|grs?|gramos|g|lts?|litros?|l|ml|cc|cm3)\b/);
    if (!m || !(precio > 0)) return '';
    let cant = (+m[1] || 1) * parseFloat(m[2]), u = m[3], med = 'litro';
    if (/^(kg|kgs|kilo|kilos)$/.test(u)) med = 'kilo';
    else if (/^(g|gr|grs|gramos)$/.test(u)) { cant /= 1000; med = 'kilo'; }
    else if (/^(ml|cc|cm3)$/.test(u)) cant /= 1000;
    if (!(cant > 0)) return '';
    if (/perfu/i.test(location.hostname)) { const c = Math.round(precio / cant / 10); return c >= 1 ? fmt(c) + ' cada 100 ' + (med === 'kilo' ? 'g' : 'ml') : ''; }   // perfumería: cada 100 g o 100 ml
    const v = Math.round(precio / cant);
    return v >= 1 ? fmt(v) + ' el ' + med : '';
  }
  // ---------- Siempre los mejores precios: ahorro de la lista en una tienda, por prioridad ----------
  // Estrategia: toda la lista en UNA tienda (la elegida), cada producto en el día justo:
  // en oferta hoy → comprá hoy; tuvo una oferta más baja en 30 días → esperá la oferta; sin ofertas → comprá hoy.
  // Ahorro contra el precio normal de hoy en esa tienda. Las otras tiendas, solo como dato informativo.
  const SUPERS = new Set(['coto', 'carrefour', 'changomas', 'vea', 'jumbo', 'disco', 'dia']);
  // Cuántas unidades pide la promo: "Llevando 3", "3x2", "2° al 70%" / "70% 2da" (1 si no es por cantidad)
  function llevaDe(t) {
    t = String(t || ''); let m;
    if ((m = /llevando\s*(\d+)/i.exec(t))) return +m[1];
    if ((m = /\b(\d)\s*x\s*(\d)\b/i.exec(t)) && +m[1] > +m[2]) return +m[1];
    if ((m = /\b(\d)\s*[°ºa]?\s*(?:unidad\s*)?al\s*\d+\s*%/i.exec(t))) return +m[1];
    if (/\d+\s*%\s*(?:en\s*(?:la\s*)?)?2(?:da|°|º)/i.test(t)) return 2;
    return 1;
  }
  function ahorroPorTienda(prods, porE, sepaMin, volver, opts) {
    opts = opts || {};
    const v = r => (r.precio_promo && r.precio_promo < r.precio - 0.5 ? r.precio_promo : r.precio);
    const ayer = isoDe(dia(hoyIso()) - 1);
    const rango = (a, b) => a === b ? 'el ' + ddmm(a) : 'del ' + ddmm(a) + ' al ' + ddmm(b);
    const corta = t => String(t || '').split(' · ')[0].trim().slice(0, 22);
    // Por producto: hoy en cada tienda y mínimo de 30 días en cada tienda (online o sucursal)
    const info = prods.map(p => {
      const rs = (porE.get(p.ean) || []).filter(r => v(r) > 0 && !FUERA.has(r.super)), hoy = {}, min = {};
      // Precio de hoy de cada tienda: su registro MÁS RECIENTE (si sigue vigente), no el más barato de los últimos días:
      // si ayer terminó una oferta y hoy hay otra, vale la de hoy (igual que la comparación de la lista)
      const ult = {};
      rs.forEach(r => { const u = ult[r.super]; if (!u || r.hasta > u.hasta || (r.hasta === u.hasta && r.fecha > u.fecha)) ult[r.super] = r; });
      Object.values(ult).forEach(r => { if (r.hasta >= ayer) hoy[r.super] = { p: v(r), reg: r.precio > 0 ? r.precio : v(r), of: r.precio_promo && r.precio_promo < r.precio - 0.5, promo: r.promo || '' }; });
      // Mejor oferta de los últimos 30 días en cada tienda: SOLO precios en oferta (un precio normal más viejo y más bajo,
      // por la inflación, no es una oferta y no es motivo para esperar)
      // La mejor es la de MAYOR % de descuento, no el precio más bajo: con la inflación el producto sube y la misma oferta cuesta más
      rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).forEach(r => {
        const m = min[r.super], pct = 1 - v(r) / r.precio;
        const fin = r.hasta >= ayer && ult[r.super] === r ? hoyIso() : r.hasta;   // si hay una fila más nueva, esa oferta ya terminó
        if (!m || pct > m.pct + 0.005) min[r.super] = { p: v(r), pct, a: r.fecha, b: fin, promo: r.promo || '' };
        else if (Math.abs(pct - m.pct) <= 0.005) { if (r.fecha < m.a) m.a = r.fecha; if (fin > m.b) m.b = fin; }
      });
      sepaMin.forEach((m, key) => { const [e, k] = key.split('|'); if (e === p.ean && m.pct && (!min[k] || m.pct > min[k].pct + 0.005)) min[k] = { p: m.p, pct: m.pct, a: m.a, b: m.b, suc: true, promo: m.promo }; });
      return { p, hoy, min, conH: rs.length > 0 || [...sepaMin.keys()].some(k => k.startsWith(p.ean + '|')) };
    });
    const cuenta = {}; info.forEach(x => Object.keys(x.hoy).forEach(k => { cuenta[k] = (cuenta[k] || 0) + 1; }));
    // Solo tiendas del rubro de la lista: en Super Cart, los súper (no las farmacias que venden algún producto suelto)
    // Primero el súper principal del usuario (Mi cuenta); si no eligió, Coto
    const ppal = window.tcSuperPrincipal || 'coto', antes = (a, b) => (b === ppal) - (a === ppal) || cuenta[b] - cuenta[a];
    let orden = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]);
    if (orden.length) { const sup = SUPERS.has(orden[0]); orden = orden.filter(k => SUPERS.has(k) === sup).sort(antes); }
    const caja = el('div');
    if (!orden.length) return caja;
    const chips = el('div', 'tcb-chips'), zona = el('div');
    caja.append(chips, zona);
    const foto = p => { const ph = el('div', 'tch-ph'); if (p.img) { const i = el('img'); i.src = p.img; i.alt = ''; i.onerror = () => { ph.textContent = '🛒'; }; ph.appendChild(i); } else ph.textContent = '🛒'; return ph; };
    const pintar = k => {
      [...chips.children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
      const rubro = k2 => k2 !== k && SUPERS.has(k) === SUPERS.has(k2);
      const xs = [], fuera = []; let base = 0;
      info.forEach(({ p, hoy, min, conH }) => {
        const h = hoy[k];
        if (!h) { fuera.push({ p, hoy, conH }); return; }
        const q = p.qty; base += h.reg * q;
        // La estrategia es UNA tienda (la elegida) en el día justo: 0) en oferta hoy → comprá hoy;
        // 2) tuvo una oferta más baja en los últimos 30 días → esperá la oferta; 4) sin ofertas → comprá hoy.
        // Las otras tiendas quedan como dato informativo (x.otra), no cambian la recomendación.
        let x;
        const mk = min[k];
        if (h.of) {
          // Promos "llevando N" (2x1, 3x2, 2° al 70%): solo valen de a N unidades; si la lista no completa la promo, se sugiere llevar las que faltan
          const L = llevaDe(h.promo), enP = L > 1 ? Math.floor(q / L) * L : q, lleva = L > 1 && enP < q ? Math.ceil(q / L) * L : 0;
          x = { p, cat: 0, kc: k, precio: h.p, h, ah: (h.reg - h.p) * enP,
            stock: lleva ? { n: L, lleva, mas: lleva - q, enP, extra: (h.reg - h.p) * (lleva - enP) } : null,
            // en oferta hoy, pero en los últimos 30 días tuvo una oferta SUPERADORA (al menos 5 puntos más de descuento): se avisa
            mejor: mk && mk.pct >= (1 - h.p / h.reg) + 0.05 ? Object.assign({}, mk, { hoyPct: 1 - h.p / h.reg, est: h.reg * (1 - mk.pct) }) : null };
        }
        // Hoy sin oferta y tuvo una en 30 días: si vuelve ese % de descuento, hoy pagaría el precio normal de HOY con ese descuento
        else if (mk && mk.pct >= 0.05) { const est = h.reg * (1 - mk.pct); x = { p, cat: 2, kc: k, precio: est, h, w: mk, ah: Math.max(0, (h.p - est) * q) }; }
        else x = { p, cat: 4, kc: k, precio: h.p, h, ah: 0 };
        let o = null; Object.entries(hoy).forEach(([k2, y]) => { if (rubro(k2) && y.p < x.precio - 0.5 && (!o || y.p < o.p)) o = Object.assign({ k: k2 }, y); });
        if (o) { x.otra = o; x.extra = (x.precio - o.p) * q; }
        xs.push(x);
      });
      const suma = c => xs.filter(x => x.cat === c).reduce((a, x) => a + x.ah, 0), n = c => xs.filter(x => x.cat === c).length;
      const tot = xs.reduce((a, x) => a + x.ah, 0);
      zona.innerHTML = '';
      // Card de ahorro
      const card = el('div', 'tcb-card');
      card.appendChild(el('div', 'tcb-t', 'Tu ahorro comprando tu lista en ' + nom(k)));
      // Ticket: total sin ofertas − descuentos de hoy = total a pagar hoy, con el % ahorrado
      const ahHoy = suma(0), ahEsp = suma(2), pagar = base - ahHoy, pct = base > 0 ? Math.round(ahHoy / base * 100) : 0;
      const tk = el('div', 'tcb-tk');
      const fila = (t, v, cls) => { const r = el('div', 'tcb-tkr' + (cls ? ' ' + cls : '')); r.append(el('span', '', t), el('b', '', v)); tk.appendChild(r); };
      fila('Total de tu compra sin ofertas', fmt(base));
      fila('🔥 Descuentos de hoy (' + n(0) + (n(0) === 1 ? ' producto' : ' productos') + ')', ahHoy > 0.5 ? '− ' + fmt(ahHoy) : fmt(0), 'desc');
      const pg = el('div', 'tcb-pagar'); pg.append(el('span', '', 'Total a pagar hoy'), el('b', '', fmt(pagar))); tk.appendChild(pg);
      if (pct > 0) { const bd = el('div', 'tcb-pct'); bd.append(el('b', '', pct + '%'), el('span', '', ' de ahorro: te ahorrás ' + fmt(ahHoy))); tk.appendChild(bd); }
      else tk.appendChild(el('div', 'tcb-r', 'Hoy no hay ofertas para tu lista en ' + nom(k) + '.'));
      card.appendChild(tk);
      if (fuera.length) card.appendChild(el('div', 'tcb-r tcb-sin', '⚠️ El total no incluye ' + (fuera.length === 1 ? '1 producto que falta' : fuera.length + ' productos que faltan') + ' en ' + nom(k) + ': ' + (fuera.length === 1 ? 'lo ves' : 'los ves') + ' abajo.'));
      if (n(2) && ahEsp > 0.5) card.appendChild(el('div', 'tcb-r tcb-sin', '⏳ Si podés esperar la oferta de ' + n(2) + (n(2) === 1 ? ' producto' : ' productos') + ', ahorrás ' + fmt(ahEsp) + ' más: ' + (n(2) === 1 ? 'lo ves' : 'los ves') + ' abajo.'));
      if (n(4)) card.appendChild(el('div', 'tcb-r tcb-sin', '✅ ' + n(4) + (n(4) === 1 ? ' producto no tuvo' : ' productos no tuvieron') + ' ofertas en ' + DIAS + ' días: comprá hoy.'));
      const conOtra = xs.filter(x => x.otra), extra = conOtra.reduce((a, x) => a + x.extra, 0);
      zona.appendChild(card);
      // Cards de producto, agrupadas por la tienda donde conviene comprarlo (primero la elegida)
      const tarjeta = x => {
        const { p, cat, kc, h } = x, c = el('div', 'tcm-c'); c.setAttribute('role', 'button'); c.tabIndex = 0;
        c.append(foto(p), el('div', 'tcm-n', (p.qty > 1 ? p.qty + ' × ' : '') + p.name));
        { const pm = porMedida(p.name, h && h.p); if (pm) c.querySelector('.tcm-n').appendChild(el('small', 'tcm-m', pm)); }
        const ok = cat === 0 || cat === 4;
        const st = el(cat === 2 && window.tcPendiente && p.ean ? 'button' : 'div', 'tcm-st ' + (ok ? 'ok' : 'esp'));
        st.textContent = cat === 0 ? '🔥 En oferta hoy' + (corta(h.promo) ? ' · ' + corta(h.promo) : '') : cat === 4 ? '✓ Sin ofertas en ' + DIAS + ' días' : '⏳ Esperá la oferta en ' + nom(kc);
        c.appendChild(st);
        // La etiqueta "⏳ Esperá la oferta en Coto" es el botón para pasarlo a Pendientes (avisa cuando entra en oferta en este súper)
        if (st.tagName === 'BUTTON') {
          st.type = 'button'; st.classList.add('tcm-pb');
          const pintarP = () => { const ps = window.tcPendDe ? window.tcPendDe(p.ean) : null; st.classList.toggle('on', !!ps);
            st.textContent = ps ? '✓ Ya está en Pendientes · Sacar' : '⏳ Esperá la oferta en ' + nom(kc) + ' · 🔔 Avisame';
            st.disabled = false; st.title = ps ? 'Tocá para sacarlo de Pendientes: vuelve a tu lista' : 'Lo pasamos a Pendientes y te avisamos por mail cuando entre en oferta en ' + nom(kc); };
          const mot = () => ({ pct: x.w && x.w.pct, a: x.w && x.w.a, b: x.w && x.w.b, s: k, promo: x.w && x.w.promo, hoy: 0, hoyP: h.p, est: x.precio, ah: x.ah, otra: x.otra ? { k: x.otra.k, p: x.otra.p } : null });
          // Casilla para elegir varios y pasarlos juntos (barra arriba de la sección)
          const ck = el('input', 'tcm-sel'); ck.type = 'checkbox'; ck.setAttribute('aria-label', 'Elegir ' + p.name);
          ck.addEventListener('click', e => e.stopPropagation()); ck.addEventListener('change', () => { if (c._cambio) c._cambio(); });
          c.appendChild(ck); c.classList.add('con-sel');
          const pintarP0 = pintarP;
          c._pend = () => { const ok = window.tcPendiente(p.ean, k, null, null, mot(), true); pintarP0(); ck.checked = false; ck.hidden = !!(window.tcPendDe && window.tcPendDe(p.ean)); return ok; };
          c._ck = ck; c._ya = () => !!(window.tcPendDe && window.tcPendDe(p.ean));
          pintarP(); ck.hidden = c._ya();
          st.addEventListener('click', e => { e.preventDefault(); e.stopPropagation();
            if (c._ya() && window.tcSacarPend) window.tcSacarPend(p.ean); else window.tcPendiente(p.ean, k, null, null, mot());
            pintarP(); ck.hidden = c._ya(); if (c._cambio) c._cambio(); });
        }
        if (ok) {
          const r1 = el('div', 'tcm-pr'); r1.append(el('span', 'tcm-v mejor', fmt(x.precio)));
          const w = el('div', 'tcm-w'); w.append('Hoy en ', el('b', '', nom(kc)));
          if (cat === 0) w.append(' · normal ', el('s', '', fmt(h.reg)));
          r1.appendChild(w); c.appendChild(r1);
        } else {
          // Simple: "Precio hoy" y "Si esperás la oferta", con la oferta que tuvo como aclaración
          const d = el('div', 'tcm-dos'), f1 = el('div'), f2 = el('div');
          const cu = p.qty > 1 ? ' (cada una)' : '';
          f1.append(el('span', '', 'Precio hoy en ' + nom(k) + cu), el('b', '', fmt(h.p)));
          f2.append(el('span', '', 'Si esperás la oferta' + cu), el('b', 'esp-p', fmt(x.precio)));
          const nt = el('small', '', 'Si ' + nom(kc) + ' vuelve a publicar el ' + Math.round(x.w.pct * 100) + '% off que tuvo ' + rango(x.w.a, x.w.b) + (corta(x.w.promo) && !/^\s*\d+\s*%/.test(corta(x.w.promo)) ? ' (' + corta(x.w.promo) + ')' : '') + '.');
          if (x.w.suc) nt.append(' ', el('span', 'tcb-suc', '🏬 en sucursal'));
          d.append(f1, f2, nt); c.appendChild(d);
        }
        if (x.stock) {
          const d = el('div', 'tcb-stk'), s0 = x.stock;
          // Cartel verde 🔥 (igual que el mail): lo que pagás con tu cantidad, cada una llevando las de la promo y el total
          const hoyT = h.p * s0.enP + h.reg * (p.qty - s0.enP), c3 = el('div', 'stk-c');
          c3.append('Por ', el('b', '', fmt(h.p * s0.lleva)), ' te llevás ' + s0.lleva + ' unidades');
          d.append(el('div', '', 'Llevás ' + p.qty + ' → ' + fmt(hoyT)), el('div', 'stk-b', '🔥 Si llevás ' + s0.lleva + ' → ' + fmt(h.p) + ' cada una'), c3);
          c.appendChild(d);
        }
        if (x.mejor) {
          const d = el('div', 'tcb-mej'), m = x.mejor;
          d.append('💡 ', el('b', '', 'Ojo:'), ' hoy tiene ' + Math.round(m.hoyPct * 100) + '% off, pero ' + rango(m.a, m.b) + ' tuvo una oferta mejor: ', el('b', '', Math.round(m.pct * 100) + '% off'),
            (corta(m.promo) && !/^\s*\d+\s*%/.test(corta(m.promo)) ? ' (' + corta(m.promo) + ')' : '') + '. Con ese descuento hoy pagarías ', el('b', '', fmt(m.est)), '. Si no lo necesitás ya, podés esperar a que vuelva.');
          if (m.suc) d.append(' ', el('span', 'tcb-suc', '🏬 en sucursal'));
          // Hoy está en oferta pero estuvo mejor: Pendientes con precio objetivo (avisa cuando vuelva a ese precio en este súper)
          if (window.tcPendiente && p.ean) {
            const b2 = el('button', 'tcm-st tcm-pb'); b2.type = 'button'; b2.style.marginTop = '8px'; b2.style.display = 'block';
            const pin = () => { const ps = window.tcPendDe ? window.tcPendDe(p.ean) : null; b2.classList.toggle('on', !!ps);
              b2.textContent = ps ? '✓ Ya está en Pendientes · Sacar' : '🔔 Pasar a Pendientes: avisame cuando vuelva el ' + Math.round(m.pct * 100) + '% off'; b2.disabled = false; };
            const mot2 = () => ({ pct: m.pct, a: m.a, b: m.b, s: k, promo: m.promo, hoy: m.hoyPct, hoyP: h.p, est: m.est, ah: Math.max(0, (h.p - m.est) * (p.qty || 1)), otra: x.otra ? { k: x.otra.k, p: x.otra.p } : null });
            // Casilla para elegir varios y pasarlos juntos (barra arriba de la sección)
            const ck = el('input', 'tcm-sel'); ck.type = 'checkbox'; ck.setAttribute('aria-label', 'Elegir ' + p.name);
            ck.addEventListener('click', e => e.stopPropagation()); ck.addEventListener('change', () => { if (c._cambio) c._cambio(); });
            c.appendChild(ck); c.classList.add('con-sel');
            c._ya = () => !!(window.tcPendDe && window.tcPendDe(p.ean)); c._ck = ck; c._b2 = b2;
            c._pend = () => { const ok = window.tcPendiente(p.ean, k, null, m.pct, mot2(), true); pin(); ck.checked = false; ck.hidden = c._ya(); return ok; };
            pin(); ck.hidden = c._ya();
            b2.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (c._ya() && window.tcSacarPend) window.tcSacarPend(p.ean); else window.tcPendiente(p.ean, k, null, m.pct, mot2()); pin(); ck.hidden = c._ya(); if (c._cambio) c._cambio(); });
            d.appendChild(b2);
          }
          c.appendChild(d);
        }
        if (x.otra) { const d = el('div', 'tcm-w tcb-info'); d.append('🛒 Dato: hoy ', el('b', '', fmt(x.otra.p)), ' en ' + nom(x.otra.k)); c.appendChild(d); }
        const tip = cat === 0 && x.stock ? '👉 Compralo hoy en ' + nom(kc) + (x.ah > 0.5 ? ': ahorrás ' + fmt(x.ah) + ', o ' + fmt(x.ah + x.stock.extra) + ' llevando ' + x.stock.lleva + '.' : ' llevando ' + x.stock.lleva + ': ahorrás ' + fmt(x.stock.extra) + '.')
          : cat === 0 ? '👉 Compralo hoy en ' + nom(kc) + ': ahorrás ' + fmt(x.ah) + '.'
          : cat === 4 ? '👉 Compralo hoy en ' + nom(kc) + ': en ' + DIAS + ' días no tuvo ninguna oferta más baja que su precio de hoy.'
          : '👉 Si podés esperar y ' + nom(kc) + ' vuelve a publicar esa oferta, pagás ' + fmt(x.precio) + ': ahorrás ' + fmt(x.ah) + '.';
        c.append(el('div', 'tcm-tip', tip));
        // ✓ Lo compré: queda en "Mis ahorros" con lo que pagaste hoy en esta tienda y su precio normal
        {
          const q = p.qty || 1, enP = x.stock ? x.stock.enP : (cat === 0 ? q : 0);
          const pagado = cat === 0 ? h.p * enP + h.reg * (q - enP) : h.p * q, normal = h.reg * q;
          c.appendChild(botonCompre(opts._compradas, { super: k, ean: p.ean, nombre: p.name, imagen: p.img || null, cantidad: q, pagado: Math.round(pagado), normal: Math.round(Math.max(normal, pagado)), promo: cat === 0 ? corta(h.promo) || null : null }));
        }
        if (GRAFICOS) c.appendChild(el('div', 'tcm-more', 'Ver gráfico ›'));
        const ir = () => abrir(p.ean, p.name, p.img, volver);
        if (GRAFICOS) { c.addEventListener('click', ir); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } }); } else { c.removeAttribute('role'); c.removeAttribute('tabindex'); c.style.cursor = 'default'; }
        return c;
      };
      const soloCat = opts.solo === 'hoy' || opts.solo === 'mejor' || opts.solo === 'stock' ? 0 : opts.solo === 'esperar' ? 2 : null;
      if (fuera.length && soloCat == null) {
        const gh = el('div', 'tcb-gh'); gh.append(el('b', '', '⚠️ Productos que faltan en ' + nom(k)), el('span', '', fuera.length + (fuera.length === 1 ? ' producto' : ' productos') + ' · no se cuentan en el total')); zona.appendChild(gh);
        fuera.forEach(({ p, hoy, conH }) => {
          const c = el('div', 'tcm-c'); c.setAttribute('role', 'button'); c.tabIndex = 0;
          c.append(foto(p), el('div', 'tcm-n', (p.qty > 1 ? p.qty + ' × ' : '') + p.name));
          let o = null; Object.entries(hoy).forEach(([k2, y]) => { if (SUPERS.has(k) === SUPERS.has(k2) && (!o || y.p < o.p)) o = Object.assign({ k: k2 }, y); });
          const st = el('div', 'tcm-st sin'); st.textContent = conH ? 'No lo vemos hoy en ' + nom(k) : 'Todavía sin historial'; c.appendChild(st);
          if (o) { const r1 = el('div', 'tcm-pr'); r1.append(el('span', 'tcm-v', fmt(o.p))); const w = el('div', 'tcm-w'); w.append('Hoy en ', el('b', '', nom(o.k)), ', la más barata'); r1.appendChild(w); c.appendChild(r1); }
          else c.appendChild(el('div', 'tcm-w', conH ? 'Hoy no lo vemos online en ninguna tienda.' : 'Empezamos a guardar su precio todos los días. En unos días vas a ver acá cuándo conviene comprarlo.'));
          if (GRAFICOS) c.appendChild(el('div', 'tcm-more', 'Ver gráfico ›'));
          const ir = () => abrir(p.ean, p.name, p.img, volver);
          if (GRAFICOS) { c.addEventListener('click', ir); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } }); } else { c.removeAttribute('role'); c.removeAttribute('tabindex'); c.style.cursor = 'default'; }
          zona.appendChild(c);
        });
      }
      [[2, '⏳ Ya estuvieron en oferta: si podés, esperá'], [0, '🔥 Comprá hoy, en oferta'], [4, '✓ Comprá hoy, sin ofertas en ' + DIAS + ' días']].forEach(([c, t]) => {
        if (soloCat != null && c !== soloCat) return;
        const ys = xs.filter(x => x.cat === c && (opts.solo !== 'mejor' || x.mejor) && (opts.solo !== 'stock' || x.stock)); if (!ys.length) return;
        const sub = ys.reduce((a, x) => a + x.ah, 0);
        const gh = el('div', 'tcb-gh'); gh.append(el('b', '', t), el('span', '', ys.length + (ys.length === 1 ? ' producto' : ' productos') + (sub > 0.5 ? (c === 2 ? ' · esperando ahorrás ' : ' · ahorrás ') + fmt(sub) + (c === 2 ? ' más' : '') : '')));
        zona.appendChild(gh);
        // Ordenados por rubro (limpieza, congelados, latas…) y, dentro de cada rubro, por lo que se ahorra
        const rubro = x => window.tcRubroDe ? window.tcRubroDe(x.p.name) : { k: '', t: '', o: 0 };
        const cards = ys.sort((u, w) => (rubro(u).o - rubro(w).o) || (w.ah - u.ah)).map(x => { const cd = tarjeta(x); cd._rub = rubro(x); return cd; });
        // "Esperá la oferta": pasar todos o solo los elegidos a Pendientes
        const conP = cards.filter(cd => cd._pend);
        // Debajo del título de la sección: casilla para elegir todos y "Pasar a Pendientes" (los elegidos o todos)
        if (c === 2 && conP.length >= 1) {   // solo en "Ya estuvieron en oferta" (la de los que hoy están en oferta se sacó: estaba repetida)
          const bar = el('div', 'tcm-pbar'), lb = el('label', 'tcm-all'), all = el('input'); all.type = 'checkbox';
          lb.append(all, el('span', '', 'Elegir todos'));
          const bt = el('button', 'tcm-pall'); bt.type = 'button';
          const libres = () => conP.filter(cd => !cd._ya()), elegidas = () => libres().filter(cd => cd._ck.checked);
          const pintarBar = () => { const L = libres(), E = elegidas();
            bar.hidden = !L.length;
            all.checked = L.length > 0 && E.length === L.length; all.indeterminate = E.length > 0 && E.length < L.length;
            bt.textContent = E.length ? '⏳ Pasar ' + (E.length === 1 ? 'el elegido' : 'los ' + E.length + ' elegidos') + ' a Pendientes' : '⏳ Pasar ' + (L.length === 1 ? 'este producto' : 'los ' + L.length) + ' a Pendientes'; };
          all.addEventListener('change', () => { libres().forEach(cd => { cd._ck.checked = all.checked; }); pintarBar(); });
          bt.addEventListener('click', () => {
            const E = elegidas(), lote = E.length ? E : libres(); let n = 0;
            lote.forEach(cd => { if (cd._pend()) n++; });
            pintarBar();
            if (n && window.tcToast) window.tcToast('Pasamos ' + (n === 1 ? '1 producto' : n + ' productos') + ' a Pendientes: te avisaremos por mail cuando ' + (c === 0 ? 'vuelva su mejor oferta' : 'entren en oferta') + ' en ' + nom(k));
          });
          conP.forEach(cd => { cd._cambio = pintarBar; if (cd._b2 && !cd._ya()) cd._b2.hidden = true; });   // con la barra, sin botón de a uno
          bar.append(lb, bt); pintarBar(); zona.appendChild(bar);
        }
        let rubAnt = null;
        cards.forEach(cd => { if (cd._rub && cd._rub.t && cd._rub.k !== rubAnt) { zona.appendChild(el('div', 'tcm-rub', cd._rub.t)); rubAnt = cd._rub.k; } zona.appendChild(cd); });
      });
      if (soloCat != null) {
        const v = el('button', 'tct-mas2', 'Ver todos los productos ›'); v.type = 'button';
        v.addEventListener('click', () => { opts.solo = null; pintar(k); }); zona.appendChild(v);
      }
      zona.appendChild(el('div', 'tch-n', 'Precios online de cada tienda y, cuando fue más bajo, el informado por la cadena a Precios Claros (🏬 sucursal, datos oficiales). Últimos ' + DIAS + ' días, por la cantidad de tu lista. Tocá un producto para ver su gráfico.'));
    };
    if (opts.solo) setTimeout(() => { const g = zona.querySelector('.tcb-gh'); if (g) g.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 300);
    orden.forEach(k => { const b = el('button', 'tcb-chip', nom(k)); b.type = 'button'; b.dataset.k = k; if (cuenta[k] < prods.length) b.appendChild(el('small', '', ' ' + cuenta[k] + '/' + prods.length)); b.addEventListener('click', () => pintar(k)); chips.appendChild(b); });
    pintar(orden[0]);
    return caja;
  }

  // Precios Claros: algunas cadenas (Carrefour) informan en "precio con promo" el MONTO DEL DESCUENTO y no el precio final
  // (7.600 con 20% off figura como 1.520). Si la "promo" es menos del 40% del precio, se toma como descuento.
  // Se descartan las promos de una sucursal puntual. La leyenda se acorta a lo que le sirve al usuario (2x1, 2da al 70%, 20% off…).
  function sepaFix(r) {
    if (!r || !(r.precio > 0) || !(r.promo_precio > 0)) return r;
    // Promos de una sucursal puntual (liquidación por cierre, reapertura, "sucursales indicadas"): no las consigue cualquiera
    if (/liquidaci|cierre|reapertura|sucursal(es)?\s+indicad|exclusiv\w*\s+(en\s+)?sucursal/i.test(String(r.promo || ''))) { r.promo_precio = null; r.promo = ''; return r; }
    if (r.promo_precio < r.precio * 0.4) r.promo_precio = r.precio - r.promo_precio;
    if (!(r.promo_precio < r.precio - 0.5)) { r.promo_precio = null; r.promo = ''; return r; }
    const pc = Math.round((1 - r.promo_precio / r.precio) * 100), t = String(r.promo || '');
    const m = t.match(/\d+\s*x\s*\d+|\d+\s*%[^.,;-]{0,22}|\d\s*(?:da|°|º)\s*(?:unidad\s*)?al\s*\d+\s*%/i);
    r.promo = m ? m[0].trim() : pc + '% off';
    return r;
  }
  // ---------- Explicación en palabras (y en voz alta) de lo que pasó con el precio ----------
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fechaL = iso => +iso.slice(8, 10) + ' de ' + MESES[+iso.slice(5, 7) - 1];
  const isoDe = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const pct = (a, b) => Math.round((a / b - 1) * 100);
  const lista = xs => xs.length <= 1 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1];
  function rango(a, b){
    if (a === b) return 'el ' + fechaL(a);
    if (a.slice(5, 7) === b.slice(5, 7)) return 'del ' + (+a.slice(8, 10)) + ' al ' + fechaL(b);
    return 'del ' + fechaL(a) + ' al ' + fechaL(b);
  }
  function explicar(filas, porT, v, fin, ini, act, min, max){
    const out = [], tiendas = [...porT.keys()];
    const dIni = dia(ini), dFin = dia(fin);
    out.push({ txt: `Desde el ${fechaL(ini)} seguimos este producto en ${tiendas.length === 1 ? nom(tiendas[0]) : tiendas.length + ' tiendas: ' + lista(tiendas.map(nom))}.` });
    // Hoy
    const vAct = v(act.r), conOf = act.r.precio_promo && act.r.precio_promo < act.r.precio - 0.5;
    out.push({ txt: `${dia(fin) >= dia(hoyIso()) - 1 ? 'Hoy' : 'Lo último que vimos, el ' + fechaL(fin) + ','} el más barato está en ${nom(act.k)}, a ${fmt(vAct)}` + (conOf ? `, con oferta (${String(act.r.promo || 'descuento').split(' · ')[0]}).` : '.') });
    // Quién fue el más barato cada día, agrupado en tramos
    const tramos = [];
    for (let d = dIni; d <= dFin; d++) {
      let mejor = null;
      tiendas.forEach(k => { const r = porT.get(k).find(x => dia(x.fecha) <= d && d <= dia(x.hasta)); if (r && (!mejor || v(r) < mejor.p - 0.5)) mejor = { k, p: v(r) }; });
      if (!mejor) continue;
      const u = tramos[tramos.length - 1];
      if (u && u.k === mejor.k && u.b === d - 1) u.b = d; else tramos.push({ k: mejor.k, a: d, b: d });
    }
    if (tiendas.length > 1 && tramos.length) {
      if (tramos.length === 1) out.push({ txt: `${nom(tramos[0].k)} fue siempre el más barato, todos los días.` });
      else {
        const frases = tramos.slice(0, 5).map(t => `${nom(t.k)} ${rango(isoDe(t.a), isoDe(t.b))}`);
        out.push({ txt: `El más barato fue cambiando: ${lista(frases)}${tramos.length > 5 ? ', entre otros cambios' : ''}.` });
      }
      // La tienda que más días lo tuvo más barato
      const dias = {}; tramos.forEach(t => { dias[t.k] = (dias[t.k] || 0) + t.b - t.a + 1; });
      const tot = Object.values(dias).reduce((a, b) => a + b, 0), top = Object.entries(dias).sort((a, b) => b[1] - a[1])[0];
      if (tramos.length > 1 && top && tot >= 4) out.push({ txt: `${nom(top[0])} fue la tienda que más días lo tuvo más barato: ${top[1]} de ${tot}.`, top: top[0], share: top[1] / tot });
    }
    // Qué pasó en cada tienda
    tiendas.forEach(k => {
      const rs = porT.get(k), a = v(rs[0]), b = v(rs[rs.length - 1]), nOf = rs.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length;
      const mn = Math.min(...rs.map(v)), mx = Math.max(...rs.map(v));
      let t;
      if (mx - mn < Math.max(1, mn * 0.01)) t = `En ${nom(k)} se mantuvo en ${fmt(b)}`;
      else if (b > a * 1.02) t = `En ${nom(k)} subió de ${fmt(a)} a ${fmt(b)}, un ${pct(b, a)}% más`;
      else if (b < a * 0.98) t = `En ${nom(k)} bajó de ${fmt(a)} a ${fmt(b)}, un ${-pct(b, a)}% menos`;
      else t = `En ${nom(k)} varió entre ${fmt(mn)} y ${fmt(mx)}, y hoy está en ${fmt(b)}`;
      if (nOf && nOf === rs.length) t += ', siempre con oferta'; else if (nOf) t += nOf === 1 ? ', con una oferta en el período' : `, con ${nOf} ofertas en el período`;
      if (rs[rs.length - 1].hasta !== fin) t += `. No lo vemos desde el ${fechaL(rs[rs.length - 1].hasta)}`;
      out.push({ txt: t + '.' });
    });
    // Recomendación
    const sobreMin = vAct / min.p - 1;
    let rec;
    if (sobreMin <= 0.02) rec = `Buen momento para comprar: ${fmt(vAct)} es el precio más bajo que vimos desde el ${fechaL(ini)}.`;
    else if (sobreMin <= 0.08) rec = `Está cerca de su mínimo (${fmt(min.p)}, en ${nom(min.r.super)} el ${fechaL(min.r.fecha)}): comprarlo hoy en ${nom(act.k)} es razonable.`;
    else {
      rec = `Hoy está un ${Math.round(sobreMin * 100)}% arriba del precio más bajo que vimos (${fmt(min.p)}, en ${nom(min.r.super)} el ${fechaL(min.r.fecha)}).`;
      const ofs = filas.filter(r => r.precio_promo && r.precio_promo < r.precio - 0.5).length;
      rec += ofs >= 2 ? ' Si no lo necesitás ya, conviene esperar: suele entrar en oferta.' : ' Si podés esperar unos días, quizás baje.';
    }
    const top = out.find(x => x.top);
    if (top && top.share >= 0.6 && top.top !== act.k) rec += ` Para tener en cuenta: ${nom(top.top)} suele ser la más barata para este producto.`;
    out.push({ txt: rec, rec: true });
    return out;
  }
  // Voz: la del celular o la compu (Web Speech), en español. Los precios se dicen como números enteros.
  const voz = () => window.speechSynthesis;
  const hablando = () => !!(voz() && (voz().speaking || voz().pending));
  function callar(){ try { if (voz()) voz().cancel(); } catch (e) {} if (abierto) abierto.querySelectorAll('.tch-exp p.hab').forEach(p => p.classList.remove('hab')); }
  // Se elige la mejor voz femenina en español que tenga el equipo: primero las "naturales" (Edge: Elena de Argentina,
  // Dalia; Chrome: la de Google; iPhone/Mac: Paulina o Mónica en calidad mejorada) y nunca las masculinas ni las de efectos.
  const FEM = /elena|dalia|paloma|elvira|ximena|camila|valentina|sofia|sofía|lucia|lucía|paulina|m[oó]nica|marisol|francisca|helena|laura|sabina|angelica|angélica|soledad|esperanza|isabela|catalina|google espa|female|mujer/i;
  const MASC = /jorge|diego|tom[aá]s|[aá]lvaro|pablo|ra[uú]l|juan|carlos|enrique|alonso|gerardo|jorge|eddy|reed|rocko|grandpa|abuelo|male\b|hombre|lorenzo|tito|andr[eé]s/i;
  const RARA = /grandma|grandpa|shelley|sandy|rocko|reed|eddy|flo\b|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|organ|bad news|good news|jester|superstar|wobble|albert|bahh|fred|junior|ralph|kathy/i;
  function vozEs(){
    const vs = ((voz() && voz().getVoices()) || []).filter(x => /^es/i.test(x.lang) && !RARA.test(x.name));
    if (!vs.length) return null;
    const pts = x => (FEM.test(x.name) ? 50 : 0) - (MASC.test(x.name) ? 100 : 0)
      + (/natural|neural|online/i.test(x.name) ? 30 : 0) + (/premium|enhanced|mejorad/i.test(x.name) ? 25 : 0) + (/google/i.test(x.name) ? 12 : 0)
      + (/^es[-_]AR/i.test(x.lang) ? 10 : /^es[-_](419|US|MX|UY|CL|CO)/i.test(x.lang) ? 6 : 0) + (x.localService === false ? 3 : 0);
    return vs.slice().sort((a, b) => pts(b) - pts(a))[0];
  }
  const paraDecir = t => t.replace(/\$ ?([\d.]+)/g, (m, n) => n.replace(/\./g, '') + ' pesos').replace(/(\d+)%/g, '$1 por ciento').replace(/\boff\b/gi, 'de descuento').replace(/\bDto\b/g, ' de descuento');
  function decir(partes, exp, alTerminar){
    if (!voz() || typeof SpeechSynthesisUtterance === 'undefined') { alTerminar(); return false; }
    callar();
    const ps = [...exp.querySelectorAll('p')], vz = vozEs();
    partes.forEach((pt, i) => {
      const u = new SpeechSynthesisUtterance(paraDecir(pt.txt));
      u.lang = vz ? vz.lang : 'es-AR'; if (vz) u.voice = vz; u.rate = 0.97; u.pitch = 1.05;
      u.onstart = () => { ps.forEach(p => p.classList.remove('hab')); if (ps[i]) { ps[i].classList.add('hab'); ps[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
      if (i === partes.length - 1) u.onend = u.onerror = () => { ps.forEach(p => p.classList.remove('hab')); alTerminar(); };
      voz().speak(u);
    });
    return true;
  }
  try { if (voz()) { voz().getVoices(); voz().onvoiceschanged = () => voz().getVoices(); } } catch (e) {}

  // Link desde el mail: ?hist=<ean>&hn=<nombre>. Se guarda por si hay que iniciar sesión, y se abre cuando la sesión está lista.
  try {
    const q = new URLSearchParams(location.search), h = (q.get('hist') || '').replace(/\D/g, '');
    if (h) {
      sessionStorage.setItem('tc-hist', JSON.stringify({ ean: h, n: q.get('hn') || '' }));
      q.delete('hist'); q.delete('hn');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
  } catch (e) {}
  // Link desde el mail: ?smp=hoy|esperar|todo abre "Siempre los mejores precios" con las listas del mail
  // (la app expone window.tcItemsMail; se espera a que haya sesión y listas cargadas)
  try {
    const q = new URLSearchParams(location.search), v = q.get('smp');
    if (/^(hoy|esperar|todo)$/.test(v || '')) {
      sessionStorage.setItem('tc-smp', v); q.delete('smp');
      history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
  } catch (e) {}
  let intSmp = 0;
  const pendSmp = setInterval(async () => {
    let v = null; try { v = sessionStorage.getItem('tc-smp'); } catch (e) {}
    if (!v || ++intSmp > 90) { clearInterval(pendSmp); return; }
    const its = typeof window.tcItemsMail === 'function' ? window.tcItemsMail() : [];
    if (its.length && await sesion()) { clearInterval(pendSmp); sessionStorage.removeItem('tc-smp'); mejores(its, 'Tus listas del mail', { solo: v === 'todo' ? null : v }); }
  }, 1000);
  let intentos = 0;
  const pendiente = setInterval(async () => {
    let p = null; try { p = JSON.parse(sessionStorage.getItem('tc-hist') || 'null'); } catch (e) {}
    if (!p || ++intentos > 60) { clearInterval(pendiente); return; }
    if (await sesion()) { clearInterval(pendiente); sessionStorage.removeItem('tc-hist'); abrir(p.ean, p.n || 'Producto'); }
  }, 1000);

  if (!COMPRAS_ACTIVAS) { const ocultar = () => document.querySelectorAll('.ahorros-btn').forEach(b => b.classList.add('apagado')); ocultar(); document.addEventListener('DOMContentLoaded', ocultar); }
  window.tcHistorial = { boton, abrir, cerrar, mejores, siempre: mejores, ahorros: misAhorros, compreBoton, COPA };
  // Botón "Mejores precios" de las apps: la copa dorada en lugar del ícono de línea
  const pintarCopa = () => { document.querySelectorAll('.mejores-btn:not(.bajos-btn)').forEach(b => { const v = b.querySelector('svg:not(.copa)'); if (v) v.outerHTML = COPA; }); document.querySelectorAll('.bajos-btn').forEach(b => { const v = b.querySelector('svg:not(.copa)'); if (v) v.outerHTML = BAJA; }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintarCopa); else pintarCopa();
})();
