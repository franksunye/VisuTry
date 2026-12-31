import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { FreeFaceShapeDetector } from '@/components/face-shape/FreeFaceShapeDetector'
import { detectorLabels } from '@/components/face-shape/detectorLabels'
import { analytics } from '@/lib/analytics'
import type { FaceGeometryAnalysis, FaceLandmarkPoint } from '@/types/face-analysis'

const mockAnalyzeFaceLandmarkFile = jest.fn()
const mockCompressImage = jest.fn()
const mockSavePhotoHandoff = jest.fn()
const mockRouterPush = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}))

jest.mock('@/lib/face-landmark-client', () => ({
  analyzeFaceLandmarkFile: (...args: unknown[]) => mockAnalyzeFaceLandmarkFile(...args),
}))

jest.mock('@/utils/image', () => ({
  compressImage: (...args: unknown[]) => mockCompressImage(...args),
}))

jest.mock('@/lib/face-analysis-photo-handoff', () => ({
  saveFaceAnalysisPhotoHandoff: (...args: unknown[]) => mockSavePhotoHandoff(...args),
}))

jest.mock('@/components/face-analysis/FaceLandmarkMeshOverlay', () => ({
  FaceLandmarkMeshOverlay: () => <div data-testid="landmark-mesh" />,
}))

const measuredResult: FaceGeometryAnalysis = {
  version: 'landmark-v1',
  status: 'measured',
  source: 'mediapipe-face-landmarker',
  faceDetected: true,
  faceCount: 1,
  qualityScore: 92,
  measuredShape: 'oval',
  alternativeShapes: ['oblong'],
  measuredConfidence: 0.78,
  ratios: {
    faceAspectRatio: 1.45,
    cheekToFaceWidth: 0.8,
    jawToCheekWidth: 0.82,
    foreheadToCheekWidth: 0.9,
    eyeLineTiltDeg: 1,
    symmetryOffset: 0.01,
    noseBridgeToFaceWidth: 0.2,
  },
  signals: [
    'Oval shape supported by measured proportions',
    'Balanced face length-to-width ratio',
    'Jawline has moderate taper',
  ],
  warnings: [],
}

const landmarks: FaceLandmarkPoint[] = Array.from({ length: 455 }, (_, index) => ({
  x: 0.3 + (index % 20) * 0.02,
  y: 0.2 + (index % 25) * 0.02,
  z: 0,
}))

const measuredFileResult = {
  geometry: measuredResult,
  detection: {
    landmarks,
    faceCount: 1,
    connections: { tesselation: [], contours: [], irises: [] },
  },
}

function getPhotoLibraryInput() {
  return screen.getAllByLabelText(/choose a face photo/i)[0]
}

describe('FreeFaceShapeDetector', () => {
  const mockFetch = jest.fn(() => Promise.resolve({ ok: true }))

  beforeEach(() => {
    mockAnalyzeFaceLandmarkFile.mockClear()
    mockAnalyzeFaceLandmarkFile.mockResolvedValue(measuredFileResult)
    mockCompressImage.mockImplementation((file: File) => Promise.resolve(file))
    mockSavePhotoHandoff.mockResolvedValue('handoff-1')
    mockRouterPush.mockClear()
    mockFetch.mockClear()
    global.fetch = mockFetch as unknown as typeof global.fetch
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: jest.fn(() => 'blob:face-photo'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: jest.fn(),
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each(['ar', 'de', 'es', 'fr', 'id', 'ja', 'pt', 'ru'] as const)(
    'keeps all six measurements free and both continuations localized for %s', async locale => {
      const copy = detectorLabels(locale)
      const { container } = render(<FreeFaceShapeDetector locale={locale} />)
      expect(container.querySelector('h1')).toBeNull()
      const photo = new File(['portrait'], 'test.jpg', { type: 'image/jpeg' })
      fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [photo] } })
      const summary = await screen.findByTestId('face-shape-result-summary')
      expect(container.querySelector('h1')).toBeNull()
      expect(summary).toHaveTextContent(copy.oval)
      expect(summary).toHaveTextContent(copy.oblong)
      expect(summary).toHaveTextContent('92%')
      expect(summary).toHaveTextContent(copy.likelyMatch)
      await screen.findByText(copy.meaning)
      for (const name of ['faceShape', 'faceLength', 'faceWidth', 'jawline', 'cheekbones', 'symmetry'] as const) {
        expect(container).toHaveTextContent(copy[name + 'Detail' as keyof typeof copy])
      }
      expect(container).not.toHaveTextContent(/photo quality|Jawline has|cheek span|of cheek width|geometry match|preparing your photo/i)
      expect(screen.getAllByRole('button', { name: copy.tryOn })).toHaveLength(2)
      expect(mockFetch).not.toHaveBeenCalled()
      fireEvent.click(screen.getAllByRole('button', { name: copy.advice })[0])
      await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith(
        `/${locale}/face-analysis?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-1`,
      ))
      expect(mockFetch).not.toHaveBeenCalled()
    },
  )

  it('offers Japanese selfie capture and keeps photo selection available after cancellation or an invalid image', async () => {
    const start = jest.spyOn(analytics, 'trackFaceShapeDetectorStart')
    const complete = jest.spyOn(analytics, 'trackFaceShapeDetectorComplete')
    render(<FreeFaceShapeDetector locale="ja" />)

    const camera = screen.getByLabelText('カメラで撮影する')
    expect(camera).toHaveAttribute('capture', 'user')
    expect(camera).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp')
    const pickers = screen.getAllByLabelText('写真を選ぶ')
    expect(pickers).toHaveLength(2)
    for (const picker of pickers) expect(picker).not.toHaveAttribute('capture')

    fireEvent.change(camera, { target: { files: [] } })
    const heic = new File(['portrait'], 'portrait.heic', { type: 'image/heic' })
    fireEvent.change(camera, { target: { files: [heic] } })
    expect(screen.getByText('JPG・PNG・WebP形式の画像を選んでください。')).toBeInTheDocument()
    const oversized = new File([], 'large.jpg', { type: 'image/jpeg' })
    Object.defineProperty(oversized, 'size', { value: 10 * 1024 * 1024 + 1 })
    fireEvent.change(camera, { target: { files: [oversized] } })
    expect(screen.getByText('10MB以下の画像を選んでください。')).toBeInTheDocument()
    expect(start).not.toHaveBeenCalled()
    expect(mockAnalyzeFaceLandmarkFile).not.toHaveBeenCalled()

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(pickers[0], { target: { files: [file] } })
    await waitFor(() => expect(complete).toHaveBeenCalledTimes(1))
    expect(start).toHaveBeenCalledTimes(1)
    expect(mockAnalyzeFaceLandmarkFile).toHaveBeenCalledWith(file)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('accepts a Japanese camera photo at the size limit for local detection', async () => {
    const complete = jest.spyOn(analytics, 'trackFaceShapeDetectorComplete')
    render(<FreeFaceShapeDetector locale="ja" />)
    const photo = new File([], 'selfie.jpg', { type: 'image/jpeg' })
    Object.defineProperty(photo, 'size', { value: 10 * 1024 * 1024 })
    fireEvent.change(screen.getByLabelText('カメラで撮影する'), { target: { files: [photo] } })
    await waitFor(() => expect(complete).toHaveBeenCalledTimes(1))
    expect(mockAnalyzeFaceLandmarkFile).toHaveBeenCalledWith(photo)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('keeps a single English tool heading through measurement and retake', async () => {
    render(<FreeFaceShapeDetector locale="en" />)
    const title = () => screen.getByRole('heading', { level: 1 })
    expect(title()).toHaveTextContent('Free face shape check')
    const photo = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [photo] } })
    await screen.findByTestId('face-shape-result-summary')
    expect(title()).toHaveTextContent('Your free face shape result')
    fireEvent.click(screen.getByRole('button', { name: 'Retake' }))
    expect(title()).toHaveTextContent('Free face shape check')
  })

  it('tracks a measured result and its commercial continuation', async () => {
    const trackUpload = jest.spyOn(analytics, 'trackFaceShapeDetectorUpload')
    const trackComplete = jest.spyOn(analytics, 'trackFaceShapeDetectorComplete')
    const trackCta = jest.spyOn(analytics, 'trackFaceShapeDetectorCta')

    render(<FreeFaceShapeDetector locale="en" />)

    const input = getPhotoLibraryInput()
    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(input, { target: { files: [file] } })

    expect(trackUpload).toHaveBeenCalledWith('image/jpeg', file.size)
    expect(await screen.findByRole('heading', { name: 'Oval' })).toBeInTheDocument()
    expect(screen.getByText('Likely geometry match')).toBeInTheDocument()
    expect(screen.getByText('oblong')).toBeInTheDocument()
    expect(screen.getByText('92% photo quality')).toBeInTheDocument()
    expect(screen.getByText('Measured face details')).toBeInTheDocument()
    expect(screen.getAllByText('Photo Alignment')).toHaveLength(2)
    expect(screen.getByTestId('landmark-mesh')).toBeInTheDocument()
    expect(mockAnalyzeFaceLandmarkFile).toHaveBeenCalledTimes(1)
    expect(mockCompressImage).toHaveBeenCalledWith(file, 1280, 0.88, { profile: 'user-photo' })
    expect(trackComplete).toHaveBeenCalledWith('oval', 92, expect.any(Number))
    expect(mockFetch).not.toHaveBeenCalled()

    expect(screen.queryByRole('link', { name: /open virtual try-on/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /compare frames side by side/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /get personalized frame recommendations/i }))

    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith(
        '/en/face-analysis?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-1',
      )
    })
    expect(mockCompressImage).toHaveBeenCalledWith(file, undefined, undefined, { profile: 'user-photo' })
    expect(mockSavePhotoHandoff).toHaveBeenCalledWith(file)
    expect(trackCta).toHaveBeenCalledWith('oval', 'face_analysis', 'result_next_step')
  })

  it('continues to Face Analysis when local photo handoff is unavailable', async () => {
    const trackHandoff = jest.spyOn(analytics, 'trackFaceShapeDetectorPhotoHandoff')
    mockSavePhotoHandoff.mockRejectedValue(new Error('storage blocked'))

    render(<FreeFaceShapeDetector locale="en" />)

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })
    await screen.findByRole('heading', { name: 'Oval' })
    fireEvent.click(screen.getByRole('button', { name: /get personalized frame recommendations/i }))

    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith(
        '/en/face-analysis?source=free-face-shape-detector&faceShape=oval',
      )
    })
    expect(trackHandoff).toHaveBeenCalledWith('oval', 'fallback')
  })

  it('continues directly to Try-On with the same private photo handoff', async () => {
    const trackCta = jest.spyOn(analytics, 'trackFaceShapeDetectorCta')

    render(<FreeFaceShapeDetector locale="en" />)

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })
    await screen.findByRole('heading', { name: 'Oval' })
    fireEvent.click(screen.getByRole('button', { name: /try on your photo/i }))

    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith(
        '/en/try-on/glasses?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-1',
      )
    })
    expect(mockSavePhotoHandoff).toHaveBeenCalledWith(file)
    expect(trackCta).toHaveBeenCalledWith('oval', 'virtual_try_on', 'result_next_step')
  })

  it('puts the actionable summary before the large photo on mobile and tracks the early CTA', async () => {
    const trackCta = jest.spyOn(analytics, 'trackFaceShapeDetectorCta')
    render(<FreeFaceShapeDetector locale="en" />)

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })
    await screen.findByRole('heading', { name: 'Oval' })

    const summary = screen.getByTestId('face-shape-result-summary')
    const nextStep = screen.getByTestId('face-shape-result-next-step')
    const photo = screen.getByTestId('face-shape-result-photo')

    expect(summary).toHaveClass('order-1', 'lg:order-2')
    expect(nextStep).toHaveClass('order-2', 'lg:order-3', 'lg:col-span-2')
    expect(photo).toHaveClass('order-3', 'lg:order-1')
    expect(summary.compareDocumentPosition(nextStep) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(nextStep.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const earlyAction = screen.getByRole('button', { name: /see frames that suit my face/i })
    expect(earlyAction.parentElement).toHaveClass('lg:hidden')
    fireEvent.click(earlyAction)

    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith(
        '/en/face-analysis?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-1',
      )
    })
    expect(trackCta).toHaveBeenCalledWith('oval', 'face_analysis', 'result_summary_mobile')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('preserves direct virtual try-on from the early mobile action', async () => {
    const trackCta = jest.spyOn(analytics, 'trackFaceShapeDetectorCta')
    render(<FreeFaceShapeDetector locale="en" />)

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })
    await screen.findByRole('heading', { name: 'Oval' })
    fireEvent.click(screen.getByRole('button', { name: /try on frames now/i }))

    await waitFor(() => {
      expect(mockRouterPush).toHaveBeenCalledWith(
        '/en/try-on/glasses?source=free-face-shape-detector&faceShape=oval&photoHandoff=handoff-1',
      )
    })
    expect(trackCta).toHaveBeenCalledWith('oval', 'virtual_try_on', 'result_summary_mobile')
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('tracks invalid input without starting analysis', async () => {
    const trackFailed = jest.spyOn(analytics, 'trackFaceShapeDetectorFailed')

    render(<FreeFaceShapeDetector locale="en" />)

    const input = getPhotoLibraryInput()
    const file = new File(['portrait'], 'portrait.gif', { type: 'image/gif' })
    fireEvent.change(input, { target: { files: [file] } })

    expect(await screen.findByText('Choose a JPG, PNG, or WebP image.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Free face shape check')
    expect(trackFailed).toHaveBeenCalledWith('Choose a JPG, PNG, or WebP image.')
    expect(mockAnalyzeFaceLandmarkFile).not.toHaveBeenCalled()
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('shows the failure reason without invoking a server API when measurement is unavailable', async () => {
    const unavailableResult: FaceGeometryAnalysis = {
      version: 'landmark-v1',
      status: 'unavailable',
      source: 'ai-fallback',
      faceDetected: false,
      faceCount: 0,
      qualityScore: 0,
      signals: [],
      warnings: ['Face landmarks were not available for this photo.'],
      failureReason: 'no_face',
    }
    mockAnalyzeFaceLandmarkFile.mockResolvedValue({
      geometry: unavailableResult,
      detection: null,
    })

    render(<FreeFaceShapeDetector locale="en" />)

    const input = getPhotoLibraryInput()
    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(input, { target: { files: [file] } })

    expect(await screen.findByText('Try a well-lit, straight-on photo with your full face visible.')).toBeInTheDocument()
    expect(screen.queryByText(/face landmarks were not available/i)).not.toBeInTheDocument()

    expect(mockFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['too_small', 'Your face is too small in the image for an accurate measurement.'],
    ['multiple_faces', 'We found more than one face. Choose a photo that shows only you.'],
    ['tilted', 'Keep your head upright and your eyes level with the camera.'],
  ] as const)('shows actionable copy for %s', async (failureReason, expectedMessage) => {
    mockAnalyzeFaceLandmarkFile.mockResolvedValue({
      geometry: {
        version: 'landmark-v1',
        status: 'unavailable',
        source: 'ai-fallback',
        faceDetected: false,
        faceCount: 0,
        qualityScore: 0,
        signals: [],
        warnings: ['internal detector warning'],
        failureReason,
      } satisfies FaceGeometryAnalysis,
      detection: null,
    })

    render(<FreeFaceShapeDetector locale="en" />)
    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })

    expect(await screen.findByText(expectedMessage)).toBeInTheDocument()
    expect(screen.queryByText('internal detector warning')).not.toBeInTheDocument()
  })

  it('continues with the original file when preprocessing fails', async () => {
    const compressionError = new Error('Image loading failed')
    mockCompressImage.mockRejectedValue(compressionError)

    render(<FreeFaceShapeDetector locale="en" />)

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })

    expect(await screen.findByRole('heading', { name: 'Oval' })).toBeInTheDocument()
    expect(mockAnalyzeFaceLandmarkFile).toHaveBeenCalledWith(file)
  })

  it('shows image-decoding guidance without sending diagnostics or image content to a server', async () => {
    mockCompressImage.mockRejectedValue(new Error('Image loading failed for local blob'))
    const unavailableResult: FaceGeometryAnalysis = {
      version: 'landmark-v1',
      status: 'unavailable',
      source: 'ai-fallback',
      faceDetected: false,
      faceCount: 0,
      qualityScore: 0,
      signals: [],
      warnings: ['Image could not be decoded.'],
      failureReason: 'image_decode_failed',
    }
    mockAnalyzeFaceLandmarkFile.mockResolvedValue({
      geometry: unavailableResult,
      detection: null,
      decodeDiagnostics: {
        detectedFileFormat: 'heic',
        bitmapDecodeErrorName: 'EncodingError',
        bitmapDecodeErrorMessage: 'unsupported_image',
        htmlImageDecodeErrorName: 'EncodingError',
        htmlImageDecodeErrorMessage: 'decode_failed',
      },
    })

    render(<FreeFaceShapeDetector locale="en" />)

    const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' })
    fireEvent.change(getPhotoLibraryInput(), { target: { files: [file] } })

    expect(await screen.findByText('Try another JPG, PNG, or WebP photo. Re-saving the image can also help.')).toBeInTheDocument()
    expect(screen.queryByText('Image could not be decoded.')).not.toBeInTheDocument()

    expect(mockFetch).not.toHaveBeenCalled()
  })
})
