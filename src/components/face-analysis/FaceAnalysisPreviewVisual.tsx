import { PortraitSample } from '@/components/marketing/PortraitSample'

export function FaceAnalysisPreviewVisual({ locale }: { locale: string }) {
  return <PortraitSample locale={locale} initial="self" advisor home />
}
