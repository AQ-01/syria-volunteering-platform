import { getTranslations, setRequestLocale } from 'next-intl/server';
import OpportunityCard from '@/components/OpportunityCard';
import { CATEGORIES, CATEGORY_LABELS, COMMITMENTS, GOVERNORATES, GOVERNORATE_LABELS } from '@/lib/constants';
import { listOpportunities } from '@/lib/services';
import { store } from '@/lib/store';

export default async function OpportunitiesPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('opportunities');
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === 'string' && sp[k] ? (sp[k] as string) : undefined);
  const ar = locale === 'ar';

  const opps = listOpportunities({
    q: get('q'), governorate: get('governorate'), category: get('category'), commitment: get('commitment'),
    verifiedOnly: get('verifiedOnly') === '1', remoteOnly: get('remote') === '1',
    from: get('from'), to: get('to'),
  });

  const selectCls = 'px-3 py-2 rounded-syria border border-syria-border bg-white text-sm w-full sm:w-auto';
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-syria-ink-2 mt-1">{t('subtitle')}</p>
      </header>

      <form method="GET" className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-4 flex flex-wrap gap-3 items-end" role="search">
        <label className="text-sm font-medium flex-1 min-w-44">{ar ? 'بحث' : 'Search'}
          <input name="q" defaultValue={get('q') ?? ''} placeholder={t('searchPlaceholder')} className="mt-1 block w-full px-3 py-2 rounded-syria border border-syria-border bg-white text-sm" />
        </label>
        <label className="text-sm font-medium">{t('allGovernorates')}
          <select name="governorate" defaultValue={get('governorate') ?? ''} className={`mt-1 ${selectCls}`}>
            <option value="">{t('allGovernorates')}</option>
            {GOVERNORATES.map((g) => <option key={g} value={g}>{GOVERNORATE_LABELS[g][ar ? 'ar' : 'en']}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">{t('allCategories')}
          <select name="category" defaultValue={get('category') ?? ''} className={`mt-1 ${selectCls}`}>
            <option value="">{t('allCategories')}</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c][ar ? 'ar' : 'en']}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">{t('allCommitments')}
          <select name="commitment" defaultValue={get('commitment') ?? ''} className={`mt-1 ${selectCls}`}>
            <option value="">{t('allCommitments')}</option>
            {COMMITMENTS.map((c) => <option key={c} value={c}>{c === 'remote' ? t('remote_commitment') : t(c as 'one_time' | 'recurring')}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">{ar ? 'من تاريخ' : 'From'}<input type="date" name="from" defaultValue={get('from') ?? ''} className="mt-1 block px-3 py-2 rounded-syria border border-syria-border bg-white text-sm" /></label>
        <label className="text-sm font-medium">{ar ? 'إلى تاريخ' : 'To'}<input type="date" name="to" defaultValue={get('to') ?? ''} className="mt-1 block px-3 py-2 rounded-syria border border-syria-border bg-white text-sm" /></label>
        <label className="flex items-center gap-2 text-sm font-medium pb-2">
          <input type="checkbox" name="verifiedOnly" value="1" defaultChecked={get('verifiedOnly') === '1'} /> {t('verifiedOnly')}
        </label>
        <label className="flex items-center gap-2 text-sm font-medium pb-2">
          <input type="checkbox" name="remote" value="1" defaultChecked={get('remote') === '1'} /> {t('remote')}
        </label>
        <button className="px-4 py-2 rounded-syria bg-syria-forest text-white font-semibold text-sm">{ar ? 'تصفية' : 'Filter'}</button>
      </form>

      <p className="text-sm text-syria-ink-2" aria-live="polite">{opps.length} {ar ? 'فرصة' : 'opportunities'}</p>
      {opps.length === 0 ? (
        <p className="bg-syria-card border border-syria-border rounded-syria-lg p-8 text-center text-syria-ink-2">{t('noResults')}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {opps.map((opp) => {
            const org = store.data.organizations.find((o) => o.id === opp.orgId);
            const accepted = store.data.applications.filter((a) => a.opportunityId === opp.id && a.status === 'accepted').length;
            return <OpportunityCard key={opp.id} opp={opp} locale={locale} orgName={org ? (ar ? org.nameAr : org.nameEn) : undefined} verified={org?.verificationStatus === 'approved'} spotsLeft={Math.max(0, opp.capacity - accepted)} />;
          })}
        </div>
      )}
    </div>
  );
}
