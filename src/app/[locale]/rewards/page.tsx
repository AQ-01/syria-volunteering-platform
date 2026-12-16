import Link from 'next/link';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getActorFromRequest } from '@/lib/api';
import { getPointsBalance, listRewards } from '@/lib/services';
import { RedeemButton } from '@/components/Interactive';

export default async function RewardsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('rewards');
  const ar = locale === 'ar';
  const actor = await getActorFromRequest();
  const rewards = listRewards(false);
  const balance = actor ? getPointsBalance(actor.id) : 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('title')}</h1>
          <p className="text-syria-ink-2 mt-1">{ar ? 'تُستبدل النقاط المكتسبة من ساعات موثّقة فقط.' : 'Points are earned only from organization-verified hours.'}</p>
        </div>
        {actor ? (
          <p className="bg-syria-forest text-white rounded-syria px-4 py-2 font-bold">{t('yourBalance')}: {balance.toLocaleString(ar ? 'ar-SY' : 'en')} {t('points')}</p>
        ) : (
          <Link href={`/${locale}/login`} className="px-4 py-2 rounded-syria bg-syria-forest text-white font-semibold">{ar ? 'سجّل الدخول لرؤية رصيدك' : 'Log in to see your balance'}</Link>
        )}
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rewards.map((r) => (
          <article key={r.id} className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-5 flex flex-col gap-2">
            <h2 className="font-bold">{ar ? r.titleAr : r.titleEn}</h2>
            <p className="text-sm text-syria-ink-2 flex-1">{ar ? (r.descriptionAr ?? '') : (r.descriptionEn ?? '')}</p>
            <p className="font-bold text-syria-forest">{r.costPoints.toLocaleString(ar ? 'ar-SY' : 'en')} {t('points')}</p>
            <p className="text-xs text-syria-ink-2">{r.stock > 0 ? `${r.stock} ${ar ? 'متاح' : 'available'}` : t('outOfStock')}</p>
            {actor && actor.role === 'volunteer' && r.stock > 0 && <RedeemButton rewardId={r.id} label={t('redeem')} />}
            {actor && actor.role === 'volunteer' && r.stock === 0 && <span className="text-sm text-syria-ink-2">{t('outOfStock')}</span>}
          </article>
        ))}
      </div>
    </div>
  );
}
