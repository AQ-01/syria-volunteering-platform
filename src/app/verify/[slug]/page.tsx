import { notFound } from 'next/navigation';
import { GOVERNORATE_LABELS } from '@/lib/constants';
import { getPublicPassport } from '@/lib/services';

export const dynamic = 'force-dynamic';

/**
 * Public verification endpoint (spec §4.3): /verify/[passport_slug]
 * Returns only owner-approved, non-sensitive fields — no email, phone, or account data.
 */
export default async function VerifyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const passport = getPublicPassport(slug);
  if (!passport) notFound();
  const govAr = GOVERNORATE_LABELS[passport.governorate as keyof typeof GOVERNORATE_LABELS]?.ar ?? passport.governorate;
  const govEn = GOVERNORATE_LABELS[passport.governorate as keyof typeof GOVERNORATE_LABELS]?.en ?? passport.governorate;

  return (
    <main dir="rtl" lang="ar" className="min-h-screen bg-syria-canvas px-gutter py-10">
      <article className="max-w-2xl mx-auto bg-syria-card border-2 border-syria-forest rounded-syria-lg shadow-syria-lg p-6 sm:p-8">
        <p className="text-syria-flag-green font-bold flex items-center gap-2">
          <span aria-hidden className="inline-flex w-7 h-7 rounded-full bg-syria-flag-green text-white items-center justify-center">✓</span>
          <span>جواز موثّق — Verified passport</span>
        </p>
        <h1 className="text-3xl font-bold mt-4">{passport.fullName}</h1>
        <p className="text-syria-ink-2 mt-1">{govAr} · <span dir="ltr">{govEn}</span></p>
        {passport.bio && <p className="mt-4 leading-relaxed">{passport.bio}</p>}

        <dl className="grid grid-cols-2 gap-3 mt-6">
          <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4 text-center">
            <dd className="text-3xl font-bold text-syria-forest">{passport.totalVerifiedHours}</dd>
            <dt className="text-xs text-syria-ink-2 mt-1">ساعة موثّقة · Verified hours</dt>
          </div>
          <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4 text-center">
            <dd className="text-3xl font-bold text-syria-forest">{passport.completedOpportunities}</dd>
            <dt className="text-xs text-syria-ink-2 mt-1">فرصة مكتملة · Completed opportunities</dt>
          </div>
        </dl>

        {passport.skills.length > 0 && (
          <section className="mt-6">
            <h2 className="font-bold mb-2">المهارات · Skills</h2>
            <ul className="flex flex-wrap gap-2">{passport.skills.map((s) => <li key={s} className="px-2 py-1 rounded bg-syria-gold-cream border border-syria-border text-sm">{s}</li>)}</ul>
          </section>
        )}
        {passport.endorsements.length > 0 && (
          <section className="mt-6">
            <h2 className="font-bold mb-2">جهات اعتمدت المشاركة · Endorsements</h2>
            <ul className="list-disc ps-5 text-sm flex flex-col gap-1">{passport.endorsements.map((e) => <li key={e}>{e}</li>)}</ul>
          </section>
        )}
        <p className="text-xs text-syria-ink-2 mt-8 border-t border-syria-border pt-4">
          هذه الصفحة تعرض فقط المعلومات التي وافق صاحب الجواز على نشرها. · This page shows only information the passport owner approved for publication.
        </p>
      </article>
    </main>
  );
}
