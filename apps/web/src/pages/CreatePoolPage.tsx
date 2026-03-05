import { useState } from "react";
import { useStore } from "../store/useStore";
import { createPool } from "../services/api";
import { POOL_CONTRACT } from "../services/starknet";
import { MapPin, Plus, Trash2, Download } from "lucide-react";

interface Location {
  lat: number;
  lng: number;
}

export function CreatePoolPage() {
  const { wallet, connectWallet, connecting, showNotification } = useStore();

  const [name, setName] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [minReward, setMinReward] = useState("");
  const [maxReward, setMaxReward] = useState("");
  const [expiryDays, setExpiryDays] = useState("30");
  const [locations, setLocations] = useState<Location[]>([]);
  const [newLat, setNewLat] = useState("");
  const [newLng, setNewLng] = useState("");
  const [creating, setCreating] = useState(false);
  const [result, setResult] = useState<any>(null);

  function addLocation() {
    const lat = parseFloat(newLat);
    const lng = parseFloat(newLng);
    if (isNaN(lat) || isNaN(lng)) {
      showNotification("error", "Invalid coordinates");
      return;
    }
    setLocations([...locations, { lat, lng }]);
    setNewLat("");
    setNewLng("");
  }

  function removeLocation(index: number) {
    setLocations(locations.filter((_, i) => i !== index));
  }

  async function handleCreate() {
    if (!wallet.isConnected) {
      showNotification("error", "Connect your wallet first");
      return;
    }

    if (!name || !totalAmount || !minReward || !maxReward || locations.length === 0) {
      showNotification("error", "Please fill in all fields and add at least one location");
      return;
    }

    if (parseFloat(minReward) > parseFloat(maxReward)) {
      showNotification("error", "Min reward cannot be greater than max reward");
      return;
    }

    if (parseFloat(minReward) * locations.length > parseFloat(totalAmount)) {
      showNotification("error", "Total amount insufficient for min rewards across all drops");
      return;
    }

    setCreating(true);

    try {
      // 1. Create pool in backend (Supabase + QR generation)
      const poolResult = await createPool({
        creatorAddress: wallet.address,
        name,
        totalAmount,
        totalDrops: locations.length,
        minReward,
        maxReward,
        expiryDays: parseInt(expiryDays),
        locations,
      });

      // 2. Execute on-chain pool creation (gasless via Starkzap)
      const expiresAt = Math.floor(Date.now() / 1000) + parseInt(expiryDays) * 86400;

      // In production, this would be real on-chain calls:
      // a) Approve STRK transfer
      // b) Call create_pool on contract
      // c) Call register_qr_batch with hashes
      const txResult = await wallet.execute([
        {
          contractAddress: POOL_CONTRACT,
          entrypoint: "create_pool",
          calldata: [
            totalAmount,
            locations.length.toString(),
            minReward,
            maxReward,
            expiresAt.toString(),
          ],
        },
      ]);

      setResult({
        pool: poolResult.pool,
        qrDrops: poolResult.qrDrops,
        txHash: txResult.transaction_hash,
      });

      showNotification(
        "success",
        `Pool "${name}" created with ${locations.length} treasure drops!`
      );
    } catch (err: any) {
      console.error("Create pool error:", err);
      showNotification("error", err.message || "Failed to create pool");
    } finally {
      setCreating(false);
    }
  }

  if (!wallet.isConnected) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="text-4xl mb-4">🏗️</div>
        <h1 className="text-2xl font-bold mb-2">Create Treasure Pool</h1>
        <p className="text-furtim-400 mb-6">
          Connect your wallet to create a pool and deploy QR treasures
        </p>
        <button
          onClick={connectWallet}
          disabled={connecting}
          className="px-6 py-3 bg-furtim-600 hover:bg-furtim-500 rounded-xl font-medium transition"
        >
          {connecting ? "Connecting..." : "Connect Wallet"}
        </button>
      </div>
    );
  }

  if (result) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="text-center mb-6">
          <div className="text-4xl mb-3">🎉</div>
          <h1 className="text-2xl font-bold mb-2">Pool Created!</h1>
          <p className="text-furtim-400 text-sm">
            {result.qrDrops.length} QR treasures have been deployed
          </p>
        </div>

        {/* QR Code Gallery */}
        <div className="space-y-4">
          <h2 className="font-bold text-lg">Your QR Codes</h2>
          <p className="text-furtim-400 text-sm">
            Download and place these QR codes at the treasure locations
          </p>

          <div className="grid grid-cols-2 gap-3">
            {result.qrDrops.map((qr: any, i: number) => (
              <div
                key={i}
                className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-3 text-center"
              >
                <img
                  src={qr.qrImageDataUrl}
                  alt={`QR #${i + 1}`}
                  className="w-full rounded-lg mb-2"
                />
                <p className="text-xs text-furtim-400">
                  📍 {qr.latitude.toFixed(4)}, {qr.longitude.toFixed(4)}
                </p>
                <a
                  href={qr.qrImageDataUrl}
                  download={`furtim-qr-${i + 1}.png`}
                  className="inline-flex items-center gap-1 text-xs text-furtim-400 hover:text-furtim-300 mt-1"
                >
                  <Download size={12} /> Download
                </a>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={() => {
            setResult(null);
            setName("");
            setTotalAmount("");
            setMinReward("");
            setMaxReward("");
            setLocations([]);
          }}
          className="w-full mt-6 py-3 bg-furtim-700 hover:bg-furtim-600 rounded-xl font-medium transition"
        >
          Create Another Pool
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Create Treasure Pool</h1>

      <div className="space-y-4">
        {/* Pool Name */}
        <div>
          <label className="text-sm text-furtim-400 mb-1 block">Pool Name</label>
          <input
            type="text"
            placeholder="e.g. Downtown Treasure Hunt"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full p-3 bg-furtim-900 border border-furtim-700/50 rounded-xl text-white placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
          />
        </div>

        {/* Total Amount */}
        <div>
          <label className="text-sm text-furtim-400 mb-1 block">
            Total STRK to Distribute
          </label>
          <input
            type="number"
            placeholder="100"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            className="w-full p-3 bg-furtim-900 border border-furtim-700/50 rounded-xl text-white placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
          />
        </div>

        {/* Reward Range */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-furtim-400 mb-1 block">Min Reward (STRK)</label>
            <input
              type="number"
              placeholder="1"
              value={minReward}
              onChange={(e) => setMinReward(e.target.value)}
              className="w-full p-3 bg-furtim-900 border border-furtim-700/50 rounded-xl text-white placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-sm text-furtim-400 mb-1 block">Max Reward (STRK)</label>
            <input
              type="number"
              placeholder="50"
              value={maxReward}
              onChange={(e) => setMaxReward(e.target.value)}
              className="w-full p-3 bg-furtim-900 border border-furtim-700/50 rounded-xl text-white placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Expiry */}
        <div>
          <label className="text-sm text-furtim-400 mb-1 block">Expires in (days)</label>
          <input
            type="number"
            placeholder="30"
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
            className="w-full p-3 bg-furtim-900 border border-furtim-700/50 rounded-xl text-white placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
          />
        </div>

        {/* Locations */}
        <div>
          <label className="text-sm text-furtim-400 mb-2 block">
            Treasure Locations ({locations.length} drops)
          </label>

          {/* Existing locations */}
          {locations.map((loc, i) => (
            <div
              key={i}
              className="flex items-center gap-2 mb-2 bg-furtim-900/50 rounded-lg px-3 py-2"
            >
              <MapPin size={14} className="text-furtim-400" />
              <span className="text-sm flex-1">
                {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
              </span>
              <button
                onClick={() => removeLocation(i)}
                className="text-red-400 hover:text-red-300"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {/* Add new location */}
          <div className="flex gap-2">
            <input
              type="number"
              step="any"
              placeholder="Latitude"
              value={newLat}
              onChange={(e) => setNewLat(e.target.value)}
              className="flex-1 p-2 bg-furtim-900 border border-furtim-700/50 rounded-lg text-white text-sm placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
            />
            <input
              type="number"
              step="any"
              placeholder="Longitude"
              value={newLng}
              onChange={(e) => setNewLng(e.target.value)}
              className="flex-1 p-2 bg-furtim-900 border border-furtim-700/50 rounded-lg text-white text-sm placeholder-furtim-600 focus:border-furtim-500 focus:outline-none"
            />
            <button
              onClick={addLocation}
              className="px-3 py-2 bg-furtim-700 hover:bg-furtim-600 rounded-lg transition"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        {/* Create Button */}
        <button
          onClick={handleCreate}
          disabled={creating || locations.length === 0}
          className="w-full py-4 bg-gradient-to-r from-furtim-600 to-purple-600 hover:from-furtim-500 hover:to-purple-500 rounded-xl text-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {creating
            ? "Creating Pool..."
            : `Create Pool (${totalAmount || "0"} STRK, ${locations.length} drops)`}
        </button>
      </div>
    </div>
  );
}
