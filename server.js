const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

// ===== Обновление прошивок по интернету =====
const ADMIN_KEY = 'sigma-7413';                 // пароль для страницы /admin
const FW_DIR = path.join(__dirname, 'fw');      // сюда кладутся cam.bin и s3.bin
const PUBLIC_HOST = '92-5-0-108.sslip.io';

const htmlPage = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<meta name="theme-color" content="#07090d">
<title>Sigma Robot</title>
<style>
:root{
  --bg:#07090d;--s1:#0e1117;--s2:#151922;--s3:#1c212c;--line:#ffffff0f;--line2:#ffffff1a;
  --txt:#eef1f6;--mut:#8a93a6;--dim:#5b6476;
  --acc:#2dd4bf;--acc-ink:#03201c;--blue:#60a5fa;--ok:#34d399;--warn:#fbbf24;--bad:#f87171;
  --r:14px;--gap:12px;
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;background:var(--bg);color:var(--txt);font:14px/1.4 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
button,select,input{font:inherit;color:inherit}
button{cursor:pointer}
.hidden{display:none!important}
svg.i{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

/* ===== раскладка: всё на одном экране ===== */
.app{height:100dvh;display:grid;gap:var(--gap);padding:var(--gap);padding-bottom:max(var(--gap),env(safe-area-inset-bottom));
  grid-template-columns:minmax(0,1fr) 320px;grid-template-rows:48px auto minmax(0,1fr);
  grid-template-areas:"head head" "stage voice" "stage screen"}
header{grid-area:head}
.stage{grid-area:stage}
.p-drive{grid-area:stage;align-self:end;justify-self:end;margin:0 14px 14px 0;z-index:3}
.p-voice{grid-area:voice}
.p-screen{grid-area:screen}
.tabs{display:none}

/* ===== шапка ===== */
header{display:flex;align-items:center;gap:12px;padding:0 4px}
.brand{display:flex;align-items:center;gap:10px;margin-right:auto;white-space:nowrap}
.mark{width:30px;height:30px;border-radius:9px;background:linear-gradient(150deg,#1b2430,#0b0f15);border:1px solid var(--line2);display:flex;align-items:center;justify-content:center;gap:4px}
.mark i{width:5px;height:10px;border-radius:3px;background:var(--acc);box-shadow:0 0 8px var(--acc)}
.brand b{font-size:15px;font-weight:650;letter-spacing:.2px}
.brand small{display:block;color:var(--dim);font-size:11px;font-weight:500;margin-top:-2px}
.chips{display:flex;gap:6px}
.chip{display:flex;align-items:center;gap:7px;height:30px;padding:0 11px;border-radius:999px;background:var(--s1);border:1px solid var(--line);font-size:12px;color:var(--mut);white-space:nowrap}
.chip b{width:7px;height:7px;border-radius:50%;background:var(--dim)}
.chip.ok b{background:var(--ok);box-shadow:0 0 0 3px #34d39922}
.chip.warn b{background:var(--warn);box-shadow:0 0 0 3px #fbbf2422}
.chip.bad b{background:var(--bad);box-shadow:0 0 0 3px #f8717122}
.iconbtn{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);background:var(--s1);display:flex;align-items:center;justify-content:center;color:var(--mut)}
.iconbtn:hover{color:var(--txt);border-color:var(--line2)}

/* ===== видео ===== */
.stage{position:relative;min-height:0;border-radius:var(--r);overflow:hidden;background:#000;border:1px solid var(--line)}
.stage canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
.placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--mut);font-size:13px;text-align:center;padding:20px;
  background:radial-gradient(600px 300px at 50% 50%,#10161f,#000)}
.spinner{width:30px;height:30px;border-radius:50%;border:2px solid #ffffff14;border-top-color:var(--acc);animation:spin 1s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.hud{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:8px;pointer-events:none;z-index:2}
.tag{display:flex;align-items:center;gap:6px;height:26px;padding:0 9px;border-radius:7px;background:#000000a0;backdrop-filter:blur(8px);font-size:11px;font-weight:600;letter-spacing:.6px;color:#fff}
.tag .rec{width:7px;height:7px;border-radius:50%;background:#ef4444;animation:pulse 1.6s infinite}
.tag.soft{font-weight:500;color:#cbd2de;letter-spacing:0}
@keyframes pulse{50%{opacity:.3}}
.toolbar{position:absolute;left:12px;bottom:12px;display:flex;gap:6px;z-index:2}
.tool{height:36px;min-width:36px;padding:0 11px;border-radius:10px;border:1px solid #ffffff1f;background:#0b0e14b3;backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;gap:7px;font-size:13px;color:#dfe4ec;transition:background .15s,color .15s}
.tool:hover{background:#151a24d9}
.tool.on{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);font-weight:600}
.tool select{appearance:none;-webkit-appearance:none;background:transparent;border:0;outline:0;cursor:pointer;padding-right:2px}
.tool select option{color:#000}

/* ===== панели ===== */
.panel{min-height:0;background:var(--s1);border:1px solid var(--line);border-radius:var(--r);padding:16px;display:flex;flex-direction:column;gap:12px;overflow:auto;scrollbar-width:thin}
.ph{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ph h2{margin:0;font-size:12px;font-weight:600;color:var(--mut);text-transform:uppercase;letter-spacing:1px;display:flex;align-items:center;gap:8px}
.ph h2 svg.i{width:15px;height:15px;color:var(--dim)}
.ph .aux{font-size:11px;color:var(--dim)}

.btn{height:44px;width:100%;display:flex;align-items:center;justify-content:center;gap:9px;padding:0 14px;border-radius:11px;border:1px solid var(--line2);background:var(--s2);font-weight:600;font-size:14px;transition:background .15s,border-color .15s,color .15s;white-space:nowrap}
.btn:hover{background:var(--s3)}
.btn.primary{background:var(--acc);border-color:var(--acc);color:var(--acc-ink)}
.btn.primary:hover{filter:brightness(1.07)}
.btn.active{background:#2a1215;border-color:#7f1d1d;color:#fecaca}
.btn .t{overflow:hidden;text-overflow:ellipsis}
.row{display:grid;grid-template-columns:1fr 1fr;gap:8px}

.meter{height:4px;border-radius:2px;background:var(--s3);overflow:hidden}
.meter i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--acc),var(--blue));transition:width .08s}
.ctl{display:grid;grid-template-columns:20px 1fr;align-items:center;gap:10px;color:var(--mut)}
.ctl svg.i{width:16px;height:16px}
.ctl small{grid-column:2;margin-top:-8px;font-size:11px;color:var(--dim)}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:4px;border-radius:2px;background:var(--s3);outline:0}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid var(--acc);cursor:pointer}
input[type=range]::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#fff;border:3px solid var(--acc);cursor:pointer}

select.inp{width:100%;height:40px;padding:0 12px;border-radius:10px;background:var(--s2);border:1px solid var(--line2);outline:0;font-size:13px}
.opts{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:11px;overflow:hidden}
.sw{display:flex;align-items:center;justify-content:space-between;gap:10px;height:42px;padding:0 12px;font-size:13px;cursor:pointer;background:var(--s2)}
.sw+.sw{border-top:1px solid var(--line)}
.sw input{display:none}
.sw .k{width:36px;height:20px;border-radius:999px;background:#2b3240;position:relative;flex:none;transition:background .15s}
.sw .k:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#d5dbe5;transition:transform .15s}
.sw input:checked+.k{background:var(--acc)}
.sw input:checked+.k:after{transform:translateX(16px);background:#fff}
.note{font-size:12px;color:var(--dim);line-height:1.5}

/* превью того, что видит робот */
.preview{display:flex;align-items:center;gap:12px;padding:10px;border-radius:11px;background:var(--s2);border:1px solid var(--line)}
#prevWrap{position:relative;flex:none}
#localVideo{display:block;background:#000}
#localVideo.round{width:72px;height:72px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px var(--acc)}
#localVideo.wide{width:160px;height:auto;border-radius:8px;object-fit:contain;cursor:crosshair;box-shadow:0 0 0 1px var(--line2)}
#prevOverlay{position:absolute;left:0;top:0;pointer-events:none}
.preview .info{display:flex;flex-direction:column;gap:8px;min-width:0;flex:1}
#faceStatus{font-size:12px;color:var(--mut)}
#screenOpts select.inp{height:34px}

/* ===== джойстик (на компьютере — поверх видео) ===== */
.p-drive{background:#0b0e14a6;backdrop-filter:blur(12px);border-color:#ffffff1a;padding:10px;overflow:visible;gap:6px;align-items:center}
.p-drive .ph{display:none}
#pad{display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(3,52px);gap:6px;touch-action:none;user-select:none;-webkit-user-select:none}
#pad button{border:1px solid #ffffff1f;border-radius:13px;background:#ffffff0d;display:flex;align-items:center;justify-content:center;color:#e7ebf2;transition:background .1s,transform .06s}
#pad button:hover{background:#ffffff1a}
#pad button svg.i{width:22px;height:22px;stroke-width:2.4}
#pad button.stop{border-radius:50%;background:transparent}
#pad button.stop svg.i{width:14px;height:14px;fill:currentColor;stroke:none}
#pad button.on{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);transform:scale(.94)}
.keys{display:flex;gap:4px;align-items:center;font-size:11px;color:var(--mut)}
.keys kbd{min-width:20px;height:20px;padding:0 5px;border-radius:5px;background:#ffffff12;border:1px solid #ffffff1a;display:inline-flex;align-items:center;justify-content:center;font:600 10px/1 inherit;color:#dfe4ec}

/* ===== старт ===== */
#start{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:24px;
  background:radial-gradient(900px 500px at 50% 0%,#0f2a2a 0%,transparent 60%),var(--bg)}
.start-card{width:100%;max-width:380px;text-align:center}
.face{width:112px;height:112px;margin:0 auto 22px;border-radius:50%;background:radial-gradient(circle at 50% 35%,#131a23,#05070a);border:1px solid var(--line2);display:flex;align-items:center;justify-content:center;gap:16px;box-shadow:0 0 0 8px #2dd4bf0d,0 20px 60px #2dd4bf1f}
.face i{width:20px;height:34px;border-radius:10px;background:var(--acc);box-shadow:0 0 16px var(--acc);animation:blink 4.5s infinite}
@keyframes blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.12)}}
.start-card h1{margin:0 0 8px;font-size:26px;font-weight:700;letter-spacing:-.3px}
.start-card p{margin:0 0 28px;color:var(--mut);font-size:14px}
.start-card .btn{height:52px;font-size:15px;border-radius:13px;box-shadow:0 12px 32px #2dd4bf33}
.feats{display:flex;justify-content:center;gap:18px;margin-top:22px;color:var(--dim);font-size:12px}
.feats span{display:flex;align-items:center;gap:6px}
.feats svg.i{width:14px;height:14px}

#toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,10px);z-index:60;max-width:90vw;padding:11px 16px;border-radius:11px;background:var(--s3);border:1px solid var(--line2);box-shadow:0 16px 40px #000a;font-size:13px;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}
#toast.show{opacity:1;transform:translate(-50%,0)}

/* ===== телефон: видео сверху, снизу вкладки ===== */
@media (max-width:899px) and (orientation:portrait),(max-width:599px){
  :root{--gap:10px}
  .app{grid-template-columns:minmax(0,1fr);grid-template-rows:44px auto 44px minmax(0,1fr);grid-template-areas:"head" "stage" "tabs" "panel"}
  .brand small{display:none}
  .chip{height:28px;padding:0 9px;font-size:11px}
  .stage{aspect-ratio:4/3;max-height:42dvh;width:100%;justify-self:center}
  .toolbar{left:8px;bottom:8px;gap:5px}
  .tool{height:32px;min-width:32px;padding:0 9px;font-size:12px}
  .tool .t{display:none}
  .hud{top:8px;left:8px;right:8px}
  .tabs{grid-area:tabs;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;background:var(--s1);border:1px solid var(--line);border-radius:12px}
  .tabs button{border:0;border-radius:9px;background:transparent;color:var(--mut);font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:7px}
  .tabs button svg.i{width:16px;height:16px}
  .tabs button.on{background:var(--s3);color:var(--txt)}
  .panel{grid-area:panel;display:none}
  .panel.show{display:flex}
  .p-drive{align-self:stretch;justify-self:stretch;margin:0;background:var(--s1);border-color:var(--line);backdrop-filter:none;justify-content:center;gap:14px}
  header{gap:8px;min-width:0}
  .chips{min-width:0;overflow:hidden}
  #pad{flex:0 1 260px;min-height:0;max-height:260px;aspect-ratio:1/1;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:9px}
  #pad button{min-height:0;min-width:0}
  #pad button{background:var(--s2);border-color:var(--line2);border-radius:18px}
  #pad button.stop{background:var(--s1)}
  #pad button svg.i{width:26px;height:26px}
  .keys{display:none}
}
@media (max-width:420px){
  .brand b{display:none}
  .iconbtn{width:30px;height:30px}
}
/* телефон боком — как компьютер, но компактнее */
@media (max-height:520px) and (orientation:landscape){
  :root{--gap:8px}
  .app{grid-template-columns:minmax(0,1fr) 260px;grid-template-rows:38px auto minmax(0,1fr)}
  .brand small,.keys{display:none}
  .panel{padding:12px;gap:9px}
  .btn{height:38px}
  #pad{grid-template-columns:repeat(3,40px);grid-template-rows:repeat(3,40px);gap:4px}
  .p-drive{padding:6px;margin:0 8px 8px 0}
  .row .btn{font-size:12px;padding:0 6px;gap:6px}
  .tool .t{display:none}
}
</style></head>
<body>
<svg width="0" height="0" style="position:absolute">
 <symbol id="i-mic" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></symbol>
 <symbol id="i-cam" viewBox="0 0 24 24"><path d="M23 7l-7 5 7 5z"/><rect x="1" y="5" width="15" height="14" rx="2"/></symbol>
 <symbol id="i-screen" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></symbol>
 <symbol id="i-bulb" viewBox="0 0 24 24"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/></symbol>
 <symbol id="i-stab" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/></symbol>
 <symbol id="i-hd" viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></symbol>
 <symbol id="i-full" viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></symbol>
 <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></symbol>
 <symbol id="i-down" viewBox="0 0 24 24"><path d="M12 5v14M19 12l-7 7-7-7"/></symbol>
 <symbol id="i-left" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></symbol>
 <symbol id="i-right" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></symbol>
 <symbol id="i-stop" viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="3"/></symbol>
 <symbol id="i-vol" viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></symbol>
 <symbol id="i-head" viewBox="0 0 24 24"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/></symbol>
 <symbol id="i-joy" viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="6"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/></symbol>
 <symbol id="i-bot" viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="12" rx="3"/><path d="M12 8V4M9 13v2M15 13v2"/><circle cx="12" cy="3" r="1"/></symbol>
 <symbol id="i-zoom" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/></symbol>
</svg>

<div id="start">
  <div class="start-card">
    <div class="face"><i></i><i></i></div>
    <h1>Sigma Robot</h1>
    <p>Управляй роботом из любой точки мира</p>
    <button id="btn" class="btn primary" onclick="startAll()">Подключиться</button>
    <div class="feats">
      <span><svg class="i"><use href="#i-cam"/></svg>Видео</span>
      <span><svg class="i"><use href="#i-mic"/></svg>Звук</span>
      <span><svg class="i"><use href="#i-joy"/></svg>Езда</span>
    </div>
  </div>
</div>

<div class="app">
  <header>
    <div class="brand"><span class="mark"><i></i><i></i></span><div><b>Sigma Robot</b><small>Пульт управления</small></div></div>
    <div class="chips">
      <div class="chip" id="chipConn"><b></b><span id="status">Ожидание</span></div>
      <div class="chip" id="chipMic"><b></b><span id="micStatus">Звук: нет</span></div>
      <div class="chip" id="chipWifi" title="Wi-Fi робота"><b></b><span id="wifiStatus">Wi-Fi: —</span></div>
    </div>
    <button class="iconbtn" onclick="toggleFull()" title="Во весь экран"><svg class="i"><use href="#i-full"/></svg></button>
  </header>

  <section class="stage">
    <canvas id="video" width="320" height="240"></canvas>
    <div class="placeholder" id="placeholder"><div class="spinner"></div><div id="phText">Ждём видео с робота…</div></div>
    <div class="hud hidden" id="liveBadge">
      <span class="tag"><i class="rec"></i>LIVE</span>
      <span class="tag soft" id="fps"></span>
    </div>
    <div class="toolbar">
      <button class="tool" id="ledBtn" onclick="toggleLed()" title="Фонарик"><svg class="i"><use href="#i-bulb"/></svg><span class="t">Свет</span></button>
      <button class="tool" id="stabBtn" onclick="toggleStab()" title="Стабилизация"><svg class="i"><use href="#i-stab"/></svg><span class="t">Стабилизация</span></button>
      <label class="tool" title="Качество видео"><svg class="i"><use href="#i-hd"/></svg>
        <select onchange="sendCmd(this.value)"><option value="Q_MIN" selected>Минимальное (слабый Wi-Fi)</option><option value="Q_LOW">Низкое</option><option value="Q_MED">Среднее</option><option value="Q_HIGH">Высокое</option></select>
      </label>
    </div>
  </section>

  <nav class="tabs">
    <button data-tab="drive" class="on"><svg class="i"><use href="#i-joy"/></svg>Езда</button>
    <button data-tab="voice"><svg class="i"><use href="#i-mic"/></svg>Звук</button>
    <button data-tab="screen"><svg class="i"><use href="#i-bot"/></svg>Экран</button>
  </nav>

  <section class="panel p-drive show" data-tab="drive">
    <div class="ph"><h2><svg class="i"><use href="#i-joy"/></svg>Управление</h2></div>
    <div id="pad">
      <span></span>
      <button data-d="F" aria-label="Вперёд"><svg class="i"><use href="#i-up"/></svg></button>
      <span></span>
      <button data-d="L" aria-label="Влево"><svg class="i"><use href="#i-left"/></svg></button>
      <button data-d="S" class="stop" aria-label="Стоп"><svg class="i"><use href="#i-stop"/></svg></button>
      <button data-d="R" aria-label="Вправо"><svg class="i"><use href="#i-right"/></svg></button>
      <span></span>
      <button data-d="B" aria-label="Назад"><svg class="i"><use href="#i-down"/></svg></button>
      <span></span>
    </div>
    <div class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>&nbsp;или стрелки</div>
  </section>

  <section class="panel p-voice" data-tab="voice">
    <div class="ph"><h2><svg class="i"><use href="#i-mic"/></svg>Звук</h2><span class="aux">8 кГц</span></div>
    <button class="btn primary" id="talkBtn" onclick="toggleTalk()"><svg class="i"><use href="#i-mic"/></svg><span class="t">Говорить через робота</span></button>
    <div class="meter"><i id="talkMeter"></i></div>
    <label class="ctl" title="Громкость моего голоса на роботе"><svg class="i"><use href="#i-vol"/></svg><input type="range" id="talkVol" min="0.5" max="4" step="0.1" value="1.5"><small>Громкость на роботе</small></label>
    <label class="ctl" title="Громкость звука робота у меня"><svg class="i"><use href="#i-head"/></svg><input type="range" id="listenVol" min="0" max="2" step="0.05" value="1" oninput="applyListen()"><small>Звук робота у меня</small></label>
    <label class="ctl" title="Насколько тише звук робота, пока он едет (шум моторов)"><svg class="i"><use href="#i-joy"/></svg><input type="range" id="duckVol" min="0" max="1" step="0.05" value="0.7" oninput="applyListen()"><small>Звук во время езды (тише = меньше шума моторов)</small></label>
    <div class="opts">
      <label class="sw">Шумоподавление (моторы, гул)<input type="checkbox" id="nrOn" checked><span class="k"></span></label>
      <label class="sw">Сильнее, пока едет<input type="checkbox" id="nrStrong" checked><span class="k"></span></label>
    </div>
  </section>

  <section class="panel p-screen" data-tab="screen">
    <div class="ph"><h2><svg class="i"><use href="#i-bot"/></svg>Экран робота</h2><span class="aux">240×240</span></div>
    <div class="row">
      <button class="btn" id="userCamBtn" onclick="toggleUserCam()"><svg class="i"><use href="#i-cam"/></svg><span class="t">Моя камера</span></button>
      <button class="btn" id="screenBtn" onclick="toggleScreen()"><svg class="i"><use href="#i-screen"/></svg><span class="t">Мой экран</span></button>
    </div>
    <div class="preview hidden" id="prevBox">
      <div id="prevWrap">
        <video id="localVideo" autoplay playsinline muted onclick="pickArea(event)"></video>
        <canvas id="prevOverlay"></canvas>
      </div>
      <div class="info">
        <div id="faceStatus">Запуск…</div>
        <div id="screenOpts" class="hidden">
          <select class="inp" id="zoomSel" title="Увеличение"><option value="1">Весь экран</option><option value="2">Увеличение ×2</option><option value="3" selected>Увеличение ×3</option><option value="4">Увеличение ×4</option><option value="6">Увеличение ×6</option></select>
        </div>
      </div>
    </div>
    <div class="note hidden" id="zoomHint">Нажми на превью — робот покажет это место экрана.</div>
    <select class="inp" id="camSel" onchange="camChanged()"><option value="">По умолчанию (фронтальная)</option></select>
    <div class="opts">
      <label class="sw">Зеркально<input type="checkbox" id="mirror" checked><span class="k"></span></label>
      <label class="sw">Показ экрана со звуком<input type="checkbox" id="shareAudio" checked><span class="k"></span></label>
    </div>
    <canvas id="localCanvas" width="240" height="240" class="hidden"></canvas>
  </section>
</div>

<div id="toast"></div>
<script>
let ws=null,ledOn=false,audioPackets=0,userCamStream=null,userCamTimer=null,facesSent=0,listenGain=null;
const $=id=>document.getElementById(id);
const idxT=[-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8];
const stpT=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
function decodeADPCM(b){const v=new DataView(b);let p=v.getInt16(0,true),ix=v.getUint8(2);const d=new Uint8Array(b,4),o=new Float32Array(d.length*2);let k=0;for(let i=0;i<d.length;i++){const y=d[i];for(let n=0;n<2;n++){const c=n===0?(y&15):(y>>4),s=stpT[ix];let df=s>>3;if(c&1)df+=s>>2;if(c&2)df+=s>>1;if(c&4)df+=s;p=c&8?p-df:p+df;p=Math.max(-32768,Math.min(32767,p));ix=Math.max(0,Math.min(88,ix+idxT[c]));o[k++]=p/32768.0;}}return o;}
function sendCmd(c){if(ws&&ws.readyState===1)ws.send(c);}

// ---------- мелочи интерфейса ----------
let toastT=null;
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),3500);}
function setChip(id,state,text,textId){const c=$(id);c.classList.remove('ok','warn','bad');if(state)c.classList.add(state);$(textId).textContent=text;}
function toggleLed(){ledOn=!ledOn;sendCmd(ledOn?'LED_ON':'LED_OFF');$('ledBtn').classList.toggle('on',ledOn);}
function toggleStab(){stabOn=!stabOn;prevSmall=null;$('stabBtn').classList.toggle('on',stabOn);}
function toggleFull(){const c=document.documentElement;if(document.fullscreenElement)document.exitFullscreen();else if(c.requestFullscreen)c.requestFullscreen().catch(()=>{});}
function lbl(id,t,on){const b=$(id);b.querySelector('.t').textContent=t;b.classList.toggle('active',!!on);}
function showTab(n){document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===n));document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('show',p.dataset.tab===n));}
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));

// ---------- Видео с робота + программная стабилизация ----------
let stabOn=false,prevSmall=null,camX=0,camY=0,smX=0,smY=0,frameBusy=false;
let lastFrameAt=0,frameCount=0,fpsT=Date.now();
const SW=64,SH=48,SR=6,ZOOM=1.15;
const vc=$('video'),vctx=vc.getContext('2d');
const sc=document.createElement('canvas');sc.width=SW;sc.height=SH;
const sctx=sc.getContext('2d',{willReadFrequently:true});
async function showFrame(blob){
  if(frameBusy)return;                       // не успеваем — пропускаем кадр
  frameBusy=true;
  try{
    const bmp=await createImageBitmap(blob);
    const W=bmp.width,H=bmp.height;
    if(vc.width!==W||vc.height!==H){vc.width=W;vc.height=H;prevSmall=null;}
    lastFrameAt=Date.now();frameCount++;
    $('placeholder').classList.add('hidden');$('liveBadge').classList.remove('hidden');
    if(!stabOn){vctx.drawImage(bmp,0,0);bmp.close();return;}
    sctx.drawImage(bmp,0,0,SW,SH);
    const d=sctx.getImageData(0,0,SW,SH).data,g=new Uint8Array(SW*SH);
    for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;
    if(prevSmall){
      let best=Infinity,bx=0,by=0,worst=0;
      for(let dy=-SR;dy<=SR;dy++)for(let dx=-SR;dx<=SR;dx++){
        let s=0;
        for(let y=SR;y<SH-SR;y+=2){const r=y*SW,rp=(y+dy)*SW+dx;for(let x=SR;x<SW-SR;x+=2)s+=Math.abs(g[r+x]-prevSmall[rp+x]);}
        if(s<best){best=s;bx=dx;by=dy;}
        if(s>worst)worst=s;
      }
      if(best<worst*0.9){camX-=bx;camY-=by;}
      smX=smX*0.85+camX*0.15;smY=smY*0.85+camY*0.15;
    }else{camX=camY=smX=smY=0;}
    prevSmall=g;
    const k=W/SW,mx=W*(ZOOM-1)/2,my=H*(ZOOM-1)/2;
    let cx=(smX-camX)*k,cy=(smY-camY)*k;
    if(Math.abs(cx)>mx){cx=Math.sign(cx)*mx;smX=camX+cx/k;}
    if(Math.abs(cy)>my){cy=Math.sign(cy)*my;smY=camY+cy/k;}
    vctx.save();vctx.translate(W/2+cx,H/2+cy);vctx.scale(ZOOM,ZOOM);vctx.drawImage(bmp,-W/2,-H/2);vctx.restore();
    bmp.close();
  }catch(e){}finally{frameBusy=false;}
}
// раз в секунду: FPS и проверка, идёт ли видео
setInterval(()=>{
  const now=Date.now(),sec=(now-fpsT)/1000;
  $('fps').textContent=Math.round(frameCount/sec)+' fps';frameCount=0;fpsT=now;
  if(ws&&ws.readyState===1&&lastFrameAt&&now-lastFrameAt>3000){
    $('liveBadge').classList.add('hidden');$('placeholder').classList.remove('hidden');$('phText').textContent='Видео прервалось… ждём камеру робота';
  }
  if(lastAudioAt&&now-lastAudioAt>3000)setChip('chipMic','warn','Звук: нет потока','micStatus');
},1000);

// ---------- Камера / экран пользователя -> круглый экран робота ----------
let frameId=0,encoding=false;
async function listCams(){
  try{
    const sel=$('camSel'),cur=sel.value;
    const cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
    sel.innerHTML='<option value="">По умолчанию (фронтальная)</option>';
    cams.forEach((c,i)=>{const o=document.createElement('option');o.value=c.deviceId;o.textContent=c.label||('Камера '+(i+1));sel.appendChild(o);});
    sel.value=cur;
  }catch(e){}
}
let shareMode='';   // 'cam' или 'screen'
function resetShareButtons(){
  lbl('userCamBtn','Моя камера',false);lbl('screenBtn','Мой экран',false);
}
function stopUserCam(sendOff){
  clearInterval(userCamTimer);userCamTimer=null;
  if(userCamStream)userCamStream.getTracks().forEach(t=>t.stop());
  userCamStream=null;shareMode='';
  $('prevBox').classList.add('hidden');$('screenOpts').classList.add('hidden');$('zoomHint').classList.add('hidden');
  const oc=$('prevOverlay');oc.width=oc.height=0;
  if(audioPipe&&audioPipe.tag==='screen')stopAudioPipe();
  resetShareButtons();
  $('faceStatus').textContent='Запуск…';
  if(sendOff!==false)sendCmd('FACE_OFF');
}
function startSending(){
  const vid=$('localVideo');
  const c=$('localCanvas'),ctx=c.getContext('2d');
  sendCmd('FACE_ON');
  clearInterval(userCamTimer);
  userCamTimer=setInterval(()=>{
    if(!ws||ws.readyState!==1||vid.readyState<2||encoding)return;
    if(ws.bufferedAmount>12000)return;               // интернет не успевает — пропускаем кадр (звук важнее)
    const vw=vid.videoWidth,vh=vid.videoHeight;
    if(!vw||!vh)return;
    ctx.save();
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(shareMode==='screen'){
      const z=+$('zoomSel').value;
      ctx.fillStyle='#000';ctx.fillRect(0,0,240,240);
      if(z===1){
        const k=Math.min(240/vw,240/vh),w=vw*k,h=vh*k;
        ctx.drawImage(vid,0,0,vw,vh,(240-w)/2,(240-h)/2,w,h);
        drawArea(0,0,vw,vh,vw,vh);
      }else{
        let side=Math.min(vw/z,vh);
        const sx=Math.max(0,Math.min(vw-side,cropCX*vw-side/2)),sy=Math.max(0,Math.min(vh-side,cropCY*vh-side/2));
        ctx.drawImage(vid,sx,sy,side,side,0,0,240,240);
        drawArea(sx,sy,side,side,vw,vh);
      }
    }else{
      const s=Math.min(vw,vh);
      if($('mirror').checked){ctx.translate(240,0);ctx.scale(-1,1);}
      ctx.drawImage(vid,(vw-s)/2,(vh-s)/2,s,s,0,0,240,240);
    }
    ctx.restore();
    encoding=true;
    c.toBlob(async(blob)=>{
      try{
        if(!blob||!ws||ws.readyState!==1)return;
        const bytes=new Uint8Array(await blob.arrayBuffer()),CH=3000,cnt=Math.ceil(bytes.length/CH);
        if(cnt>13)return;
        frameId=(frameId+1)&255;
        for(let n=0;n<cnt;n++){
          const part=bytes.subarray(n*CH,(n+1)*CH),pk=new Uint8Array(part.length+4);
          pk[0]=0x10;pk[1]=frameId;pk[2]=n;pk[3]=cnt;pk.set(part,4);ws.send(pk);
        }
        facesSent++;
        $('faceStatus').textContent=(shareMode==='screen'?'Экран':'Камера')+' на роботе · '+facesSent+' кадров · '+Math.round(bytes.length/1024)+' КБ';
      }finally{encoding=false;}
    },'image/jpeg',shareMode==='screen'?0.8:0.6);
  },200);
}
let cropCX=0.5,cropCY=0.5;
function pickArea(e){
  if(shareMode!=='screen')return;
  const v=e.currentTarget;
  cropCX=e.offsetX/v.clientWidth;cropCY=e.offsetY/v.clientHeight;
  if($('zoomSel').value==='1')$('zoomSel').value='3';
}
function drawArea(sx,sy,sw,sh,vw,vh){
  const v=$('localVideo'),oc=$('prevOverlay');
  const W=v.clientWidth,H=v.clientHeight;
  if(oc.width!==W||oc.height!==H){oc.width=W;oc.height=H;oc.style.width=W+'px';oc.style.height=H+'px';}
  const o=oc.getContext('2d');o.clearRect(0,0,W,H);
  o.strokeStyle='#ffd400';o.lineWidth=2;
  o.strokeRect(sx/vw*W+1,sy/vh*H+1,sw/vw*W-2,sh/vh*H-2);
}
async function startUserCam(){
  const vid=$('localVideo');
  const devId=$('camSel').value;
  const v=devId?{deviceId:{exact:devId},width:{ideal:480},height:{ideal:480}}:{facingMode:'user',width:{ideal:480},height:{ideal:480}};
  try{
    userCamStream=await navigator.mediaDevices.getUserMedia({video:v,audio:false});
  }catch(e){userCamStream=null;toast('Не удалось включить камеру: '+e.message);return;}
  shareMode='cam';
  vid.srcObject=userCamStream;
  vid.className='round';
  $('prevBox').classList.remove('hidden');
  await vid.play();
  listCams();
  resetShareButtons();
  lbl('userCamBtn','Выключить',true);
  startSending();
}
async function startScreenShare(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){toast('Показ экрана работает только на компьютере в Chrome или Edge');return;}
  const vid=$('localVideo');
  try{
    userCamStream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:5,max:10}},audio:$('shareAudio').checked});
  }catch(e){userCamStream=null;return;}
  shareMode='screen';
  userCamStream.getVideoTracks()[0].addEventListener('ended',()=>{if(shareMode==='screen')stopUserCam();});
  vid.srcObject=userCamStream;
  vid.className='wide';
  $('prevBox').classList.remove('hidden');$('screenOpts').classList.remove('hidden');$('zoomHint').classList.remove('hidden');
  cropCX=0.5;cropCY=0.5;
  await vid.play();
  if(userCamStream.getAudioTracks().length){
    if(talkStream)stopTalk();
    await startAudioPipe(new MediaStream(userCamStream.getAudioTracks()),'screen');
  }
  resetShareButtons();
  lbl('screenBtn','Остановить',true);
  startSending();
}
async function toggleUserCam(){ const was=shareMode; if(userCamStream)stopUserCam(was!=='cam'?false:undefined); if(was!=='cam') await startUserCam(); }
async function toggleScreen(){ const was=shareMode; if(userCamStream)stopUserCam(was!=='screen'?false:undefined); if(was!=='screen') await startScreenShare(); }
async function camChanged(){ if(shareMode==='cam'){stopUserCam(false);await startUserCam();} }

// ---------- Голос / звук экрана -> динамик робота ----------
let ac=null,talkStream=null,lastAudioAt=0;
let ePred=0,eIdx=0,tBuf=new Int16Array(256),tCnt=0,dsAcc=0,dsN=0,dsPos=0;
function encSample(x){
  let diff=x-ePred,code=0;if(diff<0){code=8;diff=-diff;}
  let st=stpT[eIdx],dq=st>>3;
  if(diff>=st){code|=4;diff-=st;dq+=st;}st>>=1;
  if(diff>=st){code|=2;diff-=st;dq+=st;}st>>=1;
  if(diff>=st){code|=1;dq+=st;}
  ePred+=(code&8)?-dq:dq;ePred=Math.max(-32768,Math.min(32767,ePred));
  eIdx=Math.max(0,Math.min(88,eIdx+idxT[code]));return code;
}
function sendTalkPacket(){
  const pk=new Uint8Array(133);pk[0]=0x20;
  pk[1]=ePred&255;pk[2]=(ePred>>8)&255;pk[3]=eIdx;pk[4]=0;
  let peak=0;
  for(let i=0;i<256;i++){const a=Math.abs(tBuf[i]);if(a>peak)peak=a;}
  $('talkMeter').style.width=Math.min(100,peak/250)+'%';
  for(let i=0;i<256;i+=2){const lo=encSample(tBuf[i]),hi=encSample(tBuf[i+1]);pk[5+i/2]=lo|(hi<<4);}
  if(ws&&ws.readyState===1&&ws.bufferedAmount<300000)ws.send(pk);
}
let audioPipe=null;
async function startAudioPipe(stream,tag){
  stopAudioPipe();
  if(ac.state==='suspended')await ac.resume();
  const src=ac.createMediaStreamSource(stream);
  const node=ac.createScriptProcessor(2048,1,1);
  const mute=ac.createGain();mute.gain.value=0;
  const ratio=ac.sampleRate/8000;
  ePred=0;eIdx=0;tCnt=0;dsAcc=0;dsN=0;dsPos=0;
  node.onaudioprocess=(e)=>{
    const inp=e.inputBuffer.getChannelData(0),vol=parseFloat($('talkVol').value);
    for(let i=0;i<inp.length;i++){
      dsAcc+=inp[i];dsN++;dsPos++;
      if(dsPos>=ratio){
        dsPos-=ratio;
        let s=Math.round(dsAcc/dsN*32767*vol);dsAcc=0;dsN=0;
        tBuf[tCnt++]=Math.max(-32768,Math.min(32767,s));
        if(tCnt===256){sendTalkPacket();tCnt=0;}
      }
    }
  };
  src.connect(node);node.connect(mute);mute.connect(ac.destination);
  audioPipe={src,node,mute,tag};
}
function stopAudioPipe(){
  if(!audioPipe)return;
  audioPipe.node.onaudioprocess=null;
  try{audioPipe.src.disconnect();audioPipe.node.disconnect();audioPipe.mute.disconnect();}catch(e){}
  audioPipe=null;$('talkMeter').style.width='0';
}
async function startTalk(){
  try{
    talkStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
  }catch(e){toast('Не удалось включить микрофон: '+e.message);return;}
  await startAudioPipe(talkStream,'talk');
  lbl('talkBtn','Выключить микрофон',true);
}
function stopTalk(){
  if(audioPipe&&audioPipe.tag==='talk')stopAudioPipe();
  if(talkStream)talkStream.getTracks().forEach(t=>t.stop());
  talkStream=null;
  lbl('talkBtn','Говорить через робота',false);
  if(shareMode==='screen'&&userCamStream&&userCamStream.getAudioTracks().length)startAudioPipe(new MediaStream(userCamStream.getAudioTracks()),'screen');
}
async function toggleTalk(){ if(talkStream)stopTalk(); else await startTalk(); }

// ---------- Движение ----------
let moveDir='S',moveTimer=null;
// ---------- Шумоподавление (спектральное вычитание) ----------
// Звук режется на кусочки по 32 мс, раскладывается на частоты (FFT). Для каждой частоты
// приложение само запоминает уровень постоянного шума (моторы, гул) и убирает его,
// а голос и резкие звуки, которые громче шума, остаются.
const NR_N=256,NR_H=128,NR_B=NR_N/2+1;
const nrWin=new Float32Array(NR_N);
for(let i=0;i<NR_N;i++)nrWin[i]=Math.sqrt(0.5-0.5*Math.cos(2*Math.PI*i/NR_N));
let nrIn=new Float32Array(0);
const nrAcc=new Float32Array(NR_N),nrRe=new Float32Array(NR_N),nrIm=new Float32Array(NR_N);
const nrPow=new Float32Array(NR_B),nrNoise=new Float32Array(NR_B),nrGain=new Float32Array(NR_B).fill(1);
// уровень шума = минимум сглаженной мощности за последние ~0.8 с (6 отрезков по 8 кусочков)
const NR_SUB=8,NR_NSUB=6;
const nrSubMin=[];for(let i=0;i<NR_NSUB;i++)nrSubMin.push(new Float32Array(NR_B).fill(1e9));
const nrCurMin=new Float32Array(NR_B).fill(1e9);let nrCnt=0,nrSubIdx=0,nrStarted=false;
function nrFFT(re,im,inv){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let len=2;len<=n;len<<=1){
    const a=(inv?2:-2)*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);
    for(let i=0;i<n;i+=len){let cr=1,ci=0;
      for(let k=0;k<len/2;k++){const p=i+k,q=p+len/2;
        const tr=re[q]*cr-im[q]*ci,ti=re[q]*ci+im[q]*cr;
        re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;
        const nc=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=nc;}}}
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
}
function nrProcess(block){
  if(!$('nrOn').checked)return block;
  const tmp=new Float32Array(nrIn.length+block.length);tmp.set(nrIn);tmp.set(block,nrIn.length);nrIn=tmp;
  const parts=[];let total=0;
  const moving=moveDir!=='S'&&$('nrStrong').checked;
  const over=moving?2.2:1.5,floor=moving?0.06:0.1;
  while(nrIn.length>=NR_N){
    for(let i=0;i<NR_N;i++){nrRe[i]=nrIn[i]*nrWin[i];nrIm[i]=0;}
    nrFFT(nrRe,nrIm,false);
    for(let k=0;k<NR_B;k++){
      const p=nrRe[k]*nrRe[k]+nrIm[k]*nrIm[k];
      nrPow[k]=nrStarted?0.7*nrPow[k]+0.3*p:p;
      if(nrPow[k]<nrCurMin[k])nrCurMin[k]=nrPow[k];
      let mn=nrCurMin[k];for(let j=0;j<NR_NSUB;j++)if(nrSubMin[j][k]<mn)mn=nrSubMin[j][k];
      nrNoise[k]=mn*1.6;
      let g=1-over*nrNoise[k]/(nrPow[k]+1e-12);if(g<floor)g=floor;
      nrGain[k]=0.55*nrGain[k]+0.45*g;
      nrRe[k]*=nrGain[k];nrIm[k]*=nrGain[k];
      if(k>0&&k<NR_N/2){nrRe[NR_N-k]*=nrGain[k];nrIm[NR_N-k]*=nrGain[k];}
    }
    nrStarted=true;
    if(++nrCnt>=NR_SUB){nrCnt=0;nrSubMin[nrSubIdx].set(nrCurMin);nrSubIdx=(nrSubIdx+1)%NR_NSUB;nrCurMin.fill(1e9);}
    nrFFT(nrRe,nrIm,true);
    for(let i=0;i<NR_N;i++)nrAcc[i]+=nrRe[i]*nrWin[i];
    parts.push(nrAcc.slice(0,NR_H));total+=NR_H;
    nrAcc.copyWithin(0,NR_H);nrAcc.fill(0,NR_N-NR_H);
    nrIn=nrIn.slice(NR_H);
  }
  const out=new Float32Array(total);let o=0;
  for(const q of parts){out.set(q,o);o+=q.length;}
  return out;
}

function applyListen(){
  if(!listenGain||!ac)return;
  let v=+$('listenVol').value;
  if(moveDir!=='S') v=v*(+$('duckVol').value);
  listenGain.gain.setTargetAtTime(v,ac.currentTime,0.08);
}
function setMove(d){
  if(d===moveDir)return;
  moveDir=d;clearInterval(moveTimer);moveTimer=null;
  applyListen();
  document.querySelectorAll('#pad button').forEach(b=>b.classList.toggle('on',b.dataset.d===d&&d!=='S'));
  sendCmd('MOVE_'+d);
  if(d!=='S')moveTimer=setInterval(()=>sendCmd('MOVE_'+d),150);
}
document.querySelectorAll('#pad button').forEach(b=>{
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);setMove(b.dataset.d);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,()=>setMove('S')));
  b.addEventListener('contextmenu',e=>e.preventDefault());
});
const keyMap={ArrowUp:'F',KeyW:'F',ArrowDown:'B',KeyS:'B',ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R'};
document.addEventListener('keydown',e=>{if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;const d=keyMap[e.code];if(d&&!e.repeat){e.preventDefault();setMove(d);}});
document.addEventListener('keyup',e=>{const d=keyMap[e.code];if(d&&d===moveDir)setMove('S');});
window.addEventListener('blur',()=>setMove('S'));

// ---------- Wi-Fi робота ----------
function rssiState(v){ return v==null?'bad':v>=-60?'ok':v>=-72?'warn':'bad'; }
function showStat(j){
  let st; try{ st=JSON.parse(j); }catch(err){ return; }
  const vals=[st.cam,st.s3].filter(function(x){return x!=null;});
  if(!vals.length){ setChip('chipWifi','bad','Wi-Fi: нет','wifiStatus'); return; }
  const worst=Math.min.apply(null,vals);
  const word=worst>=-60?'отлично':worst>=-67?'хорошо':worst>=-74?'слабо':'очень слабо';
  setChip('chipWifi',rssiState(worst),'Wi-Fi: '+worst+' dBm · '+word,'wifiStatus');
  $('chipWifi').title='Камера: '+(st.cam==null?'нет':st.cam+' dBm')+' · Моторы: '+(st.s3==null?'нет':st.s3+' dBm');
}

// ---------- Запуск ----------
async function startAll(){
  $('start').classList.add('hidden');
  listCams();
  const AC=window.AudioContext||window.webkitAudioContext;ac=new AC();if(ac.state==='suspended')await ac.resume();
  listenGain=ac.createGain();listenGain.gain.value=+$('listenVol').value;listenGain.connect(ac.destination);
  setChip('chipConn','warn','Подключение…','status');
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/view');ws.binaryType='arraybuffer';let nt=ac.currentTime+0.1;
  ws.onopen=()=>{setChip('chipConn','ok','Сервер: на связи','status');$('phText').textContent='Ждём видео с робота…';};
  ws.onclose=()=>{
    setChip('chipConn','bad','Связь потеряна','status');setChip('chipMic','bad','Звук: нет','micStatus');
    $('liveBadge').classList.add('hidden');$('placeholder').classList.remove('hidden');$('phText').textContent='Связь с сервером потеряна. Обнови страницу.';
    toast('Связь потеряна — обнови страницу');
    if(userCamStream)stopUserCam();if(talkStream)stopTalk();setMove('S');
  };
  ws.onmessage=(e)=>{
    if(typeof e.data==='string'){ if(e.data.indexOf('STAT ')===0) showStat(e.data.slice(5)); return; }
    const v=new Uint8Array(e.data),t=v[0],p=e.data.slice(1);
    if(t===1){setChip('chipConn','ok','Робот в эфире','status');showFrame(new Blob([p],{type:'image/jpeg'}));}
    else if(t===2){
      audioPackets++;lastAudioAt=Date.now();
      if(audioPackets%10===1)setChip('chipMic','ok','Звук: идёт','micStatus');
      const f=nrProcess(decodeADPCM(p));if(!f.length)return;const bf=ac.createBuffer(1,f.length,8000);bf.getChannelData(0).set(f);
      const s=ac.createBufferSource();s.buffer=bf;s.connect(listenGain);
      if(nt<ac.currentTime)nt=ac.currentTime+0.05;s.start(nt);nt+=bf.duration;
    }
  };
}
</script></body></html>
`;

const adminPage = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Robot admin</title>
<style>body{margin:0;padding:18px;background:#07090d;color:#eef1f6;font:14px system-ui,sans-serif;max-width:560px}
h1{font-size:20px;margin:0 0 14px}h2{font-size:13px;color:#8a93a6;text-transform:uppercase;letter-spacing:1px;margin:22px 0 8px}
.card{background:#0e1117;border:1px solid #ffffff14;border-radius:14px;padding:14px;margin-bottom:12px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
button{height:40px;padding:0 14px;border-radius:10px;border:1px solid #ffffff22;background:#151922;color:#eef1f6;font-weight:600;cursor:pointer}
button.p{background:#2dd4bf;color:#03201c;border:0}button.d{background:#3b1d24;border-color:#7f1d1d;color:#fecaca}
input[type=range]{flex:1;accent-color:#2dd4bf}pre{white-space:pre-wrap;color:#8a93a6;font-size:12px;margin:0}
#log{margin-top:12px;color:#2dd4bf}</style></head><body>
<h1>Robot — управление прошивками</h1>
<div class="card"><pre id="st">Загрузка…</pre>
<div class="row"><button class="p" onclick="otaAll()">Обновить всё одной кнопкой</button></div></div>
<h2>Камера (ESP32-CAM)</h2><div class="card">
<div class="row"><button onclick="cmd('cam','NIGHT_ON')">Ночной режим</button><button onclick="cmd('cam','NIGHT_OFF')">Дневной режим</button></div>
<div class="row">Файл .bin с телефона: <input type="file" accept=".bin" onchange="up('cam',this)"></div>
<div class="row"><button class="p" onclick="cmd('cam','OTA')">Обновить прошивку (cam.bin)</button><button class="d" onclick="cmd('cam','REBOOT')">Перезагрузить</button></div>
<div class="row">Фонарик, яркость <b id="vl">20</b>%<input type="range" min="5" max="35" value="20" oninput="vl.textContent=this.value" onchange="cmd('cam','LED_PCT_'+this.value)"></div>
<div class="row">Микрофон (меньше = громче) <b id="vm">14</b><input type="range" min="10" max="18" value="14" oninput="vm.textContent=this.value" onchange="cmd('cam','MICG_'+this.value)"></div>
<div class="row">Динамик ×<b id="vs">1.0</b><input type="range" min="1" max="40" value="10" oninput="vs.textContent=(this.value/10).toFixed(1)" onchange="cmd('cam','SPKV_'+this.value)"></div>
</div>
<h2>Плата моторов (ESP32-S3)</h2><div class="card">
<div class="row">Файл .bin с телефона: <input type="file" accept=".bin" onchange="up('s3',this)"></div>
<div class="row"><button class="p" onclick="cmd('s3','OTA')">Обновить прошивку (s3.bin)</button><button class="d" onclick="cmd('s3','REBOOT')">Перезагрузить</button></div>
</div>
<div id="log"></div>
<script>
const key=new URLSearchParams(location.search).get('key')||'';
function cmd(dev,c){fetch('/cmd?key='+encodeURIComponent(key)+'&dev='+dev+'&c='+encodeURIComponent(c)).then(r=>r.text()).then(t=>{log.textContent=t;setTimeout(load,1500)})}
function otaAll(){log.textContent='Обновляю обе платы...';Promise.all(['cam','s3'].map(d=>fetch('/cmd?key='+encodeURIComponent(key)+'&dev='+d+'&c=OTA').then(r=>r.text()).then(t=>(d==='cam'?'Камера: ':'Моторы: ')+t))).then(a=>{log.textContent=a.join(' | ');setTimeout(load,1500)})}
function up(dev,inp){const f=inp.files[0];if(!f)return;log.textContent='Загружаю '+f.name+'...';fetch('/upload?key='+encodeURIComponent(key)+'&dev='+dev,{method:'POST',body:f}).then(r=>r.text()).then(t=>{log.textContent=t;inp.value='';load()}).catch(e=>log.textContent='Ошибка загрузки')}
function load(){fetch('/status?key='+encodeURIComponent(key)).then(r=>r.text()).then(t=>st.textContent=t)}
load();setInterval(load,3000);
</script></body></html>`;

let camInfo = '-', s3Info = '-', camHasSpk = false, lastLedCmd = 'LED_OFF';
let camRssi = null, s3Rssi = null;
const MUTE_MIC_WHILE_DRIVING = false;  // true = совсем не передавать звук во время езды (сейчас звук только приглушается на сайте)
let lastMoveMs = 0;
function sendStat() {
  const msg = 'STAT ' + JSON.stringify({ cam: isOpen(camSocket) ? camRssi : null, s3: isOpen(micSocket) ? s3Rssi : null });
  viewers.forEach(v => { if (isOpen(v)) v.send(msg); });
}
setInterval(sendStat, 3000);

function fwInfo(name) {
  try { const st = fs.statSync(path.join(FW_DIR, name)); return Math.round(st.size / 1024) + ' КБ, ' + st.mtime.toLocaleString('ru-RU', { timeZone: 'Europe/Kiev' }); }
  catch (e) { return 'нет файла'; }
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const key = u.searchParams.get('key');

  // файлы прошивок для OTA: /fw/cam.bin, /fw/s3.bin
  const m = u.pathname.match(/^\/fw\/([a-z0-9_-]+\.bin)$/);
  if (m) {
    const f = path.join(FW_DIR, m[1]);
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end('no file'); }
    const size = fs.statSync(f).size;
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size, 'Cache-Control': 'no-store' });
    console.log('[ota] отдаю ' + m[1] + ' (' + size + ' байт)');
    return fs.createReadStream(f).pipe(res);
  }

  // загрузка прошивки с телефона: POST /upload?key=...&dev=cam|s3 (тело = .bin)
  if (u.pathname === '/upload' && req.method === 'POST') {
    const dev = u.searchParams.get('dev');
    const name = dev === 'cam' ? 'cam.bin' : dev === 's3' ? 's3.bin' : null;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    if (key !== ADMIN_KEY) { req.resume(); return res.end('Нет доступа'); }
    if (!name) { req.resume(); return res.end('Неверное устройство'); }
    const parts = []; let size = 0, tooBig = false;
    req.on('data', d => { size += d.length; if (size > 3 * 1024 * 1024) tooBig = true; else parts.push(d); });
    req.on('end', () => {
      if (tooBig) return res.end('Файл слишком большой (больше 3 МБ)');
      const buf = Buffer.concat(parts);
      if (buf.length < 50000 || buf[0] !== 0xE9) return res.end('Это не прошивка ESP32 (нужен .bin из «Экспорт бинарного файла», без bootloader/merged)');
      try {
        fs.mkdirSync(FW_DIR, { recursive: true });
        const tmp = path.join(FW_DIR, name + '.tmp');
        fs.writeFileSync(tmp, buf); fs.renameSync(tmp, path.join(FW_DIR, name));
        console.log('[ota] загружен ' + name + ' (' + buf.length + ' байт)');
        res.end('Загружено: ' + name + ' (' + Math.round(buf.length / 1024) + ' КБ). Теперь нажми «Обновить прошивку».');
      } catch (e) { res.end('Ошибка записи: ' + e.message); }
    });
    return;
  }

  if (u.pathname === '/admin' || u.pathname === '/status' || u.pathname === '/cmd') {
    if (key !== ADMIN_KEY) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Нет доступа'); }
    if (u.pathname === '/admin') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(adminPage); }
    if (u.pathname === '/status') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(
        'Камера: ' + (isOpen(camSocket) ? 'на связи, ' + camInfo + (camRssi != null ? ', Wi-Fi ' + camRssi + ' dBm' : '') : 'НЕТ СВЯЗИ') + '\n' +
        'Моторы: ' + (isOpen(micSocket) ? 'на связи, ' + s3Info + (s3Rssi != null ? ', Wi-Fi ' + s3Rssi + ' dBm' : '') : 'НЕТ СВЯЗИ') + '\n' +
        'Зрителей: ' + viewers.size + '\n\n' +
        'Файл cam.bin: ' + fwInfo('cam.bin') + '\n' +
        'Файл s3.bin: ' + fwInfo('s3.bin'));
    }
    const dev = u.searchParams.get('dev'), c = (u.searchParams.get('c') || '').trim();
    const sock = dev === 'cam' ? camSocket : dev === 's3' ? micSocket : null;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    if (!isOpen(sock)) return res.end('Устройство не на связи');
    if (!/^[A-Z0-9_]+$/.test(c)) return res.end('Неверная команда');
    if (c === 'OTA') {
      const name = dev === 'cam' ? 'cam.bin' : 's3.bin';
      if (!fs.existsSync(path.join(FW_DIR, name))) return res.end('Нет файла ' + name + ' на сервере — сначала загрузи его');
      sock.send('OTA https://' + PUBLIC_HOST + '/fw/' + name);
      console.log('[ota] команда обновления -> ' + dev);
      return res.end('Отправлено: обновление ' + name + '. Устройство скачает прошивку и перезагрузится (~30-60 с).');
    }
    sock.send(c);
    return res.end('Отправлено: ' + c);
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(htmlPage);
});

const wss = new WebSocket.Server({ server });
let camSocket = null, micSocket = null;
const viewers = new Set();
let faceChunks = 0, faceDropped = 0, audioPk = 0, camAudioPk = 0, lastTalkMs = 0;

const isOpen = (s) => s && s.readyState === WebSocket.OPEN;
const sendCam = (m) => { if (isOpen(camSocket)) camSocket.send(m); };
const sendMic = (m) => { if (isOpen(micSocket)) micSocket.send(m); };

function updateStreamState() {
  const cmd = viewers.size > 0 ? 'START' : 'STOP';
  sendCam(cmd);
  sendMic(cmd);
  if (viewers.size === 0) { sendMic('FACE_OFF'); sendMic('MOVE_S'); sendCam('LED_OFF'); lastLedCmd = 'LED_OFF'; }
}

wss.on('connection', (ws, req) => {
  const path = (req.url || '').split('?')[0];
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  if (path === '/cam') {
    console.log('[cam] подключена');
    camSocket = ws; camHasSpk = false; camInfo = '-'; camRssi = null; updateStreamState();
    if (viewers.size > 0) ws.send(lastLedCmd);            // фонарик как был до перезагрузки камеры
    ws.on('message', (d, isBin) => {
      if (!isBin) {
        const t = d.toString().trim();
        if (t.startsWith('RSSI ')) { camRssi = parseInt(t.slice(5), 10); return; }
        if (t.startsWith('HELLO ')) { camInfo = t.slice(6); camHasSpk = / spk=1/.test(t); console.log('[cam] ' + t); }
        else if (t.startsWith('LOG ')) console.log('[cam] ' + t.slice(4));
        return;
      }
      if (viewers.size === 0) return;
      if (d.length === 133 && d[0] === 0x02) {   // звук с микрофона камеры: уже с меткой 2
        camAudioPk++;
        if (Date.now() - lastTalkMs < 400) return; // пока человек говорит в робота — не возвращаем ему эхо
        if (MUTE_MIC_WHILE_DRIVING && Date.now() - lastMoveMs < 500) return; // робот едет — шум моторов не передаём
        viewers.forEach(v => { if (isOpen(v)) v.send(d, { binary: true }); });
        return;
      }
      const pk = Buffer.concat([Buffer.from([1]), d]);   // кадр JPEG
      viewers.forEach(v => { if (isOpen(v) && v.bufferedAmount < 500000) v.send(pk, { binary: true }); });
    });
    ws.on('close', () => { console.log('[cam] отключена'); if (camSocket === ws) camSocket = null; });

  } else if (path === '/mic') {
    console.log('[mic] подключена');
    micSocket = ws; s3Info = '-'; s3Rssi = null; updateStreamState();
    ws.on('message', (d, isBin) => {
      if (!isBin) {
        const t = d.toString().trim();
        if (t.startsWith('RSSI ')) { s3Rssi = parseInt(t.slice(5), 10); return; }
        if (t.startsWith('HELLO ')) { s3Info = t.slice(6); console.log('[s3] ' + t); }
        else if (t.startsWith('LOG ')) console.log('[s3] ' + t.slice(4));
        return;
      }
      if (viewers.size === 0) return;
      const pk = Buffer.concat([Buffer.from([2]), d]);
      viewers.forEach(v => { if (isOpen(v)) v.send(pk, { binary: true }); });
    });
    ws.on('close', () => { console.log('[mic] отключена'); if (micSocket === ws) micSocket = null; });

  } else {
    viewers.add(ws); updateStreamState();
    console.log('[view] зритель зашёл, всего: ' + viewers.size);
    ws.on('message', (m, isBin) => {
      if (isBin) {
        if (m.length < 1) return;
        if (m[0] === 0x20) {                       // голос/звук экрана — всегда, без очереди
          lastTalkMs = Date.now();
          const target = (camHasSpk && isOpen(camSocket)) ? camSocket : micSocket;   // динамик на камере или на S3
          if (isOpen(target)) { target.send(m, { binary: true }); audioPk++; }
          return;
        }
        if (!isOpen(micSocket)) return;
        if (m[0] === 0x10 && m.length > 4) {       // кусок кадра: пропускаем кадр целиком, если канал занят
          const fid = m[1], idx = m[2];
          if (idx === 0) ws.dropFrame = micSocket.bufferedAmount > 40000 ? fid : -1;
          if (ws.dropFrame === fid) { faceDropped++; return; }
          micSocket.send(m, { binary: true }); faceChunks++;
        }
        return;
      }
      const tx = m.toString().trim();
      if (tx.startsWith('MOVE_') && tx !== 'MOVE_S') lastMoveMs = Date.now();
      if (tx.startsWith('FACE_') || tx.startsWith('MOVE_')) sendMic(tx);
      else if (tx === 'LED_ON' || tx === 'LED_OFF') { lastLedCmd = tx; sendCam(tx); }
      else sendCam(tx);
    });
    ws.on('close', () => { viewers.delete(ws); updateStreamState(); console.log('[view] зритель ушёл, всего: ' + viewers.size); });
  }
});

// пинг, чтобы Render не рвал тихие соединения, и чистка «мёртвых»
setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    try { ws.ping(); } catch (e) {}
  });
}, 25000);

// раз в 10 секунд — статистика в логи Render
setInterval(() => {
  if (camAudioPk) { console.log('[cam] микрофон за 10 с: ' + camAudioPk + ' пакетов (норма ~312)'); camAudioPk = 0; }
  if (faceChunks || faceDropped || audioPk) {
    console.log('[s3] за 10 с: звук ' + audioPk + ' пакетов (норма ~312), кадры: кусков ' + faceChunks + ', пропущено ' + faceDropped + ', mic=' + (isOpen(micSocket) ? 'есть' : 'НЕТ'));
    faceChunks = 0; faceDropped = 0; audioPk = 0;
  }
}, 10000);

server.listen(process.env.PORT || 10000, () => console.log('Сервер запущен'));
