"""Use depois do build. Servidor estático local, sem compressão HTTP ou APIs remotas."""
import os, shutil, threading, pathlib
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]/'dist/client'
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args, directory=str(root), **kwargs)
    def copyfile(self,source,outputfile):
        try: super().copyfile(source,outputfile)
        except (BrokenPipeError,ConnectionResetError):
            if not self.path.endswith(".mp4"): raise
            # O player cancela o download ao trocar de vídeo ou encerrar a aba.
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or shutil.which('chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844})
    urls=[]
    page.on('request',lambda req:urls.append(req.url))
    session=page.context.new_cdp_session(page)
    session.send('Network.enable')
    session.send('Network.setBlockedURLs',{'urls':['https://*']})
    session.send('Network.setCacheDisabled',{'cacheDisabled':True})
    session.send('Network.emulateNetworkConditions',dict(offline=False,latency=400,downloadThroughput=50000,uploadThroughput=50000,connectionType='cellular3g'))
    print('Chromium',browser.version,'390 px · 3G lento simulado · 400 kb/s, 400 ms · sem cache ou APIs externas')
    page.goto(base+'/')
    page.wait_for_function("performance.getEntriesByName('first-contentful-paint').length")
    print(page.evaluate("""()=>{const n=performance.getEntriesByType('navigation')[0];return {FCP_ms:Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),load_ms:Math.round(n.loadEventEnd),HTML_bytes:n.decodedBodySize}}"""))
    page.click('#clips summary')
    page.wait_for_timeout(400)
    assert not any('/midia/' in u for u in urls)
    print('Abertura e expansão da seção · 0 pedidos de mídia')
    for name in ['Quiz','Teaser']:
        with page.expect_request('**/Malha-Viva-'+name+'.mp4'):
            page.click('[data-clip="'+name+'"]')
        print(name,'· pedido de MP4 após clique')
    browser.close()
server.shutdown()
