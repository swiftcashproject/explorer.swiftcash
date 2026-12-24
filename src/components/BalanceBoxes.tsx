import { ExternalLink } from 'lucide-react';
import type { EvmBalances } from '@/lib/chain';
import { formatAmount } from '@/lib/format';
import contracts from '@/data/contracts.json';

interface BalanceBoxesProps {
  balances: EvmBalances;
  address?: string;
}

interface Row {
  label: string;
  value: string;
  unit: string;
  button: string;
  href?: string;
  showWhenZero: boolean;
}

const ETH_ADDR_RE = /0x[a-fA-F0-9]{40}/;

function isZero(v: string): boolean {
  return Number(v) === 0;
}

function resolveAddress(propAddress?: string): string | null {
  if (propAddress && ETH_ADDR_RE.test(propAddress.trim())) {
    return propAddress.trim().match(ETH_ADDR_RE)![0];
  }
  if (typeof window !== 'undefined') {
    const fromUrl = `${window.location.href}`.match(ETH_ADDR_RE);
    if (fromUrl) return fromUrl[0];

    const bodyText = document.body?.innerText ?? '';
    const matches = bodyText.match(/0x[a-fA-F0-9]{40}/g);
    if (matches && matches.length > 0) return matches[0];
  }
  return null;
}

function getContractLabel(address: string | null): string | null {
  if (!address) return null;
  const normalizedTarget = address.trim().toLowerCase();
  const map = contracts as Record<string, string>;

  for (const [key, label] of Object.entries(map)) {
    if (key.trim().toLowerCase() === normalizedTarget) {
      return label;
    }
  }

  return null;
}

function BalanceRow({ label, value, unit, button, href }: Row) {
  return (
    <div className="rounded-2xl border border-white/10 bg-navy-850 p-5">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 font-display text-2xl font-semibold text-white">
            {formatAmount(value)}{' '}
            <span className="text-2xl font-normal text-slate-400">{unit}</span>
          </p>
        </div>
        <a
          href={href ?? 'https://app.swiftcash.cc'}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-swift-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-swift-400"
        >
          {button} <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}

export default function BalanceBoxes({ balances, address }: BalanceBoxesProps) {
  const activeAddress = resolveAddress(address);
  const contractLabel = getContractLabel(activeAddress);

  if (contractLabel && activeAddress) {
    return (
      <div className="space-y-4">
        <BalanceRow
          label={`Smart Contract · ${contractLabel}`}
          value={balances.swift}
          unit="SWIFT"
          button="Source Code"
          href={`https://bscscan.com/address/${activeAddress}#code`}
          showWhenZero={true}
        />

        {!isZero(balances.wswift) && (
          <BalanceRow
            label="wSWIFT Allocation"
            value={balances.wswift}
            unit="SWIFT"
            button="Claim"
            showWhenZero={false}
          />
        )}
      </div>
    );
  }

  const rows: Row[] = [
    {
      label: 'Available Balance',
      value: balances.swift,
      unit: 'SWIFT',
      button: 'Send',
      showWhenZero: true,
    },
    {
      label: 'Staked Balance',
      value: balances.staked,
      unit: 'SWIFT',
      button: 'Withdraw',
      showWhenZero: false,
    },
    {
      label: 'Accrued Interest',
      value: balances.interest,
      unit: 'SWIFT',
      button: 'Mint',
      showWhenZero: false,
    },
    {
      label: 'wSWIFT Allocation',
      value: balances.wswift,
      unit: 'SWIFT',
      button: 'Claim',
      showWhenZero: false,
    },
    {
      label: 'BNB Balance',
      value: balances.bnb,
      unit: 'BNB',
      button: 'Send',
      showWhenZero: true,
    },
  ];

  return (
    <div className="space-y-4">
      {rows
        .filter((r) => r.showWhenZero || !isZero(r.value))
        .map((r) => (
          <BalanceRow key={r.label} {...r} />
        ))}
    </div>
  );
}