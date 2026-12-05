import { base58 } from '@scure/base';

export type AddressType = 'legacy' | 'evm';

const EVM_RE = /^0x[0-9a-fA-F]{40}$/;

export function isEvmAddress(value: string): boolean {
  return EVM_RE.test(value.trim());
}

function base58Decode(input: string): Uint8Array | null {
  try {
    return base58.decode(input);
  } catch {
    return null;
  }
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return new Uint8Array(digest);
}

/** Validates a legacy SwiftCash address (Base58Check, version byte 0x06). */
export async function isValidLegacyAddress(value: string): Promise<boolean> {
  const raw = base58Decode(value.trim());
  if (!raw || raw.length < 5) return false;
  const payload = raw.subarray(0, raw.length - 4);
  const checksum = raw.subarray(raw.length - 4);
  const hash1 = await sha256(payload);
  const hash2 = await sha256(hash1);
  for (let i = 0; i < 4; i++) {
    if (checksum[i] !== hash2[i]) return false;
  }
  return payload[0] === 0x3f;
}

/** Detects the address type, or null when the input is neither format. */
export async function detectAddressType(value: string): Promise<AddressType | null> {
  const v = value.trim();
  if (isEvmAddress(v)) return 'evm';
  if (v.startsWith('S')) {
    return (await isValidLegacyAddress(v)) ? 'legacy' : null;
  }
  return null;
}
