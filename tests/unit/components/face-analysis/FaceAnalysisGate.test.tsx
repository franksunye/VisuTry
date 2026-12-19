import React from 'react'
import { render, screen } from '@testing-library/react'
import { FaceAnalysisGate } from '@/components/face-analysis/FaceAnalysisGate'

let mockSessionState: {
  data: Record<string, unknown> | null
  status: 'loading' | 'authenticated' | 'unauthenticated'
}

jest.mock('next-auth/react', () => ({
  useSession: () => mockSessionState,
}))

jest.mock('@/components/face-analysis/DetectorAdvisorContinuation', () => ({
  DetectorAdvisorContinuation: ({ fallback }: { fallback: React.ReactNode }) => <>{fallback}</>,
}))

jest.mock('@/components/face-analysis/FaceAnalysisInterface', () => ({
  FaceAnalysisInterface: () => <div>authenticated face analysis</div>,
}))

describe('FaceAnalysisGate', () => {
  it('shows the static landing while the initial session is unresolved', () => {
    mockSessionState = { data: null, status: 'loading' }

    render(<FaceAnalysisGate landing={<div>static landing</div>} loadingText="Loading" />)

    expect(screen.getByText('static landing')).toBeInTheDocument()
    expect(screen.queryByText('authenticated face analysis')).not.toBeInTheDocument()
  })

  it('discards the previous workspace on a direct authenticated account switch', () => {
    mockSessionState = { data: { user: { id: 'user-1' } }, status: 'authenticated' }
    const gate = () => <FaceAnalysisGate landing={<div>static landing</div>} loadingText="Loading" />
    const { rerender } = render(gate())
    const original = screen.getByText('authenticated face analysis')
    mockSessionState = { data: { user: { id: 'user-2' } }, status: 'authenticated' }
    rerender(gate())
    expect(original).not.toBeInTheDocument()
    expect(screen.getByText('authenticated face analysis')).toBeInTheDocument()
  })

  it('keeps the authenticated interface mounted during session.update()', () => {
    mockSessionState = {
      data: { user: { id: 'user-1' } },
      status: 'authenticated',
    }

    const { rerender } = render(
      <FaceAnalysisGate landing={<div>static landing</div>} loadingText="Loading" />
    )

    const original = screen.getByText('authenticated face analysis')
    // NextAuth can temporarily clear data while updating the session.
    mockSessionState = { data: null, status: 'loading' }
    rerender(<FaceAnalysisGate landing={<div>static landing</div>} loadingText="Loading" />)

    expect(screen.getByText('authenticated face analysis')).toBe(original)
    expect(screen.queryByText('static landing')).not.toBeInTheDocument()

    mockSessionState = { data: null, status: 'unauthenticated' }
    rerender(<FaceAnalysisGate landing={<div>static landing</div>} loadingText="Loading" />)
    expect(screen.getByText('static landing')).toBeInTheDocument()
    expect(screen.queryByText('authenticated face analysis')).not.toBeInTheDocument()
  })
})
