// Remote devices of the local TV 3.0 API: shared by vr.js and companion.js.

const TV3_API = 'http://localhost:44642/tv3';
const REMOTE_DEVICE_HEADERS = { 'Accept-Version': '100.0' };

// Devices of one class ('guarana', 'companion'), each with its handle. The
// API answers one object or a list, and an item may carry a `devices` list.
async function listRemoteDevices(deviceClass) {
  try {
    const resp = await fetch(`${TV3_API}/remote-device/devices/${deviceClass}`, { headers: REMOTE_DEVICE_HEADERS });
    if (!resp.ok) {
      console.error(`Failed to fetch ${deviceClass} devices`, resp.status, resp.statusText);
      return [];
    }
    const data = await resp.json();
    return (Array.isArray(data) ? data : [data])
      .flatMap((d) => (d && d.devices ? d.devices : [d]))
      .filter((d) => d && d.handle);
  } catch (err) {
    console.error(`Error fetching ${deviceClass} devices`, err);
    return [];
  }
}

// Info of one device, or null when the API cannot give it.
async function getRemoteDeviceInfo(handle) {
  try {
    const resp = await fetch(`${TV3_API}/remote-device/device/${handle}`, { headers: REMOTE_DEVICE_HEADERS });
    return resp.ok ? await resp.json() : null;
  } catch (err) {
    console.error('Error fetching device info', handle, err);
    return null;
  }
}

// Every socket url a device info holds, whatever field it comes in.
function extractSocketUrls(info) {
  if (!info) return [];
  const isUrl = (s) => typeof s === 'string' && /^(https?:\/\/|wss?:\/\/)/.test(s);
  const urls = [];

  if (typeof info === 'string') urls.push(info);
  if (Array.isArray(info.urls)) urls.push(...info.urls);
  if (typeof info.url === 'string') urls.push(info.url);
  if (Array.isArray(info.devices)) info.devices.forEach((d) => d && d.url && urls.push(d.url));
  if (typeof info === 'object') {
    Object.values(info).forEach((v) => {
      if (isUrl(v)) urls.push(v);
      if (Array.isArray(v)) v.forEach((x) => isUrl(x) && urls.push(x));
    });
  }
  return Array.from(new Set(urls));
}
