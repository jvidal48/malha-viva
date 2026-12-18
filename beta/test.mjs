// Run with Node 20+ from any directory. Network and DOM are simulated.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8')
const source=html.split('<script>')[1].split('</script>')[0]
const nodes=new Map([...html.matchAll(/ id="(.*?)"/g)].map(m=>[m[1],{add(){},replaceChildren(){},setAttribute(){},dataset:{}}]))
const $=id=>nodes.get(id)
const ctx=vm.createContext({document:{getElementById:$,querySelectorAll:()=>[],addEventListener(){}},
 location:{protocol:'file:'},Option:class{},navigator:{},localStorage:{getItem(){return '[]'},setItem(){}},
 setTimeout,clearTimeout,setInterval(){},AbortController,URLSearchParams,fetch:async()=>{throw Error('offline')}})
const run=s=>vm.runInContext(s,ctx)
run(source)
await new Promise(r=>setImmediate(r))
assert.equal($('amount').textContent,'88,4 mm')
assert.equal($('archive').hidden,false)
assert.match($('stage').textContent,/indisponível/)
assert.equal(run('Object.keys(archive).length'),29)
assert.equal(run('names.length'),30)
for(const [v,x] of [[null,null],['',null],[' ',null],['0',0],['2,4',2.4],[-2,null],[false,null]])assert.equal(run('numeric('+JSON.stringify(v)+')'),x)
for(const [age,x] of [[-1,'indisponível'],[20,'atualizada'],[21,'atrasada'],[60,'atrasada'],[61,'indisponível']])assert.equal(run('classify(0,'+age+'*60000)'),x)
assert.equal(run("br('17/12/2026 15:15')"),Date.parse('2026-12-17T18:15:00Z'))
run("past=false;render()")
assert.equal($('amount').textContent,'—')
assert.equal($('share').disabled,true)
assert.equal($('archive').hidden,true)
ctx.fetch=async url=>({ok:true,json:async()=>url.includes('/9/query')?{features:[{attributes:{tx_estagio:'TESTE'}}]}:{features:[{attributes:{tx_estacao:'Piratininga',dt_data:Date.now()-60000,fl_pp24h:0,fl_pp1h:null}}]}})
await run('refresh()')
assert.equal($('amount').textContent,'0 mm')
assert.match($('stage').textContent,/TESTE/)
$('fav').onclick()
assert.equal(run('favs.has(selected)'),true)
run("hoursIdx=0;render()")
assert.equal($('amount').textContent,'—')
run("past=true;hoursIdx=1;choose('Maravista')")
assert.equal($('amount').textContent,'41,8 mm')
for(const k of run('names')){
 const [x,y]=run('xy(STC['+JSON.stringify(k)+'])')
 assert.ok(x>0&&x<690&&y>0&&y<540)
}
console.log('OK • histórico, indisponibilidade, horários, chuva, favorito, estágio e coordenadas')

assert.match($('inmet').textContent,/indisponível/)
assert.throws(()=>run('notices({hoje:{}})'))
assert.equal(run('notices({hoje:[]}).length'),0)
assert.equal(run("notices({hoje:[{geocodes:'133033029'}]}).length"),0)
assert.equal(run("notices({hoje:[{geocodes:['3303302'],descricao:'Chuva'}]})[0].title"),'Chuva')
assert.match(run("notices({hoje:[],futuro:[{municipios:'Niterói (RJ)',data_inicio:'2026-12-17',data_fim:'2026-12-17'}]})[0].body"),/Confirme/)
$('search').value='itaipu'
run('renderList()')
assert.match($('stations').innerHTML,/Itaipú/)
assert.doesNotMatch($('stations').innerHTML,/Maravista/)
console.log('OK • INMET, validade ambígua, município e busca sem acentos')
