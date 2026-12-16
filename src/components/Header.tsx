'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface HeaderUser { id: string; email: string; role: string }

export default function Header({ locale, user }: { locale: string; user: HeaderUser | null }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const otherLocale = locale === 'ar' ? 'en' : 'ar';
  const altPath = pathname.replace(new RegExp(`^/${locale}(/|$)`), `/${otherLocale}$1`);
  const base = `/${locale}`;

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push(base);
    router.refresh();
  }

  const linkCls = 'px-3 py-2 rounded-syria text-sm font-medium text-syria-ink hover:bg-syria-gold-cream';
  return (
    <header className="no-print sticky top-0 z-40 bg-syria-forest text-white shadow-syria">
      <div className="max-w-6xl mx-auto px-gutter flex flex-wrap items-center gap-2 py-3">
        <Link href={base} className="font-bold text-lg me-4 text-white hover:text-syria-gold-cream">
          {locale === 'ar' ? 'تطوع سوريا' : 'Syria Volunteering'}
        </Link>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Primary">
          <Link className={`${linkCls} text-white hover:bg-white/10`} href={base}>{t('home')}</Link>
          <Link className={`${linkCls} text-white hover:bg-white/10`} href={`${base}/opportunities`}>{t('opportunities')}</Link>
          <Link className={`${linkCls} text-white hover:bg-white/10`} href={`${base}/rewards`}>{t('rewards')}</Link>
          {user && <Link className={`${linkCls} text-white hover:bg-white/10`} href={`${base}/dashboard`}>{t('dashboard')}</Link>}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <Link href={altPath} className="px-3 py-2 rounded-syria text-sm border border-white/40 hover:bg-white/10" lang={otherLocale}>{t('language')}</Link>
          {user ? (
            <>
              <span className="hidden sm:inline text-xs text-white/80 max-w-40 truncate">{user.email} · {user.role}</span>
              <button onClick={logout} className="px-3 py-2 rounded-syria text-sm bg-syria-gold text-syria-forest-dark font-semibold hover:opacity-90">{t('logout')}</button>
            </>
          ) : (
            <>
              <Link href={`${base}/login`} className="px-3 py-2 rounded-syria text-sm hover:bg-white/10">{t('login')}</Link>
              <Link href={`${base}/register`} className="px-3 py-2 rounded-syria text-sm bg-syria-gold text-syria-forest-dark font-semibold hover:opacity-90">{t('register')}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
