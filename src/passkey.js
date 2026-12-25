// Face ID or Touch ID through a passkey. The phone checks the face or finger itself; the app only
// receives a secret, and only after that check passes. Nothing is sent anywhere.
import { random, to64, from64 } from './vault.js';

export async function supported() {
  try {
    if (!window.PublicKeyCredential || !await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()) return false;
    const can = await PublicKeyCredential.getClientCapabilities?.();
    return can?.['extension:prf'] !== false;
  } catch { return false; }
}
const secretIn = (credential) => { const s = credential.getClientExtensionResults().prf?.results?.first; return s ? new Uint8Array(s) : null; };

export async function readSecret({ id, salt }) {
  const credential = await navigator.credentials.get({ publicKey: {
    challenge: random(32), userVerification: 'required', timeout: 60000,
    allowCredentials: [{ type: 'public-key', id: from64(id), transports: ['internal'] }],
    extensions: { prf: { eval: { first: from64(salt) } } },
  } });
  const secret = secretIn(credential);
  if (!secret) throw new Error('unsupported');
  return secret;
}
export async function register() {
  const salt = random(32);
  const credential = await navigator.credentials.create({ publicKey: {
    challenge: random(32), rp: { name: 'Whetstone' }, timeout: 60000,
    user: { id: random(16), name: 'Private entries', displayName: 'Whetstone private entries' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
    extensions: { prf: { eval: { first: salt } } },
  } });
  if (credential.getClientExtensionResults().prf?.enabled === false) throw new Error('unsupported');
  const key = { id: to64(credential.rawId), salt: to64(salt) };
  // Some phones only release the secret on the next check, so ask once more if needed.
  return { ...key, secret: secretIn(credential) || await readSecret(key) };
}
