import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import QRCode from 'qrcode';
import { GOVERNORATE_LABELS } from '@/lib/constants';
import { getPublicPassport } from '@/lib/services';
import { PrintButton } from '@/components/Interactive';

export default async function PassportPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('passport');
  const ar = locale === 'ar';
  const passport = getPublicPassport(slug);
  if (!passport) notFound();

  const verifyUrl = `/verify/${passport.passportSlug}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 220, margin: 1 }).catch(() => '');
  const gov = GOVERNORATE_LABELS[passport.governorate as keyof typeof GOVERNORATE_LABELS]?.[ar ? 'ar' : 'en'] ?? passport.governorate;

  return (
    <article className="max-w-2xl mx-auto bg-syria-card border-2 border-syria-forest rounded-syria-lg shadow-syria-lg p-6 sm:p-8 flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wide text-syria-wheat-muted uppercase">{t('title')}</p>
          <h1 className="text-3xl font-bold mt-1">{passport.fullName}</h1>
          <p className="text-syria-ink-2 mt-1">{gov}</p>
        </div>
        {qrDataUrl && (
          <figure className="text-center">
            {/* QR code generated server-side from the public verification URL */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt={ar ? 'رمز QR للتحقق من الجواز' : 'QR code to verify this passport'} width={132} height={132} className="border border-syria-border rounded-syria" />
            <figcaption className="text-[11px] text-syria-ink-2 mt-1" dir="ltr">/verify/{passport.passportSlug}</figcaption>
          </figure>
        )}
      </header>

      {passport.bio && <p className="leading-relaxed">{passport.bio}</p>}

      <dl className="grid grid-cols-2 gap-3">
        <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4 text-center">
          <dd className="text-3xl font-bold text-syria-forest">{passport.totalVerifiedHours}</dd>
          <dt className="text-xs text-syria-ink-2 mt-1">{t('verifiedHours')}</dt>
        </div>
        <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4 text-center">
          <dd className="text-3xl font-bold text-syria-forest">{passport.completedOpportunities}</dd>
          <dt className="text-xs text-syria-ink-2 mt-1">{t('completedOpportunities')}</dt>
        </div>
      </dl>

      {passport.skills.length > 0 && (
        <section>
          <h2 className="font-bold mb-2">{t('skills')}</h2>
          <ul className="flex flex-wrap gap-2">{passport.skills.map((s) => <li key={s} className="px-2 py-1 rounded bg-syria-gold-cream border border-syria-border text-sm">{s}</li>)}</ul>
        </section>
      )}
      {passport.endorsements.length > 0 && (
        <section>
          <h2 className="font-bold mb-2">{t('endorsements')}</h2>
          <ul className="list-disc ps-5 text-sm flex flex-col gap-1">{passport.endorsements.map((e) => <li key={e}>{e}</li>)}</ul>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-syria-border pt-4">
        <p className="text-xs text-syria-ink-2 max-w-md">{t('publicNote')}</p>
        <PrintButton label={ar ? 'طباعة الجواز' : 'Print passport'} />
      </div>
    </article>
  );
}
