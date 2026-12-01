import { compressImage, validateImageFile } from '@/utils/image'

type MockCanvasContext = {
  drawImage: jest.Mock
  getImageData?: jest.Mock
}

describe('image utils', () => {
  const originalCreateElement = document.createElement.bind(document)
  const originalImage = global.Image
  const originalCreateObjectURL = URL.createObjectURL
  const originalRevokeObjectURL = URL.revokeObjectURL
  let consoleLogSpy: jest.SpyInstance

  function installCanvasMocks(alphaValues: number[]) {
    const outputContext: MockCanvasContext = {
      drawImage: jest.fn(),
    }
    const sampleContext: MockCanvasContext = {
      drawImage: jest.fn(),
      getImageData: jest.fn().mockReturnValue({
        data: Uint8ClampedArray.from(alphaValues.flatMap(alpha => [0, 0, 0, alpha])),
      }),
    }

    const outputCanvas = {
      width: 0,
      height: 0,
      getContext: jest.fn().mockReturnValue(outputContext),
      toBlob: jest.fn((callback: (blob: Blob | null) => void, type: string) => {
        callback(new Blob(['compressed'], { type }))
      }),
    }

    const sampleCanvas = {
      width: 0,
      height: 0,
      getContext: jest.fn().mockReturnValue(sampleContext),
    }

    jest
      .spyOn(document, 'createElement')
      .mockImplementation((tagName: string) => {
        if (tagName === 'canvas') {
          return (outputCanvas.getContext.mock.calls.length === 0 ? outputCanvas : sampleCanvas) as unknown as HTMLCanvasElement
        }

        return originalCreateElement(tagName)
      })

    return { outputCanvas, sampleCanvas }
  }

  beforeEach(() => {
    consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {})
    URL.createObjectURL = jest.fn().mockReturnValue('blob:mock-url')
    URL.revokeObjectURL = jest.fn()

    class MockImage {
      onload: null | (() => void) = null
      onerror: null | (() => void) = null
      width = 1600
      height = 900

      set src(_value: string) {
        setTimeout(() => this.onload?.(), 0)
      }
    }

    global.Image = MockImage as unknown as typeof Image
  })

  afterEach(() => {
    jest.restoreAllMocks()
    global.Image = originalImage
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
  })

  it('should normalize user photos to jpeg', async () => {
    installCanvasMocks([255, 255, 255, 255])

    const input = new File(['portrait'], 'portrait.png', { type: 'image/png' })
    const output = await compressImage(input, undefined, undefined, { profile: 'user-photo' })

    expect(output.type).toBe('image/jpeg')
    expect(output.name).toBe('portrait.jpg')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
  })

  it('uses the non-empty original photo when the canvas encoder returns an empty Blob', async () => {
    const { outputCanvas } = installCanvasMocks([255])
    outputCanvas.toBlob.mockImplementationOnce(callback => callback(new Blob([], { type: 'image/jpeg' })))
    const input = new File(['portrait'], 'portrait.png', { type: 'image/png' })

    await expect(compressImage(input, undefined, undefined, { profile: 'user-photo' })).resolves.toBe(input)
  })

  it('does not fall back to an empty or oversized original photo', async () => {
    const { outputCanvas } = installCanvasMocks([255])
    outputCanvas.toBlob.mockImplementation(callback => callback(new Blob([], { type: 'image/jpeg' })))
    const empty = new File([], 'portrait.jpg', { type: 'image/jpeg' })
    const large = new File([new Uint8Array(4 * 1024 * 1024)], 'portrait.jpg', { type: 'image/jpeg' })
    expect(validateImageFile(empty).valid).toBe(false)
    await expect(compressImage(empty, undefined, undefined, { profile: 'user-photo' })).rejects.toThrow('Image compression failed')
    outputCanvas.getContext.mockClear()
    await expect(compressImage(large, undefined, undefined, { profile: 'user-photo' })).rejects.toThrow('Image compression failed')
  })

  it('should preserve transparency for item images by outputting png', async () => {
    installCanvasMocks([255, 0, 255, 255])

    const input = new File(['frame'], 'frame.webp', { type: 'image/webp' })
    const output = await compressImage(input, undefined, undefined, { profile: 'item-photo' })

    expect(output.type).toBe('image/png')
    expect(output.name).toBe('frame.png')
  })

  it('should normalize opaque item images to jpeg', async () => {
    installCanvasMocks([255, 255, 255, 255])

    const input = new File(['frame'], 'frame.png', { type: 'image/png' })
    const output = await compressImage(input, undefined, undefined, { profile: 'item-photo' })

    expect(output.type).toBe('image/jpeg')
    expect(output.name).toBe('frame.jpg')
  })
})
