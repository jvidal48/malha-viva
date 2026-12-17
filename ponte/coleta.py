"""Ponte do Malha Viva: coleta as fontes que o app já usa e grava o histórico.

Só biblioteca padrão. Uso:  python coleta.py --saida PASTA

Gera:
  PASTA/latest.json                  retrato desta rodada
  PASTA/history/AAAA-MM-DD.jsonl     uma linha por rodada (dia em UTC)

Regra: fonte que falha fica com ok=false e sem dados. Nada antigo é repetido como novo.
Os textos são gravados como vieram da fonte: quem exibir precisa escapar.
"""
import argparse
import email.utils
import random
import json
import pathlib
import sys
import time
import urllib.parse
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

ARCGIS = "https://services8.arcgis.com/TpaOLI1HCh5AcRQB/ArcGIS/rest/services/Grouplayer_SVIDA_SMDCG/FeatureServer"
INMET = "https://apiprevmet3.inmet.gov.br/avisos/ativos"
METEO = "https://api.open-meteo.com/v1/forecast"
CEMADEN = "https://resources.cemaden.gov.br/dados/311_24.json"  # arquivo público do mapa interativo (JSONP)
IBGE_NITEROI = "3303302"
BRT = timezone(timedelta(hours=-3))
# mesmos pontos e modelos do app (NPTS e MODEL_LIST no index.html)
PONTOS = [(-22.883, -43.104), (-22.95, -43.03), (-22.88, -42.99), (-22.86, -43.12), (-22.92, -43.09)]
MODELOS = ["ecmwf_ifs025", "gfs_seamless", "icon_seamless"]
# idade das leituras em minutos (mesmos valores do AGE_CFG do app)
IDADE = {"atual": 20, "atrasada": 60, "max": 360}
ESPERA_MAX = 60  # teto, em segundos, para obedecer Retry-After
TENTATIVAS_EXTRAS = {}  # fonte -> novas tentativas feitas nesta rodada
_fonte_atual = [None]


def classe_idade(minutos):
    if minutos <= IDADE["atual"]:
        return "atual"
    if minutos <= IDADE["atrasada"]:
        return "atrasada"
    return "vencida" if minutos <= IDADE["max"] else "descartada"


def espera_429(erro, n, espera):
    """Segundos a esperar depois de um HTTP 429: Retry-After (segundos ou data) ou espera progressiva."""
    valor = erro.headers.get("Retry-After") if getattr(erro, "headers", None) else None
    if valor:
        valor = valor.strip()
        if valor.isdigit():
            return min(int(valor), ESPERA_MAX)
        try:
            quando = email.utils.parsedate_to_datetime(valor)
            return max(0, min((quando - datetime.now(timezone.utc)).total_seconds(), ESPERA_MAX))
        except (TypeError, ValueError):
            pass
    return min(espera * 2 ** n + random.uniform(0, 1), ESPERA_MAX)


def baixar(url, params=None, tentativas=3, espera=5, jsonp=False):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    for n in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "malha-viva-ponte"})
            with urllib.request.urlopen(req, timeout=60) as r:
                texto = r.read().decode("utf-8")
            if jsonp:  # "estacoes([...])" -> "[...]"
                texto = texto[texto.index("(") + 1:texto.rindex(")")]
            j = json.loads(texto)
            # o ArcGIS responde 200 mesmo quando dá erro
            if isinstance(j, dict) and j.get("error"):
                raise RuntimeError(f"erro do serviço: {str(j['error'])[:150]}")
            return j
        except Exception as e:
            if n == tentativas - 1:
                raise
            chave = _fonte_atual[0]
            if chave:
                TENTATIVAS_EXTRAS[chave] = TENTATIVAS_EXTRAS.get(chave, 0) + 1
            if isinstance(e, urllib.error.HTTPError) and e.code == 429:
                time.sleep(espera_429(e, n, espera))
            else:
                time.sleep(espera * 2 ** n)  # 5 s, 10 s


def arcgis(camada, **params):
    j = baixar(f"{ARCGIS}/{camada}/query", {"f": "json", "where": "1=1", **params})
    atributos = [f["attributes"] for f in j["features"]]
    if not atributos:
        raise RuntimeError("resposta sem registros")
    return atributos


def pluviometros():
    linhas = arcgis(15, outFields="tx_estacao,dt_data,fl_pp1h,fl_pp24h,fl_pp96h", returnGeometry="false")
    agora = datetime.now(BRT)
    estacoes = []
    for a in linhas:
        nome = a.get("tx_estacao") or ""
        if "teste" in nome.lower():
            continue
        try:
            lida = datetime.strptime(a["dt_data"], "%d/%m/%Y %H:%M").replace(tzinfo=BRT)
        except (KeyError, TypeError, ValueError):
            continue
        idade = max(0.0, (agora - lida).total_seconds() / 60)
        classe = classe_idade(idade)
        if classe == "descartada":  # mais de 6 h: fora, como no app
            continue
        # valor ausente fica null: não vira zero no histórico
        estacoes.append({"nome": nome, "lida": lida.isoformat(), "idade_min": round(idade, 1), "classe": classe,
                         "mm1h": a.get("fl_pp1h"), "mm24h": a.get("fl_pp24h"), "mm96h": a.get("fl_pp96h")})
    if not estacoes:
        raise RuntimeError("nenhuma estação com leitura recente")
    em_dia = [e for e in estacoes if e["classe"] != "vencida"]
    nulos = [e for e in estacoes if None in (e["mm1h"], e["mm24h"], e["mm96h"])]
    parcial = []
    if not em_dia:
        parcial.append("nenhuma leitura com até %d min" % IDADE["atrasada"])
    elif len(em_dia) < len(estacoes):
        parcial.append("%d de %d leituras vencidas" % (len(estacoes) - len(em_dia), len(estacoes)))
    if nulos:
        parcial.append("%d estações com valor ausente" % len(nulos))
    return {"estacoes": estacoes, "descartadas": len(linhas) - len(estacoes), "_parcial": parcial}


def estagio():
    a = arcgis(9, outFields="tx_estagio,dt_data", orderByFields="dt_data DESC", resultRecordCount="1")[0]
    return {"estagio": a["tx_estagio"]}


def boletim():
    a = arcgis(11, outFields="*", resultRecordCount="1")[0]
    return {"hoje": a.get("tx_hoje"), "amanha": a.get("tx_amanhã")}


def avisos_inmet():
    j = baixar(INMET)
    if not isinstance(j, dict) or "hoje" not in j:
        raise RuntimeError("formato inesperado")
    avisos = []
    for quando in ("hoje", "futuro"):
        for a in j.get(quando) or []:
            if IBGE_NITEROI in str(a.get("geocodes", "")) or "Niter" in str(a.get("municipios", "")):
                avisos.append({"quando": quando, **{k: a.get(k) for k in
                               ("descricao", "severidade", "data_inicio", "data_fim", "riscos", "instrucoes")}})
    return {"avisos": avisos}


def modelos():
    j = baixar(METEO, {"latitude": ",".join(str(p[0]) for p in PONTOS),
                       "longitude": ",".join(str(p[1]) for p in PONTOS),
                       "hourly": "precipitation", "models": ",".join(MODELOS),
                       "forecast_hours": "7", "timezone": "America/Sao_Paulo"})
    mm = {m: [o["hourly"].get(f"precipitation_{m}") for o in j] for m in MODELOS}
    vazios = [m for m in MODELOS if not any(serie for serie in mm[m])]
    if len(vazios) == len(MODELOS):
        raise RuntimeError("nenhum modelo com dados")
    return {"pontos": PONTOS, "horas": j[0]["hourly"]["time"], "mm": mm,
            "_parcial": ["sem dados: " + ", ".join(vazios)] if vazios else []}


def vento_altitude():
    campos = ["wind_speed_700hPa", "wind_direction_700hPa", "wind_speed_850hPa", "wind_direction_850hPa"]
    h = baixar(METEO, {"latitude": "-22.883", "longitude": "-43.104", "hourly": ",".join(campos),
                       "forecast_hours": "3", "wind_speed_unit": "kmh",
                       "timezone": "America/Sao_Paulo"})["hourly"]
    return {"horas": h["time"], **{c: h[c] for c in campos}}


def cemaden_rj(saida=None):
    """Pluviômetros do Cemaden no estado do RJ: acumulado das últimas 24 h.

    Para não inchar o histórico, cada rodada guarda só [código, mm24h].
    Nome, cidade e coordenadas vão para cemaden_rj_estacoes.json (sobrescrito a cada rodada).
    """
    j = baixar(CEMADEN, jsonp=True)
    bloco = j[0]
    todas = [e for e in bloco["estacao"] if e.get("uf") == "RJ" and e.get("tipoestacao") == "Pluviométrica"]
    if not todas:
        raise RuntimeError("nenhuma estação do RJ no arquivo")
    leituras = [[e["codestacao"], e["acumulado"]] for e in todas if e.get("acumulado") is not None]
    if not leituras:
        raise RuntimeError("nenhuma estação do RJ com leitura")
    if saida is not None:
        cadastro = {e["codestacao"]: {"nome": e.get("nomeestacao"), "cidade": e.get("cidade"),
                                      "lat": e.get("latitude"), "lon": e.get("longitude")} for e in todas}
        (saida / "cemaden_rj_estacoes.json").write_text(
            json.dumps(cadastro, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # "atualizado" vem como "AAAA-MM-DD hh:mm:ss UTC"
    sem = len(todas) - len(leituras)
    parcial = ["%d de %d estações sem leitura" % (sem, len(todas))] if sem > len(todas) * 0.25 else []
    return {"atualizado": bloco.get("atualizado"), "mm24h": leituras, "sem_leitura": sem, "_parcial": parcial}


FONTES = {
    "pluviometros": ("medida", "Defesa Civil de Niterói", pluviometros),
    "estagio": ("oficial", "Defesa Civil de Niterói", estagio),
    "boletim": ("oficial", "Defesa Civil de Niterói", boletim),
    "avisos_inmet": ("oficial", "INMET", avisos_inmet),
    "modelos": ("modelo", "Open-Meteo (CC BY 4.0)", modelos),
    "vento_altitude": ("modelo", "Open-Meteo (CC BY 4.0)", vento_altitude),
    "cemaden_rj": ("medida", "Cemaden", cemaden_rj),
}


def coletar(saida=None):
    """Cada fonte sai com estado: operacional, degradado (respondeu, mas com nova tentativa ou dado parcial)
    ou indisponivel (falhou). ok=true nos dois primeiros, como antes."""
    rodada = {"coletado": datetime.now(timezone.utc).isoformat(timespec="seconds"), "fontes": {}}
    TENTATIVAS_EXTRAS.clear()
    for chave, (tipo, fonte, funcao) in FONTES.items():
        item = {"tipo": tipo, "fonte": fonte, "ok": True}
        _fonte_atual[0] = chave
        try:
            dados = funcao(saida) if chave == "cemaden_rj" else funcao()
            motivos = list(dados.pop("_parcial", None) or [])
            extras = TENTATIVAS_EXTRAS.get(chave, 0)
            if extras:
                motivos.append("%d nova(s) tentativa(s)" % extras)
            item["dados"] = dados
            item["estado"] = "degradado" if motivos else "operacional"
            if motivos:
                item["motivos"] = motivos
                print(f"::notice::{chave} degradado: {'; '.join(motivos)}")
        except Exception as e:
            item.update(ok=False, estado="indisponivel", erro=f"{type(e).__name__}: {e}"[:200])
            print(f"::warning::{chave} indisponível: {item['erro']}")
        finally:
            _fonte_atual[0] = None
        rodada["fontes"][chave] = item
    estados = [v["estado"] for v in rodada["fontes"].values()]
    rodada["resumo"] = {e: estados.count(e) for e in ("operacional", "degradado", "indisponivel")}
    return rodada


def gravar(rodada, saida):
    historico = saida / "history"
    historico.mkdir(parents=True, exist_ok=True)
    compacto = dict(ensure_ascii=False, separators=(",", ":"))
    (saida / "latest.json").write_text(json.dumps(rodada, **compacto), encoding="utf-8")
    with (historico / f"{rodada['coletado'][:10]}.jsonl").open("a", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(rodada, **compacto) + "\n")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--saida", required=True, type=pathlib.Path)
    saida = p.parse_args().saida
    saida.mkdir(parents=True, exist_ok=True)
    rodada = coletar(saida)
    gravar(rodada, saida)
    ok = [k for k, v in rodada["fontes"].items() if v["ok"]]
    r = rodada["resumo"]
    print(f"{len(ok)} de {len(FONTES)} fontes ok: {', '.join(ok) or 'nenhuma'} "
          f"(operacional {r['operacional']}, degradado {r['degradado']}, indisponível {r['indisponivel']})")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
