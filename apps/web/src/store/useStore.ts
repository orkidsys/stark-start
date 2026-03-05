import { create } from "zustand";
import { createWallet, type FurtimWallet } from "../services/starknet";

interface FurtimState {
  // Wallet
  wallet: FurtimWallet;
  balance: string;
  connecting: boolean;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  refreshBalance: () => Promise<void>;

  // User location
  userLocation: { lat: number; lng: number } | null;
  setUserLocation: (loc: { lat: number; lng: number } | null) => void;

  // Claim state
  claiming: boolean;
  lastClaimResult: {
    success: boolean;
    rewardAmount: string;
    txHash: string;
  } | null;
  setClaiming: (v: boolean) => void;
  setLastClaimResult: (result: FurtimState["lastClaimResult"]) => void;

  // Notifications
  notification: { type: "success" | "error" | "info"; message: string } | null;
  showNotification: (type: "success" | "error" | "info", message: string) => void;
  clearNotification: () => void;
}

export const useStore = create<FurtimState>((set, get) => ({
  // ─── Wallet ───
  wallet: createWallet(),
  balance: "0",
  connecting: false,

  async connectWallet() {
    set({ connecting: true });
    try {
      const { wallet } = get();
      await wallet.connect();
      const balance = await wallet.getBalance();
      set({ balance, connecting: false });
    } catch (err: any) {
      console.error("Connect failed:", err);
      set({ connecting: false });
      get().showNotification("error", err.message || "Failed to connect wallet");
    }
  },

  disconnectWallet() {
    get().wallet.disconnect();
    set({ balance: "0" });
  },

  async refreshBalance() {
    const { wallet } = get();
    if (wallet.isConnected) {
      const balance = await wallet.getBalance();
      set({ balance });
    }
  },

  // ─── Location ───
  userLocation: null,
  setUserLocation: (loc) => set({ userLocation: loc }),

  // ─── Claiming ───
  claiming: false,
  lastClaimResult: null,
  setClaiming: (v) => set({ claiming: v }),
  setLastClaimResult: (result) => set({ lastClaimResult: result }),

  // ─── Notifications ───
  notification: null,
  showNotification: (type, message) => {
    set({ notification: { type, message } });
    setTimeout(() => set({ notification: null }), 5000);
  },
  clearNotification: () => set({ notification: null }),
}));
