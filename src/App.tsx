import { useEffect, useState } from 'react';
import { Loader2, TextSearch, Earth, Crown, Binoculars, SearchCheck, ReceiptText } from 'lucide-react';
import { getAddress } from 'ethers';
import SearchField from '@/components/SearchField';
import RichList from '@/components/RichList';
import QrCode from '@/components/QrCode';
import CopyButton from '@/components/CopyButton';
import BalanceBoxes from '@/components/BalanceBoxes';
import AllocationsBox from '@/components/AllocationsBox';
import { fetchEvmBalances, type EvmBalances } from '@/lib/chain';
import { getAllocations, type Allocation } from '@/lib/allocations';
import { isValidLegacyAddress } from '@/lib/address';
import { prettyAddress } from '@/lib/format';

type Route =
  | { view: 'landing' }
  | { view: 'richlist' }
  | { view: 'results'; address: string; type: 'legacy' | 'evm' };

export default function App() {
  const [route, setRoute] = useState<Route>({ view: 'landing' });

  useEffect(() => {
    let cancelled = false;

    const apply = async () => {
      const hash = window.location.hash.replace(/^#/, '').split('?')[0];
      if (!hash) {
        if (!cancelled) setRoute({ view: 'landing' });
        return;
      }

      const [kind, ...rest] = hash.split('/').filter(Boolean);

      if (kind === 'richlist') {
        if (!cancelled) setRoute({ view: 'richlist' });
        return;
      }

      const address = decodeURIComponent(rest.join('/'));
      if (kind === 'legacy' && address.startsWith('S') && (await isValidLegacyAddress(address))) {
        if (!cancelled) setRoute({ view: 'results', address, type: 'legacy' });
      } else if (kind === 'bnb' && /^0x[0-9a-fA-F]{40}$/.test(address)) {
        if (!cancelled) setRoute({ view: 'results', address, type: 'evm' });
      } else {
        if (!cancelled) setRoute({ view: 'landing' });
      }
    };

    apply();
    window.addEventListener('hashchange', apply);
    window.addEventListener('popstate', apply);
    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', apply);
      window.removeEventListener('popstate', apply);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  const go = (address: string, type: 'legacy' | 'evm') => {
    const kind = type === 'evm' ? 'bnb' : 'legacy';
    window.location.hash = `${kind}/${encodeURIComponent(address)}`;
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white">
      <div className="relative">
        <Header onHome={() => (window.location.hash = '')} />
        <main className="mx-auto w-full max-w-3xl px-4 pb-10">
          {route.view === 'landing' ? (
            <Landing onSearch={go} />
          ) : route.view === 'richlist' ? (
            <RichList />
          ) : (
            <>
              <div className="pt-8">
                <SearchField
                  key={`search:${route.type}:${route.address}`}
                  onFound={go}
                />
              </div>
              <Results
                key={`${route.type}:${route.address}`}
                address={route.address}
                type={route.type}
              />
            </>
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}

function Header({ onHome }: { onHome: () => void }) {
  return (
    <header className="border-b border-white/5">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-6">
        <button
          onClick={onHome}
          className="flex items-center gap-3 text-left"
          aria-label="Go to home page"
        >
          <div className="flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-xl bg-swift-500">
            <TextSearch className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="font-display text-2xl font-black leading-tight tracking-tight text-white">
              Swift<span className="text-sky-400">Cash</span>
            </p>
            <p className="text-xs tracking-[0.08rem] text-slate-400">Address Explorer</p>
          </div>
        </button>
        <nav className="flex items-center gap-2">
          <button
            onClick={() => (window.location.hash = 'richlist')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Crown className="h-4 w-4 -translate-y-[0.035rem]" /> <span className="hidden sm:inline">Rich List</span>
          </button>
          <a
            href="https://swiftcash.cc"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Earth className="h-4 w-4 -translate-y-[0.035rem]" /> <span className="hidden sm:inline">Website</span>
          </a>
          <a
            href="https://bscscan.com/token/0x5549Ed1E008fEd5D7F242C60b524509E74DDA5EC"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Binoculars className="h-4 w-4 -translate-y-[0.035rem]" /> <span className="hidden sm:inline">BSCScan</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="flex items-center justify-center gap-2 border-t border-white/5 py-3 text-center text-sm text-slate-500">
      <SearchCheck className="h-4 w-4 -translate-y-[0.05rem]" />
      Read-only lookup . No wallet connection required
    </footer>
  );
}

function Landing({ onSearch }: { onSearch: (address: string, type: 'legacy' | 'evm') => void }) {
  return (
    <div className="flex flex-col items-center pt-5 text-center">
      <h1 className="font-display text-4xl font-black leading-[1.1] tracking-tight sm:text-5xl">
        <span className="text-sky-400">SwiftCash</span> Address
      </h1>
      <p className="mt-4 max-w-xl text-slate-400">
        Paste a legacy SwiftCash address (starts with S) or a BNB Chain address
        (starts with 0x) to see balances, staking and migration allocations.
      </p>
      <div className="mt-8 w-full max-w-2xl">
        <SearchField onFound={onSearch} />
      </div>
      <div className="mt-12 grid w-full max-w-2xl grid-cols-1 gap-4 text-left sm:grid-cols-3">
        <Feature
          title="Legacy Forkdrops"
          body="Check migration allocations and claim statuses of a legacy SwiftCash address."
        />
        <Feature
          title="BNB Chain Balances"
          body="Available SWIFT balance, staked balance and accrued interest, read directly from the blockchain."
        />
        <Feature
          title="Read-Only"
          body="No wallet connection, private keys or signatures. Lookups never touch your funds."
        />
      </div>
    </div>
  );
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <h3 className="text-base font-semibold text-white sm:text-sm">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-xs">
        {body}
      </p>
    </div>
  );
}

interface ResultsProps {
  address: string;
  type: 'legacy' | 'evm';
}

function Results({ address, type }: ResultsProps) {
  return (
    <div className="pt-6">
      <AddressHeader address={address} type={type} />
      {type === 'evm' ? <EvmSection address={address} /> : <LegacySection address={address} />}
    </div>
  );
}

function AddressHeader({ address, type }: { address: string; type: 'legacy' | 'evm' }) {
  let displayAddress = address;

  if (type === 'evm') {
    try {
      displayAddress = getAddress(address);
    } catch {
      displayAddress = address;
    }
  }

  return (
    <div className="flex flex-col items-center gap-6 rounded-3xl border border-white/10 bg-navy-850 p-6 sm:flex-row sm:p-8">
      <QrCode data={displayAddress} />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {type === 'legacy' ? 'Legacy SwiftCash address' : 'BNB Chain address'}
        </p>
        <p className="mt-2 break-all text-sm text-white sm:text-base">
          <span className="sm:hidden">{prettyAddress(displayAddress)}</span>
          <span className="hidden sm:inline">{displayAddress}</span>
        </p>
        <div className="mt-4 flex justify-center sm:justify-start gap-2">
          <CopyButton text={displayAddress} />
          {type === 'evm' && (
            <a
              href={`https://bscscan.com/token/0x5549Ed1E008fEd5D7F242C60b524509E74DDA5EC?a=${displayAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              title="View transactions on BscScan"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <ReceiptText className="h-4 w-4" />
              Transactions
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="mb-4 mt-10 font-display text-xl font-semibold text-white">{children}</h2>
  );
}

function EvmSection({ address }: { address: string }) {
  const [balances, setBalances] = useState<EvmBalances | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchEvmBalances(address)
      .then((b) => !cancelled && setBalances(b))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [address]);

  return (
    <section>
      <SectionTitle>Balances</SectionTitle>
      {error ? (
        <ErrorBox message="Could not load balances from the BNB Chain network. Please try again." />
      ) : balances ? (
        <BalanceBoxes balances={balances} />
      ) : (
        <LoadingBox label="Reading on-chain balances" />
      )}
    </section>
  );
}

function LegacySection({ address }: { address: string }) {
  const [allocations] = useState<Allocation[] | null>(() => getAllocations(address));

  return (
    <section>
      <SectionTitle>Migration Allocations</SectionTitle>
      {!allocations ? (
        <div className="rounded-2xl border border-white/10 bg-navy-850 p-6 text-slate-400">
          No allocation was found for this address.
        </div>
      ) : (
        <div className="space-y-4">
          {allocations.map((a) => (
            <AllocationsBox key={a.index} allocation={a} />
          ))}
        </div>
      )}
    </section>
  );
}

function LoadingBox({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-navy-850 p-6 text-slate-400">
      <Loader2 className="h-5 w-5 animate-spin text-swift-400" /> {label}
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
      {message}
    </div>
  );
}