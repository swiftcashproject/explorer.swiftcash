
import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Lock } from 'lucide-react';
import type { Allocation } from '@/lib/allocations';
import { fetchHasClaimed } from '@/lib/chain';
import { formatAmount } from '@/lib/format';

interface AllocationBoxProps {
  allocation: Allocation;
}

export default function AllocationsBox({ allocation }: AllocationBoxProps) {
  const [claimed, setClaimed] = useState<boolean | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setClaimed(null);
    setError(false);
    fetchHasClaimed(allocation.index)
      .then((v) => !cancelled && setClaimed(v))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [allocation.index]);

  // Maturity date is interpreted as 00:00 UTC.
  const maturityTimestamp = Date.parse(`${allocation.date}T00:00:00Z`);
  const isMatured =
    Number.isFinite(maturityTimestamp) && Date.now() >= maturityTimestamp;

  return (
    <div className="rounded-2xl border border-white/10 bg-navy-850 p-5">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Allocation #{allocation.index}
          </p>
          <p className="mt-2 font-display text-2xl font-semibold text-white">
            {formatAmount(allocation.amount)}{' '}
            <span className="text-2xl font-normal text-slate-400">SWIFT</span>
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          {error ? (
            <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-sm text-amber-400">
              Status unavailable
            </span>
          ) : claimed === null ? (
            <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking
            </span>
          ) : claimed ? (
            <span className="rounded-lg border border-slate-500/30 bg-slate-500/10 px-3 py-1.5 text-sm font-medium text-slate-300">
              Already Claimed
            </span>
          ) : isMatured ? (
            <>
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-sm font-medium text-emerald-400">
                Available to claim
              </span>
              <a
                href="https://app.swiftcash.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-swift-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-swift-400"
              >
                Claim <ExternalLink className="h-4 w-4" />
              </a>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-sm font-medium text-amber-400">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Legacy HODL Deposit
              </span>
              <span className="rounded-lg border border-swift-500/30 bg-swift-500/10 px-3 py-1.5 text-sm font-medium text-swift-400">
                Maturity: {allocation.date}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
