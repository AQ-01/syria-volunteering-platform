'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GOVERNORATES, GOVERNORATE_LABELS } from '@/lib/constants';

interface Labels {
  email: string; password: string; fullName: string; governorate: string; accountType: string;
  volunteer: string; organization: string; orgNameAr: string; orgNameEn: string; skills: string; bio: string;
  submit: string; orgNote: string; loginTitle: string; registerTitle: string;
}

export default function AuthForm({ mode, locale, labels }: { mode: 'login' | 'register'; locale: string; labels: Labels }) {
  const router = useRouter();
  const [accountType, setAccountType] = useState<'volunteer' | 'organization'>('volunteer');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';
  const inputCls = 'mt-1 block w-full px-3 py-2.5 rounded-syria border border-syria-border bg-white';
  const labelCls = 'block text-sm font-medium';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('');
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      email: fd.get('email'), password: fd.get('password'),
    };
    if (!isLogin) {
      body.fullName = fd.get('fullName'); body.governorate = fd.get('governorate'); body.accountType = accountType;
      body.bio = fd.get('bio') || undefined;
      const skills = String(fd.get('skills') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
      if (skills.length) body.skills = skills;
      if (accountType === 'organization') { body.orgNameAr = fd.get('orgNameAr'); body.orgNameEn = fd.get('orgNameEn'); }
    }
    try {
      const res = await fetch(isLogin ? '/api/auth/login' : '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Request failed');
      router.push(`/${locale}/dashboard`); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error'); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-6 flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{isLogin ? labels.loginTitle : labels.registerTitle}</h1>
      <label className={labelCls}>{labels.email}
        <input name="email" type="email" required autoComplete="email" className={inputCls} dir="ltr" />
      </label>
      <label className={labelCls}>{labels.password}
        <input name="password" type="password" required minLength={isLogin ? 1 : 8} autoComplete={isLogin ? 'current-password' : 'new-password'} className={inputCls} dir="ltr" />
      </label>
      {!isLogin && <>
        <label className={labelCls}>{labels.fullName}
          <input name="fullName" required className={inputCls} autoComplete="name" />
        </label>
        <label className={labelCls}>{labels.governorate}
          <select name="governorate" required defaultValue="damascus" className={inputCls}>
            {GOVERNORATES.map((g) => <option key={g} value={g}>{GOVERNORATE_LABELS[g][locale === 'ar' ? 'ar' : 'en']}</option>)}
          </select>
        </label>
        <label className={labelCls}>{labels.skills}
          <input name="skills" className={inputCls} placeholder={locale === 'ar' ? 'إسعافات أولية, تدريس' : 'first aid, teaching'} />
        </label>
        <label className={labelCls}>{labels.bio}
          <textarea name="bio" rows={3} maxLength={600} className={inputCls} />
        </label>
        <fieldset className="border border-syria-border rounded-syria p-3">
          <legend className="text-sm font-medium px-1">{labels.accountType}</legend>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="accountType" checked={accountType === 'volunteer'} onChange={() => setAccountType('volunteer')} /> {labels.volunteer}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="accountType" checked={accountType === 'organization'} onChange={() => setAccountType('organization')} /> {labels.organization}
            </label>
          </div>
          {accountType === 'organization' && <>
            <p className="text-xs text-syria-ink-2 mt-2">{labels.orgNote}</p>
            <label className={`${labelCls} mt-3`}>{labels.orgNameAr}<input name="orgNameAr" required className={inputCls} /></label>
            <label className={`${labelCls} mt-3`}>{labels.orgNameEn}<input name="orgNameEn" required className={inputCls} dir="ltr" /></label>
          </>}
        </fieldset>
      </>}
      {error && <p className="text-sm text-syria-umber bg-syria-umber/10 rounded-syria px-3 py-2" role="alert">{error}</p>}
      <button disabled={busy} className="px-5 py-2.5 rounded-syria bg-syria-forest text-white font-semibold hover:bg-syria-forest-dark disabled:opacity-60">{labels.submit}</button>
    </form>
  );
}
