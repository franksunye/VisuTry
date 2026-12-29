import React from 'react'
import { render, screen, within } from '@testing-library/react'
import { DecisionResultPageClient } from '@/components/store/DecisionResultPageClient'

jest.mock('@/components/store/DecisionResultQr', () => ({ DecisionResultQr: () => null }))
jest.mock('@/components/store/MerchantHandoffLink', () => ({ MerchantHandoffLink: () => null }))

const frames = [
  {frameId:'r', name:'Rowan', reason:'For an approachable look, try round rims.'},
  {frameId:'l', name:'Lane', reason:'For a sharper outline, try straight edges.'},
]
const result = {
  merchant: {slug:'visutry-demo-optical', name:'Demo Optical', logoUrl:null, accentColor:null},
  expiresAt:'2027-01-01T00:00:00Z',
  journey:{experienceType:'STORE', enabledStages:['FIT_PROFILE','RECOMMENDATION','TRY_ON','COMPARE']},
  recommendation:{rankingVersion:'stylist-v2', frames},
  faceFit:{faceShape:'oval',preferredWidthClass:'medium'},
  tryOnResults: ['l','r'].map(frameId=>({
    frameId, assetRef:frameId, imageUrl:'/'+frameId+'.png', source:'PREPARED_DEMO', disclosure:'PREPARED_DEMO',
  })),
  favoriteFrameIds:[],
  compare:{frameIds:['l','r']},
  compareFrames:[...frames].reverse(),
}

test('pairs reasons with actual frames even when the second pick was tried first',()=>{
  render(<DecisionResultPageClient locale="en" token="test" result={result}/>)
  expect(screen.getByRole('heading',{name:'Start with Rowan'})).toBeVisible()
  const [first,second]=screen.getAllByRole('article')
  expect(within(first).getByRole('img')).toHaveAttribute('src','/r.png')
  expect(within(second).getByRole('img')).toHaveAttribute('src','/l.png')
  expect(within(first).getByText(frames[0].reason)).toBeVisible()
  expect(screen.queryByText('Frame width')).toBeNull()
  expect(screen.getByRole('link',{name:/Start a new shortlist/})).toHaveAttribute('href','/en/store/visutry-demo-optical?stylist=1')
})

test('a recommendation alone must not expose a photo or analysis',()=>{
  render(<DecisionResultPageClient locale="en" token="test" result={{
    ...result, journey:{experienceType:'STORE', enabledStages:['RECOMMENDATION']},
  }}/>)
  expect(screen.queryByAltText(/on the demo portrait/)).toBeNull()
  expect(screen.queryByText(/Demo face shape/)).toBeNull()
  expect(screen.queryByText(/Frames you compared/)).toBeNull()
})

test('a single runner-up stays selected and provides a useful fitting brief', () => {
  render(<DecisionResultPageClient locale="en" token="test" result={{
    ...result,
    selectedFrameIds:['l'],
    recommendation:{...result.recommendation, frames:[frames[0], {...frames[1], sku:'VT-DEMO-002'}]},
    compare:null,
  }}/>)
  expect(screen.getByRole('heading', {name:'You chose Lane'})).toBeVisible()
  expect(screen.queryByText('Top pick')).toBeNull()
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByText(/black rectangular frames/)).toBeVisible()
  expect(screen.getByRole('link',{name:'Back to the collection'})).toHaveAttribute('href','/en/store/visutry-demo-optical#featured-frames')
})
