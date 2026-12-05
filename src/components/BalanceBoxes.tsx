import { ExternalLink } from 'lucide-react';
import type { EvmBalances } from '@/lib/chain';
import { formatAmount } from '@/lib/format';

interface BalanceBoxesProps {
  balances: EvmBalances;
}

interface Row {
  label: string;
  value: string;
  unit: string;
  button: string;
  showWhenZero: boolean;
}

function isZero(v: string): boolean {
  return Number(v) === 0;
}

function BalanceRow({ label, value, unit, button }: Row) {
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
          href="https://app.swiftcash.cc"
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

export default function BalanceBoxes({ balances }: BalanceBoxesProps) {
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
