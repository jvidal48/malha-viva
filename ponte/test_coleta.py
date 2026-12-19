"""Testes de regressão do coletor. Rodar: python -m unittest ponte/test_coleta.py

Não acessam a internet: urlopen e time.sleep são substituídos.
"""
import email.utils
import io
import json
import pathlib
import sys
import unittest
import urllib.error
from datetime import datetime, timedelta, timezone
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import coleta  # noqa: E402

BRT = coleta.BRT


class Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def resp(obj):
    texto = obj if isinstance(obj, str) else json.dumps(obj)
    return Resp(texto.encode("utf-8"))


def erro_429(retry_after=None):
    headers = {"Retry-After": retry_after} if retry_after is not None else {}
    return urllib.error.HTTPError("http://x", 429, "Too Many Requests", headers, None)


def leitura(nome, minutos_atras, mm1h, mm24h=0.0, mm96h=0.0):
    quando = (datetime.now(BRT) - timedelta(minutes=minutos_atras)).strftime("%d/%m/%Y %H:%M")
    return {"attributes": {"tx_estacao": nome, "dt_data": quando,
                           "fl_pp1h": mm1h, "fl_pp24h": mm24h, "fl_pp96h": mm96h}}


def arcgis(features):
    return {"features": features}


class Pluviometros(unittest.TestCase):
    def rodar(self, features):
        with mock.patch.object(coleta.urllib.request, "urlopen", return_value=resp(arcgis(features))):
            return coleta.pluviometros()

    def test_nulo_continua_nulo(self):
        d = self.rodar([leitura("A", 5, None, 3.0, None), leitura("B", 5, 1.2, 4.0, 8.0)])
        a = next(e for e in d["estacoes"] if e["nome"] == "A")
        self.assertIsNone(a["mm1h"])
        self.assertIsNone(a["mm96h"])
        self.assertEqual(a["mm24h"], 3.0)
        self.assertIn("1 estações com valor ausente", d["_parcial"])

    def test_zero_legitimo_e_operacional(self):
        d = self.rodar([leitura("A", 5, 0, 0, 0), leitura("B", 10, 0.0, 0.0, 0.0)])
        self.assertEqual([e["mm1h"] for e in d["estacoes"]], [0, 0.0])
        self.assertEqual(d["_parcial"], [])

    def test_idade_e_classe(self):
        d = self.rodar([leitura("Atual", 5, 0), leitura("Atrasada", 45, 0),
                        leitura("Vencida", 90, 0), leitura("Velha", 7 * 60, 0), leitura("Teste 1", 5, 0)])
        classes = {e["nome"]: e["classe"] for e in d["estacoes"]}
        self.assertEqual(classes, {"Atual": "atual", "Atrasada": "atrasada", "Vencida": "vencida"})
        self.assertEqual(d["descartadas"], 2)  # mais de 6 h e estação de teste
        self.assertIn("1 de 3 leituras vencidas", d["_parcial"])

    def test_tudo_vencido_fica_degradado(self):
        d = self.rodar([leitura("A", 120, 0), leitura("B", 200, 0)])
        self.assertIn("nenhuma leitura com até 60 min", d["_parcial"])

    def test_tudo_com_mais_de_6h_falha(self):
        with self.assertRaises(RuntimeError):
            self.rodar([leitura("A", 7 * 60, 0)])


class Espera429(unittest.TestCase):
    def test_retry_after_em_segundos(self):
        self.assertEqual(coleta.espera_429(erro_429("7"), 0, 5), 7)

    def test_retry_after_tem_teto(self):
        self.assertEqual(coleta.espera_429(erro_429("600"), 0, 5), coleta.ESPERA_MAX)

    def test_retry_after_em_data(self):
        quando = email.utils.format_datetime(datetime.now(timezone.utc) + timedelta(seconds=30), usegmt=True)
        self.assertTrue(25 <= coleta.espera_429(erro_429(quando), 0, 5) <= 30)

    def test_sem_retry_after_espera_progressiva(self):
        e = erro_429()
        self.assertTrue(5 <= coleta.espera_429(e, 0, 5) <= 6)
        self.assertTrue(10 <= coleta.espera_429(e, 1, 5) <= 11)
        self.assertTrue(20 <= coleta.espera_429(e, 2, 5) <= 21)


class Rodada(unittest.TestCase):
    def setUp(self):
        self.esperas = []
        p = mock.patch.object(coleta.time, "sleep", side_effect=self.esperas.append)
        p.start()
        self.addCleanup(p.stop)

    def urlopen_falso(self, respostas):
        """respostas: função(url) -> objeto JSON, texto ou exceção."""
        def falso(req, timeout=0):
            r = respostas(req.full_url)
            if isinstance(r, Exception):
                raise r
            return resp(r)
        return falso

    def base(self, url):
        if "/15/query" in url:
            return arcgis([leitura("Morro do Estado", 5, 0.0, 2.0, 5.0)])
        if "/9/query" in url:
            return arcgis([{"attributes": {"tx_estagio": "VIGILÂNCIA", "dt_data": 1}}])
        if "/11/query" in url:
            return arcgis([{"attributes": {"tx_hoje": "x", "tx_amanhã": "y"}}])
        if "inmet" in url:
            return {"hoje": [], "futuro": []}
        if "cemaden" in url:
            est = [{"uf": "RJ", "tipoestacao": "Pluviométrica", "codestacao": str(i), "acumulado": 1.0,
                    "nomeestacao": "E%d" % i, "cidade": "NITERÓI", "latitude": -22.9, "longitude": -43.1}
                   for i in range(4)]
            return "estacoes(" + json.dumps([{"atualizado": "2026-12-17 18:00:00 UTC", "estacao": est}]) + ")"
        if "wind_speed_700hPa" in url:
            return {"hourly": {"time": ["t"], "wind_speed_700hPa": [1], "wind_direction_700hPa": [1],
                               "wind_speed_850hPa": [1], "wind_direction_850hPa": [1]}}
        if "open-meteo" in url:
            hourly = {"time": ["t"]}
            for m in coleta.MODELOS:
                hourly["precipitation_" + m] = [0.0]
            return [{"hourly": hourly} for _ in coleta.PONTOS]
        raise AssertionError("url inesperada: " + url)

    def coletar(self, respostas, saida=None):
        with mock.patch.object(coleta.urllib.request, "urlopen", side_effect=self.urlopen_falso(respostas)):
            return coleta.coletar(saida)

    def test_tudo_operacional(self):
        r = self.coletar(self.base)
        self.assertEqual(r["resumo"], {"operacional": 7, "degradado": 0, "indisponivel": 0})
        self.assertEqual(self.esperas, [])

    def test_indisponibilidade_parcial(self):
        def respostas(url):
            if "inmet" in url:
                return urllib.error.URLError("timeout")
            return self.base(url)
        r = self.coletar(respostas)
        f = r["fontes"]["avisos_inmet"]
        self.assertEqual((f["ok"], f["estado"]), (False, "indisponivel"))
        self.assertNotIn("dados", f)
        self.assertEqual(r["resumo"], {"operacional": 6, "degradado": 0, "indisponivel": 1})
        self.assertEqual(self.esperas, [5, 10])  # 3 tentativas, espera progressiva

    def test_429_com_retry_after_recupera_e_fica_degradado(self):
        fila = [erro_429("3")]

        def respostas(url):
            if "wind_speed_700hPa" in url and fila:
                return fila.pop(0)
            return self.base(url)
        r = self.coletar(respostas)
        f = r["fontes"]["vento_altitude"]
        self.assertEqual((f["ok"], f["estado"]), (True, "degradado"))
        self.assertIn("1 nova(s) tentativa(s)", f["motivos"])
        self.assertEqual(self.esperas, [3])

    def test_429_persistente_fica_indisponivel(self):
        def respostas(url):
            if "open-meteo" in url and "wind" not in url:
                return erro_429()
            return self.base(url)
        r = self.coletar(respostas)
        f = r["fontes"]["modelos"]
        self.assertEqual((f["ok"], f["estado"]), (False, "indisponivel"))
        self.assertIn("429", f["erro"])
        self.assertEqual(len(self.esperas), 2)
        self.assertTrue(5 <= self.esperas[0] <= 6 and 10 <= self.esperas[1] <= 11)

    def test_cemaden_com_muitas_sem_leitura_fica_degradado(self):
        def respostas(url):
            if "cemaden" in url:
                est = [{"uf": "RJ", "tipoestacao": "Pluviométrica", "codestacao": str(i),
                        "acumulado": None if i < 2 else 0.0, "nomeestacao": "E", "cidade": "C",
                        "latitude": -22.9, "longitude": -43.1} for i in range(4)]
                return "estacoes(" + json.dumps([{"atualizado": "x", "estacao": est}]) + ")"
            return self.base(url)
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            r = self.coletar(respostas, saida=pathlib.Path(tmp))
        f = r["fontes"]["cemaden_rj"]
        self.assertEqual(f["estado"], "degradado")
        self.assertEqual(f["dados"]["mm24h"], [["2", 0.0], ["3", 0.0]])  # zero legítimo mantido

    def test_nao_grava_campo_interno(self):
        r = self.coletar(self.base)
        for v in r["fontes"].values():
            self.assertNotIn("_parcial", v.get("dados", {}))


if __name__ == "__main__":
    unittest.main()
