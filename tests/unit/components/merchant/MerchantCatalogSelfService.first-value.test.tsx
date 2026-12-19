import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MerchantCatalogSelfService } from '@/components/merchant/MerchantCatalogSelfService'
import { recordMerchantActivationClientEvent } from '@/lib/merchant-activation-client'

jest.mock('@/lib/analytics', () => ({ analytics: { trackCustomEvent: jest.fn() } }))
jest.mock('@/lib/merchant-activation-client', () => ({
  recordMerchantActivationClientEvent: jest.fn().mockResolvedValue(true),
}))

const originalFetch = global.fetch

function response(data: unknown, ok = true) {
  return { ok, json: async () => ok ? { success: true, data } : { success: false, message: 'This website could not be inspected.' } } as Response
}

afterEach(() => { global.fetch = originalFetch; jest.clearAllMocks() })

function mockCatalogAndInspect(inspection?: unknown, inspectionOk = true) {
  const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('/catalog/inspect') && init?.method === 'POST') {
      return response(inspection, inspectionOk)
    }
    return response({ items: [], nextCursor: null })
  })
  global.fetch = fetchMock as typeof fetch
  return fetchMock
}

const emptyProposal = {
  requiresApproval: true,
  catalogCapacity: { current: 0, limit: 50, remaining: 50, proposedNew: 0, overLimit: 0 },
  sourceSummary: {
    sourceUrls: ['https://shop.example.test'], sourceHostnames: ['shop.example.test'],
    fetchedPageCount: 1, foundCount: 0, readyToImport: 0, importReady: 0,
    recommendationReady: 0, needsReview: 0, invalid: 0, reasonDistribution: {}, sourceIssues: [],
  },
  candidates: [], importReady: [],
}


const importableProposal = {
  ...emptyProposal,
  catalogCapacity: { ...emptyProposal.catalogCapacity, proposedNew: 1 },
  sourceSummary: { ...emptyProposal.sourceSummary, foundCount: 1, readyToImport: 1, importReady: 1 },
  importReady: [{ sku: 'STALE-001', name: 'Old inspected frame', imageUrl: 'https://cdn.example.test/old.png', source: 'EXTERNAL' }],
}

describe('Merchant First Value source choice and recovery', () => {
  const originalFlag = process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED
  beforeEach(() => { process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED = 'true' })
  afterEach(() => { if (originalFlag === undefined) delete process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED; else process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED = originalFlag })
  it('prefills a saved signup website for inspection, without automatically importing it', async () => {
    const fetchMock = mockCatalogAndInspect(emptyProposal)
    render(<MerchantCatalogSelfService merchantId="merchant-a" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test" showResourceList={false} />)
    expect(screen.getByRole('tab', { name: 'Store URL' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Store or product URL')).toHaveValue('https://shop.example.test')
    expect(screen.getByText(/It has not been inspected or imported yet/)).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/catalog?limit=50'), expect.anything()))
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/catalog/inspect'))).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/merchant/merchant-a/catalog/inspect',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ sourceType: 'url', sourceUrls: ['https://shop.example.test'] }) }),
    ))
    expect(fetchMock.mock.calls.filter(([url, init]) =>
      String(url) === '/api/merchant/merchant-a/catalog' && init?.method === 'POST')).toHaveLength(0)
  })

  it('keeps manual first-product entry as default when no website was supplied', () => {
    mockCatalogAndInspect()
    render(<MerchantCatalogSelfService merchantId="merchant-b" initialTotal={0} showResourceList={false} />)
    expect(screen.getByRole('tab', { name: 'Add manually' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Product name for product 1')).toBeInTheDocument()
  })


  it.each([
    ['standalone Catalog', '/en/merchant/store?merchantId=merchant-first', '/en/merchant/store?merchantId=merchant-first'],
    ['embedded onboarding', undefined, '#store'],
  ])('routes the first approved product CTA correctly in %s', async (_surface, storeNextHref, expectedHref) => {
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/catalog/inspect') && init?.method === 'POST') return response(importableProposal)
      if (String(input).endsWith('/catalog') && init?.method === 'POST') return response({ imported: 1, created: 1, updated: 0 })
      return response({ items: [], nextCursor: null })
    })
    global.fetch = fetchMock as typeof fetch
    render(<MerchantCatalogSelfService merchantId="merchant-first" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test" storeNextHref={storeNextHref} showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Approve and import 1' }))
    await waitFor(() => expect(screen.getByRole('link', { name: 'Create your Store' })).toHaveAttribute('href', expectedHref))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/merchant/merchant-first/catalog',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('offers non-destructive CSV/manual recovery after URL inspection fails', async () => {
    const fetchMock = mockCatalogAndInspect(null, false)
    render(<MerchantCatalogSelfService merchantId="merchant-c" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test" showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('This website could not be inspected.')).toBeInTheDocument()
    expect(recordMerchantActivationClientEvent).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'merchant_catalog_inspection_attempted', resourceId: 'url' }))
    expect(recordMerchantActivationClientEvent).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'merchant_catalog_inspection_failed', resourceId: 'url' }))
    fireEvent.click(within(alert).getByRole('button', { name: 'Add one product manually' }))
    expect(screen.getByRole('tab', { name: 'Add manually' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Product name for product 1')).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url, init]) =>
      String(url) === '/api/merchant/merchant-c/catalog' && init?.method === 'POST')).toHaveLength(0)
  })

  it('shows an empty-inspection recovery instead of a dead-end import button', async () => {
    mockCatalogAndInspect(emptyProposal)
    render(<MerchantCatalogSelfService merchantId="merchant-d" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test" showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    expect(await screen.findByText(/No importable products were found/)).toBeInTheDocument()
    expect(recordMerchantActivationClientEvent).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'merchant_catalog_inspection_empty', resourceId: 'url' }))
    expect(screen.queryByRole('button', { name: 'Approve and import 0' })).not.toBeInTheDocument()
    expect(screen.queryByText('Review before import')).not.toBeInTheDocument()
    expect(screen.getByText('No products are ready to add')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Upload CSV' }))
    expect(screen.getByRole('tab', { name: 'Upload CSV' })).toHaveAttribute('aria-selected', 'true')
  })

  it.each([
    ['SOURCE_ACCESS_DENIED', 'The website denied access (HTTP 403).'],
    ['SOURCE_RATE_LIMITED', 'The website is rate limiting automated inspection (HTTP 429).'],
  ])('shows explicit blocked-source recovery for %s without a misleading approval', async (code, message) => {
    const fetchMock = mockCatalogAndInspect({
      ...emptyProposal,
      sourceSummary: {
        ...emptyProposal.sourceSummary,
        fetchedPageCount: 0,
        sourceIssues: [{ code, message, sourceUrl: 'https://shop.example.test/products/blocked' }],
      },
    })
    render(<MerchantCatalogSelfService merchantId="merchant-blocked" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test/products/blocked" showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    expect(await screen.findByText('Website inspection was blocked')).toBeInTheDocument()
    expect(recordMerchantActivationClientEvent).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'merchant_catalog_inspection_failed', resourceId: 'url' }))
    expect(recordMerchantActivationClientEvent).not.toHaveBeenCalledWith(expect.objectContaining({ eventType: 'merchant_catalog_inspection_empty' }))
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText('This website did not allow automated inspection.')).toBeInTheDocument()
    expect(within(alert).getByText(message)).toBeInTheDocument()
    expect(screen.queryByText('Review before import')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve and import 0' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url, init]) =>
      String(url) === '/api/merchant/merchant-blocked/catalog' && init?.method === 'POST')).toHaveLength(0)
    fireEvent.click(within(alert).getByRole('button', { name: 'Add manually' }))
    expect(screen.getByRole('tab', { name: 'Add manually' })).toHaveAttribute('aria-selected', 'true')
  })

  it('revokes an importable URL proposal immediately when the URL changes', async () => {
    const fetchMock = mockCatalogAndInspect(importableProposal)
    render(<MerchantCatalogSelfService merchantId="merchant-e" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test/old" showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    expect(await screen.findByRole('button', { name: 'Approve and import 1' })).toBeEnabled()
    expect(recordMerchantActivationClientEvent).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'merchant_catalog_inspection_ready', resourceId: 'url' }))

    fireEvent.change(screen.getByLabelText('Store or product URL'), { target: { value: 'https://shop.example.test/new' } })
    expect(screen.queryByRole('button', { name: 'Approve and import 1' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url, init]) =>
      String(url) === '/api/merchant/merchant-e/catalog' && init?.method === 'POST')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/merchant/merchant-e/catalog/inspect',
      expect.objectContaining({ body: JSON.stringify({ sourceType: 'url', sourceUrls: ['https://shop.example.test/new'] }) }),
    ))
  })

  it('downloads a schema-correct CSV starter locally without importing products or calling APIs', async () => {
    const fetchMock = mockCatalogAndInspect(emptyProposal)
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const create = jest.fn(() => 'blob:csv-template')
    const revoke = jest.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    try {
      render(<MerchantCatalogSelfService merchantId="merchant-csv-starter" initialTotal={0} showResourceList={false} />)
      fireEvent.click(screen.getByRole('tab', { name: 'Upload CSV' }))
      fireEvent.click(screen.getByRole('button', { name: 'Download CSV template' }))
      expect(create).toHaveBeenCalledTimes(1)
      expect(click).toHaveBeenCalledTimes(1)
      expect(revoke).toHaveBeenCalledWith('blob:csv-template')
      expect(screen.getByText(/Replace the sample URLs with your own public product image/)).toBeInTheDocument()
      expect(fetchMock.mock.calls.filter(([url, init]) =>
        String(url).endsWith('/catalog') && init?.method === 'POST')).toHaveLength(0)
    } finally {
      click.mockRestore()
    }
  })

  it('revokes an importable CSV proposal when a different CSV is selected', async () => {
    const fetchMock = mockCatalogAndInspect(importableProposal)
    render(<MerchantCatalogSelfService merchantId="merchant-f" initialTotal={0} showResourceList={false} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Upload CSV' }))
    const input = screen.getByLabelText('Product CSV')
    fireEvent.change(input, { target: { files: [new File(['sku,name\\nA,Old'], 'old.csv', { type: 'text/csv' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    expect(await screen.findByRole('button', { name: 'Approve and import 1' })).toBeEnabled()

    fireEvent.change(input, { target: { files: [new File(['sku,name\\nB,New'], 'new.csv', { type: 'text/csv' })] } })
    expect(screen.queryByRole('button', { name: 'Approve and import 1' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url, init]) =>
      String(url) === '/api/merchant/merchant-f/catalog' && init?.method === 'POST')).toHaveLength(0)
  })

  it.each([0, 1])('keeps Catalog presence after approved update-only import with initialTotal=%i', async (initialTotal) => {
    const onCatalogChanged = jest.fn()
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const requested = String(input)
      if (requested.endsWith('/catalog/inspect') && init?.method === 'POST') {
        return response(importableProposal)
      }
      if (requested.endsWith('/catalog') && init?.method === 'POST') {
        return response({ imported: 1, created: 0, updated: 1 })
      }
      return response({
        items: [{ id: 'frame-a', name: 'Existing product', sku: 'STALE-001', imageUrl: 'https://cdn.example.test/old.png', source: 'EXTERNAL' }],
        nextCursor: null,
      })
    })
    global.fetch = fetchMock as typeof fetch
    render(<MerchantCatalogSelfService merchantId="merchant-existing" initialTotal={initialTotal}
      initialWebsiteUrl="https://shop.example.test/product" onCatalogChanged={onCatalogChanged} showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Approve and import 1' }))
    await waitFor(() => expect(onCatalogChanged).toHaveBeenCalledWith({ hasAny: true, hasReady: true }))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/merchant/merchant-existing/catalog',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(screen.getByText('Catalog updated successfully.')).toBeInTheDocument()
  })

  it('discards an in-flight inspection response after its source is edited', async () => {
    let resolveInspect: ((value: Response) => void) | undefined
    const fetchMock = jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/catalog/inspect') && init?.method === 'POST') {
        return new Promise<Response>((resolve) => { resolveInspect = resolve })
      }
      return Promise.resolve(response({ items: [], nextCursor: null }))
    })
    global.fetch = fetchMock as typeof fetch
    render(<MerchantCatalogSelfService merchantId="merchant-g" initialTotal={0}
      initialWebsiteUrl="https://shop.example.test/old" showResourceList={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect and preview' }))
    await waitFor(() => expect(resolveInspect).toBeDefined())
    fireEvent.change(screen.getByLabelText('Store or product URL'), { target: { value: 'https://shop.example.test/new' } })
    await act(async () => { resolveInspect?.(response(importableProposal)) })
    expect(screen.queryByRole('button', { name: 'Approve and import 1' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url, init]) =>
      String(url) === '/api/merchant/merchant-g/catalog' && init?.method === 'POST')).toHaveLength(0)
  })

})


describe('Public URL import paused by default', () => {
  const originalFlag = process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED
  afterEach(() => { if (originalFlag === undefined) delete process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED; else process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED = originalFlag })
  it.each([0, 3])('hides URL inspection with %i existing products, even with a signup URL', async (initialTotal) => {
    delete process.env.NEXT_PUBLIC_MERCHANT_PUBLIC_URL_IMPORT_ENABLED
    const fetchMock = mockCatalogAndInspect()
    render(<MerchantCatalogSelfService merchantId="merchant-a" initialTotal={initialTotal} initialWebsiteUrl="https://shop.example.test" />)
    expect(screen.queryByRole('tab', { name: 'Store URL' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Store or product URL')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Upload CSV' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Add manually' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: initialTotal === 0 ? 'Add manually' : 'Upload CSV' })).toHaveAttribute('aria-selected', 'true')
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/inspect'))).toHaveLength(0)
  })
})
