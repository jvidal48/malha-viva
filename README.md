# Malha Viva Niterói

> A versão integrada usa o index da raiz. As avaliações são privadas por convite e precisam de Worker, DB e expurgo diário. Veja a [revisão 3](docs/RODADA-3.md). A cadência de 10 minutos é uma meta. Consulte [origem e testes](docs/HANDOFF-GPT.md), [evidências](docs/PESQUISAS.md) e [ativação do disparador](docs/DECISOES-TECNICAS.md).

Monitoramento complementar de chuva por bairro em Niterói (RJ). A interface abre pelo index da raiz. Para a versão completa, execute `bash scripts/build.sh` e use o Worker com DB e os arquivos de dist/client. O GitHub é a fonte oficial. O chatgpt.site é uma demonstração anterior.

**Não substitui os avisos oficiais.** Em emergência: Defesa Civil 199, Bombeiros 193. O mapa de chuva é uma estimativa do Malha Viva, não é radar.

## Ponte
O agendamento solicita uma coleta a cada 10 minutos e guarda o histórico na branch `data`. Detalhes em [ponte/README.md](ponte/README.md).

## Fontes e créditos
- Pluviômetros, estágio e boletim: Defesa Civil de Niterói (Prefeitura de Niterói). O serviço não tem termos de uso publicados.
- Avisos: INMET.
- Previsão e histórico: [Open-Meteo](https://open-meteo.com/), dados CC BY 4.0, API gratuita para uso não comercial.
- Imagem de satélite: NASA GIBS, satélite GOES-East (NOAA).

Os dados pertencem às respectivas fontes e podem conter erros ou atrasos.
