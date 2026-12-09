import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  parseUnits,
  formatUnits,
  encodeFunctionData,
  erc20Abi,
  isAddress,
  type Address,
  type Hash,
} from 'viem';
import { celo, celoSepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { adminMarketplaceDb } from './firebase-admin.js';

export type CeloTokenSymbol = 'USDC' | 'USDT' | 'cUSD';

type TokenConfig = {
  address: Address;
  decimals: number;
  feeCurrency?: Address;
};

const MAINNET_TOKENS: Record<CeloTokenSymbol, TokenConfig> = {
  USDC: {
    address: '0xcebA9300f2b948710d2653dD7B07f33A8B32118C',
    decimals: 6,
    feeCurrency: '0x2F25deB3848C207fc8E0c34035B3Ba7fC157602B',
  },
  USDT: {
    address: '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e',
    decimals: 6,
    feeCurrency: '0x0e2a3e05bc9a16f5292a6170456a710cb89c6f72',
  },
  cUSD: {
    address: '0x765DE816845861e75A25fCA122bb6898B8B1282a',
    decimals: 18,
    feeCurrency: '0x765DE816845861e75A25fCA122bb6898B8B1282a',
  },
};

const SEPOLIA_TOKENS: Record<CeloTokenSymbol, TokenConfig> = {
  USDC: {
    address: '0x2F25deB3848C207fc8E0c34035B3Ba7fC157602B',
    decimals: 6,
    feeCurrency: '0x4822e58de6f5e485eF90df51C41CE01721331dC0',
  },
  USDT: {
    address: '0xC4f86E9B4A588D501c1c3e25628dFd50Bc8D615e',
    decimals: 18,
    // Testnet USDT has no dedicated fee adapter. Use the USDC adapter for
    // treasury-originated payouts; the treasury must hold testnet USDC for gas.
    feeCurrency: '0x4822e58de6f5e485eF90df51C41CE01721331dC0',
  },
  cUSD: {
    address: '0x874069Fa1Eb16D44d622F2e0Ca25eeA172369bC1',
    decimals: 18,
    feeCurrency: '0x874069Fa1Eb16D44d622F2e0Ca25eeA172369bC1',
  },
};

export function celoNetwork() {
  const network = process.env.CELO_NETWORK?.trim().toLowerCase() || 'sepolia';
  if (network !== 'mainnet' && network !== 'sepolia') {
    throw new Error('CELO_NETWORK must be mainnet or sepolia.');
  }
  return network;
}

export function celoChain() {
  return celoNetwork() === 'mainnet' ? celo : celoSepolia;
}

export function celoRpcUrl() {
  return process.env.CELO_RPC_URL?.trim() || (
    celoNetwork() === 'mainnet'
      ? 'https://forno.celo.org'
      : 'https://forno.celo-sepolia.celo-testnet.org'
  );
}

export function celoToken(symbol: CeloTokenSymbol): TokenConfig {
  return (celoNetwork() === 'mainnet' ? MAINNET_TOKENS : SEPOLIA_TOKENS)[symbol];
}

export function celoPublicClient() {
  return createPublicClient({ chain: celoChain(), transport: http(celoRpcUrl()) });
}

export function treasuryAddress(): Address {
  const address = process.env.CELO_TREASURY_ADDRESS?.trim();
  if (!address || !isAddress(address)) {
    throw new Error('CELO_TREASURY_ADDRESS is missing or invalid.');
  }
  return address as Address;
}

export function centsToTokenUnits(cents: number, decimals: number): bigint {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Amount must be positive integer cents.');
  return parseUnits((cents / 100).toFixed(2), decimals);
}

export async function verifyStablecoinTransfer(params: {
  hash: Hash;
  expectedFrom?: Address;
  expectedTo: Address;
  expectedToken: Address;
  expectedAmount: bigint;
}) {
  const client = celoPublicClient();
  const chainId = await client.getChainId();
  if (chainId !== celoChain().id) throw new Error('RPC returned an unexpected Celo chain.');

  const [tx, receipt] = await Promise.all([
    client.getTransaction({ hash: params.hash }),
    client.getTransactionReceipt({ hash: params.hash }),
  ]);
  if (receipt.status !== 'success') throw new Error('The on-chain payment transaction failed.');
  if (tx.to?.toLowerCase() !== params.expectedToken.toLowerCase()) {
    throw new Error('Payment transaction called the wrong token contract.');
  }
  if (params.expectedFrom && tx.from.toLowerCase() !== params.expectedFrom.toLowerCase()) {
    throw new Error('Payment sender does not match the linked wallet.');
  }

  const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  const addressTopic = (value: string) => '0x' + value.toLowerCase().replace(/^0x/, '').padStart(64, '0');

  const matching = receipt.logs.some((log) => {
    if (log.address.toLowerCase() !== params.expectedToken.toLowerCase()) return false;
    if (log.topics[0]?.toLowerCase() !== transferTopic) return false;
    if (log.topics[1]?.toLowerCase() !== addressTopic(tx.from)) return false;
    if (log.topics[2]?.toLowerCase() !== addressTopic(params.expectedTo)) return false;
    if (!log.data) return false;
    return BigInt(log.data) === params.expectedAmount;
  });

  if (!matching) throw new Error('The receipt does not contain the exact expected stablecoin transfer.');

  const latest = await client.getBlockNumber();
  if (latest < receipt.blockNumber + 1n) {
    return { confirmed: false, from: tx.from, blockNumber: receipt.blockNumber };
  }

  return { confirmed: true, from: tx.from, blockNumber: receipt.blockNumber };
}

export async function verifyWalletControlTransfer(params: {
  hash: Hash;
  expectedAddress: Address;
  expectedTreasury: Address;
  tokenAddress: Address;
}) {
  const client = celoPublicClient();
  const [tx, receipt] = await Promise.all([
    client.getTransaction({ hash: params.hash }),
    client.getTransactionReceipt({ hash: params.hash }),
  ]);
  if (receipt.status !== 'success') throw new Error('Wallet verification transaction failed.');
  if (tx.from.toLowerCase() !== params.expectedAddress.toLowerCase()) {
    throw new Error('Verification transaction was not sent by the wallet being linked.');
  }
  if (tx.to?.toLowerCase() !== params.tokenAddress.toLowerCase()) {
    throw new Error('Wallet verification used the wrong token contract.');
  }
  const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
  const addressTopic = (value: string) => '0x' + value.toLowerCase().replace(/^0x/, '').padStart(64, '0');
  const found = receipt.logs.some((log) =>
    log.address.toLowerCase() === params.tokenAddress.toLowerCase() &&
    log.topics[0]?.toLowerCase() === transferTopic &&
    log.topics[1]?.toLowerCase() === addressTopic(params.expectedAddress) &&
    log.topics[2]?.toLowerCase() === addressTopic(params.expectedTreasury) &&
    BigInt(log.data || '0x0') === 0n
  );
  if (!found) throw new Error('Zero-value wallet verification transfer was not found.');
  const latest = await client.getBlockNumber();
  if (latest < receipt.blockNumber + 1n) throw new Error('Wallet verification is awaiting an additional block confirmation.');
  return { confirmed: true, blockNumber: receipt.blockNumber };
}

export async function sendSellerPayout(params: {
  bookingId: string;
  recipient: Address;
  symbol: CeloTokenSymbol;
  amountCents: number;
}) {
  if (process.env.CELO_AUTO_PAYOUT_ENABLED?.trim().toLowerCase() !== 'true') {
    throw new Error('Celo automatic payouts are disabled by CELO_AUTO_PAYOUT_ENABLED.');
  }
  const db = adminMarketplaceDb();
  const payoutRef = db.collection('celoPayouts').doc(params.bookingId);
  const existing = await payoutRef.get();

  if (existing.exists) {
    const data = existing.data()!;
    if (data.status === 'confirmed') return { status: 'confirmed' as const, txHash: data.txHash as string };
    if (data.status === 'processing' || data.status === 'submitted' || data.status === 'manual_review') {
      return { status: data.status as 'processing' | 'submitted' | 'manual_review', txHash: data.txHash as string | undefined };
    }
  }

  const privateKey = process.env.CELO_TREASURY_PRIVATE_KEY?.trim();
  if (!privateKey || !/^0x[0-9a-fA-F]{64}$/.test(privateKey)) {
    throw new Error('CELO_TREASURY_PRIVATE_KEY is not configured.');
  }

  const token = celoToken(params.symbol);
  const account = privateKeyToAccount(privateKey as `0x${string}`);
  const client = celoPublicClient();
  const wallet = createWalletClient({
    account,
    chain: celoChain(),
    transport: http(celoRpcUrl()),
  });

  if (account.address.toLowerCase() !== treasuryAddress().toLowerCase()) {
    throw new Error('Treasury private key does not match CELO_TREASURY_ADDRESS.');
  }

  const amount = centsToTokenUnits(params.amountCents, token.decimals);
  const balance = await client.readContract({
    address: token.address,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [account.address],
  });
  if (balance < amount) throw new Error(`Treasury has insufficient ${params.symbol} balance.`);

  // A Firestore lease prevents concurrent workers from paying the same booking.
  // If a worker times out after broadcast but before saving txHash, leave the
  // record in processing and reconcile it manually rather than risk a duplicate.
  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(payoutRef);
    if (snap.exists) {
      const current = snap.data()!;
      if (current.status === 'confirmed') return 'confirmed';
      if (current.status === 'processing' || current.status === 'submitted') return 'busy';
    }
    tx.set(payoutRef, {
      bookingId: params.bookingId,
      recipient: params.recipient,
      symbol: params.symbol,
      amountCents: params.amountCents,
      amountBaseUnits: amount.toString(),
      status: 'processing',
      createdAt: snap.exists ? snap.data()?.createdAt ?? new Date() : new Date(),
      updatedAt: new Date(),
    }, { merge: true });
    return 'claimed';
  });

  if (claim === 'confirmed') return { status: 'confirmed' as const };
  if (claim === 'busy') return { status: 'processing' as const };

  try {
    const data = encodeFunctionData({
      abi: erc20Abi,
      functionName: 'transfer',
      args: [params.recipient, amount],
    });
    const feeCurrency = token.feeCurrency;
    const txHash = await wallet.sendTransaction({
      account,
      to: token.address,
      data,
      ...(feeCurrency ? { feeCurrency } : {}),
    } as any);
    await payoutRef.set({
      txHash,
      status: 'submitted',
      submittedAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });

    const receipt = await client.waitForTransactionReceipt({ hash: txHash, confirmations: 2 });
    if (receipt.status !== 'success') throw new Error('Seller payout transaction reverted.');

    await payoutRef.set({
      status: 'confirmed',
      confirmedAt: new Date(),
      updatedAt: new Date(),
      blockNumber: receipt.blockNumber.toString(),
    }, { merge: true });

    return { status: 'confirmed' as const, txHash };
  } catch (error) {
    // Preserve processing state if transaction submission may have succeeded;
    // manual reconciliation is safer than an automatic duplicate transfer.
    await payoutRef.set({
      status: 'manual_review',
      lastError: error instanceof Error ? error.message.slice(0, 500) : 'Unknown payout error',
      updatedAt: new Date(),
    }, { merge: true });
    throw error;
  }
}
