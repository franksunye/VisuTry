import { PortraitSample } from './PortraitSample'

export function FaceAnalysisLandingSlides({ locale }: { locale: string }) {
  return <PortraitSample locale={locale} initial="self" advisor priority />
}
