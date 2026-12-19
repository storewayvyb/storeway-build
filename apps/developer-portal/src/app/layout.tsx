import './globals.css';
import type { ReactNode } from 'react';
import type { Viewport } from 'next';

export const metadata = { title: 'Storeway - developer-portal' };
// Pinch-zoom stays on (accessibility); initial scale keeps pages at their natural size.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, minimumScale: 1, maximumScale: 5, userScalable: true };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<script src="/_sw/loader.js" defer /></body>
    </html>
  );
}
