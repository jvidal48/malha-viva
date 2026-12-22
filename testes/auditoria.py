"""Após o build, execute python testes/auditoria.py [diretório do cliente]. Cenários sintéticos locais."""
import sys, os, datetime, threading, functools
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
base=Path(sys.argv[1] if len(sys.argv)>1 else 'dist/client')
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/regional':self.path='/regional.html'
  try:super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(base)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_port)
out=Path('evidencias/textos')
out.mkdir(parents=True,exist_ok=True)
fail=[]
def check(k,v):
 print('OK' if v else 'FALHOU',k,flush=True)
 if not v:fail.append(k)
def mock(r):
 u=urlparse(r.request.url)
 if u.hostname=='127.0.0.1' and not u.path.startswith('/api/'):return r.continue_()
 if '/15/query' in u.path:
  data=dict(features=[dict(attributes=dict(tx_estacao='Cavalão',dt_data='22/12/2026 11:10',fl_pp1h=0,fl_pp24h=0,fl_pp96h=0))])
 elif '/9/query' in u.path:data=dict(features=[dict(attributes=dict(tx_estagio='ALERTA MÁXIMO'))])
 elif 'apiprevmet3' in u.hostname or u.path.endswith('/inmet'):
  data=dict(futuro=([dict(geocodes='3303302',severidade='Perigo',descricao='Chuva',inicio='2026-12-22T15:15:00Z',fim='2026-12-22T17:15:00Z')] if future else []),hoje=[dict(geocodes='3304904',descricao='Chuva',severidade='Perigo',inicio='2026-12-22 10:00:00',fim='2026-12-22 18:00:00')])
 elif u.path.endswith('/cor'):data=dict(estagio='Estágio 4',inicio='2026-12-22T13:00:00Z')
 else:return r.abort()
 r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'})
def shot(name):
 if width==390 and len(sys.argv)==1:
  p.evaluate("""()=>{let d=document.createElement('div');d.id='testMark';d.textContent='TESTE LOCAL · CENÁRIO SIMULADO';d.style='position:fixed;bottom:61px;right:5px;background:#17374a;color:white;padding:3px 6px;font:11px system-ui;z-index:300';document.body.append(d)}""")
  p.screenshot(path=out/(name+'.png'))
  p.evaluate("document.getElementById('testMark').remove()")
def color():return p.locator('#mvBanner').get_attribute('data-color')
def action():return p.locator('#mvAction span').inner_text()
def banner():return p.locator('#mvBanner').inner_text()
def help_visible():
 return p.evaluate("""()=>['Ligar 199','Ligar 193','Pontos de apoio'].every((t,i)=>[...document.querySelectorAll('a,button')].some(a=>{let r=a.getBoundingClientRect();return a.textContent.trim()===t&&r.width>0&&r.top>=0&&r.bottom<650&&(i===2||a.href==='tel:'+t.slice(-3))&&a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}))""")
def set_nit(js):p.evaluate(js+';repaint();window.mvResumo()')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 for width in [390,360,768,1100]:
  for city in ['nit','rio','sg']:
   future=False
   tag=f'{width} {city} '
   ctx=b.new_context(viewport={'width':width,'height':720},timezone_id='America/Sao_Paulo')
   p=ctx.new_page()
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.set_default_timeout(5000)
   p.clock.set_fixed_time(datetime.datetime.fromisoformat('2026-12-22T14:15:00+00:00'))
   p.route('**/*',mock)
   url=origin+('/?bairro=icarai' if city=='nit' else '/regional?cidade='+city)
   p.goto(url)
   p.wait_for_function('!checking && last>0' if city=='nit' else '!loading && !!state.inmet')
   p.wait_for_function('!!navigator.serviceWorker.controller')
   check(tag+'abertura vermelha + ajuda',color()=='vermelho' and help_visible())
   if city=='nit':
    shot('03-alerta-maximo')
    check(tag+'orientação vermelho',all(s in action().lower() for s in ['alag','encosta','199']))
   p.unroute('**/*')
   p.context.set_offline(True)
   p.close()
   p=ctx.new_page()
   p.set_default_timeout(5000)
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(url,wait_until='domcontentloaded')
   p.wait_for_function('!checking' if city=='nit' else '!loading')
   p.wait_for_timeout(120)
   check(tag+'reabertura offline',color()=='vermelho' and 'último aviso salvo às 11:15, sem confirmação' in banner().lower() and 'Sem conexão' in action() and help_visible())
   if city=='nit':shot('01-offline')
   if city=='nit':p.evaluate("delete SAVED.color;window.mvResumo()")
   else:p.evaluate("for(const k of ['cor','inmet'])if(state[k])delete state[k].color;window.mvResumo()")
   check(tag+'legado sem cor',color()=='amarelo')
   p.clock.set_fixed_time(datetime.datetime.fromisoformat('2026-12-22T20:15:01+00:00'))
   p.evaluate('window.mvResumo()')
   check(tag+'expiração 6h',color()=='')
   p.clock.set_fixed_time(datetime.datetime.fromisoformat('2026-12-22T14:15:00+00:00'))
   p.route('**/*',mock)
   p.context.set_offline(False)
   p.reload()
   p.wait_for_function('!checking && last>0' if city=='nit' else '!loading && !!state.inmet')
   if city=='nit':
    set_nit("G.stage='NORMAL';ALERTS=[]")
    check(tag+'sem aviso',color()=='' and 'Confira' in action())
    shot('04-sem-aviso')
    set_nit("G.stage='ATENÇÃO'")
    check(tag+'amarelo seco',action()=='Aviso em vigor, sem chuva medida agora. Confira antes de sair.')
    shot('04-amarelo')
    set_nit("G.rows[0][0]='Estação fora da malha'")
    check(tag+'zero distante sem cobertura local','sem chuva' not in action().lower() and 'sem medição' in action().lower())
    set_nit("G.rows=[]")
    check(tag+'ausência de medição','sem chuva' not in action().lower() and 'sem medição' in action().lower())
    future=True
    p.evaluate("async()=>{G.stage='NORMAL';await tryAlerts();repaint();window.mvResumo()}")
    future=False
    check(tag+'laranja futuro',color()=='amarelo' and 'a partir das 12:15' in banner() and 'em vigor' not in action())
    shot('05-futuro')
    set_nit('ALERTS=[]')
   elif city=='rio':
    for i in range(1,6):
     p.evaluate("i=>{state.cor.data=stage({estagio:'Estágio '+i,inicio:'2026-12-22T13:00:00Z'});render()}",i)
     expected=['','','amarelo','vermelho','vermelho','vermelho'][i]
     check(tag+'COR '+str(i),color()==expected and 'Estágio '+str(i) in banner() and p.locator('#notice').get_attribute('class')=={'':'','amarelo':'yellow','vermelho':'alert'}[expected])
     shot('02-cor-'+str(i))
    p.evaluate("state.cor.data={level:1,title:'Estágio 1',since:Date.now()};render()")
   else:p.evaluate('state.inmet.data.list=[];render()')
   if city!='nit':
    p.evaluate("state.inmet.data.list=[{start:Date.now()-1000,end:Date.now()+3600000,sev:'Perigo Potencial',desc:'Chuva'}];state.cemaden={at:Date.now(),data:[{lat:area.lat+0.1,lon:area.lon,lidaMs:Date.now(),mm1h:0}]};render()")
    check(tag+'zero distante sem cobertura local',p.evaluate('policy().usable.length===1 && !policy().nearby.length') and 'sem chuva' not in action().lower() and 'sem medição' in action().lower())
    p.evaluate("state.cemaden=null")
    p.evaluate("state.inmet.data.list=[{start:Date.now()+3600000,end:Date.now()+7200000,sev:'Grande Perigo',desc:'Chuva'}];render()")
    check(tag+'futuro regional',color()=='amarelo' and 'a partir das 12:15' in banner())
    p.evaluate('state.inmet.data.list=[];render()')
   for tab,selector in [('mapa','body.mapOpen'),('rota','#mvTrip'),('alertas','#mvSms'),('mais','#btnmvScore'),('inicio','#mvQuick')]:
    p.locator('#mvNav [data-key='+tab+']').click()
    p.locator(selector).wait_for(state='visible')
    if tab=='alertas':
     check(tag+'ajuda sem alerta',help_visible())
     if p.locator('#mvSupport').count():
      if city=='nit':
       p.locator('#mvSupport').click()
       check(tag+'camada de apoio',p.locator('[data-ly=apo]').is_checked() and p.evaluate('MS.l.apo===1'))
      else:check(tag+'link de apoio',p.locator('#mvSupport').get_attribute('href').startswith('https://'))
   check(tag+'5 abas e dimensões',not errors and p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#mvAction").getBoundingClientRect().bottom<650'))
   if errors:print(errors[:2])
   if city=='nit':check(tag+'Defesa Civil por extenso',p.evaluate("()=>{G.stage='ATENÇÃO';window.mvResumo();return document.querySelector('#mvBanner').textContent.includes('Defesa Civil')}"))
   for value,age,label in [(0,20,'zero'),(0.01,5,'fraca'),(4.99,5,'fraca'),(5,5,'moderada'),(10,5,'moderada'),(24.99,5,'moderada'),(25,5,'forte'),(50,5,'forte'),(50.01,5,'forte'),(None,5,'ausente'),(0,21,'atrasada'),(12,21,'atrasada')]:
    p.evaluate("""([nit,v,age])=>{
     const at=Date.now()-age*60000;
     if(nit){G.stage='NORMAL';G.rows=[['Cavalão',v,0,0,at]];repaint()}
     else state.cemaden={at:Date.now(),data:[{lat:area.lat,lon:area.lon,nome:'Estação de teste',lidaMs:at,mm1h:v}]};
     window.mvResumo()
    }""",[city=='nit',value,age])
    expected='Não temos medição perto de você agora' if value is None or age>20 else 'Nenhuma chuva medida perto de você na última hora' if value==0 else 'Choveu perto de você na última hora · Chuva '+label
    passed=p.evaluate("""expected=>{
      const title=document.getElementById('mvRainText'),detail=document.querySelector('#mvRain small'),source=document.getElementById('mvRainSource');
      return title?.textContent===expected && detail.getBoundingClientRect().top>=title.getBoundingClientRect().bottom &&
       parseFloat(getComputedStyle(detail).fontSize)<parseFloat(getComputedStyle(title).fontSize) &&
       (!expected.startsWith('Choveu')||(!source.hidden&&source.hostname==='cor.rio')) &&
       !/inconclusiv|seguro sair|sair com segurança/i.test(document.getElementById('mvQuick').innerText)
    }""",expected)
    check(tag+f'cartão {value} mm, {age} min · {label}',passed and (value!=50.01 or 'Muito forte' in p.locator('#mvRain').inner_text()))
    if value==10:check(tag+'alerta sem confundir intensidade',color()=='vermelho' and 'forte' not in banner().lower())
    if city=='nit' and value==5:shot('chuva-moderada')
    if city=='nit' and value==10:shot('limite-alerta')
   ctx.close()
 b.close()
server.shutdown()
print(len(fail),'falhas')
sys.exit(bool(fail))
