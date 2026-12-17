// Application flow: popups, replay and vote timeline, light effects.
// navigation.js calls the functions named in the `select` attributes.

const escolaMap = {
  beijaflor:  { name: 'Beija Flor',  img: 'media/flag-beijaflor.jpg'  },
  granderio:  { name: 'Grande Rio',  img: 'media/flag-granderio.jpg'  },
  imperatriz: { name: 'Imperatriz',  img: 'media/flag-imperatriz.jpg' },
  mangueira:  { name: 'Mangueira',   img: 'media/flag-mangueira.jpg'  },
  portela:    { name: 'Portela',     img: 'media/flag-portela.jpg'    },
  viradouro:  { name: 'Viradouro',   img: 'media/flag-viradouro.jpg'  },
};

// Votes from the VR headset and the companions.
const votos = [];

function registerVote(choice) {
  votos.push(choice);
}

// --- Keys ---

document.addEventListener('keydown', (e) => {
  navigate(e.key);
});

// Some integrations send the keys as a JSON string through postMessage.
window.addEventListener('message', (e) => {
  try {
    const m = JSON.parse(e.data);
    if (m && m.type === 'keydown' && m.key) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: m.key }));
    }
  } catch (_) {
  }
});

document.addEventListener('timeupdate', (e) => {
  console.log('Tempo transmissão:' + e.detail);
});

// --- Popups ---

$('#logos').show();
$('#vrpopup').hide();
$('#cmppopup').hide();
$('#votapopup').hide();
$('#votacao').hide();
$('#vr').addClass('focused');

function openVRPop() {
  $('#logos').hide();
  $('#vrpopup').show();
  $('#cmppopup').hide();
  $('#vr').removeClass('focused');
  $('#vr-conn').addClass('focused');

  connectVR(registerVote);
}

function openCMPPop() {
  $('#logos').hide();
  $('#vrpopup').hide();
  $('#cmppopup').show();
  $('#cmp').removeClass('focused');
  $('#cmp-conn').addClass('focused');
}

function btnBack() {
  $('#logos').show();
  $('#vrpopup').hide();
  $('#cmppopup').hide();
}

function btnVRBack() {
  btnBack();
  $('#vr-back').removeClass('focused');
  $('#vr').addClass('focused');
}

function btnCMPBack() {
  btnBack();
  $('#cmp-back').removeClass('focused');
  $('#cmp').addClass('focused');
}

function btnVRConn() {
  startVRScene();
}

async function btnCMPConn() {
  await connectCompanions(registerVote);
  broadcastToCompanions({ type: 'hello', at: Date.now() });
}

// --- Replay and vote timeline (seconds since the page opened) ---

let timer_vote = 0;

setInterval(() => {
  if (timer_vote == 40) {
    startReplay();
    broadcastToCompanions({ type: 'replay', value: 'start' });
  } else if (timer_vote == 75) {
    stopReplay();
    broadcastToCompanions({ type: 'replay', value: 'stop' });
  } else if (timer_vote == 80) {
    startVote();
    broadcastToCompanions({ type: 'message', value: 'start' });
  } else if (timer_vote == 120) {
    declareVencedor();
  }
  timer_vote += 1;
}, 1000);

function startReplay() {
  $('#votapopup').show();
  $('#votacao').show();
}

function stopReplay() {
  $('#votapopup').hide();
}

function startVote() {
  $('#votapopup').show();
  $('#votacao').hide();
  document.getElementById('txt_vitoria').innerText = 'Escolha sua escola preferida pelo celular';
  votos.length = 0;
}

function declareVencedor() {
  const counts = votos.reduce((acc, val) => {
    acc[val] = (acc[val] || 0) + 1;
    return acc;
  }, {});
  const top = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map((e) => e[0]);

  function cardHtml(pos, key) {
    const info = escolaMap[key];
    if (!info) return `${pos}º —`;
    return `${pos}º <img src="${info.img}" alt="${info.name}" style="height:1.8em;vertical-align:middle;border-radius:.3em;margin:0 .3em"> ${info.name}`;
  }

  document.getElementById('txt_vitoria').innerHTML = cardHtml(1, top[0]) + ' &nbsp; ' + cardHtml(2, top[1]);
}

// --- Light effects from the stream ---

async function startLightEffects() {
  const sepe = await findSepe();
  if (!sepe) {
    console.error('No SEPE found, exiting.');
    return;
  }

  console.log('Scheduling light effects...');
  document.addEventListener('stream_event', (event) => {
    try {
      const { name, color } = JSON.parse(event.detail);
      console.log('UFF: event action => ', name, color);
      playLightEffect(sepe, name, color);
    } catch (err) {
      console.error('stream_event parse error', err);
    }
  });

  window.addEventListener('beforeunload', () => {
    console.log('Turning effects off before quitting page.');
    playLightEffect(sepe, 'stop', [0, 0, 0]);
  });
}

startLightEffects();

// The headset needs the key registered before it calls the APIs.
registerBindContext();
