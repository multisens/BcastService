// Companion of the carnaval service: pairs with the TV, registers as a
// remote device of class "companion" and follows the messages of the TV
// application (replay and vote), shown in the iframe.

const DISPLAY_NAME = 'Companion Carnaval';
const DEVICE_CLASS = 'companion';

const statusBar = document.getElementById('status-bar');
const frame = document.getElementById('content-frame');
const panels = {
  cert: document.getElementById('cert'),
  pin: document.getElementById('pin'),
  waiting: document.getElementById('waiting'),
};
const waitingText = panels.waiting.querySelector('span');
const retryButton = document.getElementById('retry');

let ws;
let device;
let opened = false;

function setStatus(msg, cls) {
  statusBar.textContent = msg;
  statusBar.className = cls || '';
}

function showPanel(name) {
  frame.style.display = 'none';
  for (const [key, el] of Object.entries(panels)) {
    el.classList.toggle('visible', key === name);
  }
}

function showFrame(src) {
  showPanel(null);
  frame.src = src;
  frame.style.display = 'block';
}

function showWaiting(msg, retry) {
  frame.src = 'about:blank';
  waitingText.textContent = msg || 'Aguardando transmissão...';
  retryButton.hidden = !retry;
  showPanel('waiting');
}

// --- Certificate of the receiver ---

// Shows the link to the page with the certificate warning and resolves when
// the user comes back and the connection works.
function waitCertificate(url, check) {
  document.getElementById('cert-link').href = url;
  showPanel('cert');
  setStatus('Conexão com a TV não autorizada', 'error');
  return new Promise((resolve) => {
    const retry = async () => {
      if (await check()) {
        document.removeEventListener('visibilitychange', onVisible);
        resolve();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') retry();
    };
    document.getElementById('cert-retry').onclick = retry;
    document.addEventListener('visibilitychange', onVisible);
  });
}

// --- Pairing ---

const pairingUi = {
  onWaitTV() {
    showWaiting('Confirme o acesso na TV (pop-up “Você deseja autorizar isto?”).');
    setStatus('Pareando com a TV...', '');
  },
  askPin(error) {
    const form = panels.pin;
    const input = document.getElementById('pin-input');
    document.getElementById('pin-error').textContent = error;
    input.value = '';
    showPanel('pin');
    input.focus();
    return new Promise((resolve) => {
      form.onsubmit = (e) => {
        e.preventDefault();
        resolve(input.value);
      };
    });
  },
};

// Message of a refused pairing (Table C.3 and C.4); undefined for errors
// that may pass with a new attempt.
function pairingRefused(err) {
  switch (err.code) {
    case 101: return 'A TV recusou este celular. Remova-o do histórico de autorizações da TV e tente de novo.';
    case 102: return 'O acesso não foi autorizado na TV.';
    case 103: return 'A TV não pôde mostrar o pedido de autorização agora.';
    default: return undefined;
  }
}

// --- Messages of the TV application ---

function handleMessage(data) {
  console.log('Mensagem recebida:', data);
  if (data.type === 'replay' && data.value === 'start') {
    showFrame('replay.html');
  } else if (data.type === 'replay' && data.value === 'stop') {
    showWaiting('Aguardando próxima etapa...');
  } else if (data.type === 'message' && data.value === 'start') {
    showFrame('vote.html');
  } else if (data.type === 'hello') {
    setStatus('Conectado — aguardando transmissão', 'connected');
  }
}

// Vote relay: vote.html sends by window.parent.postMessage.
window.addEventListener('message', (event) => {
  const msg = event.data;
  if (msg && msg.type === 'iframe-message' && msg.payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg.payload));
      console.log('Voto enviado à TV:', msg.payload);
    }
  }
});

// --- Connection ---

async function register() {
  const token = await TV3Auth.accessToken(DISPLAY_NAME, pairingUi);
  try {
    return await TV3Auth.registerRemoteDevice(token, DEVICE_CLASS, [DEVICE_CLASS]);
  } catch (err) {
    // Credential revoked in the TV (107): pairs again.
    if (err.code !== 107) throw err;
    TV3Auth.forget();
    const fresh = await TV3Auth.accessToken(DISPLAY_NAME, pairingUi);
    return TV3Auth.registerRemoteDevice(fresh, DEVICE_CLASS, [DEVICE_CLASS]);
  }
}

function openSocket() {
  opened = false;
  ws = new WebSocket(device.url);
  ws.onopen = () => {
    opened = true;
    setStatus('Conectado — aguardando transmissão', 'connected');
    showWaiting();
    console.log('Companion conectado:', device.url);
  };
  ws.onmessage = (evt) => {
    try { handleMessage(JSON.parse(evt.data)); } catch (_) {}
  };
  ws.onclose = async () => {
    if (!opened) {
      // The WebSocket port may need its own certificate exception.
      await waitCertificate(TV3Auth.certificateUrl(device.url), async () => true);
      openSocket();
      return;
    }
    setStatus('Desconectado. Reconectando...', 'error');
    setTimeout(connect, 3000);
  };
  ws.onerror = (err) => console.error('WebSocket erro:', err);
}

async function connect() {
  setStatus('Conectando...', '');
  if (!TV3Crypto.available()) {
    setStatus('Abra esta página por HTTPS', 'error');
    showWaiting('Esta página precisa ser aberta por https:// para parear com a TV.');
    return;
  }
  try {
    if (!(await TV3Auth.gatewayReachable())) {
      await waitCertificate(TV3Auth.certificateUrl(), TV3Auth.gatewayReachable);
    }
    TV3Auth.unregisterRemoteDevice(device);
    device = await register();
    openSocket();
  } catch (err) {
    console.error(err);
    const refused = err instanceof TV3Auth.TV3Error ? pairingRefused(err) : undefined;
    if (refused) {
      setStatus('Pareamento não concluído', 'error');
      showWaiting(refused, true);
      return;
    }
    setStatus('Erro: ' + err.message + '. Tentando de novo...', 'error');
    setTimeout(connect, 5000);
  }
}

retryButton.onclick = () => {
  retryButton.hidden = true;
  connect();
};

window.addEventListener('pagehide', () => TV3Auth.unregisterRemoteDevice(device));

showWaiting('Conectando à TV...');
connect();
