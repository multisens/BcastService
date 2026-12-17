// Communication with the VR headset (NCL360 player, device class 'guarana').
// Needs remote-device.js.

// Paths the remote device uses for the media and the user files: empty
// until the service sets them.
const VR_REMOTE_MEDIA_PATH = '';
const VR_REMOTE_USERFILES_PATH = '';
// id of the profile of the initial load (infra/user-files-template/userData.json).
const VR_CURRENT_USER = 'c3167a18-5dc5-4a6e-9b1d-3f2a7c5e8d10';
const VR_APP_ID = '100';

let vrSocket = null;

// Opens the socket of the last VR device the API lists. onVote(choice)
// gets each vote the device sends.
async function connectVR(onVote) {
  const devices = await listRemoteDevices('guarana');
  if (devices.length === 0) {
    console.error('VR: no NCL360 device found');
    return;
  }
  const handle = devices[devices.length - 1].handle;
  console.log('Ultimo device NCL360 ', handle);

  // Uses the url the API returns (ws:// at the local entry point): built
  // from the handle, the port would be wrong in the range 45000-45199.
  const info = await getRemoteDeviceInfo(handle);
  console.log('Url device NCL360 ', info);
  if (!info || !info.url) {
    console.error('VR: no socket url for device', handle);
    return;
  }

  vrSocket = new WebSocket(info.url);
  vrSocket.onopen = () => console.log('VR connection opened');
  vrSocket.onclose = () => console.log('VR connection closed');
  vrSocket.onmessage = (evt) => {
    try {
      const msg = JSON.parse(evt.data);
      console.log(JSON.stringify(msg, undefined, 2));
      if (msg && msg.type === 'vote') onVote(msg.choice);
    } catch (err) {
      console.error('VR message parse error', err);
    }
  };
}

function sendToVR(message) {
  if (!vrSocket || vrSocket.readyState !== WebSocket.OPEN) {
    console.error('VR: socket not open, message not sent', message);
    return false;
  }
  vrSocket.send(JSON.stringify(message));
  return true;
}

// Sends the configuration and the scene to the device, then starts it.
function startVRScene() {
  if (!VR_REMOTE_MEDIA_PATH || !VR_REMOTE_USERFILES_PATH) {
    console.warn('webmedia: WEBMEDIA_REMOTE_MEDIA_PATH/WEBMEDIA_REMOTE_USERFILES_PATH nao configurados; o dispositivo remoto nao recebera caminhos de midia.');
  }
  if (!sendToVR({ service: 'appfiles', appid: VR_APP_ID, path: VR_REMOTE_MEDIA_PATH })) return;
  sendToVR({
    service: 'userapi',
    path: VR_REMOTE_USERFILES_PATH,
    currentUser: VR_CURRENT_USER,
    currentService: 'midiacom',
  });
  sendToVR({
    nodeId: 'm1',
    nodeSrc: 'media/cena.ncl360',
    appId: VR_APP_ID,
    type: 'application/x-ncl360',
  });

  setTimeout(() => {
    sendToVR({
      nodeId: 'm1',
      label: '',
      appId: VR_APP_ID,
      eventType: 'presentation',
      action: 'start',
    });
  }, 2000);
}
