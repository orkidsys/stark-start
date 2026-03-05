/**
 * Starknet / Starkzap wallet integration service.
 *
 * In production this uses the starkzap SDK for social login,
 * gasless transactions, and token operations.
 *
 * For development/demo, we provide a mock wallet that simulates
 * the same interface without requiring actual Starknet connectivity.
 */

export interface FurtimWallet {
  address: string;
  isConnected: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  execute: (calls: ContractCall[]) => Promise<{ transaction_hash: string }>;
  getBalance: () => Promise<string>;
}

export interface ContractCall {
  contractAddress: string;
  entrypoint: string;
  calldata: string[];
}

const POOL_CONTRACT = import.meta.env.VITE_FURTIM_POOL_CONTRACT;
const REWARD_CONTRACT = import.meta.env.VITE_FURTIM_REWARD_CONTRACT;

/**
 * Create a wallet instance.
 *
 * When starkzap is properly configured, this will use:
 *   import { StarkSDK, OnboardStrategy } from "starkzap";
 *   const sdk = new StarkSDK({ network: "sepolia" });
 *   const onboard = await sdk.onboard({
 *     strategy: OnboardStrategy.Cartridge,
 *     cartridge: {
 *       policies: [
 *         { target: POOL_CONTRACT, method: "create_pool" },
 *         { target: POOL_CONTRACT, method: "fund_pool" },
 *         { target: POOL_CONTRACT, method: "register_qr_batch" },
 *         { target: REWARD_CONTRACT, method: "claim_treasure" },
 *       ],
 *     },
 *     deploy: "if_needed",
 *   });
 *
 * For now, we use a development mock:
 */
export function createWallet(): FurtimWallet {
  let connected = false;
  let address = "";

  return {
    get address() {
      return address;
    },
    get isConnected() {
      return connected;
    },

    async connect() {
      // In production: use starkzap SDK
      // const onboard = await sdk.onboard({ strategy: OnboardStrategy.Cartridge, ... });
      // const wallet = onboard.wallet;
      // await wallet.ensureReady({ deploy: "if_needed" });

      // Dev mock: generate a random address
      const randomHex = Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join("");
      address = `0x${randomHex}`;
      connected = true;
      console.log("[furtim] Wallet connected:", address);
    },

    disconnect() {
      connected = false;
      address = "";
      console.log("[furtim] Wallet disconnected");
    },

    async execute(calls: ContractCall[]) {
      if (!connected) throw new Error("Wallet not connected");

      // In production: use starkzap gasless execution
      // const tx = await wallet.execute(calls);
      // return { transaction_hash: tx.transactionHash };

      // Dev mock: simulate transaction
      console.log("[furtim] Executing calls:", calls);
      await new Promise((r) => setTimeout(r, 1500));
      const mockTxHash = `0x${Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
      ).join("")}`;
      return { transaction_hash: mockTxHash };
    },

    async getBalance() {
      if (!connected) return "0";

      // In production: use starkzap
      // const bal = await wallet.balanceOf(STRK);
      // return bal.toFormatted();

      // Dev mock
      return (Math.random() * 1000).toFixed(2);
    },
  };
}

// Contract addresses for use in components
export { POOL_CONTRACT, REWARD_CONTRACT };
