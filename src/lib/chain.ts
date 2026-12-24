import { Contract, JsonRpcProvider, formatUnits } from 'ethers';

export const BSC_RPC = 'https://bsc-dataseed.bnbchain.org';
export const MIGRATION_ADDRESS = '0x68B18cF8cfaFCe135d8c3686c119F7aB6E727Fee';
export const SWIFT_TOKEN = '0x5549Ed1E008fEd5D7F242C60b524509E74DDA5EC';
export const WSWIFT_TOKEN = '0x99945f484EBc48F5307cC00cF8dCF8d6D3d4B017';

const SWIFT_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function stakedBalanceOf(address) view returns (uint256)',
  'function accruedInterestOf(address) view returns (uint256)',
];
const WSWIFT_ABI = ['function balanceOf(address) view returns (uint256)'];
const MIGRATION_ABI = ['function hasClaimed(uint256) view returns (bool)'];

const provider = new JsonRpcProvider(BSC_RPC, undefined, { batchMaxCount: 1 });
const swift = new Contract(SWIFT_TOKEN, SWIFT_ABI, provider);
const wswift = new Contract(WSWIFT_TOKEN, WSWIFT_ABI, provider);
const migration = new Contract(MIGRATION_ADDRESS, MIGRATION_ABI, provider);

export interface EvmBalances {
  bnb: string;
  swift: string;
  wswift: string;
  staked: string;
  interest: string;
}

export async function fetchEvmBalances(address: string): Promise<EvmBalances> {
  const [bnb, b, w, s, i] = await Promise.all([
    provider.getBalance(address) as Promise<bigint>,
    swift.balanceOf(address) as Promise<bigint>,
    wswift.balanceOf(address) as Promise<bigint>,
    swift.stakedBalanceOf(address) as Promise<bigint>,
    swift.accruedInterestOf(address) as Promise<bigint>,
  ]);
  return {
    bnb: formatUnits(bnb, 18),
    swift: formatUnits(b, 18),
    wswift: formatUnits(w, 18),
    staked: formatUnits(s, 18),
    interest: formatUnits(i, 18),
  };
}

export async function fetchHasClaimed(index: number): Promise<boolean> {
  if(index === 0) return true;
  return (await migration.hasClaimed(index)) as boolean;
}
