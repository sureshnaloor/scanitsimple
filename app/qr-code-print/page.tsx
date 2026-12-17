import type { Metadata } from 'next';
import QRCodePrintStudio from '@/app/components/qr-print/QRCodePrintStudio';

export const metadata: Metadata = {
  title: 'QR Label Printing | ScanItSimple',
  description: 'Generate print-ready A4 QR labels for assets, MME, and materials.',
};

export default function QRCodePrintPage() {
  return <QRCodePrintStudio />;
}
