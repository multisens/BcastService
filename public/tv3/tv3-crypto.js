// Cryptography of the pairing of non-local clients (ABNT NBR 25608, C.4.3 and
// C.6.1.2-3), with Web Crypto only (needs a secure context: HTTPS).
//
// Web Crypto has no AES-ECB: each block is done with AES-CBC and a zero IV,
// which for a single block is the same as ECB.

const TV3Crypto = (() => {
  const subtle = window.crypto && window.crypto.subtle;
  const BLOCK = 16;
  const ZERO_IV = new Uint8Array(BLOCK);

  function available() {
    return !!subtle;
  }

  // --- base64 with the URL-safe alphabet, without padding ---

  function b64urlEncode(bytes) {
    let bin = '';
    for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlDecode(text) {
    let s = text.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function concat(...parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }

  async function sha256(bytes) {
    return new Uint8Array(await subtle.digest('SHA-256', bytes));
  }

  // --- AES-128-ECB with PKCS#7 padding ---

  function importAesKey(raw16) {
    return subtle.importKey('raw', raw16, { name: 'AES-CBC' }, false, ['encrypt', 'decrypt']);
  }

  // E(block): first block of the CBC with a zero IV.
  async function encryptBlock(key, block) {
    const out = await subtle.encrypt({ name: 'AES-CBC', iv: ZERO_IV }, key, block);
    return new Uint8Array(out, 0, BLOCK);
  }

  // D(block): CBC decryption of [block, E(block XOR pad)]; the second block
  // decrypts to a full padding block, which Web Crypto removes.
  async function decryptBlock(key, block) {
    const tweak = block.map((b) => b ^ BLOCK);
    const tail = await encryptBlock(key, tweak);
    const out = await subtle.decrypt({ name: 'AES-CBC', iv: ZERO_IV }, key, concat(block, tail));
    return new Uint8Array(out);
  }

  async function aesEcbEncrypt(raw16, data) {
    const key = await importAesKey(raw16);
    const pad = BLOCK - (data.length % BLOCK);
    const padded = concat(data, new Uint8Array(pad).fill(pad));
    const blocks = [];
    for (let i = 0; i < padded.length; i += BLOCK) {
      blocks.push(await encryptBlock(key, padded.subarray(i, i + BLOCK)));
    }
    return concat(...blocks);
  }

  async function aesEcbDecrypt(raw16, data) {
    if (data.length === 0 || data.length % BLOCK) {
      throw new Error('AES-ECB: tamanho inválido');
    }
    const key = await importAesKey(raw16);
    const blocks = [];
    for (let i = 0; i < data.length; i += BLOCK) {
      blocks.push(await decryptBlock(key, data.subarray(i, i + BLOCK)));
    }
    const plain = concat(...blocks);
    const pad = plain[plain.length - 1];
    if (pad < 1 || pad > BLOCK || plain.subarray(plain.length - pad).some((b) => b !== pad)) {
      throw new Error('AES-ECB: preenchimento PKCS#7 inválido');
    }
    return plain.subarray(0, plain.length - pad);
  }

  // --- kex pairing (C.4.3.3, C.4.3.4): ECDH P-256 + SHA-256 ---

  // Key pair of the client; the public part in SEC 1 uncompressed form.
  async function createKeyPair() {
    const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    const publicRaw = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
    return { privateKey: pair.privateKey, publicKey: b64urlEncode(publicRaw) };
  }

  // Symmetric key: SHA-256 of the ECDH shared secret (x coordinate).
  async function deriveSymmetricKey(privateKey, serverKeyB64) {
    const serverKey = await subtle.importKey(
      'raw', b64urlDecode(serverKeyB64), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: serverKey }, privateKey, 256));
    return sha256(shared);
  }

  // PIN shown by the TV: the hash modulo 10 000, with four digits.
  function pinFromKey(symmetricKey) {
    let hex = '';
    for (const b of symmetricKey) hex += b.toString(16).padStart(2, '0');
    return (BigInt('0x' + hex) % 10000n).toString().padStart(4, '0');
  }

  // AES key: the 128 most significant bits of the symmetric key.
  function secretFromKey(symmetricKey) {
    return symmetricKey.slice(0, BLOCK);
  }

  // challenge-response (Table C.4): decrypt the challenge, SHA-256, encrypt.
  async function solveChallenge(secret, challengeB64) {
    const random = await aesEcbDecrypt(secret, b64urlDecode(challengeB64));
    return b64urlEncode(await aesEcbEncrypt(secret, await sha256(random)));
  }

  return {
    available,
    b64urlEncode,
    b64urlDecode,
    sha256,
    aesEcbEncrypt,
    aesEcbDecrypt,
    createKeyPair,
    deriveSymmetricKey,
    pinFromKey,
    secretFromKey,
    solveChallenge,
  };
})();
