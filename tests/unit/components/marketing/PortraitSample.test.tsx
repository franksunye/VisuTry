import { fireEvent, render, screen } from '@testing-library/react'
import { CompareGrid, PortraitSample } from '@/components/marketing/PortraitSample'
import { sampleCopy } from '@/components/marketing/sampleCopy'

describe.each(['en', 'ar', 'de', 'es', 'fr', 'id', 'ja', 'pt', 'ru'])('%s editorial sample', locale => {
  const t = sampleCopy(locale)
  it('keeps original and all four sample frames local and reversible', () => {
    const { container } = render(<PortraitSample locale={locale} advisor initial="self" />)
    expect(screen.getByText(t.shape)).toBeVisible()
    expect(screen.getAllByRole('button')).toHaveLength(5)
    for (const id of ['amber', 'noir', 'wire', 'rose', 'self'] as const) {
      const button = screen.getByRole('button', { name: t[id] })
      fireEvent.click(button)
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('img')).toHaveAttribute('src', `/assets/consumer15/${id}.webp`)
    }
    expect(container.querySelector('a,form,input')).toBeNull()
  })

  it('compares the same four examples without English fallback', () => {
    render(<CompareGrid locale={locale} />)
    expect(screen.getAllByRole('img')).toHaveLength(4)
    if (locale !== 'en') expect(t.example).not.toEqual(sampleCopy('en').example)
    const home = require(`../../../../messages/${locale}.json`).marketing.home
    expect(Object.keys(home.journey)).toEqual(['understand', 'explore', 'try', 'compare'])
    expect(home.discover.cta).toBeTruthy()
  })
})
