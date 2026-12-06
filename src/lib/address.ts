import { base58 } from '@scure/base';
import scriptsData from '@/data/scripts.json';

export type AddressType = 'legacy' | 'evm';

export interface ResolvedAddress {
  type: AddressType;
  address: string;
  resolvedFromScript: boolean;
}

interface ScriptHashEntry {
  scriptaddress: string;
  sourceaddress: string;
}

interface ScriptsJson {
  scripthashes?: ScriptHashEntry[];
}

const EVM_RE = /^0x[0-9a-fA-F]{40}$/;

// Build a case-sensitive (with trimmed) lookup map from scripts.json
const SCRIPT_TO_SOURCE_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  const entries = (scriptsData as ScriptsJson).scripthashes ?? [];
  for (const entry of entries) {
    if (entry.scriptaddress && entry.sourceaddress) {
      map[entry.scriptaddress.trim()] = entry.sourceaddress.trim();
    }
  }
  return map;
})();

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

/** Validates a legacy SwiftCash address (Base58Check, version byte 0x3f = 63). */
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

/** Looks up a mapped sourceaddress for an "8..." scriptaddress if present. */
export function lookupSourceAddress(value: string): string | null {
  const v = value.trim();
  if (!v.startsWith('8')) return null;
  return SCRIPT_TO_SOURCE_MAP[v] ?? null;
}

/**
 * Resolves and validates an address.
 * If the input starts with '8', checks scripts.json for a matching scriptaddress
 * and validates/returns its corresponding sourceaddress instead.
 */
export async function resolveAddress(value: string): Promise<ResolvedAddress | null> {
  const v = value.trim();
  if (!v) return null;

  if (isEvmAddress(v)) {
    return { type: 'evm', address: v, resolvedFromScript: false };
  }

  if (v.startsWith('8')) {
    const mappedSource = lookupSourceAddress(v);
    if (!mappedSource) return null;

    const validSource = await isValidLegacyAddress(mappedSource);
    if (!validSource) return null;

    return {
      type: 'legacy',
      address: mappedSource,
      resolvedFromScript: true,
    };
  }

  if (v.startsWith('S')) {
    const valid = await isValidLegacyAddress(v);
    return valid ? { type: 'legacy', address: v, resolvedFromScript: false } : null;
  }

  return null;
}

/** Detects the address type, or null when the input is neither format. */
export async function detectAddressType(value: string): Promise<AddressType | null> {
  const resolved = await resolveAddress(value);
  return resolved ? resolved.type : null;
}