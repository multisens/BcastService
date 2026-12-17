// Communication with the companion apps: one direct socket per url the API
// gives for each companion device. Needs remote-device.js.

// Array of { url, socket }.
let companionSockets = [];

// Closes the open sockets and opens one per companion url. onVote(choice)
// gets each vote a companion sends.
async function connectCompanions(onVote) {
  companionSockets.forEach((e) => { try { e.socket.close(); } catch (_) {} });
  companionSockets = [];

  const devices = await listRemoteDevices('companion');
  console.log('Companion devices fetched:', devices);
  const infos = await Promise.all(devices.map((d) => getRemoteDeviceInfo(d.handle)));
  const urls = Array.from(new Set(infos.flatMap(extractSocketUrls)));

  await Promise.all(urls.map((url) => openCompanionSocket(url, onVote)));
  return companionSockets;
}

// Resolves once the socket opens or fails: an error does not block the others.
function openCompanionSocket(url, onVote) {
  return new Promise((resolve) => {
    let s;
    try {
      s = new WebSocket(url);
    } catch (err) {
      console.error('Failed to open socket for', url, err);
      resolve();
      return;
    }

    s.addEventListener('open', () => {
      console.log('Socket open', url);
      companionSockets.push({ url, socket: s });
      resolve();
    });
    s.addEventListener('message', (ev) => {
      console.log('Socket message', url, ev.data);
      try {
        const msg = JSON.parse(ev.data);
        if (msg && msg.type === 'vote' && msg.choice) onVote(msg.choice);
      } catch (_) {}
    });
    s.addEventListener('close', () => console.log('Socket closed', url));
    s.addEventListener('error', (err) => {
      console.error('Socket error', url, err);
      resolve();
    });
  });
}

function broadcastToCompanions(payload) {
  const data = typeof payload === 'string' ? payload : JSON.stringify(payload);
  companionSockets.forEach((entry) => {
    try {
      entry.socket.send(data);
    } catch (err) {
      console.error('Direct socket send failed', entry.url, err);
    }
  });
}
