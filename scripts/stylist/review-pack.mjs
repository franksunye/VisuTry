// Run against a completed benchmark JSON. Retain key.json separately until both reviews are locked.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { join } from 'node:path'
import { catalog } from './fixtures.mjs'

const [, , input, directory] = process.argv
if (!directory || !input) throw Error('Specify a benchmark JSON file and a new output directory')
const { rows } = JSON.parse(readFileSync(input,'utf8'))
const key={}
function hide(result){
  return {
    status:result.status,
    frames:result.frames.slice(0,3).map(({ frameId,reason })=>({
      item:catalog.find(f=>f.id===frameId),reason,
    })),
    decision:null,explanation:null,
  }
}
const sheets=rows.map(({id,prompt,request,forbidden,baseline,candidate})=>{
  const baselineFirst=randomInt(2)===1
  key[id]=baselineFirst?'A':'B'
  return {id,prompt,request,forbidden,A:hide(baselineFirst?baseline:candidate),B:hide(baselineFirst?candidate:baseline)}
})
mkdirSync(directory)
for(const [file,content] of Object.entries({'key.json':key,'review-1.json':sheets,'review-2.json':sheets,'catalog.json':catalog})){
  writeFileSync(join(directory,file),JSON.stringify(content,null,2)+'\n',{flag:'wx'})
}
