// Registers the bind-token validation key of the current service context
// (C.6.8.2, Table C.49). Only the associated local client may register it,
// so it runs here, in the broadcaster application. Registering the same key
// again changes nothing. Needs remote-device.js and bind-config.js.

async function registerBindContext() {
  if (!BIND_PUBLIC_KEY) {
    console.warn('bind-context: no key (npm run bind-token)');
    return false;
  }
  try {
    const resp = await fetch(`${TV3_API}/bind-context`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alg: BIND_ALG, key: BIND_PUBLIC_KEY }),
    });
    if (!resp.ok) {
      console.error('bind-context: registration failed', resp.status, await resp.text());
      return false;
    }
    console.log('bind-context: key registered', await resp.json());
    return true;
  } catch (err) {
    console.error('bind-context: registration failed', err);
    return false;
  }
}
