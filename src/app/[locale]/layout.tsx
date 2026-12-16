import type { ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { getActorFromRequest } from '@/lib/api';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(routing.locales as readonly string[]).includes(locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  const actor = await getActorFromRequest();
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale} className="min-h-screen flex flex-col">
        <Header locale={locale} user={actor ? { id: actor.id, email: actor.email, role: actor.role } : null} />
        <main className="flex-1 w-full max-w-6xl mx-auto px-gutter py-8">{children}</main>
        <Footer locale={locale} />
      </div>
    </NextIntlClientProvider>
  );
}
