import { useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner, Html5QrcodeScanType } from "html5-qrcode";

interface QRScannerProps {
  onScan: (data: { poolId: string; nonce: string }) => void;
  onError?: (error: string) => void;
}

export function QRScanner({ onScan, onError }: QRScannerProps) {
  const [scanning, setScanning] = useState(true);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scanning || !containerRef.current) return;

    const scanner = new Html5QrcodeScanner(
      "furtim-qr-reader",
      {
        fps: 10,
        qrbox: { width: 280, height: 280 },
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
        rememberLastUsedCamera: true,
      },
      false
    );

    scanner.render(
      (decodedText) => {
        // Parse furtim:// deep link
        const match = decodedText.match(
          /^furtim:\/\/claim\/([^/]+)\/([^/]+)$/
        );
        if (match) {
          setScanning(false);
          scanner.clear().catch(() => {});
          onScan({ poolId: match[1], nonce: match[2] });
        } else {
          onError?.("Not a valid furtim treasure QR code");
        }
      },
      (_errorMessage) => {
        // Scan errors are normal (camera noise), ignore
      }
    );

    scannerRef.current = scanner;

    return () => {
      scanner.clear().catch(() => {});
    };
  }, [scanning, onScan, onError]);

  return (
    <div className="w-full max-w-md mx-auto" ref={containerRef}>
      {scanning ? (
        <div id="furtim-qr-reader" className="rounded-xl overflow-hidden" />
      ) : (
        <div className="text-center py-8">
          <div className="text-4xl mb-2">✅</div>
          <p className="text-furtim-300">QR Scanned successfully!</p>
          <button
            onClick={() => setScanning(true)}
            className="mt-4 px-4 py-2 bg-furtim-600 rounded-lg text-sm hover:bg-furtim-500 transition"
          >
            Scan Another
          </button>
        </div>
      )}
    </div>
  );
}
