'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function postJson(url: string, body?: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}
async function patchJson(url: string, body: unknown) {
  const res = await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export function ApplyButton({ opportunityId, labels }: { opportunityId: string; labels: { apply: string; applied: string } }) {
  const router = useRouter(); const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle'); const [msg, setMsg] = useState('');
  async function apply() {
    setState('busy');
    try { await postJson(`/api/opportunities/${opportunityId}/apply`, {}); setState('done'); router.refresh(); }
    catch (e) { setState('error'); setMsg(e instanceof Error ? e.message : 'Error'); }
  }
  if (state === 'done') return <p className="px-4 py-2 rounded-syria bg-syria-flag-green/15 text-syria-forest font-semibold" role="status">{labels.applied}</p>;
  return (
    <div>
      <button disabled={state === 'busy'} onClick={apply} className="px-5 py-2.5 rounded-syria bg-syria-forest text-white font-semibold hover:bg-syria-forest-dark disabled:opacity-60">{labels.apply}</button>
      {state === 'error' && <p className="mt-2 text-sm text-syria-umber" role="alert">{msg}</p>}
    </div>
  );
}

export function MessageComposer({ opportunityId, volunteerId, placeholder, sendLabel }: { opportunityId: string; volunteerId?: string; placeholder: string; sendLabel: string }) {
  const router = useRouter(); const [body, setBody] = useState(''); const [error, setError] = useState('');
  async function send(e: React.FormEvent) {
    e.preventDefault(); setError('');
    try { await postJson('/api/messages', { opportunityId, body, ...(volunteerId ? { volunteerId } : {}) }); setBody(''); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Error'); }
  }
  return (
    <form onSubmit={send} className="flex flex-col gap-2">
      <label className="sr-only" htmlFor={`msg-${opportunityId}`}>{placeholder}</label>
      <div className="flex gap-2">
        <input id={`msg-${opportunityId}`} value={body} onChange={(e) => setBody(e.target.value)} required maxLength={2000} placeholder={placeholder}
          className="flex-1 min-w-0 px-3 py-2 rounded-syria border border-syria-border bg-white" />
        <button className="px-4 py-2 rounded-syria bg-syria-forest text-white font-semibold hover:bg-syria-forest-dark">{sendLabel}</button>
      </div>
      {error && <p className="text-sm text-syria-umber" role="alert">{error}</p>}
    </form>
  );
}

export function ContactReveal({ opportunityId, label }: { opportunityId: string; label: string }) {
  const [result, setResult] = useState<string | null>(null); const [error, setError] = useState('');
  async function reveal() {
    try {
      const res = await fetch(`/api/opportunities/${opportunityId}/contact`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Error');
      const parts: string[] = [];
      if (data.channels?.whatsapp) parts.push(`WhatsApp: ${data.channels.whatsapp}`);
      if (data.channels?.telegram) parts.push(`Telegram: ${data.channels.telegram}`);
      if (data.channels?.email) parts.push(`Email: ${data.channels.email}`);
      setResult(parts.length ? parts.join(' · ') : '—');
    } catch (e) { setError(e instanceof Error ? e.message : 'Error'); }
  }
  return (
    <div>
      <button onClick={reveal} className="px-4 py-2 rounded-syria border border-syria-forest text-syria-forest font-semibold hover:bg-syria-gold-cream">{label}</button>
      {result && <p className="mt-2 text-sm break-all" dir="ltr">{result}</p>}
      {error && <p className="mt-2 text-sm text-syria-umber" role="alert">{error}</p>}
    </div>
  );
}

export function ReportButton({ targetType, targetId, label }: { targetType: string; targetId: string; label: string }) {
  const [done, setDone] = useState(false); const [error, setError] = useState('');
  async function report() {
    const reason = window.prompt('Reason / سبب الإبلاغ');
    if (!reason) return;
    try { await postJson('/api/reports', { targetType, targetId, reason }); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Error'); }
  }
  if (done) return <span className="text-sm text-syria-forest" role="status">✓</span>;
  return (
    <span>
      <button onClick={report} className="text-sm underline text-syria-umber hover:text-syria-umber-deep">{label}</button>
      {error && <span className="ms-2 text-sm text-syria-umber" role="alert">{error}</span>}
    </span>
  );
}

export function RedeemButton({ rewardId, label }: { rewardId: string; label: string }) {
  const router = useRouter(); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function redeem() {
    setBusy(true);
    try { await postJson(`/api/rewards/${rewardId}/redeem`, {}); setMsg('✓'); router.refresh(); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Error'); }
    finally { setBusy(false); }
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button disabled={busy} onClick={redeem} className="px-4 py-2 rounded-syria bg-syria-gold text-syria-forest-dark font-semibold hover:opacity-90 disabled:opacity-50">{label}</button>
      {msg && <span className="text-sm" role="status">{msg}</span>}
    </span>
  );
}

export function ApplicationStatusButtons({ applicationId, labels }: { applicationId: string; labels: { accept: string; waitlist: string; reject: string; withdraw?: string; isMine?: boolean } }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function set(status: string) {
    setBusy(true);
    try { await patchJson(`/api/applications/${applicationId}`, { status }); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setBusy(false); }
  }
  const cls = 'px-3 py-1.5 rounded-syria text-sm font-semibold disabled:opacity-50';
  return (
    <div className="flex flex-wrap gap-2 items-center">
      {!labels.isMine && <>
        <button disabled={busy} onClick={() => set('accepted')} className={`${cls} bg-syria-flag-green text-white`}>{labels.accept}</button>
        <button disabled={busy} onClick={() => set('waitlisted')} className={`${cls} bg-syria-gold text-syria-forest-dark`}>{labels.waitlist}</button>
        <button disabled={busy} onClick={() => set('rejected')} className={`${cls} bg-syria-umber text-white`}>{labels.reject}</button>
      </>}
      {labels.isMine && labels.withdraw && <button disabled={busy} onClick={() => set('withdrawn')} className={`${cls} border border-syria-umber text-syria-umber`}>{labels.withdraw}</button>}
      {error && <span className="text-sm text-syria-umber" role="alert">{error}</span>}
    </div>
  );
}

export function AttendanceForm({ applicationId, labels }: { applicationId: string; labels: { hours: string; complete: string; noShow: string; verify: string } }) {
  const router = useRouter(); const [hours, setHours] = useState('4'); const [outcome, setOutcome] = useState<'completed' | 'no_show'>('completed');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      const data = await postJson(`/api/applications/${applicationId}/attendance`, { verifiedHours: Number(hours), outcome });
      setMsg(`✓ +${data.pointsAwarded} pts`); router.refresh();
    } catch (err) { setMsg(err instanceof Error ? err.message : 'Error'); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2 items-end">
      <label className="text-xs font-medium">{labels.hours}
        <input type="number" step="0.5" min="0.5" max="12" required value={hours} onChange={(e) => setHours(e.target.value)} className="mt-1 block w-24 px-2 py-1.5 rounded-syria border border-syria-border bg-white" />
      </label>
      <label className="text-xs font-medium">
        <select value={outcome} onChange={(e) => setOutcome(e.target.value as 'completed' | 'no_show')} className="mt-1 block px-2 py-1.5 rounded-syria border border-syria-border bg-white">
          <option value="completed">{labels.complete}</option>
          <option value="no_show">{labels.noShow}</option>
        </select>
      </label>
      <button disabled={busy} className="px-3 py-1.5 rounded-syria bg-syria-forest text-white text-sm font-semibold disabled:opacity-50">{labels.verify}</button>
      {msg && <span className="text-sm" role="status">{msg}</span>}
    </form>
  );
}

export function ProfilePublicToggle({ isPublic, labels }: { isPublic: boolean; labels: { makePublic: string; makePrivate: string } }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try { await patchJson('/api/profile', { isPublic: !isPublic }); router.refresh(); }
    finally { setBusy(false); }
  }
  return <button disabled={busy} onClick={toggle} className="px-4 py-2 rounded-syria border border-syria-forest text-syria-forest font-semibold hover:bg-syria-gold-cream disabled:opacity-50">{isPublic ? labels.makePrivate : labels.makePublic}</button>;
}

export function PrintButton({ label }: { label: string }) {
  return <button onClick={() => window.print()} className="no-print px-4 py-2 rounded-syria bg-syria-forest text-white font-semibold hover:bg-syria-forest-dark">{label}</button>;
}

export function AdminOrgButtons({ orgId, labels }: { orgId: string; labels: { approve: string; suspend: string } }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function set(verificationStatus: string) {
    setBusy(true);
    try { await patchJson(`/api/admin/organizations/${orgId}`, { verificationStatus }); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Error'); }
    finally { setBusy(false); }
  }
  return (
    <span className="inline-flex gap-2 items-center">
      <button disabled={busy} onClick={() => set('approved')} className="px-3 py-1.5 rounded-syria bg-syria-flag-green text-white text-sm font-semibold">{labels.approve}</button>
      <button disabled={busy} onClick={() => set('suspended')} className="px-3 py-1.5 rounded-syria bg-syria-umber text-white text-sm font-semibold">{labels.suspend}</button>
      {error && <span className="text-sm text-syria-umber" role="alert">{error}</span>}
    </span>
  );
}

export function ReportResolveButtons({ reportId, labels }: { reportId: string; labels: { resolve: string; dismiss: string } }) {
  const router = useRouter();
  async function set(status: string) { await patchJson(`/api/admin/reports/${reportId}`, { status }); router.refresh(); }
  return (
    <span className="inline-flex gap-2">
      <button onClick={() => set('reviewed')} className="px-3 py-1.5 rounded-syria bg-syria-forest text-white text-sm font-semibold">{labels.resolve}</button>
      <button onClick={() => set('dismissed')} className="px-3 py-1.5 rounded-syria border border-syria-border text-sm">{labels.dismiss}</button>
    </span>
  );
}
