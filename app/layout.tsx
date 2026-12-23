import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./design-system.css";
import 'react-datepicker/dist/react-datepicker.css';
import { Providers } from './providers';
import { Inter, Heebo } from 'next/font/google';
import LayoutWrapper from './components/LayoutWrapper';
import ConditionalLayout from './components/ConditionalLayout';
import AuthProvider from './providers/AuthProvider';
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const heebo = Heebo({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-heebo',
});

export const metadata: Metadata = {
  title: "SmartTagScan — EPCORA Stack | Asset Intelligence",
  description: "Every Asset. One Scan. Total Control. Enterprise-grade asset and equipment tagging for modern construction & EPC operations.",
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head />
      <body className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${heebo.variable} ${geistSans.className} antialiased`}>
        <Providers>
          <AuthProvider>
            <div className="min-h-screen flex flex-col">
              <ConditionalLayout>
                <LayoutWrapper>
                  {children}
                </LayoutWrapper>
              </ConditionalLayout>
            </div>
          </AuthProvider>
        </Providers>
      </body>
    </html>
  );
}
