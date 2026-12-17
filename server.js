// HTTPS server of the pages that run outside the receiver (companions) and
// of their media, from public/. The broadcast itself (signaling and
// application packages) is done by bcast-sim, from emissao/.
//
// HTTPS only: the companion pairing uses Web Crypto, which needs a secure
// context. The certificate is the one of the TV 3.0 WebServices of the
// receiver, so that the phone accepts a single warning.

const express = require('express');
const fs = require('fs');
const https = require('https');
const path = require('path');

const PORT = process.env.PORT || '8443';
const TLS_DIR = process.env.TLS_DIR;

if (!TLS_DIR) {
    console.error('TLS_DIR not set: folder with key.pem and cert.pem (see .env.example)');
    process.exit(1);
}

let tls;
try {
    tls = {
        key: fs.readFileSync(path.join(TLS_DIR, 'key.pem')),
        cert: fs.readFileSync(path.join(TLS_DIR, 'cert.pem')),
    };
} catch (err) {
    console.error(`TLS_DIR=${TLS_DIR} without key.pem/cert.pem: ${err.message}`);
    process.exit(1);
}

const app = express();
app.use(express.static(path.join(__dirname, 'public'), {
    // mime-types gives application/mp4, which some players refuse.
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.mp4')) res.setHeader('Content-Type', 'video/mp4');
    },
}));

https.createServer(tls, app).listen(PORT, () => {
    console.log(`HTTPS on port ${PORT}, serving ${path.join(__dirname, 'public')}`);
});
