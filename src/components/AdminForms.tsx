'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CATEGORIES, CATEGORY_LABELS, COMMITMENTS, GOVERNORATES, GOVERNORATE_LABELS } from '@/lib/constants';

export function CreateOpportunityForm({ locale }: { locale: string }) {
  const router = useRouter();
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  const inputCls = 'mt-1 block w-full px-3 py-2 rounded-syria border border-syria-border bg-white';
  const ar = locale === 'ar';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('');
    const fd = new FormData(e.currentTarget);
    const toIso = (v: FormDataEntryValue | null) => { const d = new Date(String(v)); return d.toISOString(); };
    const body = {
      titleAr: fd.get('titleAr'), titleEn: fd.get('titleEn'),
      descriptionAr: fd.get('descriptionAr'), descriptionEn: fd.get('descriptionEn'),
      locationDetail: fd.get('locationDetail') || undefined,
      governorate: fd.get('governorate'), isRemote: fd.get('isRemote') === 'on',
      category: fd.get('category'), commitment: fd.get('commitment'),
      requiredSkills: String(fd.get('requiredSkills') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      capacity: Number(fd.get('capacity')), startsAt: toIso(fd.get('startsAt')), endsAt: toIso(fd.get('endsAt')),
      contactRevealPolicy: fd.get('contactRevealPolicy') === 'accepted' ? 'accepted' : 'authenticated',
      status: fd.get('status') === 'draft' ? 'draft' : 'open',
    };
    try {
      const res = await fetch('/api/opportunities', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Request failed');
      setDone(true); (e.target as HTMLFormElement).reset(); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Error'); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="bg-syria-card border border-syria-border rounded-syria-lg shadow-syria p-5 grid sm:grid-cols-2 gap-4">
      <label className="text-sm font-medium">{ar ? 'العنوان (عربية)' : 'Title (Arabic)'}<input name="titleAr" required className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'العنوان (إنجليزية)' : 'Title (English)'}<input name="titleEn" required dir="ltr" className={inputCls} /></label>
      <label className="text-sm font-medium sm:col-span-2">{ar ? 'الوصف (عربية)' : 'Description (Arabic)'}<textarea name="descriptionAr" required rows={3} className={inputCls} /></label>
      <label className="text-sm font-medium sm:col-span-2">{ar ? 'الوصف (إنجليزية)' : 'Description (English)'}<textarea name="descriptionEn" required rows={3} dir="ltr" className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'المحافظة' : 'Governorate'}
        <select name="governorate" required defaultValue="damascus" className={inputCls}>
          {GOVERNORATES.map((g) => <option key={g} value={g}>{GOVERNORATE_LABELS[g][ar ? 'ar' : 'en']}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">{ar ? 'التصنيف' : 'Category'}
        <select name="category" required defaultValue="relief" className={inputCls}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c][ar ? 'ar' : 'en']}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">{ar ? 'الالتزام' : 'Commitment'}
        <select name="commitment" defaultValue="one_time" className={inputCls}>
          {COMMITMENTS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">{ar ? 'السعة' : 'Capacity'}<input name="capacity" type="number" min={1} required defaultValue={10} className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'الموقع التفصيلي' : 'Location detail'}<input name="locationDetail" className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'المهارات المطلوبة (بفاصلة)' : 'Required skills (comma-separated)'}<input name="requiredSkills" className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'يبدأ' : 'Starts'}<input name="startsAt" type="datetime-local" required className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'ينتهي' : 'Ends'}<input name="endsAt" type="datetime-local" required className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'سياسة إظهار التواصل' : 'Contact reveal policy'}
        <select name="contactRevealPolicy" className={inputCls}>
          <option value="authenticated">{ar ? 'للمستخدمين المسجلين' : 'Authenticated users'}</option>
          <option value="accepted">{ar ? 'للمقبولين فقط' : 'Accepted applicants only'}</option>
        </select>
      </label>
      <label className="text-sm font-medium">{ar ? 'الحالة' : 'Status'}
        <select name="status" className={inputCls}>
          <option value="open">{ar ? 'نشر علني' : 'Publish'}</option>
          <option value="draft">{ar ? 'مسودة' : 'Draft'}</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm"><input name="isRemote" type="checkbox" /> {ar ? 'عن بُعد' : 'Remote'}</label>
      {error && <p className="sm:col-span-2 text-sm text-syria-umber bg-syria-umber/10 rounded-syria px-3 py-2" role="alert">{error}</p>}
      {done && <p className="sm:col-span-2 text-sm text-syria-forest" role="status">✓ {ar ? 'تم النشر' : 'Published'}</p>}
      <button disabled={busy} className="sm:col-span-2 px-5 py-2.5 rounded-syria bg-syria-forest text-white font-semibold hover:bg-syria-forest-dark disabled:opacity-60">{ar ? 'نشر الفرصة' : 'Publish opportunity'}</button>
    </form>
  );
}

export function CreateRewardForm({ locale }: { locale: string }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const inputCls = 'mt-1 block w-full px-3 py-2 rounded-syria border border-syria-border bg-white';
  const ar = locale === 'ar';
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    const fd = new FormData(e.currentTarget);
    const body = { titleAr: fd.get('titleAr'), titleEn: fd.get('titleEn'), costPoints: Number(fd.get('costPoints')), stock: Number(fd.get('stock')), isActive: true };
    const res = await fetch('/api/rewards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? 'Error'); return; }
    (e.target as HTMLFormElement).reset(); router.refresh();
  }
  return (
    <form onSubmit={submit} className="bg-syria-card border border-syria-border rounded-syria-lg p-5 grid sm:grid-cols-2 gap-4">
      <label className="text-sm font-medium">{ar ? 'العنوان (عربية)' : 'Title (Arabic)'}<input name="titleAr" required className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'العنوان (إنجليزية)' : 'Title (English)'}<input name="titleEn" required dir="ltr" className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'التكلفة (نقاط)' : 'Cost (points)'}<input name="costPoints" type="number" min={1} required className={inputCls} /></label>
      <label className="text-sm font-medium">{ar ? 'المخزون' : 'Stock'}<input name="stock" type="number" min={0} required className={inputCls} /></label>
      {error && <p className="sm:col-span-2 text-sm text-syria-umber" role="alert">{error}</p>}
      <button className="sm:col-span-2 px-5 py-2.5 rounded-syria bg-syria-forest text-white font-semibold">{ar ? 'إضافة مكافأة' : 'Add reward'}</button>
    </form>
  );
}
