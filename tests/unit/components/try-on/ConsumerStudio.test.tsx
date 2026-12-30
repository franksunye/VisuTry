import React, { StrictMode } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { TryOnInterface } from '@/components/try-on/TryOnInterface'
import { FrameCompareInterface } from '@/components/compare/FrameCompareInterface'
import { ComparePageClient } from '@/components/compare/ComparePageClient'
import { consumeFaceAnalysisPhotoHandoff } from '@/lib/face-analysis-photo-handoff'
import { TOP_PICK_GLASSES_PRESETS } from '@/config/glasses-presets'

let mockSearch = new URLSearchParams()
let mockLocale = 'en'
let mockCredits = 1
const mockSessions = [0, 1, 2, 3, 4].map(remainingTrials => ({ user: { id: 'reader', remainingTrials } }))
const mockUpdate = jest.fn().mockResolvedValue(null)

jest.mock('lucide-react', () => ({ ...jest.requireActual('lucide-react'), ImageIcon: 'i' }))
jest.mock('next/navigation', () => ({
  useParams: () => ({ locale: mockLocale }),
  useSearchParams: () => mockSearch,
}))
jest.mock('next-auth/react', () => ({
  useSession: () => ({
    status: 'authenticated',
    data: mockSessions[mockCredits],
    update: mockUpdate,
  }),
}))
jest.mock('@/components/payments/AutoRefreshWrapper', () => ({
  AutoRefreshWrapper: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
jest.mock('@/components/payments/ConversionPaywallBoundary', () => ({
  ConversionPaywallBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
jest.mock('@/components/distribution/ContextualExperienceHandoff', () => ({
  ContextualExperienceHandoff: () => null,
}))
jest.mock('@/components/OptimizedImage', () => ({
  TryOnResultImage: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}))
jest.mock('@/hooks/useQuota', () => ({ useQuota: () => ({ userType: 'free' }) }))
jest.mock('@/hooks/useTryOnTaskPolling', () => ({ useTryOnTaskPolling: jest.fn() }))
jest.mock('@/lib/face-analysis-photo-handoff', () => ({ consumeFaceAnalysisPhotoHandoff: jest.fn() }))
jest.mock('@/lib/private-upload-client', () => ({ stageIfEnabled: async (input: FormData) => input }))
jest.mock('@/utils/image', () => ({
  validateImageFile: () => ({ valid: true }),
  compressImage: async (input: File) => input,
  createImagePreview: async (input: File) => `blob:${input.name}`,
}))

const portrait = new File(['portrait'], 'portrait.png', { type: 'image/png' })
const frame = new File(['glasses'], 'frame.png', { type: 'image/png' })
const originalFetch = global.fetch
const originalCreate = URL.createObjectURL
const originalRevoke = URL.revokeObjectURL
const change = async (name: string, photo: File) => {
  // Drain the mocked compression and preview promises before querying the
  // entire accessible tree, particularly on a busy CI runner.
  await act(async () => {
    fireEvent.change(screen.getByLabelText(name, { selector: 'input' }), { target: { files: [photo] } })
  })
}
const response = (payload: unknown) => ({ ok: true, json: async () => payload })

beforeEach(() => {
  jest.clearAllMocks()
  mockLocale = 'en'
  mockCredits = 1
  mockSearch = new URLSearchParams()
  URL.createObjectURL = jest.fn(() => 'blob:portrait')
  URL.revokeObjectURL = jest.fn()
  global.fetch = jest.fn().mockImplementation(async (url: string) => {
    if (url.startsWith('/api/try-on/pending-tasks')) return response([])
    if (url.endsWith('/current')) return response({ success: true, data: null })
    if (url === '/api/try-on/submit') return response({
      success: true, data: { status: 'completed', taskId: 'look', resultImageUrl: '/result.jpg' },
    })
    throw new Error(`Unexpected request ${url}`)
  })
})

afterEach(() => {
  global.fetch = originalFetch
  URL.createObjectURL = originalCreate
  URL.revokeObjectURL = originalRevoke
})

it('consumes the free-check photo once under StrictMode and submits only on explicit try-on', async () => {
  mockSearch = new URLSearchParams('source=free-face-shape-detector&photoHandoff=local')
  jest.mocked(consumeFaceAnalysisPhotoHandoff).mockResolvedValue(portrait)
  render(<StrictMode><TryOnInterface /></StrictMode>)
  await screen.findByAltText('Uploaded your photo')
  expect(consumeFaceAnalysisPhotoHandoff).toHaveBeenCalledTimes(1)
  await change('Upload Glasses Image', frame)
  const action = await screen.findByRole('button', { name: 'Try On' })
  // The payment boundary also recognizes this exact action text after verification.
  expect(action.textContent?.trim()).toBe('Try On')
  const submissions = () => (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === '/api/try-on/submit')
  expect(submissions()).toHaveLength(0)
  fireEvent.click(action)
  await screen.findByRole('img', { name: 'AI Try-On Result' })
  fireEvent.click(screen.getByRole('button', { name: 'View original' }))
  expect(screen.getByAltText('Your photo')).toHaveAttribute('src', 'blob:portrait')
  fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
  expect(await screen.findByRole('button', { name: 'Try On' })).toBeEnabled()
  expect(submissions()).toHaveLength(1)
  const body = submissions()[0][1].body as FormData
  expect(body.get('type')).toBe('GLASSES')
  expect(body.get('expectedUserId')).toBe('reader')
  expect((body.get('userImage') as File).name).toBe('portrait.png')
  expect((body.get('itemImage') as File).name).toBe('frame.png')
})

it('keeps frame checkout restoration unambiguous and allows swapping one affordable frame', async () => {
  const { container } = render(<FrameCompareInterface />)
  const catalog = within(container.querySelector('#all-frames') as HTMLElement)
  const selected = () => container.querySelectorAll('button.border-blue-500 img[alt$="glasses"]')
  await waitFor(() => expect(selected()).toHaveLength(1))
  expect(container.querySelectorAll('button img[alt$="glasses"]')).toHaveLength(TOP_PICK_GLASSES_PRESETS.length)
  fireEvent.click(catalog.getByRole('button', { name: 'Round' }))
  expect(selected()).toHaveLength(1)
  expect(selected()[0]).toHaveAttribute('alt', 'Round glasses')
  await change('Your photo', portrait)
  expect(await catalog.findByRole('button', { name: /Try 1 Frame/ })).toBeEnabled()
  expect((global.fetch as jest.Mock).mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
})

it('shows only actual picks in both summaries and clears frames without discarding the portrait', async () => {
  mockCredits = 3
  const { container } = render(<FrameCompareInterface />)
  const catalog = within(container.querySelector('#all-frames') as HTMLElement)
  const picks = within(screen.getByRole('group', { name: 'Selected frames' }))
  const tray = within(screen.getByRole('group', { name: 'Current selection' }))
  expect(screen.getByText('3 of 3 selected')).toBeVisible()
  expect(tray.getByText('3/3 selected')).toBeVisible()
  await change('Your photo', portrait)
  fireEvent.click(tray.getByText('Clear'))
  expect(picks.getAllByRole('link', { name: 'Choose a frame' })).toHaveLength(3)
  expect(picks.queryAllByRole('button')).toHaveLength(0)
  expect(catalog.getByRole('button', { name: 'Select a frame' })).toBeDisabled()
  for (const name of ['Square', 'Oval', 'Aviator']) {
    fireEvent.click(catalog.getByRole('button', { name, pressed: false }))
  }
  expect(picks.getAllByRole('button').map(b => b.textContent)).toEqual(['Square', 'Oval', 'Aviator'])
  expect(container.querySelectorAll('button.border-blue-500 img[alt$="glasses"]')).toHaveLength(3)
  fireEvent.click(tray.getByRole('button', { name: 'Remove Oval' }))
  expect(picks.queryByText('Oval')).toBeNull()
  expect(catalog.getByRole('button', { name: 'Oval', pressed: false })).toBeEnabled()
  fireEvent.click(picks.getByRole('button', { name: 'Remove Square' }))
  expect(tray.getByText('1/3 selected')).toBeVisible()
  expect(catalog.getByRole('button', { name: /Try 1 Frame.*1 credit/ })).toBeEnabled()
  expect((global.fetch as jest.Mock).mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
})

describe('full frame selection', () => {
  // jsdom has no native modal API. Chromium acceptance also exercises Escape.
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    HTMLDialogElement.prototype.close = function () { this.open = false }
  })

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  })

  it('requires an explicit replacement when full and keeps the chosen slot in submission order', () => {
    mockCredits = 4
    const { container } = render(<FrameCompareInterface />)
    const catalog = within(container.querySelector('#all-frames') as HTMLElement)
    const picks = within(screen.getByRole('group', { name: 'Selected frames' }))
    const open = () => fireEvent.click(catalog.getByRole('button', { name: 'Aviator' }))
    const dialog = () => within(screen.getByRole('dialog'))
    open()
    fireEvent.click(dialog().getByText('Cancel'))
    expect(picks.getByText('Rectangle')).toBeVisible()
    expect(picks.queryByText('Aviator')).toBeNull()
    open()
    fireEvent.click(dialog().getByText('Rectangle'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(picks.getAllByRole('button').map(b => b.textContent)).toEqual(['Aviator', 'Browline', 'Wayfarer', 'Geometric'])
    expect(catalog.getByRole('button', { name: 'Rectangle', pressed: false })).toBeEnabled()
    expect(catalog.getByRole('button', { name: 'Aviator', pressed: true })).toBeEnabled()
    expect((global.fetch as jest.Mock).mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
  })
})

it('offers one credit at zero balance, and removes the blocking offer at one credit', async () => {
  mockCredits = 0
  const { rerender } = render(<ComparePageClient landing={null} />)
  expect(screen.getByText('Try a frame')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Get Credits ·/ })).toHaveAttribute(
    'href', expect.stringContaining('requiredCredits=1'),
  )
  mockCredits = 1
  rerender(<ComparePageClient landing={null} />)
  await waitFor(() => expect(screen.queryByText('Try a frame')).not.toBeInTheDocument())
  expect(screen.getByRole('link', { name: 'Add credits' })).toHaveAttribute('href', '/en/pricing')
})

it('offers the same request after an ambiguous response even after closing the warning', async () => {
  const attempts: string[] = []
  global.fetch = jest.fn().mockImplementation(async (url: string, options: RequestInit) => {
    if (url.startsWith('/api/try-on/pending-tasks')) return response([])
    if (url !== '/api/try-on/submit') throw new Error('Unexpected request')
    attempts.push(String((options.body as FormData).get('clientSubmissionId')))
    if (attempts.length === 1) return { ...response({ success: false }), status: 502 }
    return response({ success: true, data: { status: 'completed', taskId: 'look', resultImageUrl: '/result.jpg' } })
  })
  const { rerender } = render(<TryOnInterface />)
  await change('Your Photo', portrait)
  await change('Upload Glasses Image', frame)
  fireEvent.click(await screen.findByRole('button', { name: 'Try On' }))
  await screen.findByRole('alertdialog')
  mockCredits = 0
  rerender(<TryOnInterface />)
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(attempts).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Resume Safe Request' }))
  await screen.findByRole('img', { name: 'AI Try-On Result' })
  expect(attempts).toHaveLength(2)
  expect(attempts[1]).toEqual(attempts[0])
})

it('dispatches only the selected comparison preset and keeps the completed preview usable', async () => {
  const preset = TOP_PICK_GLASSES_PRESETS.find(p => p.id === 'rectangle-classic')!
  const dispatched: string[] = []
  global.fetch = jest.fn().mockImplementation(async (url: string, options: RequestInit) => {
    if (url.endsWith('/current')) return response({ success: true, data: null })
    if (url.endsWith('/compare')) {
      const ids = (options.body as FormData).get('framePresetIds')
      if (ids !== JSON.stringify([preset.id])) throw new Error('Unexpected presets')
      return response({ success: true, data: { batchId: 'comparison', presets: [preset] } })
    }
    if (url.endsWith('/frame')) {
      dispatched.push(String((options.body as FormData).get('framePresetId')))
      return response({ success: true, data: {
        task: { taskId: 'frame', preset, status: 'completed', resultImageUrl: '/preview.jpg' },
      } })
    }
    throw new Error('Unexpected request')
  })
  const { container } = render(<FrameCompareInterface />)
  await change('Your photo', portrait)
  const catalog = within(container.querySelector('#all-frames') as HTMLElement)
  fireEvent.click(await catalog.findByRole('button', { name: /Try 1 Frame/ }))
  expect(await screen.findByRole('button', { name: 'Download look' })).toBeEnabled()
  expect(dispatched).toEqual([preset.id])
  expect(screen.getByRole('link', { name: 'Dashboard History' })).toHaveAttribute('href', '/en/dashboard/history')
  fireEvent.click(await screen.findByRole('button', { name: 'Compare Again' }))
  expect(await screen.findByText('Try one to start.')).toBeInTheDocument()
  expect(dispatched).toHaveLength(1)
})


it.each(['de', 'ja', 'ar', 'fr', 'es', 'pt', 'id', 'ru'])('keeps signed-in %s try-on actions and quota links localized', async locale => {
  mockLocale = locale
  mockCredits = 0
  const { container, rerender } = render(<TryOnInterface />)
  expect(container.querySelector(`a[href="/${locale}/pricing"]`)).toBeInTheDocument()
  expect(container.querySelector(`a[href="/${locale}/face-analysis"]`)).toBeInTheDocument()
  expect(container.textContent).not.toMatch(/View Plans|used all your try-ons|Click or drag to upload|Open Glasses Advisor|Upload your photo/)
  expect(container.querySelector('[data-try-on-action]')).toBeNull()
  mockCredits = 1
  rerender(<TryOnInterface />)
  const action = container.querySelector('[data-try-on-action="start"]')
  expect(action).toBeDisabled()
  expect(action).not.toHaveTextContent('Try On')
  const inputs = container.querySelectorAll('input[type=file]')
  expect(inputs).toHaveLength(2)
  await change(inputs[0].getAttribute('aria-label')!, portrait)
  await change(inputs[1].getAttribute('aria-label')!, frame)
  expect(action).toBeEnabled()
  expect((global.fetch as jest.Mock).mock.calls.filter(([url]) => url === '/api/try-on/submit')).toHaveLength(0)
})
