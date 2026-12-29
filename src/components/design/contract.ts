import type { Design, DesignFrame, DesignState, DesignAction } from '@/modules/merchant/domain/store-design'
export interface ThemeProps {
  design: Design
  frames: DesignFrame[]
  storeName: string
  onStart?: () => void
  onFrame?: (id: string) => void
  onCollection?: () => void
}
export interface StudioProps {
  initial: DesignState
  frames: DesignFrame[]
  storeName: string
  active: boolean
  canEdit: boolean
  backHref: string
  mutate: (a: DesignAction) => Promise<DesignState>
  upload: (kind: 'hero' | 'logo', file: File) => Promise<string>
}
