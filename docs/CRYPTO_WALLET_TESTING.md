# Oryveka wallet connection test (Base Sepolia)

## What is included
- A browser-injected EIP-1193 wallet connector in the Bookings screen.
- MetaMask detection and Binance Web3 Wallet detection where the wallet exposes its provider flag.
- Requests the connected account only after the user taps Connect.
- Reads the current chain and requests a switch to Base Sepolia (chain ID 84532); adds the network if the wallet reports it as unknown.
- Displays the connected public address and network status.
- Handles account and chain changes while the screen is open.

## Safety boundary
This is a wallet-connection and network-verification test only. It does not request token approval, transfer USDC, create an escrow, accept a payment, or enable seller payouts. It never asks for a seed phrase or private key. The legacy Whop booking checkout and retry-payout actions are not exposed from the booking screen in this test flow.

The escrow contract is not yet deployed to Base Sepolia and no contract address is configured in this UI. Do not send test USDC to an arbitrary address. No mainnet connection or customer funds are enabled.

## Manual test checklist
1. Open Oryveka in MetaMask mobile browser or a browser with MetaMask injected.
2. Open My Bookings and tap Connect wallet.
3. Approve the account connection in the wallet.
4. Confirm the wallet is switched to Base Sepolia (chain ID 84532).
5. Confirm the public address and Base Sepolia status appear.
6. Switch the wallet to another network and confirm the status updates to Wrong network.
7. Revoke the site connection in wallet settings and confirm reconnect requires user approval.
8. Repeat with Binance Web3 Wallet if its in-app browser injects an EIP-1193 provider.

## Next implementation stage
After this UI is verified, implement booking-bound USDC testnet funding: server-created escrow intents, buyer wallet transaction signing, on-chain event verification, idempotent booking updates, and test-only contract deployment. Only then implement buyer-signed release and dispute/refund interactions. Mainnet remains blocked pending independent security, custody, and compliance review.
