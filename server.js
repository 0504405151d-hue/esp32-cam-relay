const http = require('http');
const WebSocket = require('ws');

const htmlPage = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Робот Live</title>
<style>
body{font-family:sans-serif;text-align:center;background:#111;color:#fff;margin:0;padding:15px;}
button{cursor:pointer;border:none;border-radius:8px;color:#fff;}
#pad{display:none;grid-template-columns:70px 70px 70px;grid-template-rows:70px 70px 70px;gap:8px;justify-content:center;margin:16px auto;touch-action:none;user-select:none;-webkit-user-select:none;}
#pad button{font-size:28px;background:#333;}
#pad button.on{background:#28a745;}
</style></head>
<body>
<h3>Робот Live (Видео + Звук + Экран)</h3>
<p id="status" style="color:#aaa;">📡 Ожидание запуска...</p>
<p id="micStatus" style="color:#888;font-size:14px;">🎤 Звук: ожидание...</p>
<img id="video" style="width:100%;max-width:480px;border-radius:10px;background:#222;min-height:240px;" /><br><br>
<button id="btn" onclick="startAll()" style="font-size:18px;padding:14px 28px;background:#28a745;">▶ ВКЛЮЧИТЬ РОБОТА</button>
<button id="userCamBtn" onclick="toggleUserCam()" style="display:none;font-size:16px;padding:12px 20px;background:#007bff;margin-top:8px;">📷 Включить мою камеру на экран</button><br>
<video id="localVideo" autoplay playsinline muted style="display:none;width:120px;height:120px;border-radius:50%;object-fit:cover;margin:12px auto 0;border:2px solid #007bff;"></video>
<p id="faceStatus" style="color:#888;font-size:13px;"></p>
<canvas id="localCanvas" width="80" height="80" style="display:none;"></canvas>
<div id="pad">
  <span></span><button data-d="F">⬆️</button><span></span>
  <button data-d="L">⬅️</button><button data-d="S">⏹</button><button data-d="R">➡️</button>
  <span></span><button data-d="B">⬇️</button><span></span>
</div>
<div><label>Качество: </label><select onchange="sendCmd(this.value==='AUTO'?'Q_MED':this.value)" style="padding:8px;font-size:15px;border-radius:5px;"><option value="AUTO">Авто</option><option value="Q_HIGH">Высокое</option><option value="Q_MED">Среднее</option><option value="Q_LOW">Низкое</option></select>&nbsp;&nbsp;<button id="ledBtn" onclick="toggleLed()" style="padding:8px 15px;font-size:15px;border-radius:5px;background:#444;">💡 Фонарик: ВЫКЛ</button></div>
<p style="color:#666;font-size:12px;">Управление: кнопки или W A S D / стрелки</p>
<script>
let ws=null,ledOn=false,audioPackets=0,userCamStream=null,userCamTimer=null,facesSent=0;
const idxT=[-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8];
const stpT=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
function decodeADPCM(b){const v=new DataView(b);let p=v.getInt16(0,true),ix=v.getUint8(2);const d=new Uint8Array(b,4),o=new Float32Array(d.length*2);let k=0;for(let i=0;i<d.length;i++){const y=d[i];for(let n=0;n<2;n++){const c=n===0?(y&15):(y>>4),s=stpT[ix];let df=s>>3;if(c&1)df+=s>>2;if(c&2)df+=s>>1;if(c&4)df+=s;p=c&8?p-df:p+df;p=Math.max(-32768,Math.min(32767,p));ix=Math.max(0,Math.min(88,ix+idxT[c]));o[k++]=p/32768.0;}}return o;}
function sendCmd(c){if(ws&&ws.readyState===1)ws.send(c);}
function toggleLed(){ledOn=!ledOn;sendCmd(ledOn?'LED_ON':'LED_OFF');document.getElementById('ledBtn').innerText=ledOn?'💡 Фонарик: ВКЛ':'💡 Фонарик: ВЫКЛ';}

// ---------- Камера пользователя -> круглый экран ----------
function stopUserCam(){
  const btn=document.getElementById('userCamBtn'),vid=document.getElementById('localVideo');
  clearInterval(userCamTimer);userCamTimer=null;
  if(userCamStream)userCamStream.getTracks().forEach(t=>t.stop());
  userCamStream=null;vid.style.display='none';
  btn.innerText='📷 Включить мою камеру на экран';btn.style.background='#007bff';
  document.getElementById('faceStatus').innerText='';
  sendCmd('FACE_OFF');
}
async function toggleUserCam(){
  if(userCamStream){stopUserCam();return;}
  const btn=document.getElementById('userCamBtn'),vid=document.getElementById('localVideo');
  try{
    userCamStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:160},height:{ideal:160}},audio:false});
    vid.srcObject=userCamStream;vid.style.display='block';await vid.play();
    const c=document.getElementById('localCanvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    btn.innerText='⏹ Выключить мою камеру';btn.style.background='#dc3545';
    sendCmd('FACE_ON');
    userCamTimer=setInterval(()=>{
      if(!ws||ws.readyState!==1||vid.readyState<2)return;
      if(ws.bufferedAmount>40000)return;               // интернет не успевает — пропускаем кадр
      // обрезаем по центру в квадрат и уменьшаем до 80x80
      const vw=vid.videoWidth,vh=vid.videoHeight,s=Math.min(vw,vh);
      ctx.drawImage(vid,(vw-s)/2,(vh-s)/2,s,s,0,0,80,80);
      const d=ctx.getImageData(0,0,80,80).data,rgb=new Uint16Array(6400);
      for(let i=0,j=0;i<d.length;i+=4,j++)rgb[j]=((d[i]>>3)<<11)|((d[i+1]>>2)<<5)|(d[i+2]>>3);
      const bytes=new Uint8Array(rgb.buffer);
      // 4 куска по 3200 байт: [номер][данные]
      for(let n=0;n<4;n++){const ch=new Uint8Array(3201);ch[0]=n;ch.set(bytes.subarray(n*3200,(n+1)*3200),1);ws.send(ch);}
      facesSent++;
      document.getElementById('faceStatus').innerText='📷 Отправлено кадров на экран робота: '+facesSent;
    },250);
  }catch(e){userCamStream=null;alert('Ошибка камеры: '+e.message);}
}

// ---------- Движение ----------
let moveDir='S',moveTimer=null;
function setMove(d){
  if(d===moveDir)return;
  moveDir=d;clearInterval(moveTimer);moveTimer=null;
  document.querySelectorAll('#pad button').forEach(b=>b.classList.toggle('on',b.dataset.d===d&&d!=='S'));
  sendCmd('MOVE_'+d);
  if(d!=='S')moveTimer=setInterval(()=>sendCmd('MOVE_'+d),150);   // повтор, пока зажато
}
document.querySelectorAll('#pad button').forEach(b=>{
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);setMove(b.dataset.d);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,()=>setMove('S')));
  b.addEventListener('contextmenu',e=>e.preventDefault());
});
const keyMap={ArrowUp:'F',KeyW:'F',ArrowDown:'B',KeyS:'B',ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R'};
document.addEventListener('keydown',e=>{const d=keyMap[e.code];if(d&&!e.repeat){e.preventDefault();setMove(d);}});
document.addEventListener('keyup',e=>{const d=keyMap[e.code];if(d&&d===moveDir)setMove('S');});
window.addEventListener('blur',()=>setMove('S'));

// ---------- Запуск ----------
async function startAll(){
  document.getElementById('btn').style.display='none';
  document.getElementById('userCamBtn').style.display='inline-block';
  document.getElementById('pad').style.display='grid';
  const AC=window.AudioContext||window.webkitAudioContext,ac=new AC();if(ac.state==='suspended')await ac.resume();
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/view');ws.binaryType='arraybuffer';let nt=ac.currentTime+0.1;
  ws.onopen=()=>document.getElementById('status').innerText='🟢 Подключено к серверу';
  ws.onclose=()=>{document.getElementById('status').innerText='📡 Связь потеряна — обнови страницу';if(userCamStream)stopUserCam();setMove('S');};
  ws.onmessage=(e)=>{
    if(typeof e.data==='string')return;
    const v=new Uint8Array(e.data),t=v[0],p=e.data.slice(1);
    if(t===1){document.getElementById('status').innerText='🟢 В эфире';const b=new Blob([p],{type:'image/jpeg'}),im=document.getElementById('video');if(im.src)URL.revokeObjectURL(im.src);im.src=URL.createObjectURL(b);}
    else if(t===2){audioPackets++;if(audioPackets%10===1){document.getElementById('micStatus').innerText='🎤 Звук: идет поток ('+audioPackets+')';document.getElementById('micStatus').style.color='#4caf50';}const f=decodeADPCM(p),bf=ac.createBuffer(1,f.length,8000);bf.getChannelData(0).set(f);const s=ac.createBufferSource();s.buffer=bf;s.connect(ac.destination);if(nt<ac.currentTime)nt=ac.currentTime+0.05;s.start(nt);nt+=bf.duration;}
  };
}
</script></body></html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(htmlPage);
});

const wss = new WebSocket.Server({ server });
let camSocket = null, micSocket = null;
const viewers = new Set();
let faceChunks = 0, faceDropped = 0;

const isOpen = (s) => s && s.readyState === WebSocket.OPEN;
const sendCam = (m) => { if (isOpen(camSocket)) camSocket.send(m); };
const sendMic = (m) => { if (isOpen(micSocket)) micSocket.send(m); };

function updateStreamState() {
  const cmd = viewers.size > 0 ? 'START' : 'STOP';
  sendCam(cmd);
  sendMic(cmd);
  if (viewers.size === 0) { sendMic('FACE_OFF'); sendMic('MOVE_S'); }
}

wss.on('connection', (ws, req) => {
  const path = (req.url || '').split('?')[0];
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  if (path === '/cam') {
    console.log('[cam] подключена');
    camSocket = ws; updateStreamState();
    ws.on('message', (d, isBin) => {
      if (!isBin || viewers.size === 0) return;
      const pk = Buffer.concat([Buffer.from([1]), d]);
      viewers.forEach(v => { if (isOpen(v) && v.bufferedAmount < 500000) v.send(pk, { binary: true }); });
    });
    ws.on('close', () => { console.log('[cam] отключена'); if (camSocket === ws) camSocket = null; });

  } else if (path === '/mic') {
    console.log('[mic] подключена');
    micSocket = ws; updateStreamState();
    ws.on('message', (d, isBin) => {
      if (!isBin || viewers.size === 0) return;
      const pk = Buffer.concat([Buffer.from([2]), d]);
      viewers.forEach(v => { if (isOpen(v)) v.send(pk, { binary: true }); });
    });
    ws.on('close', () => { console.log('[mic] отключена'); if (micSocket === ws) micSocket = null; });

  } else {
    viewers.add(ws); updateStreamState();
    console.log('[view] зритель зашёл, всего: ' + viewers.size);
    ws.on('message', (m, isBin) => {
      if (isBin) {
        // куски кадра лица -> ESP32-S3
        if (isOpen(micSocket) && micSocket.bufferedAmount < 64000) { micSocket.send(m, { binary: true }); faceChunks++; }
        else faceDropped++;
        return;
      }
      const tx = m.toString().trim();
      if (tx.startsWith('FACE_') || tx.startsWith('MOVE_')) sendMic(tx);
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
  if (faceChunks || faceDropped) {
    console.log('[face] отправлено на S3 кусков: ' + faceChunks + ', пропущено: ' + faceDropped + ', mic=' + (isOpen(micSocket) ? 'есть' : 'НЕТ'));
    faceChunks = 0; faceDropped = 0;
  }
}, 10000);

server.listen(process.env.PORT || 10000, () => console.log('Сервер запущен'));
