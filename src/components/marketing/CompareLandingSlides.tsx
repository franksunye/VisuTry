import { CompareGrid } from './PortraitSample'
import { sampleCopy } from './sampleCopy'

export function CompareLandingSlides({ locale }: { locale: string }) {
  return (
    <section>
      <p className="mb-3 text-center text-sm font-semibold text-slate-700">{sampleCopy(locale).example}</p>
      <CompareGrid locale={locale} />
    </section>
  )
}
