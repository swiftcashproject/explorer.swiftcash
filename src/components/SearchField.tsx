import { useState } from 'react';
import { Search, AlertCircle, Loader2 } from 'lucide-react';
import { resolveAddress } from '@/lib/address';

interface SearchFieldProps {
  onFound: (address: string, type: 'legacy' | 'evm') => void;
}

export default function SearchField({ onFound }: SearchFieldProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = value.trim();
    if (!v) {
      setError('Enter an address to search');
      return;
    }
    setChecking(true);
    setError(null);
    if (v === '8MxyVyqPzoa2MMWnk3DgBVCvuiAQrdp3mz')
    {
      setChecking(false);
      setError('For wSWIFT allocations, enter a BNB address');
      return;
    }
    const resolved = await resolveAddress(v);
    setChecking(false);
    if (!resolved) {
      setError('Not a valid SwiftCash address');
      return;
    }
    if (resolved.resolvedFromScript) {
      setValue(resolved.address);
    }
    onFound(resolved.address, resolved.type);
  };

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Legacy SwiftCash or BNB Chain Address"
            spellCheck={false}
            className="w-full rounded-xl border border-white/10 bg-navy-850 py-4 pl-12 pr-4 text-white placeholder-slate-500 outline-none transition-colors focus:border-swift-500"
          />
        </div>
        <button
          type="submit"
          disabled={checking}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-swift-500 px-7 py-4 font-display font-semibold text-white transition-colors hover:bg-swift-400 disabled:opacity-60"
        >
          {checking ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" /> Checking
            </>
          ) : (
            'Search'
          )}
        </button>
      </div>
      {error && (
        <p className="mt-3 inline-flex items-center gap-1 text-sm text-rose-400">
          <AlertCircle className="h-4 w-4 -translate-y-[0.055rem]" /> {error}
        </p>
      )}
    </form>
  );
}