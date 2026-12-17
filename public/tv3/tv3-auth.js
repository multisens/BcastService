// Access of a non-local client (the phone) to the TV 3.0 WebServices of the
// receiver: certificate, authorization, kex pairing, access token and
// remote-device registration (ABNT NBR 25608, C.4 and C.6.1, C.6.15).
//
// The WebServices are on the same host that served this page, on the
// external port of the receiver (HTTPS, self-signed certificate).

const TV3Auth = (() => {
  const HOST = window.location.hostname;
  const BASE = `https://${HOST}:44643`;
  const STORE = 'tv3.auth';

  // Error of the WebServices: { error: <code>, description }.
  class TV3Error extends Error {
    constructor(code, description) {
      super(`${code}: ${description}`);
      this.code = code;
    }
  }

  async function call(path, options = {}) {
    const resp = await fetch(BASE + path, options);
    const type = resp.headers.get('Content-Type') || '';
    if (type.startsWith('application/octet-stream')) {
      return new Uint8Array(await resp.arrayBuffer());
    }
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok || body.error !== undefined) {
      throw new TV3Error(body.error !== undefined ? body.error : resp.status, body.description || resp.statusText);
    }
    return body;
  }

  // True when the browser accepts the certificate of the WebServices (a
  // fetch with an untrusted certificate fails without asking the user).
  async function gatewayReachable() {
    try {
      await fetch(`${BASE}/health`, { cache: 'no-store' });
      return true;
    } catch (_) {
      return false;
    }
  }

  // Page that shows the certificate warning, for the user to accept it.
  function certificateUrl(url) {
    return url ? url.replace(/^wss:/, 'https:') : `${BASE}/health`;
  }

  // --- stored credential: { clientId, refreshToken } ---

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORE)) || {};
    } catch (_) {
      return {};
    }
  }

  function save(data) {
    localStorage.setItem(STORE, JSON.stringify(data));
  }

  function forget() {
    localStorage.removeItem(STORE);
  }

  // Answer of /tv3/token: JSON, or encrypted with the pairing secret on the
  // first access over HTTP (Table C.4, Observation).
  async function tokenBody(result, secret) {
    if (!(result instanceof Uint8Array)) return result;
    if (!secret) throw new Error('resposta cifrada sem chave de pareamento');
    const plain = await TV3Crypto.aesEcbDecrypt(secret, result);
    return JSON.parse(new TextDecoder().decode(plain));
  }

  // New access token with the stored refresh token; null if there is none
  // or the receiver refuses it.
  async function refresh() {
    const { clientId, refreshToken } = load();
    if (!clientId || !refreshToken) return null;
    try {
      const body = await tokenBody(await call(
        `/tv3/token?clientid=${encodeURIComponent(clientId)}&refresh-token=${encodeURIComponent(refreshToken)}`));
      save({ clientId, refreshToken: body.refreshToken || refreshToken });
      return body.accessToken;
    } catch (err) {
      console.warn('refresh-token recusado, novo pareamento:', err.message);
      forget();
      return null;
    }
  }

  // kex pairing (C.4.3.3). ui.onWaitTV(): the TV shows the authorization
  // pop-up; ui.askPin(): resolves with the PIN typed by the user (called
  // again with the error when it does not match).
  async function pair(displayName, ui) {
    // A clientid is used in one authorization only (Table C.3, 101).
    const clientId = crypto.randomUUID();
    const keys = await TV3Crypto.createKeyPair();

    ui.onWaitTV();
    const auth = await call(
      `/tv3/authorize?pm=kex&key=${keys.publicKey}&clientid=${clientId}` +
      `&display-name=${encodeURIComponent(displayName)}`);

    const symmetricKey = await TV3Crypto.deriveSymmetricKey(keys.privateKey, auth.key);
    const pin = TV3Crypto.pinFromKey(symmetricKey);
    let error = '';
    // The PIN checks that both sides derived the same key (no one in the
    // middle).
    for (;;) {
      const typed = (await ui.askPin(error)).trim();
      if (typed === pin) break;
      error = 'PIN diferente do mostrado na TV. Confira e digite de novo.';
    }

    const secret = TV3Crypto.secretFromKey(symmetricKey);
    const response = await TV3Crypto.solveChallenge(secret, auth.challenge);
    const body = await tokenBody(await call(
      `/tv3/token?clientid=${clientId}&challenge-response=${response}`), secret);
    save({ clientId, refreshToken: body.refreshToken });
    return body.accessToken;
  }

  // Access token: renewed if there is a credential, otherwise by pairing.
  async function accessToken(displayName, ui) {
    return (await refresh()) || pair(displayName, ui);
  }

  // C.6.15.2: registers the device; the URL of its entry point comes with
  // the host the receiver knows itself by (localhost in the testbed).
  async function registerRemoteDevice(token, deviceClass, supportedTypes) {
    const body = await call('/tv3/remote-device', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Version': '100.0',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ deviceClass, supportedTypes }),
    });
    const url = new URL(body.url);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      url.hostname = HOST;
    }
    return { handle: body.handle, url: url.toString(), token };
  }

  // C.6.15.3: deregisters the device (also when the page closes).
  function unregisterRemoteDevice(device) {
    if (!device) return;
    fetch(`${BASE}/tv3/remote-device/${device.handle}`, {
      method: 'DELETE',
      keepalive: true,
      headers: { 'Accept-Version': '100.0', Authorization: `Bearer ${device.token}` },
    }).catch(() => {});
  }

  return {
    TV3Error,
    gatewayReachable,
    certificateUrl,
    accessToken,
    forget,
    registerRemoteDevice,
    unregisterRemoteDevice,
  };
})();
