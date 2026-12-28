import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { GlobalShell } from '@/components/GlobalShell';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
});

export const metadata: Metadata = {
  title: 'Triple R Délices — Restaurant & Commande en ligne',
  description:
    'Découvrez la carte de Triple R Délices, personnalisez vos boissons et plats, et suivez votre commande.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${jakarta.variable} ${cormorant.variable}`}
      data-scroll-behavior="smooth"
    >
      <body className="font-sans antialiased bg-[#120A0C] text-white overflow-x-hidden">
        <GlobalShell>{children}</GlobalShell>
      </body>
    </html>
  );
}
