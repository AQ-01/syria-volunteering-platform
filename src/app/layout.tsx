import type { ReactNode } from 'react';
import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import { headers } from 'next/headers';
import '@/styles/design-tokens.css';
import './globals.css';

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-syria-loaded',
  display: 'swap',
});

export default async function RootLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get('x-pathname') ?? '/ar';
  const segment = pathname.split('/')[1];
  const isEnglish = segment === 'en';
  return (
    <html lang={isEnglish ? 'en' : 'ar'} dir={isEnglish ? 'ltr' : 'rtl'} className={plexArabic.variable}>
      <body>{children}</body>
    </html>
  );
}
