const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

let camSocket = null;
let micSocket = null;
const viewers = new Set();

// Функция управления: включаем поток только если есть зрители
function updateStreamState() {
  const cmd = viewers.size > 0 ? 'START' : 'STOP';
  if (camSocket && camSocket.readyState === WebSocket.OPEN) camSocket.send(cmd);
  if (micSocket && micSocket.readyState === WebSocket.OPEN) micSocket.send(cmd);
}

const htmlPage = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Камера + Микрофон</title>
</head>
<body style="font-family:sans-serif; text-align:center; background:#111; color:#fff; margin:0; padding:20px;">
  <h3>Прямой эфир (ESP32-CAM + S3)</h3>
  <img id="video" style="width:100%; max-width:480px; border-radius:10px; background:#222; min-height:240px;" />
  <br><br>
  <button id="btn" onclick="startAll()" style="font-size:18px; padding:12px 25px; cursor:pointer; border-radius:8px;">▶ Включить видео и звук</button>
  <p id="status" style="color:#aaa;">Нажмите кнопку для запуска</p>

  <script>
    function startAll() {
      document.getElementById('btn').style.display = 'none';
      document.getElementById('status').innerText = 'Подключение...';

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 16000});
      const protocol = location.protocol === 'https:' ? 'wss://' : 'ws://';
      const ws = new WebSocket(protocol + location.host + '/view');
      ws.binaryType = 'arraybuffer';
      let nextTime = audioCtx.currentTime + 0.1;

      ws.onopen = () => document.getElementById('status').innerText = 'В эфире';
      ws.onclose = () => document.getElementById('status').innerText = 'Отключено';

      ws.onmessage = (event) => {
        const view = new Uint8Array(event.data);
        const type = view[0]; // 1 = видео (JPEG), 2 = звук (PCM)
        const payload = event.data.slice(1);

        if (type === 1) {
          const blob = new Blob([payload], { type: 'image/jpeg' });
          const img = document.getElementById('video');
          if (img.src) URL.revokeObjectURL(img.src);
          img.src = URL.createObjectURL(blob);
        } else if (type === 2) {
          const int16 = new Int16Array(payload);
          const float32 = new Float32Array(int16.length);
          for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768.0;

          const buffer = audioCtx.createBuffer(1, float32.length, 16000);
          buffer.getChannelData(0).set(float32);
          const source = audioCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(audioCtx.destination);

          if (nextTime < audioCtx.currentTime) nextTime = audioCtx.currentTime + 0.05;
          source.start(nextTime);
          nextTime += buffer.duration;
        }
      };
    }
  </script>
</body>
</html>
`;

app.get('/', (req, res) => res.send(htmlPage));

wss.on('connection', (ws, req) => {
  const path = req.url;

  if (path === '/cam') {
    camSocket = ws;
    updateStreamState();
    ws.on('message', (data, isBinary) => {
      if (isBinary && viewers.size > 0) {
        const packet = Buffer.concat([Buffer.from([1]), data]); // Метка 1 = Видео
        viewers.forEach(v => { if (v.readyState === WebSocket.OPEN) v.send(packet, { binary: true }); });
      }
    });
    ws.on('close', () => { if (camSocket === ws) camSocket = null; });

  } else if (path === '/mic') {
    micSocket = ws;
    updateStreamState();
    ws.on('message', (data, isBinary) => {
      if (isBinary && viewers.size > 0) {
        const packet = Buffer.concat([Buffer.from([2]), data]); // Метка 2 = Звук
        viewers.forEach(v => { if (v.readyState === WebSocket.OPEN) v.send(packet, { binary: true }); });
      }
    });
    ws.on('close', () => { if (micSocket === ws) micSocket = null; });

  } else if (path === '/view') {
    viewers.add(ws);
    updateStreamState();
    ws.on('close', () => {
      viewers.delete(ws);
      updateStreamState();
    });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server running on port ' + PORT));
