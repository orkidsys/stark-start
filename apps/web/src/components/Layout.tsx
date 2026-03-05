import { Link, useLocation } from "react-router-dom";
import { useStore } from "../store/useStore";
import { Map, QrCode, Trophy, PlusCircle, User, Home } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { wallet, balance, connecting, connectWallet, disconnectWallet, notification, clearNotification } =
    useStore();

  const navItems = [
    { path: "/", icon: Home, label: "Home" },
    { path: "/hunt", icon: Map, label: "Hunt" },
    { path: "/scan", icon: QrCode, label: "Scan" },
    { path: "/create", icon: PlusCircle, label: "Create" },
    { path: "/leaderboard", icon: Trophy, label: "Ranks" },
    { path: "/profile", icon: User, label: "Profile" },
  ];

  return (
    <div className="min-h-screen bg-furtim-950 text-white flex flex-col">
      {/* ─── Header ─── */}
      <header className="bg-furtim-900/80 backdrop-blur-md border-b border-furtim-700/30 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-2xl">🗺️</span>
          <span className="text-xl font-bold bg-gradient-to-r from-furtim-400 to-purple-400 bg-clip-text text-transparent">
            furtim
          </span>
        </Link>

        <div className="flex items-center gap-3">
          {wallet.isConnected && (
            <span className="text-sm text-furtim-300 hidden sm:block">
              {balance} STRK
            </span>
          )}
          <button
            onClick={wallet.isConnected ? disconnectWallet : connectWallet}
            disabled={connecting}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              wallet.isConnected
                ? "bg-furtim-700/50 hover:bg-furtim-700 text-furtim-200"
                : "bg-furtim-600 hover:bg-furtim-500 text-white"
            }`}
          >
            {connecting
              ? "Connecting..."
              : wallet.isConnected
              ? `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}`
              : "Connect Wallet"}
          </button>
        </div>
      </header>

      {/* ─── Notification Toast ─── */}
      {notification && (
        <div
          className={`fixed top-16 right-4 z-50 px-4 py-3 rounded-lg shadow-lg max-w-sm cursor-pointer transition-all ${
            notification.type === "success"
              ? "bg-green-600"
              : notification.type === "error"
              ? "bg-red-600"
              : "bg-furtim-600"
          }`}
          onClick={clearNotification}
        >
          <p className="text-sm text-white">{notification.message}</p>
        </div>
      )}

      {/* ─── Main Content ─── */}
      <main className="flex-1">{children}</main>

      {/* ─── Bottom Navigation ─── */}
      <nav className="bg-furtim-900/90 backdrop-blur-md border-t border-furtim-700/30 px-2 py-2 sticky bottom-0 z-50">
        <div className="flex justify-around max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center gap-1 px-3 py-1 rounded-lg transition-all ${
                  isActive
                    ? "text-furtim-400"
                    : "text-furtim-500 hover:text-furtim-300"
                }`}
              >
                <Icon size={20} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
