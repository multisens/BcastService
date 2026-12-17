# Broadcaster Service

Broadcaster services for the TV 3.0 testbed: the channels, services and
broadcaster applications emitted by its simulated broadcaster (`bcast-sim`),
and the pages that run outside the receiver, such as the phone companion.

Testbed documentation: <https://multisens.com.br/TV30/>

* `emissao/`: the emission folder (channels, services, streams, carousels and
  application packages).
* `server.js`: HTTPS server of `public/`, the pages that run outside the
  receiver and their media.
* `scripts/companion-qrcode.js`: QR code of the companion
  (`npm run qrcode`).


# Emission

`emissao/` follows the format of the `bcast-sim` emission folder, described in
[Emissora simulada](https://multisens.com.br/TV30/emissora-simulada/) and
[Pôr uma app de emissora no ar](https://multisens.com.br/TV30/por-app-de-emissora-no-ar/).
To emit it, point the testbed to this folder in its `.env`, with the absolute
path, and recreate the containers (`./tv30 up`):

```
EMISSION_HOST_DIR=/path/to/BcastService/emissao
```

Changing a file reloads the declarations without restarting `bcast-sim`.
After changing an application package, update the `lastModified` of its file in
the service's `carrossel.json`, or the receiver keeps the cached version.

## Channels and services

| Channel (bsid) | Service | Name | Virtual channel | Content |
|---|---|---|---|---|
| 8324 | 2276 | UFCIRJ TV | 5.1 | Rio Carnaval 2025 |
| 833 | 2782 | UFF TV | 2.1 | Experiência Multissensorial |

Both services are `Broadcast`: the live stream (video and audio, 1080p, in a
loop) and the application package (`app.pkg`, `AUTOSTART`) go through the
carousel.

### 2276: UFCIRJ TV (carnaval)

Live broadcast of the samba school parades. The application (`app.pkg`):

* light effects through the SEPE renderers of the local TV 3.0 API
  (`js/sepe.js`);
* VR headset (remote device of class `guarana`, `js/vr.js`): connects to it
  and receives its votes. Starting the NCL360 scene (`public/carnaval/vr/`)
  needs `VR_REMOTE_MEDIA_PATH` and `VR_REMOTE_USERFILES_PATH`, still empty;
* companion: shows a QR code with the address of the companion and talks to it
  as a remote device (see [Companion](#companion));
* vote for the winner, from the VR headset and the companions.

### 2782: UFF TV (aquario)

Multisensory presentation: the application turns the stream events into light,
scent and wind effects of the SEPE renderers (`js/sepe.js`).

### Stream events

The `fluxos/*.events.json` files keep the effects timeline of the old server.
They are not in the `bcast-sim` format, and `bcast-sim` does not publish
stream events yet: the applications listen to `stream_event`, but the effects
only run when an event arrives.


# Pages server

Node.js >= 20.19.

```
$ npm i
$ cp .env.example .env     # set TLS_DIR
$ npm start                # or npm run dev, which restarts on changes
```

Environment (`.env`):

* `TLS_DIR` (required): folder with `key.pem` and `cert.pem`. Use the
  certificate of the TV 3.0 WebServices of the testbed (`TESTBED/.tv30/tls`),
  so that the phone accepts a single certificate.
* `PORT`: HTTPS port (default `8443`).

The server is HTTPS only: the companion pairing uses Web Crypto, which needs a
secure context.

```
public/
├── carnaval/              pages of service 2276
│   ├── companion/         companion (phone): pages, css/, js/, media/
│   └── vr/                NCL360 scene of the VR headset and its media
└── tv3/                   access to the TV 3.0 WebServices by a non-local
                           client: certificate, kex pairing, remote device
```


# Companion

The companion of service 2276 runs on the phone's browser, with nothing to
install; it can be added to the home screen (`manifest.webmanifest`).
Address: `https://<host>:8443/carnaval/companion/`. The pairing with the TV
follows [Chamar as APIs de outro aparelho](https://multisens.com.br/TV30/apis-de-outro-aparelho/).

## Messages

| Direction | Message | Effect |
|---|---|---|
| TV → companion | `{type: 'hello'}` | shows the connection |
| TV → companion | `{type: 'replay', value: 'start' \| 'stop'}` | opens or closes the replays (`replay.html`) |
| TV → companion | `{type: 'message', value: 'start'}` | opens the vote (`vote.html`) |
| companion → TV | `{type: 'vote', choice}` | a vote; `choice` is `beijaflor`, `granderio`, `imperatriz`, `mangueira`, `portela` or `viradouro` |

## QR code

The TV application shows a QR code with the address of the companion.
`npm run qrcode` generates it (`app.pkg/media/qrcode.png`) with the LAN address
of this machine, or with the URL given as argument; then update the
`lastModified` of `app.pkg` in `emissao/servicos/2276/carrossel.json`.

# License

[Apache-2.0](LICENSE).
