import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { StoreShopperExperience } from '@/components/store/StoreShopperExperience'

jest.mock('next-intl', () => ({ useTranslations: () => Object.assign(k=>k, {has:()=>false}) }))
jest.mock('@/components/upload/ImageUpload', () => ({ImageUpload: () => <div>Personal upload</div>}))
jest.mock('@/components/store/ExperiencePresentationShell', () => ({
  ExperiencePresentationShell: ({onStartRuntime}) => <button onClick={onStartRuntime}>Consent</button>,
}))
jest.mock('@/components/store/StoreFitProfile', () => ({StoreFitProfile:()=>null}))
jest.mock('@/lib/face-landmark-client', () => ({analyzeFaceLandmarkFile: async()=>{throw Error('No device support')}}))
jest.mock('@/lib/analytics', () => ({analytics:{trackBusinessCtaClicked:jest.fn()}}))
jest.mock('@/lib/try-on/batch-types', () => ({FRAME_DISPATCH_STAGGER_MS:0, sleep:async()=>{}}))

test('demo consent → shortlist → synthetic portrait → selection → prepared comparison → result link + reversible edits, without private upload',async()=>{
  const slug='visutry-demo-optical'
  const frames=['VT Rowan','VT Lane'].map((name,i)=>({name,id:'frame'+i,shape:i?'rectangle':'round',styleTags:[],imageUrl:null,price:null,currency:null,reason:'Sample'}))
  const merchant={name:'Demo',slug,id:'demo',status:'ACTIVE',isCanonicalVisuTryDemo:true,featuredFrames:[],activeFrameCount:10,
    experiencePolicy:{compareEnabled:true,tryOnEnabled:true,maxCompareFrames:2}}
  const original=[global.fetch,window.matchMedia,HTMLElement.prototype.scrollIntoView]
  const searches=[], submissions=[], comparisons=[]
  const ok=data=>({ok:true,json:async()=>({success:true,data})})
  try {
    window.matchMedia=()=>({matches:true})
    HTMLElement.prototype.scrollIntoView=jest.fn()
    global.fetch=jest.fn(async(url,init)=>{
      if(url==='/api/store/sessions')return ok({merchantSessionId:'session',merchantId:'demo',expiresAt:new Date(Date.now()+60000).toISOString()})
      if(url.includes('/api/store/merchants/'))return ok({...merchant,catalogFrames:frames})
      if(url.endsWith('/recommend')){
        searches.push(JSON.parse(init.body).stylist)
        return ok({stylistStatus:'MATCH',frames,decisionResult:{token:'demo-token'}})
      }
      if(url==='/assets/demo/visutry-demo-shopper-v1.png')return {ok:true,blob:async()=>new Blob([new Uint8Array(2116057)],{type:'image/png'})}
      if(url.endsWith('/photo') && init.body.get('photo').name==='visutry-demo-shopper-v1.png')return ok({previewUrl:'/sample.png'})
      if(url.endsWith('/select-frames'))return ok({selectedFrameIds:JSON.parse(init.body).frameIds})
      if(url.endsWith('/try-on')){
        const {merchantFrameId,decisionResultToken}=JSON.parse(init.body)
        submissions.push([merchantFrameId,decisionResultToken])
        return ok({source:'PREPARED_DEMO',sourceRef:{assetKey:merchantFrameId},disclosure:'PREPARED_DEMO',imageUrl:'/'+merchantFrameId+'.png'})
      }
      if(url.endsWith('/compare')){
        comparisons.push(JSON.parse(init.body).frameIds)
        return ok({})
      }
      throw Error(url)
    })
    render(<StoreShopperExperience locale="en" merchantSlug={slug} initialPublicMerchant={merchant} publicPocStorage={false} stylist />)
    fireEvent.click(screen.getByText('I understand — continue'))
    fireEvent.click(await screen.findByText('Find frames'))
    fireEvent.click(await screen.findByRole('button',{name:'Select VT Rowan'}))
    fireEvent.click(screen.getByRole('button',{name:'Select VT Lane'}))
    expect(screen.queryByText('Personal upload')).toBeNull()
    expect(searches).toEqual([{preparedOnly:true,previewOnly:true},{preparedOnly:true,previewOnly:false}])
    fireEvent.click(await screen.findByTestId('store-tryon-start'))
    fireEvent.load(await screen.findByTestId('store-tryon-result-frame0'))
    fireEvent.load(await screen.findByTestId('store-tryon-result-frame1'))
    await screen.findByTestId('store-decision-result-continuation')
    expect(await screen.findByText('My recommendation')).toBeVisible()
    expect(screen.queryByText('Preview your own frames for free')).toBeNull()
    expect(screen.getByText(/I’d start with VT Rowan/)).toBeVisible()
    fireEvent.click(screen.getByText('Edit preferences'))
    fireEvent.click(await screen.findByText('Find frames'))
    expect(await screen.findByText('Replace my shortlist')).toBeVisible()
    expect(searches.at(-1)).toMatchObject({previewOnly:true})
    fireEvent.click(screen.getByText('Cancel and return to your picks'))
    expect(await screen.findByText('My recommendation')).toBeVisible()
    expect(screen.getByTestId('store-decision-result-continuation')).toHaveAttribute('href','/en/result/demo-token')
    expect(submissions).toEqual([['frame0','demo-token'],['frame1','demo-token']])
    expect(comparisons).toEqual([['frame0','frame1']])
    expect(screen.getByTestId('store-tryon-result-frame0')).toHaveAttribute('src','/frame0.png')
    expect(screen.getByTestId('store-tryon-result-frame1')).toHaveAttribute('src','/frame1.png')
  }finally{
    ;[global.fetch,window.matchMedia,HTMLElement.prototype.scrollIntoView]=original
    sessionStorage.clear()
  }
})
