// ABOUTME: A throwaway PEM private key for the settings-write tests, and the lines of its base64 body
// that no argument, variable, event or failure message may hold.

import { generateKeyPairSync } from 'node:crypto';

/**
 * A fresh RSA private key in PKCS#1 PEM, the form GitHub hands an App's key in, as `text`, and each
 * line of its base64 body as `lines`. It is made for the test and signs nothing.
 */
export function keyFile() {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const text = privateKey.export({ type: 'pkcs1', format: 'pem' });
  const lines = text.split('\n').filter((line) => line !== '' && !line.startsWith('-----'));
  return { text, lines };
}
