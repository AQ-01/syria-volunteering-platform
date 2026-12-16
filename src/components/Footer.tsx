export default function Footer({ locale }: { locale: string }) {
  const ar = locale === 'ar';
  return (
    <footer className="no-print border-t border-syria-border bg-syria-gold-cream/60">
      <div className="max-w-6xl mx-auto px-gutter py-6 text-sm text-syria-ink-2 flex flex-wrap gap-3 items-center justify-between">
        <span>{ar ? 'تطوع سوريا — منصة موثّقة للفرص التطوعية عبر المحافظات الأربع عشرة' : 'Syria Volunteering — one verified hub across all 14 governorates'}</span>
        <span aria-hidden>·</span>
        <span>{ar ? 'ساعاتك الموثّقة تُحتسب دائماً من المنظمات، لا من متصفحك.' : 'Your hours are always verified by organizations — never by your browser.'}</span>
      </div>
    </footer>
  );
}
