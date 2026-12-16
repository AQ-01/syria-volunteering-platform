import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getActorFromRequest } from '@/lib/api';
import { GOVERNORATE_LABELS } from '@/lib/constants';
import {
  applicationsForVolunteer, getOwnPassport, getPointsBalance, listAuditLogs, listMessages,
  listOrganizations, listReports, listRewards, orgOpportunities, orgsForUser, pendingApplicationsForOrg,
} from '@/lib/services';
import { store } from '@/lib/store';
import { AdminOrgButtons, ApplicationStatusButtons, AttendanceForm, ProfilePublicToggle, ReportResolveButtons } from '@/components/Interactive';
import { CreateOpportunityForm, CreateRewardForm } from '@/components/AdminForms';
import { formatDate } from '@/components/OpportunityCard';

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ar = locale === 'ar';
  const actor = await getActorFromRequest();
  if (!actor) redirect(`/${locale}/login`);

  const tDash = await getTranslations('dashboard');
  const tOrg = await getTranslations('org');
  const tAdmin = await getTranslations('admin');
  const tPassport = await getTranslations('passport');

  const balance = getPointsBalance(actor.id);
  const passport = getOwnPassport(actor);
  const myApps = actor.role === 'volunteer' ? applicationsForVolunteer(actor) : [];
  const messages = (actor.role === 'volunteer' || actor.role === 'org_admin') ? listMessages(actor) : [];
  const orgIds = orgsForUser(actor.id);
  const myOrgs = store.data.organizations.filter((o) => orgIds.includes(o.id));
  const orgApproved = myOrgs.some((o) => o.verificationStatus === 'approved');
  const orgApps = (actor.role === 'org_admin' || actor.role === 'platform_admin') ? pendingApplicationsForOrg(actor) : [];

  const sectionCls = 'bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-6 flex flex-col gap-4';

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-3xl font-bold">{tDash('title')}</h1>
        <p className="text-syria-ink-2 mt-1">{actor.email} · <span className="font-medium">{actor.role}</span></p>
      </header>

      {/* Volunteer passport & points */}
      {passport.profile && (
        <section className={sectionCls} aria-labelledby="passport-h">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="passport-h" className="text-xl font-bold">{tDash('passport')}</h2>
            <div className="flex flex-wrap gap-2">
              {passport.profile.isPublic && (
                <Link href={`/${locale}/passport/${passport.profile.passportSlug}`} className="px-4 py-2 rounded-syria bg-syria-forest text-white font-semibold hover:bg-syria-forest-dark">{tDash('publicPassport')}</Link>
              )}
              <ProfilePublicToggle isPublic={passport.profile.isPublic} labels={{ makePublic: tDash('makePublic'), makePrivate: tDash('makePrivate') }} />
            </div>
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4"><dd className="text-2xl font-bold text-syria-forest">{passport.profile.totalVerifiedHours}</dd><dt className="text-xs text-syria-ink-2 mt-1">{tDash('patternHours')}</dt></div>
            <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4"><dd className="text-2xl font-bold text-syria-forest">{balance.toLocaleString(ar ? 'ar-SY' : 'en')}</dd><dt className="text-xs text-syria-ink-2 mt-1">{tDash('points')}</dt></div>
            <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4"><dd className="text-2xl font-bold text-syria-forest">{store.data.attendanceLogs.filter((l) => passport.attendances.some((a) => a.id === l.id) && l.status === 'completed').length}</dd><dt className="text-xs text-syria-ink-2 mt-1">{tDash('completed')}</dt></div>
            <div className="bg-syria-gold-cream/70 border border-syria-border rounded-syria p-4"><dd className="text-sm font-bold text-syria-forest break-all" dir="ltr">/verify/{passport.profile.passportSlug}</dd><dt className="text-xs text-syria-ink-2 mt-1">{tDash('verifyTitle')}</dt></div>
          </dl>
          <p className="text-xs text-syria-ink-2">{tDash('verifyExplainer')}</p>
          {passport.ledger.length > 0 && (
            <ul className="text-sm flex flex-col gap-1" aria-label={tDash('points')}>
              {passport.ledger.slice(0, 10).map((e) => (
                <li key={e.id} className="flex justify-between border-b border-syria-border/60 pb-1">
                  <span>{e.reason} · {formatDate(locale, e.createdAt)}</span>
                  <span className={e.delta >= 0 ? 'text-syria-forest font-semibold' : 'text-syria-umber font-semibold'} dir="ltr">{e.delta > 0 ? `+${e.delta}` : e.delta}</span>
                </li>
              ))}
            </ul>
          )}
          {passport.redemptions.length > 0 && (
            <p className="text-sm">{ar ? 'عمليات استبدال' : 'Redemptions'}: {passport.redemptions.map((r) => r.status).join(', ')}</p>
          )}
        </section>
      )}

      {/* Volunteer applications */}
      {actor.role === 'volunteer' && (
        <section className={sectionCls} aria-labelledby="apps-h">
          <h2 id="apps-h" className="text-xl font-bold">{tDash('myApplications')}</h2>
          {myApps.length === 0 && <p className="text-syria-ink-2">{tDash('noApplications')}</p>}
          <ul className="flex flex-col gap-3">
            {myApps.map((a) => {
              const opp = store.data.opportunities.find((o) => o.id === a.opportunityId);
              return (
                <li key={a.id} className="border border-syria-border rounded-syria p-4 flex flex-wrap items-center gap-3 justify-between">
                  <div>
                    <Link href={`/${locale}/opportunities/${a.opportunityId}`} className="font-semibold text-syria-forest underline">
                      {opp ? (ar ? opp.titleAr : opp.titleEn) : a.opportunityId}
                    </Link>
                    <p className="text-xs text-syria-ink-2 mt-1">{tDash(`status_${a.status}` as 'status_pending')} ({a.status}) · {formatDate(locale, a.createdAt)}</p>
                  </div>
                  {a.status !== 'withdrawn' && a.status !== 'rejected' && (
                    <ApplicationStatusButtons applicationId={a.id} labels={{ accept: '', waitlist: '', reject: '', withdraw: tDash('withdraw'), isMine: true }} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Organization portal */}
      {(actor.role === 'org_admin' || actor.role === 'platform_admin') && (
        <>
          <section className={sectionCls} aria-labelledby="org-h">
            <h2 id="org-h" className="text-xl font-bold">{tOrg('title')}</h2>
            {myOrgs.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center gap-2 justify-between border border-syria-border rounded-syria p-3">
                <p className="font-semibold">{ar ? o.nameAr : o.nameEn} <span className="text-xs font-normal text-syria-ink-2">· {o.verificationStatus} · {GOVERNORATE_LABELS[o.governorate as keyof typeof GOVERNORATE_LABELS]?.[ar ? 'ar' : 'en'] ?? o.governorate}</span></p>
                {actor.role === 'platform_admin' && <AdminOrgButtons orgId={o.id} labels={{ approve: tAdmin('approve'), suspend: tAdmin('suspend') }} />}
              </div>
            ))}
            {!orgApproved && actor.role === 'org_admin' && <p className="text-sm text-syria-warning bg-syria-gold-cream/70 border border-syria-border rounded-syria px-3 py-2" role="status">{tOrg('pendingApproval')}</p>}
          </section>

          {actor.role === 'org_admin' && (
            <section className={sectionCls} aria-labelledby="create-h">
              <h2 id="create-h" className="text-xl font-bold">{tOrg('createOpportunity')}</h2>
              <CreateOpportunityForm locale={locale} />
            </section>
          )}

          <section className={sectionCls} aria-labelledby="applicants-h">
            <h2 id="applicants-h" className="text-xl font-bold">{tOrg('applicants')}</h2>
            {orgApps.length === 0 && <p className="text-syria-ink-2">{tDash('noApplications')}</p>}
            <ul className="flex flex-col gap-3">
              {orgApps.map((a) => {
                const profile = store.data.volunteerProfiles.find((p) => p.userId === a.volunteerId);
                const verified = store.data.attendanceLogs.find((l) => l.applicationId === a.id);
                return (
                  <li key={a.id} className="border border-syria-border rounded-syria p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">
                        {profile?.fullName ?? a.volunteerId.slice(0, 8)}{' '}
                        <span className="text-xs font-normal text-syria-ink-2">— {a.opportunity ? (ar ? a.opportunity.titleAr : a.opportunity.titleEn) : ''} ({a.status})</span>
                      </p>
                      <ApplicationStatusButtons applicationId={a.id} labels={{ accept: tOrg('accept'), waitlist: tOrg('waitlist'), reject: tOrg('reject') }} />
                    </div>
                    {a.status === 'accepted' && !verified && (
                      <AttendanceForm applicationId={a.id} labels={{ hours: tOrg('hours'), complete: tOrg('complete'), noShow: tOrg('noShow'), verify: tOrg('verifyAttendance') }} />
                    )}
                    {verified && <p className="text-sm text-syria-forest font-medium" role="status">✓ {verified.status} · {verified.verifiedHours}h · +{verified.pointsAwarded} {tDash('points')}</p>}
                    <p className="text-xs"><Link className="underline text-syria-forest" href={`/${locale}/opportunities/${a.opportunityId}`}>{tDash('backToOpportunity')}</Link></p>
                  </li>
                );
              })}
            </ul>
          </section>

          {actor.role === 'org_admin' && (
            <section className={sectionCls} aria-labelledby="myopps-h">
              <h2 id="myopps-h" className="text-xl font-bold">{tOrg('myOpportunities')}</h2>
              <ul className="flex flex-col gap-2">
                {orgOpportunities(actor).map((o) => (
                  <li key={o.id} className="flex justify-between gap-3 border-b border-syria-border/60 pb-2">
                    <Link href={`/${locale}/opportunities/${o.id}`} className="font-medium text-syria-forest underline">{ar ? o.titleAr : o.titleEn}</Link>
                    <span className="text-xs text-syria-ink-2">{o.status} · {formatDate(locale, o.startsAt)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* Messages */}
      {messages.length > 0 && (
        <section className={sectionCls} aria-labelledby="msgs-h">
          <h2 id="msgs-h" className="text-xl font-bold">{tDash('messages')}</h2>
          <ul className="flex flex-col gap-2">
            {messages.slice(-30).map((m) => {
              const opp = store.data.opportunities.find((o) => o.id === m.opportunityId);
              return (
                <li key={m.id} className="border border-syria-border rounded-syria p-3">
                  <p className="text-xs text-syria-ink-2">
                    <Link className="underline text-syria-forest font-medium" href={`/${locale}/opportunities/${m.opportunityId}`}>{opp ? (ar ? opp.titleAr : opp.titleEn) : tDash('backToOpportunity')}</Link>
                    {' · '}{formatDate(locale, m.createdAt)}{m.senderId === actor.id ? ` · ${ar ? 'أنت' : 'You'}` : ''}
                  </p>
                  <p className="text-sm mt-1" dir="auto">{m.body}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Admin console */}
      {actor.role === 'platform_admin' && (
        <>
          <section className={sectionCls} aria-labelledby="admin-orgs-h">
            <h2 id="admin-orgs-h" className="text-xl font-bold">{tAdmin('organizations')}</h2>
            <ul className="flex flex-col gap-2">
              {listOrganizations(actor).map((o) => (
                <li key={o.id} className="flex flex-wrap justify-between gap-2 items-center border border-syria-border rounded-syria p-3">
                  <span className="font-medium">{ar ? o.nameAr : o.nameEn} <span className="text-xs text-syria-ink-2">({o.verificationStatus})</span></span>
                  <AdminOrgButtons orgId={o.id} labels={{ approve: tAdmin('approve'), suspend: tAdmin('suspend') }} />
                </li>
              ))}
            </ul>
          </section>

          <section className={sectionCls} aria-labelledby="admin-reports-h">
            <h2 id="admin-reports-h" className="text-xl font-bold">{tAdmin('reports')}</h2>
            {listReports(actor).length === 0 && <p className="text-syria-ink-2">{ar ? 'لا بلاغات.' : 'No reports.'}</p>}
            <ul className="flex flex-col gap-2">
              {listReports(actor).map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 items-center border border-syria-border rounded-syria p-3">
                  <span className="text-sm"><span className="font-semibold">{r.targetType}</span> · {r.reason} <span className="text-xs text-syria-ink-2">({r.status})</span></span>
                  <ReportResolveButtons reportId={r.id} labels={{ resolve: tAdmin('resolve'), dismiss: tAdmin('dismiss') }} />
                </li>
              ))}
            </ul>
          </section>

          <section className={sectionCls} aria-labelledby="admin-rewards-h">
            <h2 id="admin-rewards-h" className="text-xl font-bold">{tAdmin('rewards')}</h2>
            <CreateRewardForm locale={locale} />
            <ul className="text-sm flex flex-col gap-1">
              {listRewards(true).map((r) => <li key={r.id} className="flex justify-between border-b border-syria-border/60 pb-1"><span>{ar ? r.titleAr : r.titleEn}</span><span dir="ltr">{r.costPoints} pts · stock {r.stock}{r.isActive ? '' : ' · inactive'}</span></li>)}
            </ul>
          </section>

          <section className={sectionCls} aria-labelledby="admin-audit-h">
            <h2 id="admin-audit-h" className="text-xl font-bold">{tAdmin('auditLogs')}</h2>
            <ul className="text-xs flex flex-col gap-1 max-h-72 overflow-auto" dir="ltr">
              {listAuditLogs(actor).map((l) => (
                <li key={l.id} className="border-b border-syria-border/60 pb-1"><span className="font-mono">{l.createdAt.slice(0, 19).replace('T', ' ')}</span> · {l.action} · {l.targetTable} <span className="text-syria-ink-2">ip:{l.ipHash ?? '—'}</span></li>
              ))}
            </ul>
          </section>
        </>
      )}

      <p className="text-xs text-syria-ink-2">{tPassport('publicNote')}</p>
    </div>
  );
}
