const http = require('http');
const WebSocket = require('ws');

const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ESP32-CAM Live</title>
  <style>
    body { margin: 0; background: #111; color: #fff; font-family: sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; overflow: hidden; }
    img { max-width: 100%; max-height: 100vh; object-fit: contain; }
    #offline-badge {
      position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
      background: rgba(220, 38, 38, 0.9); padding: 10px 20px; border-radius: 30px;
      font-size: 15px; font-weight: bold; display: flex; align-items: center; gap: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.5); z-index: 10; transition: opacity 0.3s;
    }
    .hidden { opacity: 0; pointer-events: none; }
    #controls {
      position: fixed; bottom: 25px; left: 50%; transform: translateX(-50%);
      display: flex; gap: 12px; z-index: 10;
    }
    button {
      background: rgba(30, 30, 30, 0.85); color: #fff; border: 1px solid rgba(255,255,255,0.25);
      padding: 12px 22px; border-radius: 30px; font-size: 16px; cursor: pointer;
      backdrop-filter: blur(5px); transition: 0.2s;
    }
    button.active { background: #eab308; color: #000; border-color: #eab308; font-weight: bold; }
    #q-badge {
      position: fixed; top: 20px; right: 20px; background: rgba(0,0,0,0.6);
      padding: 6px 12px; border-radius: 15px; font-size: 12px; color: #aaa;
    }
  </style>
</head>
<body>
  <div id="offline-badge">📡 Нет интернета / Ожидание видео...</div>
  <div id="q-badge">Качество: Авто</div>
  <img id="stream">
  <div id="controls">
    <button id="led-btn" onclick="toggleLed()">💡 Фонарик: ВЫКЛ</button>
  </div>

  <script>
    const img = document.getElementById('stream');
    const badge = document.getElementById('offline-badge');
    const ledBtn = document.getElementById('led-btn');
    const qBadge = document.getElementById('q-badge');
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    
    let ws;
    let ledState = false;
    let lastFrameTime = 0;
    let oldUrl = null;

    function connect() {
      ws = new WebSocket(proto + location.host + '/view');
      ws.binaryType = 'blob';

      ws.onopen = () => {
        // При переподключении синхронизируем состояние кнопки
        ws.send(ledState ? 'LED_ON' : 'LED_OFF');
      };

      ws.onmessage = (e) => {
        if (typeof e.data === 'string') {
          if (e.data.startsWith('Q:')) {
            qBadge.textContent = 'Качество: ' + e.data.slice(2);
          }
          return;
        }
        lastFrameTime = Date.now();
        badge.classList.add('hidden');
        const url = URL.createObjectURL(e.data);
        img.src = url;
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        oldUrl = url;
      };

      ws.onclose = () => {
        badge.classList.remove('hidden');
        setTimeout(connect, 1500);
      };
    }

    function toggleLed() {
      ledState = !ledState;
      ledBtn.textContent = ledState ? '💡 Фонарик: ВКЛ' : '💡 Фонарик: ВЫКЛ';
      ledBtn.classList.toggle('active', ledState);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(ledState ? 'LED_ON' : 'LED_OFF');
      }
    }

    // Проверка на зависание потока при обрыве интернета
    setInterval(() => {
      if (!navigator.onLine || Date.now() - lastFrameTime > 2500) {
        badge.classList.remove('hidden');
      }
    }, 500);

    window.addEventListener('offline', () => badge.classList.remove('hidden'));
    connect();
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

const wss = new WebSocket.Server({ noServer: true });
const viewers = new Set();
let camSocket = null;
let ledOn = false;
let currentQuality = 'MED'; // HIGH, MED, LOW
let dropStreak = 0;
let goodStreak = 0;

function sendToCam(msg) {
  if (camSocket && camSocket.readyState === WebSocket.OPEN) {
    camSocket.send(msg);
  }
}

function broadcastText(msg) {
  for (const v of viewers) {
    if (v.readyState === WebSocket.OPEN) v.send(msg);
  }
}

function notifyCamState() {
  if (viewers.size > 0) {
    sendToCam('START');
    sendToCam(ledOn ? 'LED_ON' : 'LED_OFF');
    sendToCam('Q_' + currentQuality);
  } else {
    sendToCam('STOP');
    sendToCam('LED_OFF'); // Автовыключение фонарика, если все вышли (бережет АКБ)
  }
}

wss.on('connection', (ws, req) => {
  if (req.url === '/cam') {
    camSocket = ws;
    notifyCamState();

    ws.on('message', (data) => {
      if (viewers.size === 0) return;

      let congested = false;
      for (const viewer of viewers) {
        if (viewer.readyState === WebSocket.OPEN) {
          if (viewer.bufferedAmount === 0) {
            viewer.send(data);
          } else {
            congested = true; // Канал зрителя не успевает принимать кадры
          }
        }
      }

      // Автоматическая подстройка качества под скорость интернета
      if (congested) {
        dropStreak++;
        goodStreak = 0;
        if (dropStreak >= 5) {
          dropStreak = 0;
          if (currentQuality === 'HIGH') {
            currentQuality = 'MED';
            sendToCam('Q_MED');
            broadcastText('Q:Среднее (Авто)');
          } else if (currentQuality === 'MED') {
            currentQuality = 'LOW';
            sendToCam('Q_LOW');
            broadcastText('Q:Низкое / Слабый интернет');
          }
        }
      } else {
        goodStreak++;
        dropStreak = 0;
        if (goodStreak >= 60) { // Если 60 кадров подряд прошли без задержек — поднимаем качество
          goodStreak = 0;
          if (currentQuality === 'LOW') {
            currentQuality = 'MED';
            sendToCam('Q_MED');
            broadcastText('Q:Среднее (Авто)');
          } else if (currentQuality === 'MED') {
            currentQuality = 'HIGH';
            sendToCam('Q_HIGH');
            broadcastText('Q:Высокое (Авто)');
          }
        }
      }
    });

    ws.on('close', () => { if (camSocket === ws) camSocket = null; });

  } else if (req.url === '/view') {
    viewers.add(ws);
    notifyCamState();

    ws.on('message', (msg) => {
      const text = msg.toString();
      if (text === 'LED_ON') {
        ledOn = true;
        sendToCam('LED_ON');
      } else if (text === 'LED_OFF') {
        ledOn = false;
        sendToCam('LED_OFF');
      }
    });

    ws.on('close', () => {
      viewers.delete(ws);
      notifyCamState();
    });
  }
});

server.on('upgrade', (req, socket, head) => {
  socket.setNoDelay(true);
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Relay running on port ' + PORT));
