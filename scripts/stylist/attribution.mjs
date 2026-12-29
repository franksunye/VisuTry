// Offline evidence only. Input: one row per event, occurredAt is an integer UTC ms.
// amount is integer USD cents per event. Never infer a missing cost or a sale.
const types = ['entry','submit','completed','no_match','display','tryon','compare','result','click','inquiry','cost']
const keys = new Set(['id','merchant','session','experience','surface','version','batch','kind','at','frames','frame','amount','costType','cohort'])
const token = v => typeof v === 'string' && /^[a-z0-9_-]{1,80}$/i.test(v)
const key = (...parts)=>JSON.stringify(parts)
export function summarize(events,{cohort,completeCostLedger=false}) {
  if(!['fixture','real'].includes(cohort)) throw Error('Select one cohort')
  const unique=new Map(), groups=new Map(), sessions=new Map()
  for (const e of events) {
    if(Object.keys(e).some(k=>!keys.has(k)) || !types.includes(e.kind) ||
       ![e.id,e.merchant,e.session,e.experience,e.version].every(token) ||
       !['Store','Campaign','PDP'].includes(e.surface) || !['fixture','real','internal','reference'].includes(e.cohort) ||
       !Number.isSafeInteger(e.at) || (e.kind!=='entry'&&!token(e.batch)) ||
       (e.frame!==undefined&&!token(e.frame)) || (e.batch!==undefined&&!token(e.batch)) ||
       (e.frames!==undefined&&(!Array.isArray(e.frames)||!e.frames.every(token))) ||
       (e.costType!==undefined&&!['generation','support'].includes(e.costType)) ||
       (e.amount!==undefined&&(!Number.isSafeInteger(e.amount)||e.amount<0))) throw Error('Invalid or sensitive event')
    if(e.cohort!==cohort) continue
    const id=key(e.merchant,e.id)
    if(unique.has(id) && key(Object.entries(unique.get(id)).sort())!==key(Object.entries(e).sort())) throw Error('Conflicting replay')
    unique.set(id,e)
  }
  for(const e of [...unique.values()].sort((a,b)=>a.at-b.at||types.indexOf(a.kind)-types.indexOf(b.kind))){
    const scope=[e.merchant,e.experience,e.surface,e.version], gk=key(...scope)
    if(!groups.has(gk)) groups.set(gk,{scope,steps:Object.fromEntries(types.map(t=>[t,new Set()])),products:new Map(),actions:new Set(),spend:{generation:0,support:0},unmatched:0})
    const g=groups.get(gk), sk=key(gk,e.session), s=e.session
    if(e.kind==='entry'){g.steps.entry.add(s);continue}
    if(e.kind==='cost'){
      if(!e.costType||e.amount===undefined) throw Error('Incomplete cost')
      g.spend[e.costType]+=e.amount
      continue
    }
    if(!g.steps.entry.has(s)){g.unmatched++;continue}
    if(e.kind==='submit'){sessions.set(sk,{batch:e.batch});g.steps.submit.add(s);continue}
    const current=sessions.get(sk)
    if(current?.batch!==e.batch){g.unmatched++;continue}
    if(e.kind==='display'){
      if(current.frames||current.noMatch||!e.frames?.length||e.frames.length>3||new Set(e.frames).size!==e.frames.length) throw Error('Bad candidate set')
      current.frames=e.frames
      e.frames.forEach((f,i)=>{
        const pk=key(f,i+1)
        if(!g.products.has(pk)) g.products.set(pk,{frame:f,rank:i+1,seen:new Set(),clicked:new Set()})
        g.products.get(pk).seen.add(s)
      })
    }else if(e.kind==='no_match'){
      if(current.frames) throw Error('Conflicting result')
      current.noMatch=true
    }else if(e.kind!=='completed'){
      if(!current.frames||(['click','tryon'].includes(e.kind)&&!e.frame)||(e.frame&&!current.frames.includes(e.frame))){g.unmatched++;continue}
      if(e.kind==='click')g.products.get(key(e.frame,current.frames.indexOf(e.frame)+1)).clicked.add(s)
      if(['click','inquiry'].includes(e.kind))g.actions.add(s)
    }
    g.steps[e.kind].add(s)
  }
  return [...groups.values()].map(g=>{
    const counts=Object.fromEntries(Object.entries(g.steps).filter(([k])=>k!=='cost').map(([k,v])=>[k,v.size]))
    return {scope:g.scope,cohort,counts,unmatched:g.unmatched,clickRate:counts.display?counts.click/counts.display:null,
      actionRate:counts.entry?g.actions.size/counts.entry:null,
      centsPerAction:completeCostLedger&&g.actions.size?(g.spend.generation+g.spend.support)/g.actions.size:null,
      products:[...g.products.values()].map(p=>({...p,seen:p.seen.size,clicked:p.clicked.size}))}
  })
}
