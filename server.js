const http = require('http');
const WebSocket = require('ws');

const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ESP32-CAM Live</title>
  <style>
    body { margin: 0; background: #111; display: flex; justify-content: center; align-items: center; height: 100vh; }
    img { max-width: 100%; max-height: 100vh; object-fit: contain; }
  </style>
</head>
<body>
  <img id="stream" alt="Подключение к камере...">
  <script>
    const img = document.getElementById('stream');
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    const ws = new WebSocket(proto + location.host + '/view');
    ws.binaryType = 'blob';
    let oldUrl = null;
    ws.onmessage = (e) => {
      const url = URL.createObjectURL(e.data);
      img.src = url;
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      oldUrl = url;
    };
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

function notifyCam() {
  if (camSocket && camSocket.readyState === WebSocket.OPEN) {
    camSocket.send(viewers.size > 0 ? 'START' : 'STOP');
  }
}

wss.on('connection', (ws, req) => {
  if (req.url === '/cam') {
    camSocket = ws;
    notifyCam();
    ws.on('message', (data) => {
      for (const viewer of viewers) {
        if (viewer.readyState === WebSocket.OPEN && viewer.bufferedAmount === 0) {
          viewer.send(data);
        }
      }
    });
    ws.on('close', () => { if (camSocket === ws) camSocket = null; });
  } else if (req.url === '/view') {
    viewers.add(ws);
    notifyCam();
    ws.on('close', () => {
      viewers.delete(ws);
      notifyCam();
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
