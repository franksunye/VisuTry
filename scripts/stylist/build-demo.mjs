// Node 24.2+. Trusted repository fixtures only. Never reads user data.
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { catalog } from './fixtures.mjs'
const [, , input, out] = process.argv
if (!out) throw Error('Pass benchmark output JSON and a fresh destination directory')
const report = JSON.parse(read(input,'utf8'))
if (report.rows.length!==50 || !report.candidate) throw Error('Expected full comparison')
mkdirSync(out)
const sources=[
 ['src/lib/is-loopback-image-url.ts','publicMerchantImageUrl,isLoopbackImageUrl'],
 ['src/modules/merchant/domain/merchant-frame-readiness.ts','validateMerchantFrameReadiness,isMerchantFrameRecommendationReady,resolveMerchantFrameCorrectionEnrichmentStatus'],
 ['src/modules/merchant/domain/stylist-catalog.ts','assessStylistFrame,eligibleAddress,isStylistCurrency'],
 ['src/modules/store/domain/frame-fit-preferences.ts','frameShapePreference'],
 ['src/modules/store/domain/ranking.ts','rankMerchantFrames'],
 ['src/modules/store/domain/stylist-ranking.ts','rankStylistFrames'],
]
function bundle(files) {
 return files.map(([path,names])=>{
   // Each allowlisted module is pure and uses one-line named imports.
   const src=stripTypeScriptTypes(read(path,'utf8')).replace(/^import .*$/gm,'').replace(/^export /gm,'').replaceAll('process.env.NODE_ENV',"'production'")
   return 'const {'+names+'}=(()=>{\n'+src+'\nreturn {'+names+'}})();\n'
 }).join('')
}
const safe=x=>JSON.stringify(x).replaceAll('<','\\u003c')
const template=name=>read(new URL('./'+name+'.template.html',import.meta.url),'utf8')
const showroom=template('showroom')
 .replace('/*__RANKER__*/',()=>bundle(sources)+'Object.assign(window,{rankStylistFrames,catalog:'+safe(catalog)+'});')
 .replace('/*__REPORT__*/null',()=>safe(report))
write(join(out,'VisuTry-Stylist.html'),showroom)
const sample=[33,30,32,1,3,4].map(n=>({...catalog[n-1]}))
sample[3].shape=null
sample[3].enrichmentStatus='PENDING'
sample[4].imageUrl=null
sample[4].source='CSV'
sample[1].source='CSV'
write(join(out,'VisuTry-Catalog.html'),template('catalog')
 .replace('/*RULES*/',()=>bundle(sources.slice(0,3))).replace('/*FIXTURE*/',()=>safe(sample)))
