// Local TV 3.0 API, version 2.0 (no Accept-Version): shared by vr.js and
// companion.js.

const TV3_API = 'http://localhost:44642/tv3';

// Devices of one class ('ncl-360-vr', 'companion'), each as
// { handle, supportedTypes, url }, url being its local entry point
// (C.6.15.5). Without devices of the class, the API answers {}.
async function listRemoteDevices(deviceClass) {
  try {
    const resp = await fetch(`${TV3_API}/remote-device/devices/${encodeURIComponent(deviceClass)}`);
    if (!resp.ok) {
      console.error(`Failed to fetch ${deviceClass} devices`, resp.status, resp.statusText);
      return [];
    }
    const data = await resp.json();
    return (Array.isArray(data.devices) ? data.devices : []).filter((d) => d && d.handle && d.url);
  } catch (err) {
    console.error(`Error fetching ${deviceClass} devices`, err);
    return [];
  }
}
