import { useEffect, useRef } from 'react';
import QRCodeStyling, { type Options } from 'qr-code-styling';

interface QrCodeProps {
  data: string;
}

export default function QrCode({ data }: QrCodeProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const options: Options = {
      type: 'svg',
      data,
      width: 175,
      height: 175,
      dotsOptions: { type: 'rounded', color: '#475569' },
      cornersSquareOptions: { type: 'extra-rounded', color: '#475569' },
      cornersDotOptions: { type: 'dot', color: '#475569' },
      backgroundOptions: { color: '#ffffff' },
      qrOptions: { typeNumber: 5, errorCorrectionLevel: 'H' },
    };
    const qr = new QRCodeStyling(options);
    qr.append(ref.current);
    return () => {
      if (ref.current) ref.current.innerHTML = '';
    };
  }, [data]);

  return (
    <div
      ref={ref}
      aria-label={`QR code for ${data}`}
      className="rounded-2xl p-2 bg-white shadow-lg shadow-black/20"
    />
  );
}
