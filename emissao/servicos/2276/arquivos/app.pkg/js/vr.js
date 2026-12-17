// Communication with the VR headset (NCL 360° VR Presentation Engine, device
// class 'ncl-360-vr', ABNT NBR 25608, 9.2 and A.3.21), with the metadata
// messages of A.3.20.2. Needs remote-device.js.
//
// The headset identifies its user and gets the scene by itself (A.4.9): the
// Users API and the application files API, with a bind-token it obtains from
// the broadcaster outside this application.

const VR_DEVICE_CLASS = 'ncl-360-vr';
// appId of the application in the BALD (aplicacao.json): the headset uses it
// in the path of the application files API (C.6.4.7).
const VR_APP_ID = 'urn:sbtvd:tv3.0:app:carnaval';
const VR_NODE_ID = 'm1';
// Relative URL: the headset gets it through the application files API
// (Table A.31). The scene and its media are loose files of flow 16 of the
// carousel (emissao/servicos/2276/arquivos/vr/).
const VR_SCENE_SRC = 'vr/cena.ncl360';
const VR_SCENE_TYPE = 'application/x-ncl360';

// Vote media of the scene (cena.ncl360) and the school of each one.
const VR_VOTES = {
  vota1: 'imperatriz',
  vota2: 'granderio',
};

let vrSocket = null;

// Opens the socket of the last VR device the API lists. onVote(choice)
// gets each vote the device notifies.
async function connectVR(onVote) {
  const devices = await listRemoteDevices(VR_DEVICE_CLASS);
  if (devices.length === 0) {
    console.error('VR: no NCL 360 device found');
    return;
  }
  const device = devices[devices.length - 1];
  console.log('VR: device', device.handle, device.url);

  vrSocket = new WebSocket(device.url);
  vrSocket.onopen = () => console.log('VR connection opened');
  vrSocket.onclose = () => console.log('VR connection closed');
  vrSocket.onmessage = (evt) => {
    let msg;
    try {
      msg = JSON.parse(evt.data);
    } catch (err) {
      console.error('VR message parse error', err);
      return;
    }
    console.log('VR:', JSON.stringify(msg));
    const choice = voteOf(msg);
    if (choice) onVote(choice);
  };
}

// School of an event transition notification (Table A.33) that is the
// selection of a vote media, or undefined. The media is the label or, if
// the device names it as the node, the nodeId.
function voteOf(msg) {
  if (!msg || msg.eventType !== 'selection' || msg.transition !== 'starts') return undefined;
  return VR_VOTES[msg.label] || VR_VOTES[msg.nodeId];
}

function sendToVR(message) {
  if (!vrSocket || vrSocket.readyState !== WebSocket.OPEN) {
    console.error('VR: socket not open, message not sent', message);
    return false;
  }
  vrSocket.send(JSON.stringify(message));
  return true;
}

// Sends the node of the scene (Table A.31) and starts its presentation
// (Table A.32): without a previous preparation, the device gets the content
// and then starts it (A.4.9).
function startVRScene() {
  const node = {
    nodeId: VR_NODE_ID,
    nodeSrc: VR_SCENE_SRC,
    appId: VR_APP_ID,
    type: VR_SCENE_TYPE,
    properties: [],
  };
  if (!sendToVR(node)) return;
  sendToVR({
    nodeId: VR_NODE_ID,
    label: '',
    appId: VR_APP_ID,
    eventType: 'presentation',
    action: 'start',
  });
}
