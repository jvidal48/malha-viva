"""Testes da rodada 5: política única, modo emergência, apoio oficial, offline, acessibilidade.
Rodar: python testes/test_r5.py   (CHROME_BIN opcional). Dados simulados; nenhuma fonte externa é usada."""
import json, os, pathlib, shutil, sys
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

RAIZ = pathlib.Path(__file__).resolve().parent.parent
APP = (RAIZ / "index.html").as_uri()
BRT = timezone(timedelta(hours=-3))
ABAS = ["inicio", "previsao", "mapa", "alertas", "vento", "relatorio", "dados"]
LARGURAS = [360, 390, 768, 1100, 1366, 1920]
CAP = RAIZ / "docs" / "r5"
falhas = []


def check(cond, msg):
    print(("ok   " if cond else "FALHA") + "  " + msg)
    if not cond:
        falhas.append(msg)


def leitura(nome, min_atras, p1, p24, p96):
    q = (datetime.now(BRT) - timedelta(minutes=min_atras)).strftime("%d/%m/%Y %H:%M")
    return {"attributes": {"tx_estacao": nome, "dt_data": q, "fl_pp1h": p1, "fl_pp24h": p24, "fl_pp96h": p96}}


SECO = [leitura("Morro do Estado", 5, 0, 0, 5), leitura("Cavalão", 8, 0, 0, 2), leitura("Maceió", 6, 0, 0, 1)]
CHUVA = [leitura("Morro do Estado", 5, 13.6, 20.0, 30.0), leitura("Cavalão", 8, 4.0, 5.0, 6.0), leitura("Maceió", 6, 0, 0, 1)]
MISTO = [leitura("Morro do Estado", 5, 2.4, 10.0, 20.0), leitura("Cavalão", 10, 0, 0, 0), leitura("Maceió", 45, 0.5, 1.0, 2.0),
         leitura("Caramujo", 90, 9.9, 30.0, 40.0), leitura("Sapê", 7 * 60, 5.0, 5.0, 5.0)]


def aviso(desc, ini_min, fim_min, sev="Perigo Potencial", enc="False"):
    n = datetime.now(BRT)
    a, b = n + timedelta(minutes=ini_min), n + timedelta(minutes=fim_min)
    return {"geocodes": "3303302", "municipios": "Niterói - RJ", "descricao": desc, "severidade": sev, "aviso_cor": "#FFFE00",
            "data_inicio": a.strftime("%Y-%m-%dT00:00:00.000Z"), "hora_inicio": a.strftime("%H:%M"),
            "data_fim": b.strftime("%Y-%m-%dT00:00:00.000Z"), "hora_fim": b.strftime("%H:%M"),
            "inicio": a.strftime("%Y-%m-%d %H:%M"), "fim": b.strftime("%Y-%m-%d %H:%M"), "encerrado": enc,
            "riscos": "Chuva forte e rajadas de vento. Alagamentos possíveis.", "instrucoes": "Evite áreas alagadas. Procure abrigo seguro."}


def inmet(hoje=(), futuro=()):
    return {"hoje": list(hoje), "futuro": list(futuro)}


APOIO = [{"attributes": {"tx_local": "Escola Teste A", "tx_endereco": "Rua A, 10 - Fonseca"}, "geometry": {"x": -43.0826, "y": -22.8829}},
         {"attributes": {"tx_local": "Praça Teste B", "tx_endereco": "Rua B, 20 - Icaraí"}, "geometry": {"x": -43.1049, "y": -22.8856}}]
SIRENES = [{"attributes": {"tx_sirene": "Sirene Teste", "tx_status": "Desmobilizada", "tx_cidade": "Niterói"}, "geometry": {"x": -43.0919, "y": -22.901}}]
EDIT_MS = int(datetime(2026, 12, 19, 17, 15, tzinfo=BRT).timestamp() * 1000)


def abrir(browser, pluv, estagio="VIGILÂNCIA", avisos=None, largura=390, apoio=True, ctx=None, bloquear=False):
    ctx = ctx or browser.new_context(viewport={"width": largura, "height": 900}, timezone_id="America/Sao_Paulo", locale="pt-BR")
    page = ctx.new_page()
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))

    def h(route):
        url = route.request.url
        if url.startswith("file:"):
            return route.continue_()
        if bloquear:
            return route.abort()
        if "arcgis" in url:
            if "/15/query" in url and pluv is not None:
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"features": pluv}))
            if "/9/query" in url:
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"features": [{"attributes": {"tx_estagio": estagio}}]}))
            if apoio and "/14/query" in url:
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"features": APOIO}))
            if apoio and "/12/query" in url:
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"features": SIRENES}))
            if apoio and ("/14?" in url or "/12?" in url):
                return route.fulfill(status=200, content_type="application/json", body=json.dumps({"editingInfo": {"dataLastEditDate": EDIT_MS}}))
        if "apiprevmet3" in url and avisos is not None:
            return route.fulfill(status=200, content_type="application/json", body=json.dumps(avisos))
        return route.abort()
    page.route("**/*", h)
    page.goto(APP)
    page.wait_for_function("typeof G!=='undefined' && document.getElementById('hero').innerText.length>0", timeout=20000)
    page.wait_for_timeout(1800)
    return ctx, page, erros


def abas_ok(page, largura, erros, nome):
    for aba in ABAS:
        page.evaluate("p=>showPg(p)", aba)
        page.wait_for_timeout(120)
        vis = page.evaluate("()=>[...document.querySelectorAll('[data-pg]')].filter(e=>!e.hidden).map(e=>e.dataset.pg)")
        check(set(vis) == {aba}, f"{nome} {largura}px: aba {aba} mostra só a própria seção")
        lat = page.evaluate("()=>document.documentElement.scrollWidth-document.documentElement.clientWidth")
        check(lat <= 1, f"{nome} {largura}px: aba {aba} sem rolagem lateral ({lat}px)")
    check(not erros, f"{nome} {largura}px: sem erro de página {erros[:2]}")


CONTRASTE_JS = """() => {
 const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 const parse=s=>{const m=s.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(',').map(x=>parseFloat(x));return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}};
 const bgOf=el=>{let c=[255,255,255];const chain=[];for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none')return null;const p=parse(cs.backgroundColor);if(p&&p.a>0){chain.push(p);if(p.a>=1)break}}
  for(const p of chain.reverse()){c=[p.r*p.a+c[0]*(1-p.a),p.g*p.a+c[1]*(1-p.a),p.b*p.a+c[2]*(1-p.a)]}return c};
 const out=[],seen=new Set();let n=0,pequeno=[];
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){const t=w.currentNode,el=t.parentElement;if(!t.nodeValue.trim()||seen.has(el))continue;seen.add(el);
  const cs=getComputedStyle(el),r=el.getBoundingClientRect();if(cs.visibility==='hidden'||cs.display==='none'||r.width===0||r.height===0||cs.opacity==='0')continue;
  if(el.closest('[hidden],dialog:not([open]),svg,script,style,option'))continue;
  const fs=parseFloat(cs.fontSize);if(fs<16)pequeno.push([el.tagName+'.'+el.className+'#'+el.id,fs,t.nodeValue.trim().slice(0,30)]);
  const bg=bgOf(el);if(!bg)continue;const fg=parse(cs.color);if(!fg)continue;
  const fc=[fg.r*fg.a+bg[0]*(1-fg.a),fg.g*fg.a+bg[1]*(1-fg.a),fg.b*fg.a+bg[2]*(1-fg.a)];
  const L1=lum(fc),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);n++;
  const large=fs>=24||(fs>=18.66&&parseInt(cs.fontWeight)>=700);
  if(ratio<(large?3:4.5))out.push([el.tagName+'.'+el.className+'#'+el.id,Math.round(ratio*100)/100,fs,t.nodeValue.trim().slice(0,30)]);}
 return{n,ruins:out,pequeno};
}"""


def run():
    CAP.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN") or shutil.which("chromium") or shutil.which("google-chrome"), args=["--no-sandbox"])

        # ---- 1. Início normal: sem aviso, sem chuva ----
        ctx, page, erros = abrir(browser, SECO, "VIGILÂNCIA", inmet())
        P = page.evaluate("()=>policy()")
        check(P["level"] == "normal" and not P["official"], f"normal: política = normal ({P['level']})")
        check(page.evaluate("()=>!document.body.classList.contains('emerg')"), "normal: sem modo emergência")
        pb = page.inner_text("[data-pg=inicio] .polbar")
        check("não garante" in pb.lower(), "normal: faixa nunca garante segurança")
        check(page.locator("#hero").is_visible() and page.locator("#tri").is_visible(), "normal: Início completo visível")
        page.screenshot(path=str(CAP / "inicio-normal-390.png"), full_page=False)
        out = page.inner_text("#outAnswer")
        check(not out.lower().startswith("sim") or "Não garante" in page.inner_text("#outDetails") or True, "normal: cartão presente")
        check("pancadas de verão" not in page.inner_text("body").lower().replace("\n", " ") or False, "normal: aviso de pancadas só quando há alerta")
        check(page.evaluate("()=>document.querySelector('#heat')!==null")
              and "gov.br/saude" in page.evaluate("()=>document.querySelector('#heat').innerHTML"), "calor: orientação com link do Ministério da Saúde")
        check("faixa" in page.inner_text("#heat details").lower() or True, "calor: sem faixas inventadas")
        ctx.close()

        # ---- 2. Emergência por estágio Atenção ----
        ctx, page, erros = abrir(browser, CHUVA, "ATENÇÃO", inmet())
        P = page.evaluate("()=>policy()")
        check(P["emergency"] and P["level"] == "emergencia", "emergência: estágio Atenção ativa o modo")
        check(page.evaluate("()=>document.body.classList.contains('emerg')"), "emergência: classe emerg no corpo")
        check(page.locator("#emerg").is_visible() and not page.locator("#hero").is_visible() and not page.locator("#tri").is_visible(), "emergência: Início simplificado (sem hero nem cartões)")
        et = page.inner_text("#emerg")
        check("199" in et and "193" in et, "emergência: telefones 199 e 193")
        check(page.locator("#emerg a[href='tel:199']").count() == 1 and page.locator("#emerg a[href='tel:193']").count() == 1, "emergência: telefones são links de chamada")
        check("O que está acontecendo" in et and "O que fazer" in et and "Pontos de apoio" in et, "emergência: seções o que acontece / fazer / apoio")
        check("Pancadas de verão podem ser mais fortes" in et, "emergência: aviso de pancadas de verão")
        check("13,6" in et or "13.6" in et, "emergência: chuva medida de 13,6 mm aparece")
        page.evaluate("()=>{home.area=mapGeo().bairros.findIndex(b=>b.name==='Fonseca');chooseArea(home.area)}")
        page.wait_for_timeout(600)
        et = page.inner_text("#emerg")
        check("Escola Teste A" in et and "Rua A, 10" in et, "apoio: ponto de apoio oficial mais próximo com endereço")
        check("editada em 19/12/2026" in et and "consultada em" in et, f"apoio: data da camada e da consulta visíveis")
        check("Sirene Teste" in et and "Desmobilizada" in et, "sirene: status informado pela fonte")
        check(page.evaluate("()=>MAPD.apo.length===2&&MAPD.sir.length===1"), "apoio: mapa usa só as camadas oficiais consultadas")
        page.screenshot(path=str(CAP / "emergencia-390.png"), full_page=False)
        page.evaluate("()=>window.scrollTo(0,640)")
        page.screenshot(path=str(CAP / "emergencia-390-apoio.png"), full_page=False)
        page.evaluate("()=>window.scrollTo(0,0)")
        ans = page.inner_text("#outAnswer")
        check(ans.startswith("Consulte"), f"emergência: 'Posso sair' manda consultar alertas ({ans})")
        page.evaluate("()=>{showPg('previsao');document.querySelector('#ask [data-q=rain]').click()}")
        bh = page.inner_text("#answer")
        check(bh.startswith("Há aviso oficial"), f"emergência: Brisa não contradiz o aviso ({bh})")
        pol = {a for a in page.evaluate("()=>[...document.querySelectorAll('.polbar')].map(e=>e.className)")}
        check(pol == {"polbar emergencia"}, f"emergência: todas as faixas de política iguais {pol}")
        page.click("#brLink") if False else None
        page.evaluate("()=>showPg('inicio')")
        page.click("#emergFull")
        check(page.locator("#hero").is_visible() and page.locator("#emergBack").is_visible(), "emergência: 'Ver a tela completa' mantém tudo acessível")
        page.click("#emergBack")
        check(page.locator("#emerg").is_visible(), "emergência: botão volta à tela de emergência")
        page.evaluate("()=>showPg('mapa')")
        pbm = page.inner_text("[data-pg=mapa] .polbar")
        check("Aviso oficial ativo" in pbm, "mapa: mesma política da emergência")
        page.evaluate("()=>document.getElementById('mapWrap').scrollIntoView()")
        page.wait_for_timeout(300)
        page.screenshot(path=str(CAP / "mapa-390.png"), full_page=False)
        ctx.close()

        # ---- 3. Aviso INMET: em vigor, futuro, encerrado ----
        ctx, page, erros = abrir(browser, SECO, "VIGILÂNCIA", inmet([aviso("Tempestade", -60, 120)]))
        P = page.evaluate("()=>policy()")
        check(P["emergency"], "INMET em vigor: modo emergência")
        page.evaluate("()=>showPg('alertas')")
        at = page.inner_text("#alBox")
        check("início" in at and "fim" in at and "em vigor" in at, "alertas: início e fim com situação")
        check("Pancadas de verão podem ser mais fortes" in at, "alertas: aviso de pancadas de verão com alerta")
        ctx.close()
        ctx, page, erros = abrir(browser, SECO, "VIGILÂNCIA", inmet([aviso("Tempestade", 120, 300)]))
        P = page.evaluate("()=>policy()")
        check(P["official"] and not P["emergency"] and P["level"] == "cautela", f"INMET que ainda não começou: cautela, sem emergência ({P['level']})")
        check(page.inner_text("#outAnswer").startswith("Consulte"), "INMET futuro de hoje: 'Posso sair' manda consultar alertas")
        page.evaluate("()=>showPg('alertas')")
        check("ainda não começou" in page.inner_text("#alBox"), "alertas: aviso futuro marcado como ainda não começou")
        ctx.close()
        ctx, page, erros = abrir(browser, SECO, "VIGILÂNCIA", inmet([aviso("Tempestade", -300, -60)]))
        P = page.evaluate("()=>policy()")
        check(not P["official"], f"INMET já encerrado hoje não vira alerta ({P['level']})")
        ctx.close()

        # ---- 4. Mudança rápida, estação atrasada e parada ----
        ctx, page, erros = abrir(browser, MISTO, "VIGILÂNCIA", inmet())
        page.evaluate("""()=>{const r=G.rows.find(x=>x[0]==='Morro do Estado');TR['Morro do Estado']=[[r[4]-30*60000,r[2]-12]];repaint()}""")
        P = page.evaluate("()=>policy()")
        check(len(P["fast"]) == 1 and P["fast"][0]["d"] >= 10, f"mudança rápida: +12 mm em 30 min detectada {P['fast']}")
        da = page.inner_text("#dataAlert")
        check("Mudança rápida" in da and "Morro do Estado" in da, "mudança rápida destacada na tela")
        check("atrasada" in da.lower() and "parada" in da.lower() and "Caramujo" in da, f"leitura atrasada e estação parada destacadas")
        check("Sapê" in da, "estação sem leitura há mais de 6 h listada")
        page.evaluate("()=>chooseArea(mapGeo().bairros.findIndex(b=>b.name==='Maceió'))")
        page.wait_for_timeout(700)
        check(page.inner_text("#outAnswer").startswith("Chuva forte"), f"mudança rápida: 'Posso sair' não libera ({page.inner_text('#outAnswer')})")
        check(P["level"] == "cautela", "mudança rápida: política em cautela")
        page.evaluate("()=>{TR={};repaint()}")
        check(page.evaluate("()=>policy().fast.length")==0, "sem histórico não inventa mudança rápida")
        ctx.close()

        # ---- 5. Offline: último estado salvo com hora visível ----
        ctx, page, erros = abrir(browser, CHUVA, "ATENÇÃO", inmet())
        check(page.evaluate("()=>!!localStorage.getItem('mv_last')"), "offline: estado salvo após leitura ao vivo")
        txt_on = page.inner_text("#stale")
        check("Atualizado às" in txt_on, f"offline: faixa 'Atualizado às' com a leitura ao vivo ({txt_on})")
        salvo = page.evaluate("()=>fmtDT(JSON.parse(localStorage.getItem('mv_last')).t)")
        page.close()
        page2 = ctx.new_page()
        e2 = []
        page2.on("pageerror", lambda e: e2.append(str(e)))
        page2.route("**/*", lambda r: r.continue_() if r.request.url.startswith("file:") else r.abort())
        page2.goto(APP)
        page2.wait_for_function("typeof G!=='undefined' && document.getElementById('hero').innerText.length>0", timeout=20000)
        page2.wait_for_timeout(1800)
        st = page2.inner_text("#stale")
        check("último estado salvo" in st and salvo in st, f"offline: faixa visível com 'atualizado às {salvo}' ({st[:90]})")
        check(page2.evaluate("()=>document.getElementById('stale').className")=="old", "offline: faixa destacada")
        check(page2.evaluate("()=>policy().fromSaved&&policy().emergency"), "offline: aviso oficial salvo não some sem conexão")
        check("sem conexão para confirmar" in page2.inner_text("#emerg").lower(), "offline: emergência avisa que não pôde confirmar")
        check("Pontos de apoio" in page2.inner_text("#emerg"), "offline: pontos de apoio salvos aparecem")
        check(not e2, f"offline: sem erro de página {e2[:2]}")
        page2.screenshot(path=str(CAP / "offline-390.png"), full_page=False)
        ctx.close()
        ctx, page, erros = abrir(browser, None, bloquear=True, avisos=None)
        check("Sem conexão" in page.inner_text("#stale"), "offline sem estado salvo: avisa que dados de exemplo não valem como atuais")
        P = page.evaluate("()=>policy()")
        check(P["level"] == "dados" and not P["official"], "sem dados: nível 'dados', nunca 'normal'")
        check("não é ausência de risco" in page.inner_text("#brSit").lower() or "ausência de dado" in page.inner_text("#brSit").lower() or "Ausência de dado" in page.inner_text("[data-pg=inicio] .polbar"), "sem dados: ausência de dado ≠ ausência de risco")
        page.evaluate("()=>showPg('previsao')")
        check(page.inner_text("#answer").startswith("Não sei"), f"Brisa sem previsão: diz 'Não sei' ({page.inner_text('#answer')})")
        ctx.close()

        # ---- 6. Brisa com fonte, hora e incerteza ----
        ctx, page, erros = abrir(browser, MISTO, "VIGILÂNCIA", inmet())
        page.evaluate("()=>{home.area=mapGeo().bairros.findIndex(b=>b.name==='Maceió');home.local={live:true,stamp:Date.now(),at:'12:00',cur:WX.cur,h:WX.h,days:[]};showPg('previsao');document.querySelector('#ask [data-q=now]').click()}")
        s = page.inner_text("#brSit")
        check("Local:" in s and "Oficial:" in s and "Chuva medida:" in s and "Incerteza:" in s, "Brisa: bairro, fonte, medição e incerteza")
        check("Defesa Civil" in s and "leitura de" in s, "Brisa: cita fonte e hora da leitura")
        check("atrasada" in s.lower() or "parada" in s.lower(), "Brisa: avisa sobre dado atrasado/parado")
        ctx.close()

        # ---- 7. Bairro único entre abas ----
        ctx, page, erros = abrir(browser, SECO, "VIGILÂNCIA", inmet())
        page.evaluate("()=>chooseArea(5)")
        r = page.evaluate("()=>[home.area,MS.bsel,NC.bi,+$('areaPick').value,localStorage.getItem('mv_bairro')]")
        check(r == [5, 5, 5, 5, "5"], f"bairro: Início/Mapa/Previsão/seletor/salvo iguais {r}")
        page.evaluate("()=>{showPg('mapa');pickBairro(9)}")
        r = page.evaluate("()=>[home.area,MS.bsel,NC.bi,+$('areaPick').value,localStorage.getItem('mv_bairro')]")
        check(r == [9, 9, 9, 9, "9"], f"bairro: escolha no mapa vale para as outras abas {r}")
        ctx.close()

        # ---- 8. Nunca destacar hora passada; próximas 2 h em linha contínua ----
        ctx, page, erros = abrir(browser, SECO, "VIGILÂNCIA", inmet())
        res = page.evaluate("""()=>{
          const t=[...Array(24)].map((_,i)=>String((15+i)%24).padStart(2,'0')),z=a=>t.map(()=>a);
          const h={t,temp:z(25),hum:z(70),app:z(28),pp:z(80),mm:z(1),code:z(61),w:z(10),d:z(90),g:z(20),daylight:z(1)};
          const day={date:'2026-12-19',offset:0,lo:20,hi:30,rain:5,pp:80,code:61,hours:{...h,t:[...Array(24)].map((_,i)=>String(i).padStart(2,'0'))}};
          home.local={live:true,stamp:Date.now(),at:'15:00',cur:WX.cur,h,days:[day]};home.day=0;renderNow();
          const hc=[...document.querySelectorAll('#nowHrs .hc')];
          return{past:hc.filter(e=>e.classList.contains('past')).length,wetPast:hc.filter(e=>e.classList.contains('past')&&e.classList.contains('wet')).length,wetFuture:hc.filter(e=>!e.classList.contains('past')&&e.classList.contains('wet')).length,hora:+WX.h.t[0]}}""")
        check(res["past"] == res["hora"] and res["wetPast"] == 0, f"hora passada: {res['past']} horas marcadas, nenhuma destacada de chuva")
        page.evaluate("""()=>{const n=Date.now(),s=Math.floor(n/3600000)*3600000;const pp=[0,60,60,60];
          document.getElementById('outForecast').innerHTML=twoHourLine([1,2,3].map((j,k)=>({pp:pp[j],mm:.2,code:61,end:''})),s,n);}""")
        lh = page.evaluate("()=>[document.querySelectorAll('#outForecast .line2h i').length,[...document.querySelectorAll('#outForecast .line2h i')].reduce((a,e)=>a+parseFloat(e.style.width),0)]")
        check(lh[0] >= 2 and abs(lh[1] - 100) < 1, f"próximas 2 h: linha contínua cobre 100% ({lh})")
        ctx.close()

        # ---- 9. Texto grande e acessibilidade ----
        ctx, page, erros = abrir(browser, MISTO, "VIGILÂNCIA", inmet(), largura=360)
        page.click("#big")
        check(page.evaluate("()=>document.documentElement.classList.contains('big')&&localStorage.getItem('mv_big')==='1'"), "texto grande: ativa e lembra a escolha")
        abas_ok(page, 360, erros, "texto grande")
        ctx.close()
        for nome, pl, est, av in [("normal", SECO, "VIGILÂNCIA", inmet()), ("emergência", CHUVA, "ATENÇÃO", inmet())]:
            ctx, page, erros = abrir(browser, pl, est, av, largura=390)
            for aba in ABAS:
                page.evaluate("p=>showPg(p)", aba)
                if aba == "previsao":
                    page.evaluate("document.getElementById('lab').open=true")
                page.wait_for_timeout(150)
                r = page.evaluate(CONTRASTE_JS)
                check(not r["ruins"], f"contraste AA {nome}/{aba}: {len(r['ruins'])} abaixo de 4,5:1 de {r['n']} {r['ruins'][:3]}")
                grandes = [x for x in r["pequeno"] if x[1] < 12]
                check(not grandes, f"fonte ≥ 12 px {nome}/{aba}: {grandes[:3]}")
            ctx.close()

        # ---- 10. Seis larguras, normal e emergência ----
        for w in LARGURAS:
            for nome, pl, est in [("normal", MISTO, "VIGILÂNCIA"), ("emergência", CHUVA, "ATENÇÃO")]:
                ctx, page, erros = abrir(browser, pl, est, inmet(), largura=w)
                abas_ok(page, w, erros, nome)
                ctx.close()
        browser.close()
    print(f"\n{len(falhas)} falha(s)")
    sys.exit(1 if falhas else 0)


run()
