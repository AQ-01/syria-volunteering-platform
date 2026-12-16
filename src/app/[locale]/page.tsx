import Link from 'next/link';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import OpportunityCard from '@/components/OpportunityCard';
import { listOpportunities, getStats } from '@/lib/services';
import { store } from '@/lib/store';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const stats = getStats();
  const featured = listOpportunities({}).slice(0, 6);
  const ar = locale === 'ar';

  const statItems = [
    { value: stats.openOpportunities, label: t('openOpportunities') },
    { value: stats.approvedOrganizations, label: t('organizations') },
    { value: stats.volunteers, label: t('volunteers') },
    { value: stats.verifiedHours, label: t('verifiedHours') },
  ];

  return (
    <div className="flex flex-col gap-12">
      <section className="bg-syria-forest text-white rounded-syria-lg p-6 sm:p-10 shadow-syria-lg relative overflow-hidden">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1.5 flex">
          <span className="flex-1 bg-syria-flag-green" /><span className="flex-1 bg-white" /><span className="flex-1 bg-syria-flag-black" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold leading-tight max-w-2xl">{t('heroTitle')}</h1>
        <p className="mt-4 text-white/85 max-w-2xl leading-relaxed">{t('heroSub')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/${locale}/opportunities`} className="px-5 py-2.5 rounded-syria bg-syria-gold text-syria-forest-dark font-bold hover:opacity-90">{t('browse')}</Link>
          <Link href={`/${locale}/register`} className="px-5 py-2.5 rounded-syria border border-white/60 font-semibold hover:bg-white/10">{t('join')}</Link>
        </div>
        <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4" aria-label={ar ? 'إحصائيات' : 'Statistics'}>
          {statItems.map((s) => (
            <div key={s.label} className="bg-white/10 rounded-syria p-4">
              <dt className="text-xs text-white/75">{s.label}</dt>
              <dd className="text-2xl font-bold mt-1">{s.value.toLocaleString(ar ? 'ar-SY' : 'en')}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-2xl font-bold">{ar ? 'أحدث الفرص' : 'Latest opportunities'}</h2>
          <Link href={`/${locale}/opportunities`} className="text-syria-forest font-semibold underline">{t('browse')}</Link>
        </div>
        {featured.length === 0 ? <div className="skeleton h-24" /> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((opp) => {
              const org = store.data.organizations.find((o) => o.id === opp.orgId);
              const accepted = store.data.applications.filter((a) => a.opportunityId === opp.id && a.status === 'accepted').length;
              return <OpportunityCard key={opp.id} opp={opp} locale={locale} orgName={org ? (ar ? org.nameAr : org.nameEn) : undefined} verified={org?.verificationStatus === 'approved'} spotsLeft={Math.max(0, opp.capacity - accepted)} />;
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">{t('howTitle')}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[{ n: '1', title: t('step1'), text: t('step1Text') }, { n: '2', title: t('step2'), text: t('step2Text') }, { n: '3', title: t('step3'), text: t('step3Text') }].map((s) => (
            <article key={s.n} className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-5">
              <span className="inline-flex w-9 h-9 items-center justify-center rounded-full bg-syria-forest text-white font-bold">{s.n}</span>
              <h3 className="font-bold text-lg mt-3">{s.title}</h3>
              <p className="text-sm text-syria-ink-2 mt-1 leading-relaxed">{s.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
