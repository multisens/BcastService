// Generates the QR code of the companion shown by the TV application
// (service 2276), with the HTTPS URL of this server on the LAN.
//
//   npm run qrcode                 -> https://<LAN IPv4>:<PORT>/carnaval/companion/
//   npm run qrcode -- <url>        -> the given URL
//
// After generating it, update the lastModified of app.pkg in
// emissao/servicos/2276/carrossel.json, or the receiver keeps the old image.
const os = require('os');
const path = require('path');
const QRCode = require('qrcode');

const OUT = path.join(__dirname, '../emissao/servicos/2276/arquivos/app.pkg/media/qrcode.png');

function lanAddress() {
    for (const list of Object.values(os.networkInterfaces())) {
        for (const a of list || []) {
            if (a.family === 'IPv4' && !a.internal) return a.address;
        }
    }
    return 'localhost';
}

const url = process.argv[2]
    || `https://${lanAddress()}:${process.env.PORT || '8443'}/carnaval/companion/`;

QRCode.toFile(OUT, url, { width: 572, margin: 2 })
    .then(() => console.log(`${OUT}\n-> ${url}`))
    .catch((err) => { console.error(err); process.exit(1); });
