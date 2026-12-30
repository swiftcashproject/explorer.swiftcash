import { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { getAddress } from 'ethers';
import richlistData from '../data/richlist.json';
import contractsData from '../data/contracts.json';
import { formatAmount } from '@/lib/format';

interface Holder {
  address: string;
  balance: string;
}

interface RichListData {
  lastUpdated: string;
  holders: Holder[];
}

const PAGE_SIZE = 25;

const richlistFile = richlistData as unknown as RichListData;
const richlist: Holder[] = Array.isArray(richlistFile.holders)
  ? richlistFile.holders
  : [];

const contracts = contractsData as Record<string, string>;

const contractLabels = new Map(
  Object.entries(contracts).map(([address, label]) => [
    address.toLowerCase(),
    label,
  ])
);

const OVERLAPPING_CONTRACTS = new Set([
  '0x68b18cf8cfafce135d8c3686c119f7ab6e727fee',
  '0x5549ed1e008fed5d7f242c60b524509e74dda5ec',
]);

const RESERVES = [
  {
    address: '0x186ba3e093e68679bafe7c5e6944212953105649',
    label: 'Reserves: Liquidity Provisioning',
  },
];

const reserveLabels = new Map(
  RESERVES.map(({ address, label }) => [
    address.toLowerCase(),
    label,
  ])
);

interface ContractHolder extends Holder {
  label: string;
  overlapping: boolean;
}

function classify(entries: Holder[]) {
  const contractHolders: ContractHolder[] = [];
  const privateHolders: Holder[] = [];

  for (const entry of entries) {
    const key = entry.address.toLowerCase();
    const label = contractLabels.get(key);

    if (label) {
      contractHolders.push({
        ...entry,
        label,
        overlapping: OVERLAPPING_CONTRACTS.has(key),
      });
    } else {
      privateHolders.push(entry);
    }
  }

  contractHolders.sort((a, b) => Number(b.balance) - Number(a.balance));
  privateHolders.sort((a, b) => Number(b.balance) - Number(a.balance));

  return { contractHolders, privateHolders };
}

const { contractHolders, privateHolders } = classify(richlist);

const CONTRACT_PAGES = Math.max(1, Math.ceil(contractHolders.length / PAGE_SIZE));
const HOLDER_PAGES = Math.max(1, Math.ceil(privateHolders.length / PAGE_SIZE));

function clampPage(value: unknown, maxPages: number): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return 1;
  return Math.min(n, maxPages);
}

function readPages(): { contractPage: number; holderPage: number } {
  // Supports: #richlist, #richlist/<holderPage>, #richlist/<contractPage>/<holderPage>
  const rawHash = window.location.hash.replace(/^#/, '').split('?')[0];
  const parts = rawHash.split('/').filter(Boolean);

  if (parts[0] !== 'richlist') {
    return { contractPage: 1, holderPage: 1 };
  }

  if (parts.length === 1) {
    return { contractPage: 1, holderPage: 1 };
  }

  if (parts.length === 2) {
    return {
      contractPage: 1,
      holderPage: clampPage(parts[1], HOLDER_PAGES),
    };
  }

  return {
    contractPage: clampPage(parts[1], CONTRACT_PAGES),
    holderPage: clampPage(parts[2], HOLDER_PAGES),
  };
}

function displayAddress(address: string): string {
  if (address.startsWith('0x')) {
    try {
      return getAddress(address);
    } catch {
      return address;
    }
  }

  return address;
}

function AddressLink({
  address,
  typeBadge,
}: {
  address: string;
  typeBadge?: string;
}) {
  const formatted = displayAddress(address);
  const reserveLabel = reserveLabels.get(address.toLowerCase());

  return (
    <div className="min-w-0 max-w-full">
      <a
        href={`#${address.startsWith('S') ? 'legacy' : 'bnb'}/${address}`}
        title={formatted}
        className="block max-w-full truncate whitespace-nowrap text-sm text-slate-200 transition-colors hover:text-sky-400"
      >
        <span className="sm:hidden">{formatted.slice(0, 24)}...</span>
        <span className="hidden sm:inline">{formatted}</span>
      </a>

      {(typeBadge || reserveLabel) && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {typeBadge && <AddressTypeBadge>{typeBadge}</AddressTypeBadge>}
          {reserveLabel && <AddressTypeBadge>{reserveLabel}</AddressTypeBadge>}
        </div>
      )}
    </div>
  );
}

function Badge({
  children,
  overlapping,
}: {
  children: React.ReactNode;
  overlapping?: boolean;
}) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        overlapping
          ? 'bg-sky-500/15 text-sky-400'
          : 'bg-white/5 text-slate-400'
      }`}
    >
      {children}
    </span>
  );
}

function AddressTypeBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-400">
      {children}
    </span>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-4 mt-10 font-display text-xl font-semibold text-white">
      {children}
    </h2>
  );
}

function Pagination({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (total <= PAGE_SIZE) return null;

  const safePage = clampPage(page, pages);
  const start = (safePage - 1) * PAGE_SIZE + 1;
  const end = Math.min(safePage * PAGE_SIZE, total);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-slate-500">
        Showing {start}–{end} of {total}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(safePage - 1)}
          disabled={safePage <= 1}
          className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
        >
          Previous
        </button>

        <span className="text-sm text-slate-400">
          {safePage} / {pages}
        </span>

        <button
          type="button"
          onClick={() => onChange(safePage + 1)}
          disabled={safePage >= pages}
          className="rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
        >
          Next
        </button>
      </div>
    </div>
  );
}

function formatBalance(balance: string): string {
  const n = Number(balance);
  if (!Number.isFinite(n)) return balance;

  if (n >= 10000) {
    return formatAmount(String(Math.round(n)));
  }
  if (n >= 0.01) {
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return formatSmallBalance(n);
}

// SI-suffixed formatting for balances below 0.01, e.g. 1e-18 -> "1.00a"
const SMALL_UNITS: { threshold: number; suffix: string }[] = [
  { threshold: 1e-3, suffix: 'm' },
  { threshold: 1e-6, suffix: 'µ' },
  { threshold: 1e-9, suffix: 'n' },
  { threshold: 1e-12, suffix: 'p' },
  { threshold: 1e-15, suffix: 'f' },
  { threshold: 1e-18, suffix: 'a' },
];

function formatSmallBalance(n: number): string {
  if (n === 0) return '0.00';

  const unit = SMALL_UNITS.find((u) => n >= u.threshold);
  if (!unit) {
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  const scaled = n / unit.threshold;
  // atto is the smallest on-chain unit, so 1.00a already means a full unit there
  return unit.suffix === 'a'
    ? String(Math.round(scaled)) + unit.suffix
    : scaled.toFixed(2) + unit.suffix;
}

export default function RichList() {
  const [pages, setPages] = useState(readPages);

  useEffect(() => {
    const syncFromLocation = () => setPages(readPages());
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  const updateHash = (next: { contractPage: number; holderPage: number }) => {
    const clamped = {
      contractPage: clampPage(next.contractPage, CONTRACT_PAGES),
      holderPage: clampPage(next.holderPage, HOLDER_PAGES),
    };

    const nextHash =
      clamped.contractPage === 1 && clamped.holderPage === 1
        ? '#richlist'
        : clamped.contractPage === 1
          ? `#richlist/${clamped.holderPage}`
          : `#richlist/${clamped.contractPage}/${clamped.holderPage}`;

    setPages(clamped);

    if (window.location.hash !== nextHash) {
      window.history.pushState(clamped, '', nextHash);
    }
  };

  const { contractPage, holderPage } = pages;

  const timestamp = richlistFile.lastUpdated;
  const parsedTimestamp = timestamp ? new Date(timestamp) : null;

  const formattedTimestamp =
    parsedTimestamp && !Number.isNaN(parsedTimestamp.getTime())
      ? parsedTimestamp.toLocaleString(undefined, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
      : 'Not available';

  const visibleContracts = contractHolders.slice(
    (contractPage - 1) * PAGE_SIZE,
    contractPage * PAGE_SIZE
  );

  const visibleHolders = privateHolders.slice(
    (holderPage - 1) * PAGE_SIZE,
    holderPage * PAGE_SIZE
  );

  return (
    <div className="pt-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-swift-500">
          <Crown className="h-6 w-6 text-white" />
        </div>

        <h1 className="font-display text-3xl font-black leading-[1.1] tracking-tight sm:text-4xl">
          <span className="text-sky-400">SwiftCash </span>Rich List
        </h1>

        <div className="space-y-1 text-sm text-slate-400">
          <p>
            Overlapping smart contract balances are already included
            in the Holders section of the Rich List and should not be
            counted twice. Non-overlapping balances are separate and
            can be counted independently.
          </p>
          <p>
            Last updated: {formattedTimestamp}.
          </p>
        </div>
      </div>

      <SectionTitle>Smart Contracts</SectionTitle>

      <div className="space-y-3">
        {visibleContracts.map((c) => (
          <div
            key={c.address}
            className="rounded-2xl border border-white/10 bg-white/5 p-4"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-white">{c.label}</p>
                  <Badge overlapping={c.overlapping}>
                    {c.overlapping ? 'Overlapping' : 'Non-overlapping'}
                  </Badge>
                </div>

                <div className="mt-1.5">
                  <AddressLink address={c.address} />
                </div>
              </div>

              <p className="font-display text-lg font-semibold text-white">
                {formatBalance(c.balance)}{' '}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Pagination
        page={contractPage}
        total={contractHolders.length}
        onChange={(p) => updateHash({ contractPage: p, holderPage })}
      />

      <SectionTitle>Holders</SectionTitle>

      <div className="overflow-hidden rounded-2xl border border-white/10">
        <table className="w-full table-auto text-left">
          <thead>
            <tr className="border-b border-white/10 bg-white/5 text-xs uppercase tracking-wider text-slate-400">
              <th className="w-10 px-2 py-3 font-semibold sm:w-14 sm:px-4">
                #
              </th>
              <th className="px-2 py-3 font-semibold sm:px-4">
                Address
              </th>
              <th className="px-2 py-3 text-right font-semibold sm:px-4">
                Balance
              </th>
            </tr>
          </thead>

          <tbody>
            {visibleHolders.map((h, i) => {
              const isLegacy = h.address.startsWith('S');

              return (
                <tr
                  key={h.address}
                  className="border-b border-white/5 transition-colors last:border-b-0 hover:bg-white/5"
                >
                  <td className="px-2 py-3 text-sm text-slate-500 sm:px-4">
                    {(holderPage - 1) * PAGE_SIZE + i + 1}
                  </td>

                  <td className="min-w-0 overflow-hidden px-2 py-3 sm:px-4">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <AddressLink
                        address={h.address}
                        typeBadge={
                          reserveLabels.has(h.address.toLowerCase())
                            ? undefined
                            : isLegacy
                              ? 'Legacy Address'
                              : 'BNB Address'
                        }
                      />
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-2 py-3 text-right font-display text-xs font-semibold text-white sm:px-4 sm:text-sm">
                    {formatBalance(h.balance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={holderPage}
        total={privateHolders.length}
        onChange={(p) => updateHash({ contractPage, holderPage: p })}
      />
    </div>
  );
}