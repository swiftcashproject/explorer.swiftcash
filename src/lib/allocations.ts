export interface Allocation {
  index: number;
  amount: string;
  date: string;
}

import data from '@/data/allocations.json';

const table = (data as { addresses: Record<string, Allocation[]> }).addresses;

/** Case-sensitive exact lookup of legacy allocations for an address. */
export function getAllocations(address: string): Allocation[] | null {
  return Object.prototype.hasOwnProperty.call(table, address)
    ? table[address]
    : null;
}
