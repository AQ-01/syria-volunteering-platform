import Link from 'next/link';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import AuthForm from '@/components/AuthForm';

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('auth');
  return (
    <div className="max-w-md mx-auto flex flex-col gap-4">
      <AuthForm mode="login" locale={locale} labels={{
        email: t('email'), password: t('password'), fullName: t('fullName'), governorate: t('governorate'),
        accountType: t('accountType'), volunteer: t('volunteer'), organization: t('organization'),
        orgNameAr: t('orgNameAr'), orgNameEn: t('orgNameEn'), skills: t('skills'), bio: t('bio'),
        submit: t('loginButton'), orgNote: t('orgNote'), loginTitle: t('loginTitle'), registerTitle: t('registerTitle'),
      }} />
      <p className="text-center text-sm">{t('noAccount')} <Link className="text-syria-forest font-semibold underline" href={`/${locale}/register`}>{t('registerLink')}</Link></p>
    </div>
  );
}
