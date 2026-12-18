"""Execute com python beta/test_mobile.py após instalar Playwright e Chromium."""
import pathlib
import tempfile
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright

def check(browser,width,folder):
    page=browser.new_page(viewport={'width':width,'height':844},timezone_id='UTC')
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    url='https://beta.invalid/'
    def route(req):
        u=req.request.url
        if u==url:
            return req.fulfill(path=str(pathlib.Path(__file__).with_name('index.html')),content_type='text/html')
        now=datetime.now(timezone(timedelta(hours=-3))).strftime('%d/%m/%Y %H:%M')
        if '/9/query' in u:
            data={'features':[{'attributes':{'tx_estagio':'SIMULAÇÃO','dt_data':now}}]}
        elif '/15/query' in u:
            data={'features':[{'attributes':{'tx_estacao':'Piratininga','dt_data':now,'fl_pp1h':0,'fl_pp24h':8.5}}]}
        elif '/avisos/ativos' in u:
            data={'hoje':[{'municipios':'Niterói (RJ)','descricao':'Teste de aviso','instrucoes':['Texto de teste']}]}
        else:
            return req.abort()
        req.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'})
    page.route('**/*',route)
    page.goto(url)
    page.wait_for_function("document.querySelector('#amount').textContent==='0 mm'")
    assert 'SIMULAÇÃO' in page.inner_text('#stage')
    page.click('#alerts summary')
    assert 'Texto de teste' in page.inner_text('#alerts')
    page.click('#alerts summary')
    page.click('[data-hour="24"]')
    assert page.inner_text('#amount')=='8,5 mm'
    page.click('#fav')
    page.click('#filter')
    assert page.locator('#stations button').count()==1
    page.click('#filter')
    page.fill('#search','itaipu')
    assert page.locator('#stations button').count()==1
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('#past')
    assert page.is_visible('#archive')
    assert page.inner_text('#amount')=='88,4 mm'
    assert not page.is_visible('#outlook')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.evaluate('window.scrollTo(0,0)')
    page.screenshot(path=str(folder/f'beta-{width}.png'),full_page=True)
    assert not errors,errors
    page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch()
        folder=pathlib.Path(tempfile.mkdtemp(prefix='malha-viva-'))
        for width in (360,390,1100):
            check(browser,width,folder)
        browser.close()
        print('OK',folder)
