const http = require('http');
const WebSocket = require('ws');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(htmlPage);
});

const wss = new WebSocket.Server({ server });

let camSocket = null;
let micSocket = null;
const viewers = new Set();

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
  <title>Робот Live (Видео + Звук + Экран)</title>
</head>
<body style="font-family:sans-serif; text-align:center; background:#111; color:#fff; margin:0; padding:15px;">
  <h3>Робот Live</h3>
  <p id="status" style="color:#aaa;">📡 Ожидание подключения...</p>
  <p id="micStatus" style="color:#888; font-size:14px;">🎤 Звук: ожидание пакетов...</p>
  <img id="video" style="width:100%; max-width:480px; border-radius:10px; background:#222; min-height:240px;" />
  <br><br>
  <button id="btn" onclick="startAll()" style="font-size:18px; padding:12px 25px; cursor:pointer; border-radius:8px; background:#28a745; color:#fff; border:none;">▶ Подключиться (Видео + Звук)</button>
  <button id="userCamBtn" onclick="toggleUserCam()" style="display:none; font-size:16px; padding:10px 18px; cursor:pointer; border-radius:8px; background:#007bff; color:#fff; border:none; margin-top:8px;">📷 Включить мою камеру на экран робота</button>
  <br><br>
  <div>
    <label>Качество: </label>
    <select id="qual" onchange="changeQuality(this.value)" style="padding:8px; font-size:15px; border-radius:5px;">
      <option value="AUTO">Авто</option>
      <option value="Q_HIGH">Высокое (CIF)</option>
      <option value="Q_MED">Среднее (QVGA)</option>
      <option value="Q_LOW">Низкое (Эконом)</option>
    </select>
    &nbsp;&nbsp;
    <button id="ledBtn" onclick="toggleLed()" style="padding:8px 15px; font-size:15px; border-radius:5px; cursor:pointer;">💡 Фонарик: ВЫКЛ</button>
  </div>

  <video id="localVideo" autoplay playsinline muted style="display:none;"></video>
  <canvas id="localCanvas" width="240" height="240" style="display:none;"></canvas>

  <script>
    let ws = null;
    let ledOn = false;
    let lastFrameTime = 0;
    let audioPackets = 0;
    let userCamStream = null;
    let userCamTimer = null;

    const indexTable = [-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8];
    const stepTable = [
      7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,
      50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,
      253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,
      1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,
      3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,
      10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,
      27086,29794,32767
    ];

    function decodeADPCM(buffer) {
      const view = new DataView(buffer);
      let predictor = view.getInt16(0, true);
      let index = view.getUint8(2);
      const data = new Uint8Array(buffer, 4);
      const out = new Float32Array(data.length * 2);
      let outIdx = 0;

      for (let i = 0; i < data.length; i++) {
        const byte = data[i];
        for (let nib = 0; nib < 2; nib++) {
          const code = (nib === 0) ? (byte & 0x0F) : (byte >> 4);
          const step = stepTable[index];
          let diff = step >> 3;
          if (code & 1) diff += step >> 2;
          if (code & 2) diff += step >> 1;
          if (code & 4) diff += step;
          if (code & 8) predictor -= diff;
          else predictor += diff;

          predictor = Math.max(-32768, Math.min(32767, predictor));
          index = Math.max(0, Math.min(88, index + indexTable[code]));
          out[outIdx++] = predictor / 32768.0;
        }
      }
      return out;
    }

    function changeQuality(val) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(val === 'AUTO' ? 'Q_MED' : val);
    }

    function toggleLed() {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ledOn = !ledOn;
      ws.send(ledOn ? 'LED_ON' : 'LED_OFF');
      document.getElementById('ledBtn').innerText = ledOn ? '💡 Фонарик: ВКЛ' : '💡 Фонарик: ВЫКЛ';
    }

    async function toggleUserCam() {
      const btn = document.getElementById('userCamBtn');
      if (userCamStream) {
        clearInterval(userCamTimer);
        userCamStream.getTracks().forEach(t => t.stop());
        userCamStream = null;
        btn.innerText = '📷 Включить мою камеру на экран робота';
        btn.style.background = '#007bff';
        if (ws && ws.readyState === WebSocket.OPEN) ws.send('FACE_MODE');
        return;
      }

      try {
        userCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 240, height: 240 }, audio: false });
        const vid = document.getElementById('localVideo');
        vid.srcObject = userCamStream;
        const canvas = document.getElementById('localCanvas');
        const ctx = canvas.getContext('2d');

        btn.innerText = '⏹ Выключить мою камеру';
        btn.style.background = '#dc3545';

        userCamTimer = setInterval(() => {
          if (!ws || ws.readyState !== WebSocket.OPEN) return;
          ctx.drawImage(vid, 0, 0, 240, 240);
          canvas.toBlob((blob) => {
            if (blob && ws.readyState === WebSocket.OPEN) {
              blob.arrayBuffer().then(buf => ws.send(buf));
            }
          }, 'image/jpeg', 0.45);
        }, 160);
      } catch (e) {
        alert('Не удалось включить камеру: ' + e.message);
      }
    }

    async function startAll() {
      document.getElementById('btn').style.display = 'none';
      document.getElementById('userCamBtn').style.display = 'inline-block';

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') await audioCtx.resume();

      const protocol = location.protocol === 'https:' ? 'wss://' : 'ws://';
      ws = new WebSocket(protocol + location.host + '/view');
      ws.binaryType = 'arraybuffer';
      let nextTime = audioCtx.currentTime + 0.1;

      ws.onopen = () => {
        document.getElementById('status').innerText = '🟢 Подключено';
        lastFrameTime = Date.now();
      };
      ws.onclose = () => document.getElementById('status').innerText = '📡 Связь потеряна...';

      setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN && Date.now() - lastFrameTime > 4000) {
          document.getElementById('status').innerText = '📡 Ожидание кадров с камеры...';
        }
      }, 2000);

      ws.onmessage = (event) => {
        const view = new Uint8Array(event.data);
        const type = view[0];
        const payload = event.data.slice(1);

        if (type === 1) {
          lastFrameTime = Date.now();
          document.getElementById('status').innerText = '🟢 В эфире';
          const blob = new Blob([payload], { type: 'image/jpeg' });
          const img = document.getElementById('video');
          if (img.src) URL.revokeObjectURL(img.src);
          img.src = URL.createObjectURL(blob);
        } else if (type === 2) {
          audioPackets++;
          if (audioPackets % 10 === 1) {
            document.getElementById('micStatus').innerText = '🎤 Звук: идет поток (' + audioPackets + ')';
            document.getElementById('micStatus').style.color = '#4caf50';
          }
          const float32 = decodeADPCM(payload);
          const buffer = audioCtx.createBuffer(1, float32.length, 8000);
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

wss.on('connection', (ws, req) => {
  const path = req.url;

  if (path === '/cam') {
    camSocket = ws;
    updateStreamState();
    ws.on('message', (data, isBinary) => {
      if (isBinary && viewers.size > 0) {
        const packet = Buffer.concat([Buffer.from([1]), data]);
        viewers.forEach(v => { if (v.readyState === WebSocket.OPEN) v.send(packet, { binary: true }); });
      }
    });
    ws.on('close', () => { if (camSocket === ws) camSocket = null; });

  } else if (path === '/mic') {
    micSocket = ws;
    updateStreamState();
    ws.on('message', (data, isBinary) => {
      if (isBinary && viewers.size > 0) {
        const packet = Buffer.concat([Buffer.from([2]), data]);
        viewers.forEach(v => { if (v.readyState === WebSocket.OPEN) v.send(packet, { binary: true }); });
      }
    });
    ws.on('close', () => { if (micSocket === ws) micSocket = null; });

  } else if (path === '/view') {
    viewers.add(ws);
    updateStreamState();
    ws.on('message', (msg, isBinary) => {
      if (isBinary) {
        if (micSocket && micSocket.readyState === WebSocket.OPEN) {
          micSocket.send(msg, { binary: true });
        }
      } else {
        const text = msg.toString();
        if (text === 'FACE_MODE') {
          if (micSocket && micSocket.readyState === WebSocket.OPEN) micSocket.send('FACE_MODE');
        } else if (camSocket && camSocket.readyState === WebSocket.OPEN) {
          camSocket.send(text);
        }
      }
    });
    ws.on('close', () => {
      viewers.delete(ws);
      updateStreamState();
    });
  }
});

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => console.log('Relay running on port ' + PORT));
