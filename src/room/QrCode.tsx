import { useMemo } from "react";
import { encode } from "uqr";

/** A square picture of an address for a phone's camera. It needs a light ground around it. */
export function QrCode({ address }: { address: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(address, { ecc: "M", border: 2 });
    const dark = data.flatMap((row, y) => row.flatMap((isDark, x) => (isDark ? [`M${x} ${y}h1v1h-1z`] : [])));
    return { size, path: dark.join("") };
  }, [address]);

  return (
    <svg
      className="room-qr"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`QR code for ${address}`}
      shapeRendering="crispEdges"
    >
      <path d={path} />
    </svg>
  );
}
