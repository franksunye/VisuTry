// Offline callbacks only. No layout, network, or hosted browser assertions.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs')
const dir=process.argv[2]
const elements={}
const defaults={budget:150,widthSel:'narrow',weight:20,styleSel:'office'}
const context=vm.createContext({URL,window:{},confirm:()=>false,document:{getElementById:id=>elements[id]??={value:defaults[id],selectedIndex:0,classList:{toggle(){}}}}})
const html=fs.readFileSync(dir+'/VisuTry-Stylist.html','utf8')
for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(script,context)
for(const [price,count] of [[150,3],[120,2],[90,1],[20,0],[150,3]]){
 elements.budget.value=price
 elements.form.onsubmit({preventDefault(){}})
 assert.equal(vm.runInContext('results.length',context),count)
}
for(const i of [0,1]) elements.cards.onclick({target:{dataset:{i}}})
elements.ask.onclick()
assert.match(elements.note.textContent,/F01/)
elements.reset.onclick()
assert.equal(vm.runInContext('picks.length',context),2)
elements.qa.onclick()
for(let i=0;i<50;i++){elements.caseSel.selectedIndex=i;elements.caseSel.onchange();assert.match(elements.caseDetail.innerHTML,/Stylist/)}
console.log('Shortlist, compare, handoff preview, cancel, 50 comparisons PASS')
{
const source=require('node:fs').readFileSync(dir+'/VisuTry-Catalog.html','utf8').split('<script>')[1].split('</script>')[0]
class Element {
 value='';checked=true;style={};children=[]
 append(...args){this.children.push(...args)}
 replaceChildren(...args){this.children=args}
 setAttribute(){}
}
const ui={},document={createElement:()=>new Element,getElementById:id=>ui[id]??=new Element}
const ctx=vm.createContext({document,URL,innerWidth:900})
const run=s=>vm.runInContext(s,ctx)
const counts=()=>run("keys.map(k=>visible().filter(x=>assess(x)[k]).length).join(',')")
run(source);console.log(counts());assert.equal(counts(),'3,2,3,2,3')
function submit(){ui.edit.onsubmit({preventDefault(){}})}
ui.price.value='m';submit();assert.match(ui.notice.textContent,/美元/);ui.price.value='49.00';submit();assert.match(ui.notice.textContent,/未更新/)
ui.link.value='';submit();assert.equal(counts(),'4,3,4,2,4')
ui.fill.onclick();submit();submit();assert.equal(counts(),'4,3,4,3,4')
ui.list.children[1].onclick();ui.price.value='12.34';submit();assert.equal(run('items[1].price'),1234)
for(let i=2;i<6;i++){ui.list.children[i].onclick();ui.fill.onclick();submit();submit()}
assert.equal(run('items.length'),6);assert.equal(counts(),'6,6,6,6,6')
ui.scope.value='campaign';ui.scope.onchange();assert.equal(counts(),'4,4,4,4,4')
ui.tryon.checked=false;ui.tryon.onchange();ui.contact.checked=false;ui.contact.onchange();assert.equal(counts(),'4,4,0,4,0')
ui.reset.onclick();assert.equal(counts(),'3,2,3,2,3');console.log('PASS')
}
