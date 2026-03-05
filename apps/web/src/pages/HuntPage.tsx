import { TreasureMap } from "../components/TreasureMap";
import { ClaimModal } from "../components/ClaimModal";

export function HuntPage() {
  return (
    <div className="h-[calc(100vh-120px)] relative">
      <TreasureMap />
      <ClaimModal />

      {/* Floating info card */}
      <div className="absolute top-4 left-4 right-4 z-[400]">
        <div className="bg-furtim-900/90 backdrop-blur-md rounded-xl px-4 py-3 border border-furtim-700/30 max-w-sm">
          <p className="text-sm text-furtim-300">
            🗺️ Find treasure markers on the map. Get within 100m and scan the QR!
          </p>
        </div>
      </div>
    </div>
  );
}
