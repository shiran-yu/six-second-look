const KEY_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // 32 characters, 5 bits each

/** A random address part. Five bits per character: 26 characters or more for a secret. */
export function randomKey(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => KEY_ALPHABET.charAt(byte % KEY_ALPHABET.length)).join("");
}
