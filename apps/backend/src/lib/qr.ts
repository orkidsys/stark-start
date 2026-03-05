import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";
import { keccak256, toUtf8Bytes } from "ethers";

const QR_LINK_PREFIX = "furtim://claim";

export interface GeneratedQR {
  nonce: string;
  qrData: string;
  qrHash: string;
  qrImageDataUrl: string;
  latitude: number;
  longitude: number;
}

/**
 * Generate a single QR code for a treasure drop.
 */
export async function generateQR(
  poolId: string,
  lat: number,
  lng: number
): Promise<GeneratedQR> {
  const nonce = uuidv4();
  const qrData = `${QR_LINK_PREFIX}/${poolId}/${nonce}`;
  const qrHash = keccak256(toUtf8Bytes(qrData));

  const qrImageDataUrl = await QRCode.toDataURL(qrData, {
    width: 512,
    margin: 2,
    color: { dark: "#1a1a2e", light: "#ffffff" },
  });

  return {
    nonce,
    qrData,
    qrHash,
    qrImageDataUrl,
    latitude: lat,
    longitude: lng,
  };
}

/**
 * Generate a batch of QR codes for a pool.
 */
export async function generateQRBatch(
  poolId: string,
  locations: Array<{ lat: number; lng: number }>
): Promise<GeneratedQR[]> {
  const results: GeneratedQR[] = [];
  for (const loc of locations) {
    const qr = await generateQR(poolId, loc.lat, loc.lng);
    results.push(qr);
  }
  return results;
}

/**
 * Compute the QR hash from pool ID and nonce (same as on-chain).
 */
export function computeQRHash(poolId: string, nonce: string): string {
  const qrData = `${QR_LINK_PREFIX}/${poolId}/${nonce}`;
  return keccak256(toUtf8Bytes(qrData));
}
