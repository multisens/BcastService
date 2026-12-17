// Sensory effects through the SEPE renderers of the local TV 3.0 API.

const SEPE_API = 'http://localhost:44642/tv3/sensory-effect-renderers';

// The first renderer the API lists, or null.
async function findSepe() {
  try {
    const response = await fetch(SEPE_API);
    if (!response.ok) {
      console.warn('SEPE: renderers not available', response.status, response.statusText);
      return null;
    }
    const data = await response.json();
    return (data && data.renderers && data.renderers[0]) || null;
  } catch (error) {
    console.error('Error fetching SEPE:', error);
    return null;
  }
}

// keepalive lets the request finish while the page unloads.
async function sendEffect(sepe, effectType, action, properties, location) {
  if (location) {
    properties.push({ name: 'location', value: location });
  }
  try {
    const response = await fetch(`${SEPE_API}/${sepe.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ effectType, action, properties }),
      keepalive: true,
    });
    if (!response.ok) {
      console.warn('SEPE: effect refused', effectType, action, response.status);
    }
  } catch (error) {
    console.error('SEPE: effect failed', effectType, action, error);
  }
}

function playLightEffect(sepe, action, color, location) {
  return sendEffect(sepe, 'LightType', action, [{ name: 'color', value: color }], location);
}

// Scent effect by Table A.30: intensityValue (0 to 10) and scent (the type);
// with "intensity", C.6.16.3 answers 101.
function playScentEffect(sepe, action, intensityValue, location, scent) {
  const properties = [{ name: 'intensityValue', value: intensityValue }];
  if (scent) {
    properties.push({ name: 'scent', value: scent });
  }
  return sendEffect(sepe, 'ScentType', action, properties, location);
}

function playWindEffect(sepe, action, intensityValue, location) {
  return sendEffect(sepe, 'WindType', action, [{ name: 'intensityValue', value: intensityValue }], location);
}

async function turnOffEffects() {
  const sepe = await findSepe();
  if (!sepe) return;
  await Promise.all([
    playLightEffect(sepe, 'stop', [0, 0, 0]),
    playScentEffect(sepe, 'stop', 0),
    playWindEffect(sepe, 'stop', 0),
  ]);
}
