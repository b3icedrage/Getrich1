import React, { useCallback, useEffect, useState } from 'react';
import { Wallet, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';

type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] | Record<string, unknown> }): Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
  isBinance?: boolean;
  providers?: Eip1193Provider[];
};

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

const BASE_SEPOLIA_CHAIN_ID = '0x14a34';
const BASE_SEPOLIA = {
  chainId: BASE_SEPOLIA_CHAIN_ID,
  chainName: 'Base Sepolia',
  nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: ['https://sepolia.base.org'],
  blockExplorerUrls: ['https://sepolia.basescan.org'],
};

function getWalletProvider(): { provider: Eip1193Provider; name: string } | null {
  const injected = window.ethereum;
  if (!injected) return null;
  const providers = injected.providers?.length ? injected.providers : [injected];
  const metaMask = providers.find((p) => p.isMetaMask);
  if (metaMask) return { provider: metaMask, name: 'MetaMask' };
  const binance = providers.find((p) => p.isBinance);
  if (binance) return { provider: binance, name: 'Binance Web3 Wallet' };
  return { provider: injected, name: 'Injected wallet' };
}

export function CryptoWalletConnect() {
  const [address, setAddress] = useState('');
  const [chainId, setChainId] = useState('');
  const [walletName, setWalletName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const syncWallet = useCallback(async (provider: Eip1193Provider) => {
    const accounts = await provider.request({ method: 'eth_accounts' }) as string[];
    const chain = await provider.request({ method: 'eth_chainId' }) as string;
    setAddress(accounts?.[0] ?? '');
    setChainId(chain ?? '');
  }, []);

  useEffect(() => {
    const found = getWalletProvider();
    if (!found) return;
    void syncWallet(found.provider);
    const onAccounts = (...args: unknown[]) => setAddress((args[0] as string[] | undefined)?.[0] ?? '');
    const onChain = (...args: unknown[]) => setChainId(String(args[0] ?? ''));
    found.provider.on?.('accountsChanged', onAccounts);
    found.provider.on?.('chainChanged', onChain);
    return () => {
      found.provider.removeListener?.('accountsChanged', onAccounts);
      found.provider.removeListener?.('chainChanged', onChain);
    };
  }, [syncWallet]);

  const connect = async () => {
    const found = getWalletProvider();
    if (!found) {
      setMessage('No compatible wallet was detected. Open Oryveka in MetaMask or Binance Web3 Wallet, then try again.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const accounts = await found.provider.request({ method: 'eth_requestAccounts' }) as string[];
      if (!accounts?.[0]) throw new Error('The wallet did not return an account.');
      setWalletName(found.name);
      setAddress(accounts[0]);
      let activeChain = await found.provider.request({ method: 'eth_chainId' }) as string;
      if (activeChain?.toLowerCase() !== BASE_SEPOLIA_CHAIN_ID) {
        try {
          await found.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_SEPOLIA_CHAIN_ID }] });
        } catch (switchError) {
          const code = (switchError as { code?: number })?.code;
          if (code !== 4902) throw switchError;
          await found.provider.request({ method: 'wallet_addEthereumChain', params: [BASE_SEPOLIA] });
        }
        activeChain = await found.provider.request({ method: 'eth_chainId' }) as string;
      }
      setChainId(activeChain);
      if (activeChain.toLowerCase() !== BASE_SEPOLIA_CHAIN_ID) {
        throw new Error('Please switch your wallet to Base Sepolia to continue testing.');
      }
      setMessage('Wallet connected. Testnet network verified. No payment has been made.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Wallet connection was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const isTestnet = chainId.toLowerCase() === BASE_SEPOLIA_CHAIN_ID;
  return (
    <section className="rounded-2xl border border-indigo-400/20 bg-[#111a2b] p-4 sm:p-5 space-y-3" aria-label="Crypto wallet test connection">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-indigo-500/15 p-2 text-indigo-200"><Wallet className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-white">Crypto wallet connection</h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">Connect MetaMask or Binance Web3 Wallet to test Oryveka on Base Sepolia.</p>
        </div>
        <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-1 text-[10px] font-semibold text-amber-200">TESTNET ONLY</span>
      </div>
      {address ? (
        <div className="rounded-xl border border-white/10 bg-black/20 p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">{walletName || 'Connected wallet'}</span>
            <span className={isTestnet ? 'text-emerald-300' : 'text-amber-300'}>{isTestnet ? 'Base Sepolia' : 'Wrong network'}</span>
          </div>
          <p className="mt-1 break-all font-mono text-xs text-white">{address}</p>
        </div>
      ) : null}
      <button type="button" onClick={() => void connect()} disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">
        <Wallet className="h-4 w-4" />{busy ? 'Connecting wallet…' : address ? 'Reconnect / verify network' : 'Connect wallet'}
      </button>
      <div className="flex items-start gap-2 rounded-lg bg-amber-400/5 p-3 text-[11px] leading-5 text-amber-100/80">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Connection testing only. Oryveka does not request your recovery phrase or private key, and this screen does not send USDC or collect customer funds.</p>
      </div>
      {message && <p role="status" className="text-xs leading-5 text-slate-300">{message}</p>}
      <p className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5" />Use test ETH only. <a className="inline-flex items-center gap-1 text-indigo-300 underline" href="https://sepolia.basescan.org" target="_blank" rel="noreferrer">Base Sepolia Explorer <ExternalLink className="h-3 w-3" /></a></p>
    </section>
  );
}
