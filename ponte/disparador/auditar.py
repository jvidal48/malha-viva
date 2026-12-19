"""Mede cadência real em uma janela UTC de 24 horas usando a branch data local."""
from pathlib import Path
from datetime import datetime,timezone,timedelta
import argparse,json
p=argparse.ArgumentParser()
p.add_argument('pasta',type=Path)
p.add_argument('--fim',help='Fim exclusivo ISO 8601 com fuso, por exemplo 2026-12-19T00:00:00+00:00')
a=p.parse_args()
end=datetime.fromisoformat(a.fim) if a.fim else datetime.now(timezone.utc)
if end.tzinfo is None:p.error('Informe o fuso')
end=end.astimezone(timezone.utc)
start=end-timedelta(days=1)
times=[]
sources=0
usable=0
for d in {start.date(),end.date()}:
    path=a.pasta/'history'/(d.isoformat()+'.jsonl')
    if not path.exists():continue
    for line in path.read_text(encoding='utf8').splitlines():
        r=json.loads(line)
        t=datetime.fromisoformat(r['coletado'].replace('Z','+00:00'))
        if start<=t<end:
            times.append(t)
            sources+=int(r['fontes'].get('pluviometros',{}).get('ok') is True)
            stations=r['fontes'].get('pluviometros',{}).get('dados',{}).get('estacoes',[])
            usable+=int(any(e.get('classe') in ('atual','atrasada') and isinstance(e.get('mm1h'),(int,float)) and e['mm1h']>=0 for e in stations))
print('Rodadas com ao menos uma leitura de 1 h utilizável ao coletar',usable)
edges=[start,*sorted(times),end]
slots={int((t-start).total_seconds()//600) for t in times}
print(start.isoformat(),end.isoformat(),'UTC')
print('Rodadas',len(times),'| faixas de 10 min com coleta',len(slots),'/ 144 | pluviômetros ok (inclui degradado)',sources)
print('Maior intervalo em minutos, incluindo bordas',round(max((b-a).total_seconds()/60 for a,b in zip(edges,edges[1:])),2))
