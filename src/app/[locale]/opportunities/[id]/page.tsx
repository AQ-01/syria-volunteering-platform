import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getActorFromRequest } from '@/lib/api';
import { CATEGORY_LABELS, GOVERNORATE_LABELS } from '@/lib/constants';
import { getOpportunity, isOrgMember, listApplicationsForOpportunity, listMessages, ServiceError } from '@/lib/services';
import { store } from '@/lib/store';
import { ApplyButton, ApplicationStatusButtons, AttendanceForm, ContactReveal, MessageComposer, ReportButton } from '@/components/Interactive';
import { formatDate } from '@/components/OpportunityCard';

export default async function OpportunityDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('opportunities');
  const tDash = await getTranslations('dashboard');
  const tOrg = await getTranslations('org');
  const ar = locale === 'ar';
  const actor = await getActorFromRequest();

  let opp;
  try { opp = getOpportunity(id, actor); } catch (e) { if (e instanceof ServiceError && e.status === 404) notFound(); throw e; }
  const org = store.data.organizations.find((o) => o.id === opp.orgId);
  const acceptedCount = store.data.applications.filter((a) => a.opportunityId === opp.id && a.status === 'accepted').length;
  const myApplication = actor ? store.data.applications.find((a) => a.opportunityId === opp.id && a.volunteerId === actor.id) : undefined;
  const isOrgViewer = actor ? (actor.role === 'platform_admin' || isOrgMember(actor.id, opp.orgId)) : false;
  const applicants = isOrgViewer ? listApplicationsForOpportunity(actor!, opp.id) : [];
  const thread = actor && !isOrgViewer ? listMessages(actor, opp.id) : [];
  const govLabel = GOVERNORATE_LABELS[opp.governorate as keyof typeof GOVERNORATE_LABELS]?.[ar ? 'ar' : 'en'] ?? opp.governorate;
  const catLabel = CATEGORY_LABELS[opp.category as keyof typeof CATEGORY_LABELS]?.[ar ? 'ar' : 'en'] ?? opp.category;

  return (
    <article className="flex flex-col gap-6 max-w-3xl">
      <nav className="text-sm"><Link href={`/${locale}/opportunities`} className="text-syria-forest font-semibold underline">← {t('title')}</Link></nav>
      <header>
        <div className="flex flex-wrap gap-2 text-xs mb-3">
          <span className="px-2 py-1 rounded-full bg-syria-forest text-white font-semibold">{catLabel}</span>
          <span className="px-2 py-1 rounded-full bg-syria-gold-cream border border-syria-border">{govLabel}</span>
          {opp.isRemote && <span className="px-2 py-1 rounded-full bg-syria-forest-light/20 border border-syria-forest-light/40">{t('remote')}</span>}
          {org?.verificationStatus === 'approved' && <span className="px-2 py-1 rounded-full bg-syria-flag-green text-white font-semibold">✓ {t('verifiedOrg')}</span>}
          <span className="px-2 py-1 rounded-full border border-syria-border bg-white">{opp.status}</span>
        </div>
        <h1 className="text-3xl font-bold leading-snug">{ar ? opp.titleAr : opp.titleEn}</h1>
        <p className="text-sm text-syria-ink-2 mt-2">
          {t('organization')}: <span className="font-medium text-syria-ink">{org ? (ar ? org.nameAr : org.nameEn) : '—'}</span>
          {opp.locationDetail && <> · {opp.locationDetail}</>}
        </p>
      </header>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div className="bg-syria-card border border-syria-border rounded-syria p-3"><dt className="text-syria-ink-2 text-xs">{t('starts')}</dt><dd className="font-semibold mt-1">{formatDate(locale, opp.startsAt)}</dd></div>
        <div className="bg-syria-card border border-syria-border rounded-syria p-3"><dt className="text-syria-ink-2 text-xs">{t('ends')}</dt><dd className="font-semibold mt-1">{formatDate(locale, opp.endsAt)}</dd></div>
        <div className="bg-syria-card border border-syria-border rounded-syria p-3"><dt className="text-syria-ink-2 text-xs">{t('capacity')}</dt><dd className="font-semibold mt-1">{opp.capacity}</dd></div>
        <div className="bg-syria-card border border-syria-border rounded-syria p-3"><dt className="text-syria-ink-2 text-xs">{t('spotsLeft')}</dt><dd className="font-semibold mt-1">{Math.max(0, opp.capacity - acceptedCount)}</dd></div>
      </dl>

      <section className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-6">
        <h2 className="text-xl font-bold mb-3">{t('about')}</h2>
        <p className="leading-relaxed whitespace-pre-wrap">{ar ? opp.descriptionAr : opp.descriptionEn}</p>
        {opp.requiredSkills.length > 0 && <>
          <h3 className="font-bold mt-5 mb-2">{t('requiredSkills')}</h3>
          <ul className="flex flex-wrap gap-2">{opp.requiredSkills.map((s) => <li key={s} className="px-2 py-1 rounded bg-syria-gold-cream border border-syria-border text-sm">{s}</li>)}</ul>
        </>}
      </section>

      <section className="flex flex-col gap-4 bg-syria-card border border-syria-border rounded-syria-lg p-6">
        {actor?.role === 'volunteer' && opp.status === 'open' && !myApplication && (
          <ApplyButton opportunityId={opp.id} labels={{ apply: t('apply'), applied: t('applied') }} />
        )}
        {myApplication && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-syria-forest" role="status">{tDash(`status_${myApplication.status}` as 'status_pending')} ({myApplication.status})</p>
            {myApplication.status !== 'withdrawn' && <ApplicationStatusButtons applicationId={myApplication.id} labels={{ accept: '', waitlist: '', reject: '', withdraw: tDash('withdraw'), isMine: true }} />}
          </div>
        )}
        {!actor && <Link href={`/${locale}/login`} className="px-5 py-2.5 rounded-syria bg-syria-forest text-white font-semibold w-fit">{t('loginToApply')}</Link>}
        {actor && <ContactReveal opportunityId={opp.id} label={t('contactReveal')} />}
        <div><ReportButton targetType="opportunity" targetId={opp.id} label={t('report')} /></div>
      </section>

      {actor && !isOrgViewer && (
        <section className="bg-syria-card border border-syria-border rounded-syria-lg p-6 flex flex-col gap-4">
          <h2 className="text-xl font-bold">{t('messageOrg')}</h2>
          <ul className="flex flex-col gap-2">
            {thread.map((m) => (
              <li key={m.id} className={`max-w-[85%] px-3 py-2 rounded-syria-lg text-sm ${m.senderId === actor.id ? 'ms-auto bg-syria-forest text-white' : 'me-auto bg-syria-gold-cream border border-syria-border'}`} dir="auto">
                {m.body}
                <span className="block text-[11px] opacity-70 mt-1">{formatDate(locale, m.createdAt)}</span>
              </li>
            ))}
          </ul>
          <MessageComposer opportunityId={opp.id} placeholder={tDash('messagePlaceholder')} sendLabel={tDash('send')} />
        </section>
      )}

      {isOrgViewer && (
        <section className="bg-syria-card border border-syria-border rounded-syria-lg p-6 flex flex-col gap-5">
          <h2 className="text-xl font-bold">{tOrg('applicants')} ({applicants.length})</h2>
          {applicants.length === 0 && <p className="text-syria-ink-2">{tDash('noApplications')}</p>}
          {applicants.map((app) => {
            const volunteer = store.data.users.find((u) => u.id === app.volunteerId);
            const profile = store.data.volunteerProfiles.find((p) => p.userId === app.volunteerId);
            const verified = store.data.attendanceLogs.find((l) => l.applicationId === app.id);
            const appThread = store.data.messages.filter((m) => m.opportunityId === opp.id && m.volunteerId === app.volunteerId);
            return (
              <div key={app.id} className="border border-syria-border rounded-syria p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <p className="font-semibold">{profile?.fullName ?? volunteer?.email} <span className="text-xs font-normal text-syria-ink-2">({app.status})</span></p>
                  <ApplicationStatusButtons applicationId={app.id} labels={{ accept: tOrg('accept'), waitlist: tOrg('waitlist'), reject: tOrg('reject') }} />
                </div>
                {app.note && <p className="text-sm text-syria-ink-2">{app.note}</p>}
                {app.status === 'accepted' && !verified && <AttendanceForm applicationId={app.id} labels={{ hours: tOrg('hours'), complete: tOrg('complete'), noShow: tOrg('noShow'), verify: tOrg('verifyAttendance') }} />}
                {verified && <p className="text-sm text-syria-forest font-medium" role="status">✓ {verified.status} · {verified.verifiedHours}h · +{verified.pointsAwarded} {tDash('points')}</p>}
                <ul className="flex flex-col gap-1">
                  {appThread.map((m) => <li key={m.id} className="text-sm bg-syria-gold-cream/60 border border-syria-border rounded-syria px-3 py-2" dir="auto">{m.body}</li>)}
                </ul>
                <MessageComposer opportunityId={opp.id} volunteerId={app.volunteerId} placeholder={tDash('messagePlaceholder')} sendLabel={tDash('send')} />
              </div>
            );
          })}
        </section>
      )}
    </article>
  );
}
