import { useState } from "react";
import { QRScanner } from "../components/QRScanner";
import { ClaimModal } from "../components/ClaimModal";
import { useStore } from "../store/useStore";
import { verifyClaim, recordClaim } from "../services/api";
import { REWARD_CONTRACT } from "../services/starknet";
// Hash utility for QR data

export function ScanPage() {
  const {
    wallet,
    userLocation,
    connectWallet,
    connecting,
    setClaiming,
    setLastClaimResult,
    showNotification,
    refreshBalance,
  } = useStore();

  const [scanned, setScanned] = useState(false);

  async function handleScan(data: { poolId: string; nonce: string }) {
    setScanned(true);

    if (!wallet.isConnected) {
      showNotification("error", "Please connect your wallet first");
      return;
    }

    if (!userLocation) {
      showNotification("error", "Location access is required. Please enable GPS.");
      return;
    }

    setClaiming(true);

    try {
      // 1. Verify with backend (GPS + QR validity)
      const verification = await verifyClaim({
        poolId: data.poolId,
        nonce: data.nonce,
        latitude: userLocation.lat,
        longitude: userLocation.lng,
        walletAddress: wallet.address,
      });

      if (!verification.approved) {
        throw new Error("Claim verification failed");
      }

      showNotification("info", `✅ Verified! ${verification.distance}m from treasure`);

      // 2. Execute on-chain claim via wallet (gasless)
      const qrHash = verification.qrHash;

      const txResult = await wallet.execute([
        {
          contractAddress: REWARD_CONTRACT,
          entrypoint: "claim_treasure",
          calldata: [data.poolId, qrHash],
        },
      ]);

      // 3. Simulate reward amount (in production, parse from tx receipt events)
      const mockReward = (Math.random() * 50 + 1).toFixed(2);

      // 4. Record claim in Supabase
      await recordClaim({
        poolId: data.poolId,
        qrDropId: verification.qrDropId,
        claimerAddress: wallet.address,
        rewardAmount: mockReward,
        txHash: txResult.transaction_hash,
        latitude: userLocation.lat,
        longitude: userLocation.lng,
      });

      // 5. Update UI
      await refreshBalance();
      setLastClaimResult({
        success: true,
        rewardAmount: mockReward,
        txHash: txResult.transaction_hash,
      });
    } catch (err: any) {
      console.error("Claim error:", err);
      setLastClaimResult({
        success: false,
        rewardAmount: "0",
        txHash: "",
      });
      showNotification("error", err.message || "Claim failed");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold mb-2">Scan Treasure QR</h1>
        <p className="text-furtim-400 text-sm">
          Point your camera at a furtim QR code to claim your reward
        </p>
      </div>

      {!wallet.isConnected ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-4">🔒</div>
          <p className="text-furtim-400 mb-4">Connect your wallet to scan treasures</p>
          <button
            onClick={connectWallet}
            disabled={connecting}
            className="px-6 py-3 bg-furtim-600 hover:bg-furtim-500 rounded-xl font-medium transition"
          >
            {connecting ? "Connecting..." : "Connect Wallet"}
          </button>
        </div>
      ) : (
        <>
          {/* Location status */}
          <div className={`mb-4 px-4 py-2 rounded-lg text-sm ${
            userLocation
              ? "bg-green-900/30 text-green-400"
              : "bg-yellow-900/30 text-yellow-400"
          }`}>
            {userLocation
              ? `📍 Location: ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`
              : "⚠️ Waiting for GPS location..."}
          </div>

          <QRScanner
            onScan={handleScan}
            onError={(err) => showNotification("error", err)}
          />
        </>
      )}

      <ClaimModal />
    </div>
  );
}
