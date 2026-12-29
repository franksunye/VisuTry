import {test} from 'node:test'
import assert from 'node:assert/strict'
import {summarize} from './attribution.mjs'
const run=(rows,completeCostLedger=false)=>summarize(rows,{cohort:'fixture',completeCostLedger})
const base={merchant:'atelier',experience:'a',surface:'Store',version:'v3',session:'x',cohort:'fixture',batch:'first'}
const fixture=(n)=>{
  const r=[]
  function event(kind,extra={}){r.push({...base,kind,session:'s'+n,at:r.length,id:n+'-'+r.length,...extra})}
  event('entry');event('submit');event('completed')
  if(n%5===0)return r
  if(n%5===1){event('no_match');return r}
  event('display',{frames:['x','y']})
  if(n%5===2){event('tryon',{frame:'y'});event('compare');event('result');event('click',{frame:'y'});event('click',{frame:'y'});event('cost',{costType:'generation',amount:10});event('cost',{costType:'support',amount:2})}
  if(n%5===3){event('click');event('click',{frame:'z'});event('inquiry')}
  if(n%5===4){event('submit',{batch:'second'});event('display',{frames:['z'],batch:'second'});event('click',{frame:'x'});event('click',{frame:'z',batch:'second'})}
  return r
}
test('100 synthetic sessions, out of order, repeated packets and new searches',()=>{
 const events=Array.from({length:100},(_,i)=>fixture(i)).flat()
 const [g]=run([...events,...events].reverse(),true)
 assert.deepEqual(g.counts,{entry:100,submit:100,completed:100,no_match:20,display:60,tryon:20,compare:20,result:20,click:40,inquiry:20})
 assert.equal(g.unmatched,60);assert.equal(g.actionRate,0.6);assert.equal(g.clickRate,40/60);assert.equal(g.centsPerAction,4)
 assert.equal(run(events)[0].centsPerAction,null)
 assert.deepEqual(g.products.map(p=>[p.rank,p.seen,p.clicked]),[[1,60,0],[2,60,20],[1,20,20]])
 console.log(JSON.stringify({events:events.length,...g}))
})
test('tenant, experience, version and cohort cannot inherit displays',()=>{
 const [event]=fixture(0)
 for(const other of [{merchant:'other'},{experience:'b',surface:'Campaign'},{version:'v2'}]){
   const groups=run([...fixture(2),{...event,...other,session:'s2',at:20,kind:'click',frame:'x'}])
   assert.equal(groups[1].counts.click,0)
   assert.equal(groups[1].clickRate,null)
 }
 assert.deepEqual(run([{...event,cohort:'reference'}]),[])
 assert.throws(()=>run([event,{...event,at:88}]))
 assert.throws(()=>run([{...event,photoUrl:'private'}]))
})
