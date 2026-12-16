import Link from 'next/link';
import { CATEGORY_LABELS, GOVERNORATE_LABELS, type Category, type Governorate } from '@/lib/constants';
import type { Opportunity } from '@/lib/types';

export function localized<T extends Record<string, string>>(locale: string, ar: string, en: string): string {
  void locale; void ar; void en;
  return locale === 'ar' ? (ar || en) : (en || ar);
}

export function formatDate(locale: string, iso: string): string {
  try { return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY' : 'en-GB', { dateStyle: 'medium' }).format(new Date(iso)); }
  catch { return iso.slice(0, 10); }
}

export default function OpportunityCard({ opp, locale, orgName, verified, spotsLeft }: {
  opp: Opportunity; locale: string; orgName?: string; verified?: boolean; spotsLeft?: number;
}) {
  const gov = GOVERNORATE_LABELS[opp.governorate as Governorate]?.[locale === 'ar' ? 'ar' : 'en'] ?? opp.governorate;
  const cat = CATEGORY_LABELS[opp.category as Category]?.[locale === 'ar' ? 'ar' : 'en'] ?? opp.category;
  return (
    <article className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-5 flex flex-col gap-3 hover:shadow-syria-lg transition-shadow">
      <div className="flex flex-wrap gap-2 items-center text-xs">
        <span className="px-2 py-1 rounded-full bg-syria-forest text-white font-semibold">{cat}</span>
        <span className="px-2 py-1 rounded-full bg-syria-gold-cream border border-syria-border">{gov}</span>
        {opp.isRemote && <span className="px-2 py-1 rounded-full bg-syria-forest-light/20 border border-syria-forest-light/40">{locale === 'ar' ? 'عن بُعد' : 'Remote'}</span>}
        {verified && <span className="px-2 py-1 rounded-full bg-syria-flag-green text-white font-semibold" title={locale === 'ar' ? 'منظمة موثّقة' : 'Verified organization'}>✓ {locale === 'ar' ? 'موثّقة' : 'Verified'}</span>}
      </div>
      <h3 className="text-lg font-bold leading-snug">
        <Link href={`/${locale}/opportunities/${opp.id}`} className="hover:text-syria-forest">
          {locale === 'ar' ? opp.titleAr : opp.titleEn}
        </Link>
      </h3>
      <p className="text-sm text-syria-ink-2 line-clamp-3">{locale === 'ar' ? opp.descriptionAr : opp.descriptionEn}</p>
      <div className="text-xs text-syria-ink-2 flex flex-wrap gap-x-4 gap-y-1 mt-auto">
        <span>{locale === 'ar' ? 'يبدأ' : 'Starts'}: {formatDate(locale, opp.startsAt)}</span>
        {typeof spotsLeft === 'number' && <span>{spotsLeft} {locale === 'ar' ? 'مقعد متاح' : 'spots left'}</span>}
        {orgName && <span className="font-medium">{orgName}</span>}
      </div>
      {opp.requiredSkills.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={locale === 'ar' ? 'المهارات' : 'Skills'}>
          {opp.requiredSkills.slice(0, 4).map((s) => <li key={s} className="text-xs px-2 py-0.5 rounded bg-syria-gold-cream border border-syria-border">{s}</li>)}
        </ul>
      )}
    </article>
  );
}
