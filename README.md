# Broadcaster Service

Simulation of TV 3.0 services broadcasting.

* `emissao/`: description of the broadcast (channels, services, carousels,
  application packages), emitted by bcast-sim of the testbed. See
  `emissao/README.md`.
* `server.js`: HTTPS server of `public/`, the pages that run outside the
  receiver (companions) and their media.


# public/

```
public/
├── carnaval/              application of service 2276
│   ├── companion/         companion (phone): pages, css/, js/, media/
│   └── vr/                NCL360 scene of the VR device and its media
├── tv3/                   access to the TV 3.0 WebServices by a non-local
│                          client: certificate, kex pairing, remote device
└── eduplay/               js and media of eduplay (src/modules/eduplay),
                           disconnected until its migration to emissao/
```

The replay videos of the companion (`public/carnaval/companion/media/*.mp4`)
are 720p versions of the originals (without audio, index at the start):

```
$ ffmpeg -i <original.mp4> -vf scale=-2:720 \
    -c:v libx264 -preset slow -crf 23 -maxrate 3M -bufsize 6M \
    -profile:v high -pix_fmt yuv420p -an -movflags +faststart <output.mp4>
```


# Execution

Node.js >= 20.19.

```
$ npm i
$ cp .env.example .env     # set TLS_DIR
$ npm start                # or npm run dev, which restarts on changes
```

Environment (`.env`):

* `TLS_DIR` (required): folder with `key.pem` and `cert.pem`. Use the
  certificate of the TV 3.0 WebServices of the testbed (`TESTBED/.tv30/tls`),
  so that the phone accepts a single warning
* `PORT`: HTTPS port (default `8443`)

The server is HTTPS only: the companion pairing uses Web Crypto, which needs
a secure context.


# Companion

The companion runs on the phone's browser, with nothing to install (it can
be added to the home screen: `manifest.webmanifest`). Address:
`https://<host>:8443/carnaval/companion/`.

Flow (`public/tv3/` and `public/carnaval/companion/js/companion.js`):

1. `tv3-auth.js` checks `https://<host>:44643/health`. With the certificate
   of the receiver not accepted yet, the page shows a button that opens that
   address, for the user to accept the warning.
2. kex pairing (ABNT NBR 25608, C.4.3.3): `/tv3/authorize?pm=kex`, the TV
   asks for the authorization and shows a PIN, the user types it on the
   phone, and `/tv3/token` with the `challenge-response` gives the access
   token. `tv3-crypto.js` has the ECDH P-256, SHA-256 and AES-128-ECB.
3. The `refreshToken` stays in the `localStorage`: the next accesses skip the
   pairing.
4. `POST /tv3/remote-device` (class `companion`) and the WebSocket with the
   TV application, which sends `replay` and `message` (vote) and receives the
   votes.

The TV application shows a QR code with the address of the companion:
`npm run qrcode` generates it (`app.pkg/media/qrcode.png`) with the LAN
address of this machine; then update the `lastModified` of `app.pkg` in
`emissao/servicos/2276/carrossel.json`, or the receiver keeps the old image.


# Scripts

* `scripts/companion-qrcode.js`: QR code of the companion (`npm run qrcode`)
