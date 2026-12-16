/** The 14 Syrian governorates + remote/diaspora option. Keys are stable slugs stored in DB. */
export const GOVERNORATES = [
  'damascus', 'rif_dimashq', 'aleppo', 'idlib', 'homs', 'hama', 'latakia',
  'tartous', 'deir_ez_zor', 'al_hasakah', 'raqqa', 'daraa', 'as_suwayda', 'quneitra', 'remote',
] as const;
export type Governorate = (typeof GOVERNORATES)[number];

export const GOVERNORATE_LABELS: Record<Governorate, { ar: string; en: string }> = {
  damascus: { ar: 'دمشق', en: 'Damascus' },
  rif_dimashq: { ar: 'ريف دمشق', en: 'Rif Dimashq' },
  aleppo: { ar: 'حلب', en: 'Aleppo' },
  idlib: { ar: 'إدلب', en: 'Idlib' },
  homs: { ar: 'حمص', en: 'Homs' },
  hama: { ar: 'حماة', en: 'Hama' },
  latakia: { ar: 'اللاذقية', en: 'Latakia' },
  tartous: { ar: 'طرطوس', en: 'Tartous' },
  deir_ez_zor: { ar: 'دير الزور', en: 'Deir ez-Zor' },
  al_hasakah: { ar: 'الحسكة', en: 'Al-Hasakah' },
  raqqa: { ar: 'الرقة', en: 'Raqqa' },
  daraa: { ar: 'درعا', en: 'Daraa' },
  as_suwayda: { ar: 'السويداء', en: 'As-Suwayda' },
  quneitra: { ar: 'القنيطرة', en: 'Quneitra' },
  remote: { ar: 'عن بُعد / المغتربون', en: 'Remote / Diaspora' },
};

export const CATEGORIES = [
  'medical', 'education', 'relief', 'reconstruction', 'tech', 'environment', 'community', 'culture',
] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, { ar: string; en: string }> = {
  medical: { ar: 'طبي', en: 'Medical' },
  education: { ar: 'تعليمي', en: 'Education' },
  relief: { ar: 'إغاثي', en: 'Relief' },
  reconstruction: { ar: 'إعادة إعمار', en: 'Reconstruction' },
  tech: { ar: 'تقني', en: 'Tech' },
  environment: { ar: 'بيئي', en: 'Environment' },
  community: { ar: 'مجتمعي', en: 'Community' },
  culture: { ar: 'ثقافي', en: 'Culture' },
};

export const COMMITMENTS = ['one_time', 'recurring', 'remote'] as const;
export type Commitment = (typeof COMMITMENTS)[number];
