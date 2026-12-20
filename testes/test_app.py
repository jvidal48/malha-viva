"""Testes de regressão do app (index.html) com dados simulados. Rodar: python testes/test_app.py

Abre o app num Chrome sem janela, responde os pluviômetros com dados de teste e bloqueia as outras fontes
(indisponibilidade parcial). Confere nulos, zero legítimo, idade das leituras, textos de "última hora",
erros de página e rolagem lateral em 360, 390, 768, 1100, 1366 e 1920 px.
"""
import json
import pathlib
import sys
import shutil
import os
from datetime import datetime, timedelta, timezone

from playwright.sync_api import sync_playwright

APP = (pathlib.Path(__file__).resolve().parent.parent / "index.html").as_uri()
BRT = timezone(timedelta(hours=-3))
ABAS = ["inicio", "previsao", "mapa", "alertas", "vento", "relatorio", "dados"]
falhas = []


def check(cond, msg):
    print(("ok   " if cond else "FALHA") + "  " + msg)
    if not cond:
        falhas.append(msg)


def leitura(nome, min_atras, p1, p24, p96):
    quando = (datetime.now(BRT) - timedelta(minutes=min_atras)).strftime("%d/%m/%Y %H:%M")
    return {"attributes": {"tx_estacao": nome, "dt_data": quando, "fl_pp1h": p1, "fl_pp24h": p24, "fl_pp96h": p96}}


CENARIO_MISTO = [
    leitura("Morro do Estado", 5, 2.4, 10.0, 20.0),   # chuva na última hora
    leitura("Cavalão", 10, 0, 0, 0),                    # zero legítimo
    leitura("Itaipú", 8, None, 3.0, None),              # valores ausentes
    leitura("Maceió", 45, 0.5, 1.0, 2.0),               # atrasada (ainda usada)
    leitura("Caramujo", 90, 9.9, 30.0, 40.0),           # vencida: fora das estimativas
    leitura("Sapê", 7 * 60, 5.0, 5.0, 5.0),             # mais de 6 h: descartada
    leitura("Teste Tecal 1", 5, 99.0, 99.0, 99.0),      # estação de teste
]
CENARIO_VENCIDO = [leitura("Morro do Estado", 120, 3.0, 3.0, 3.0), leitura("Cavalão", 150, 0, 0, 0)]


ESTAGIO = {"v": "VIGILÂNCIA"}
INMET = {"v": None}


def rotas(page, pluv):
    def handler(route):
        url = route.request.url
        if url.startswith("file:"):
            return route.continue_()
        if "arcgis" in url and "/15/query" in url and pluv is not None:
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"features": pluv}))
        if "arcgis" in url and "/9/query" in url and pluv is not None:
            return route.fulfill(status=200, content_type="application/json",
                                 body=json.dumps({"features": [{"attributes": {"tx_estagio": ESTAGIO["v"]}}]}))
        if "apiprevmet3" in url and INMET["v"] is not None:
            return route.fulfill(status=200, content_type="application/json", body=json.dumps(INMET["v"]))
        return route.abort()  # demais fontes indisponíveis
    page.route("**/*", handler)


def abrir(browser, pluv, largura=1100):
    ctx = browser.new_context(viewport={"width": largura, "height": 900}, timezone_id="America/Sao_Paulo",
                              locale="pt-BR")
    page = ctx.new_page()
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))
    rotas(page, pluv)
    page.goto(APP)
    page.wait_for_function("typeof G!=='undefined' && document.getElementById('hero').innerText.length>0", timeout=20000)
    page.wait_for_timeout(1500)
    return ctx, page, erros


def percorrer_abas(page, largura, erros, nome):
    for aba in ABAS:
        page.evaluate("p=>showPg(p)", aba)
        if aba == "previsao":
            page.evaluate("document.getElementById('lab').open=true")
        page.wait_for_timeout(250)
        vis = page.evaluate("()=>[...document.querySelectorAll('[data-pg]')].filter(e=>!e.hidden).map(e=>e.dataset.pg)")
        check(set(vis) == {aba}, f"{nome} {largura}px: aba {aba} mostra só a própria seção ({vis})")
        lat = page.evaluate("()=>document.documentElement.scrollWidth-document.documentElement.clientWidth")
        check(lat <= 1, f"{nome} {largura}px: aba {aba} sem rolagem lateral ({lat}px)")
    check(not erros, f"{nome} {largura}px: sem erro de página {erros[:2]}")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME_BIN") or shutil.which("chromium") or shutil.which("google-chrome"), args=["--no-sandbox"])

    # 1. Cenário misto: nulo, zero, atrasada, vencida, descartada, teste; outras fontes fora do ar
    ctx, page, erros = abrir(browser, CENARIO_MISTO)
    g = page.evaluate("()=>({live:G.live,rows:G.rows,old:G.old,stale:G.stale})")
    nomes = [r[0] for r in g["rows"]]
    check(g["live"] is True, "misto: pluviômetros ao vivo")
    check(set(nomes) == {"Morro do Estado", "Cavalão", "Itaipú", "Maceió"}, f"misto: estações em uso {nomes}")
    check([r[0] for r in g["old"]] == ["Caramujo"], "misto: Caramujo (90 min) fica como vencida, à parte")
    check(g["stale"] == 2, f"misto: Sapê (7 h) e estação de teste descartadas ({g['stale']})")
    ita = next(r for r in g["rows"] if r[0] == "Itaipú")
    check(ita[1] is None and ita[3] is None and ita[2] == 3.0, f"misto: nulo continua nulo {ita[1:4]}")
    cav = next(r for r in g["rows"] if r[0] == "Cavalão")
    check(cav[1] == 0, "misto: zero legítimo continua zero")
    pts = page.evaluate("()=>stationPts().map(q=>[q.n,q.v])")
    pn = [x[0] for x in pts]
    check("Itaipú" not in pn, "misto: estação sem valor de 1 h fora da interpolação")
    check("Caramujo" not in pn, "misto: estação vencida fora da interpolação")
    check(["Cavalão", 0] in pts, "misto: zero legítimo entra na interpolação como 0")
    hero = page.inner_text("#hero") + page.inner_text("#tri")
    check("2 de 3 pluviômetros registraram chuva na última hora" in hero, "misto: Início fala em última hora (2 de 3: Morro do Estado e Maceió; Itaipú sem valor não conta)")
    check("hovendo" not in hero and "Chovendo" not in hero, "misto: Início não afirma 'chovendo agora'")
    now = page.text_content("#nowRain")
    check("Chuva registrada na última hora em 2 de 3" in now and "Caramujo" not in now, f"misto: quadro Agora ({now[:60]})")
    page.evaluate("()=>showPg('dados')")
    tbl = page.text_content("#gTbl")
    check("—" in tbl, "misto: tabela mostra — para valor ausente")
    check("vencida" in tbl and "atrasada" in tbl, "misto: tabela mostra idade e classe das leituras")
    check("há " in tbl, "misto: tabela mostra a idade de cada leitura")
    eta = page.evaluate("()=>NC.eta.filter(e=>e.state==='now').map(e=>etaText(e))")
    check(all("última hora" in t and "andamento" not in t for t in eta), f"misto: chegada usa 'última hora' ({len(eta)} bairros)")
    page.evaluate("()=>showPg('previsao')")
    page.locator('#lab summary').first.click()
    check(page.locator('#hnc').is_visible() and "experimental" in page.inner_text("#hnc").lower(), "misto: chegada marcada como experimental")
    page.evaluate("()=>{showPg('relatorio');renderReport()}")
    rel = page.text_content("[data-pg=relatorio]")
    check("Estações com chuva na última hora" in rel and "NaN" not in rel, "misto: relatório sem NaN e com 'última hora'")
    percorrer_abas(page, 1100, erros, "misto")
    ctx.close()

    for width in [360,768,1920]:
        ctx, page, erros = abrir(browser, CENARIO_MISTO, width)
        percorrer_abas(page, width, erros, "misto")
        ctx.close()
    ctx, page, erros = abrir(browser, CENARIO_MISTO, 390)
    percorrer_abas(page, 390, erros, "misto")
    ctx.close()

    ctx, page, erros = abrir(browser, CENARIO_MISTO, 1366)
    percorrer_abas(page, 1366, erros, "misto")
    ctx.close()

    # 2. Todas as leituras vencidas: nada entra nas estimativas, app não quebra
    ctx, page, erros = abrir(browser, CENARIO_VENCIDO)
    g = page.evaluate("()=>({live:G.live,n:G.rows.length,old:G.old.length,pts:stationPts().length})")
    check(g == {"live": True, "n": 0, "old": 2, "pts": 0}, f"vencido: nenhuma leitura nas estimativas {g}")
    page.evaluate("()=>{showPg('relatorio');renderReport()}")
    check("NaN" not in page.text_content("[data-pg=relatorio]"), "vencido: relatório sem NaN")
    percorrer_abas(page, 1100, erros, "vencido")
    ctx.close()

    # 3. Pluviômetros fora do ar: app usa o retrato salvo e avisa
    ctx, page, erros = abrir(browser, None, 390)
    check(page.evaluate("()=>G.live") is False, "fora do ar: usa o retrato salvo")
    check("retrato" in page.inner_text("#hero").lower() + page.inner_text("#tri").lower(), "fora do ar: avisa que é retrato")
    percorrer_abas(page, 390, erros, "fora do ar")
    ctx.close()
    ctx,page,erros=abrir(browser,[leitura("Travessa Beltrão",5,20,20,20)],360)
    page.evaluate("()=>{showPg('previsao');$('lab').open=true;NC.bi=computeEta().find(e=>e.state==='now'&&e.hd>0.3).i;renderNC()}")
    for element in ["#nPlace","#ncHead"]:
        label=page.inner_text(element)
        check("baixa confiança, 1 estação" in label and "20" in label, f"20 mm em 1h, baixa confiança visível em {element}")
    page.evaluate("()=>{NC.bi=computeEta().find(e=>e.state==='unknown').i;renderNC()}")
    check("sem dado" in page.inner_text("#nPlace").lower() and "sem dado" in page.inner_text("#ncHead").lower(),"fora de 2 km, sem dado no mapa e no texto")
    check(not erros, f"tempestade isolada sem erros {erros}")
    ctx.close()
    # Documento interceptado localmente. Não há acesso à hospedagem.
    import secrets
    for private in (False,True):
        ctx=browser.new_context(viewport={"width":360,"height":820},timezone_id="America/Sao_Paulo")
        page=ctx.new_page()
        erros=[]
        page.on("pageerror",lambda e: erros.append(str(e)))
        page.route("**/*",lambda r:r.fulfill(path=str(pathlib.Path(__file__).resolve().parents[1]/"index.html"),content_type="text/html") if r.request.resource_type=="document" else r.abort())
        page.goto("https://malha.invalid/"+("#avaliar="+secrets.token_hex(32) if private else ""))
        page.wait_for_timeout(600)
        check(page.locator("#rate").is_visible()==private and page.locator("#opinion").is_visible()==private, f"acesso ao formulário por convite = {private}")
        check("avaliar=" not in page.url,"fragmento do convite ausente na URL compartilhável")
        if private:
            page.evaluate("""()=>{Object.defineProperty(navigator,'share',{value:async v=>window.shared=v.url});$('opinion').close();$('share').click()}""")
            check("avaliar=" not in page.evaluate("window.shared"),"compartilhamento sem convite")
        if not private:
            page.evaluate("""()=>{
              home.area=0;const b=mapGeo().bairros[0],at=Date.now();
              stationPts=()=>[0,.001].map(k=>({n:'Teste',lat:b.cy+k,lon:b.cx,at:at-300000,v:0}));
              G.stageLive=true;G.stage='VIGILÂNCIA';ALIVE=true;ALERTS=[];checking=false;last=at;
              home.local={live:true,stamp:at,h:{mm:[0,0,0,0],pp:[0,0,0,0],code:[0,0,0,0]}};
              renderOuting();
            }""")
            def answer(script):
                return page.evaluate("()=>{"+script+";renderOuting();return $('outAnswer').textContent}")
            check(answer("").startswith("Sim.") and "5 min" in page.inner_text("#outGauge"),"cartão · sem sinal de chuva e medição de 5 min")
            check(answer("stationPts=(()=>{const only=stationPts()[0];return ()=>[only]})();").startswith("Poucos dados") and "Só 1 pluviômetro perto do seu bairro" in page.inner_text("#outDetails"),"cartão · uma estação com explicação")
            page.evaluate("()=>{const q=stationPts()[0];stationPts=()=>[q,{...q,lat:q.lat+.001}];}")
            check(answer("home.local.h.pp[1]=80").startswith("Melhor esperar até"),"cartão · próxima faixa de melhora")
            check(answer("home.local.h.pp[2]=60").startswith("Leve guarda"),"cartão · chuva possível nas duas horas")
            check(answer("ALERTS=[{today:true}]").startswith("Consulte"),"cartão · prioridade do aviso oficial")
            check(answer("ALERTS=[];home.local=null").startswith("Dados insuficientes"),"cartão · sem usar exemplo salvo")
            check(page.evaluate("document.documentElement.scrollWidth<=innerWidth"),"cartão expandido · 360 px sem excesso")
            check(page.evaluate("()=>!$('transparency').textContent.includes('%')&&!$('ncBt').textContent.includes('%')"),"transparência · sem percentual de acerto")
        check(not erros,f"página de teste sem erros {erros[:2]}")
        ctx.close()
    browser.close()

print(f"\n{len(falhas)} falha(s)")
sys.exit(1 if falhas else 0)
