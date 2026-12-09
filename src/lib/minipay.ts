import {
  createPublicClient,
  createWalletClient,
  custom,
  encodeFunctionData,
  erc20Abi,
  http,
  type Address,
  type Hash,
} from 'viem';
import { celo, celoSepolia } from 'viem/chains';

declare global {
  interface Window {
    ethereum?: {
      isMiniPay?: boolean;
      request: (args: { method: string; params?: unknown[] }) => Promise<any>;
    };
  }
}

export type CeloPaymentSymbol = 'USDC' | 'USDT' | 'cUSD';

export function isMiniPay(): boolean {
  return typeof window !== 'undefined' && window.ethereum?.isMiniPay === true;
}

export async function sendMiniPayStablecoin(params: {
  chainId: number;
  tokenAddress: Address;
  feeCurrency?: Address | null;
  recipient: Address;
  amountBaseUnits: string;
  requireMiniPay?: boolean;
  expectedAccount?: Address;
}): Promise<Hash> {
  const provider = window.ethereum;
  if (!provider || (params.requireMiniPay !== false && !provider.isMiniPay)) throw new Error('Open Oryveka inside MiniPay to pay with Celo.');
  const chain = params.chainId === 42220 ? celo : params.chainId === 11142220 ? celoSepolia : null;
  if (!chain) throw new Error('Unsupported Celo network.');

  const currentChainId = Number(await provider.request({ method: 'eth_chainId' }));
  if (currentChainId !== params.chainId) {
    try {
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${params.chainId.toString(16)}` }],
      });
    } catch {
      throw new Error('Switch MiniPay to the requested Celo network and try again.');
    }
  }

  let accounts = await provider.request({ method: 'eth_accounts' }) as string[];
  if (!accounts?.length) {
    accounts = await provider.request({ method: 'eth_requestAccounts' }) as string[];
  }
  const account = accounts?.[0] as Address | undefined;
  if (!account) throw new Error('MiniPay did not provide a connected account.');
  if (params.expectedAccount && account.toLowerCase() !== params.expectedAccount.toLowerCase()) {
    throw new Error('The active wallet changed. Restart the payment from the same wallet.');
  }

  const wallet = createWalletClient({ chain, transport: custom(provider as any) });
  const data = encodeFunctionData({
    abi: erc20Abi,
    functionName: 'transfer',
    args: [params.recipient, BigInt(params.amountBaseUnits)],
  });

  // Celo's feeCurrency is a chain-specific transaction extension. MiniPay's
  // EIP-1193 provider supports it for eth_sendTransaction.
  const hash = await wallet.sendTransaction({
    account,
    to: params.tokenAddress,
    data,
    ...(params.feeCurrency ? { feeCurrency: params.feeCurrency } : {}),
  } as any);

  const publicClient = createPublicClient({
    chain,
    transport: http(
      params.chainId === 42220
        ? 'https://forno.celo.org'
        : 'https://forno.celo-sepolia.celo-testnet.org'
    ),
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 2 });
  if (receipt.status !== 'success') throw new Error('The stablecoin payment transaction reverted.');
  return hash;
}

export async function getMiniPayAccount(): Promise<Address> {
  const provider = window.ethereum;
  if (!provider?.isMiniPay) throw new Error('Open Oryveka inside MiniPay to pay with Celo.');
  const accounts = await provider.request({ method: 'eth_requestAccounts' }) as string[];
  if (!accounts?.[0]) throw new Error('MiniPay did not provide a connected account.');
  return accounts[0] as Address;
}
