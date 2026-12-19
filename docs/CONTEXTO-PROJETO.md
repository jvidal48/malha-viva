# Malha Viva: contexto do projeto

> Nota de integração de 19/12/2026. O conteúdo de 17/12 abaixo é histórico. Há uma demo no Sites. Este pacote de revisão inclui a Brisa, o mapa e uma nova regra experimental. Para o estado atual consulte [HANDOFF-GPT.md](HANDOFF-GPT.md).

Documento para pessoas e IAs entenderem o projeto lendo só o GitHub. Atualizado em 17/12/2026.
Legenda: **[verificado]** = conferido no código ou em teste real; **[a confirmar]** = ainda não testado.

## 1. O que é
Monitoramento complementar de chuva e risco de enchente por bairro, começando em Niterói (RJ) e indo para o estado do RJ. Junta pluviômetros públicos, previsão de modelos e alertas oficiais. **Não substitui a Defesa Civil**: o alerta oficial sempre prevalece. Regra do projeto: dado medido, modelo e estimativa aparecem rotulados como tal; nenhum número é inventado.

## 2. Onde está tudo
| Item | Onde | Situação |
|---|---|---|
| Repositório | https://github.com/jvidal48/malha-viva (público) | branch `main` = código; branch `data` = histórico do coletor |
| App de Niterói | `index.html` (arquivo único, ~130 KB) | abre direto no navegador; **não há app publicado** (GitHub Pages não ativado) |
| Coletor ("ponte") | `ponte/coleta.py` + `.github/workflows/ponte.yml` | no ar desde 10/12/2026 |
| Protótipos do estado | `prototipos/malha-viva-rj.html` (estado), `prototipos/malha-viva-radar.html` (Niterói com radar) | abrir no navegador do computador; dados ao vivo |
| Este documento | `docs/CONTEXTO-PROJETO.md` | referência compartilhada entre as IAs |
| Fora do repositório (de propósito) | `CLAUDE.md`, `HANDOFF.md`, `email-*.md`, backups `index.v*.html` | ficam só no computador do João (`.gitignore`) |

Não há ambiente de testes separado. Ler primeiro: este arquivo, `README.md`, `ponte/README.md`, `ponte/coleta.py`.

## 3. Arquitetura
- **App:** HTML + CSS + JavaScript puro, sem build, sem servidor, sem chave de API. Busca as fontes direto do navegador (todas com CORS aberto). Se uma fonte falha, usa o retrato salvo e avisa na tela.
- **Coletor:** Python só com biblioteca padrão, rodando no GitHub Actions. Grava `latest.json` e `history/AAAA-MM-DD.jsonl` (uma linha por rodada) na branch `data`. Fonte que falha fica `ok=false`, sem repetir dado antigo.
- **Custo atual:** zero (repositório público, runners padrão do GitHub).
- **Limitação principal [verificado]:** o cron pede uma rodada a cada 10 min, mas de 11 a 16/12/2026 o GitHub rodou só 9 vezes (1 a 2 por dia). Sem cadência confiável não há chuva de 1 h no estado nem backtest. Alternativas em estudo: Cloudflare Workers com Cron Trigger + banco D1; disparo externo do `workflow_dispatch`; Agendador de Tarefas no PC.
- Repositório público: o agendamento do GitHub para após 60 dias sem atividade.

## 3.1 Diagnóstico do coletor (17/12/2026) [verificado]
- De 11/12 00:25 UTC a 17/12 16:55 UTC houve **14 execuções**: 1 manual e 13 agendadas, cerca de 2 por dia, contra 144 por dia pedidas no cron.
- **Todas terminaram com sucesso** e duraram de 10 s a 2 min. Ou seja, a falha é de **agendamento**: o GitHub atrasa e descarta execuções agendadas. Não é falha de execução, de coleta nem de publicação.
- Maior buraco no dia da chuva de 16/12: entre 17:37 UTC e 23:35 UTC (14h37 a 20h35 de Brasília), sem nenhuma coleta.
- A execução de 17/12 16:54 UTC (13h54 de Brasília) levou ~2 min, consistente com as 3 tentativas do INMET antes do timeout.
- **Critério de sucesso fraco:** `coleta.py` termina com código 0 se pelo menos 1 fonte funcionar. Uma rodada sem pluviômetros aparece como sucesso no Actions. A falha de cada fonte só vira `::warning::` no log e `ok=false` no JSON.
- **Estado por fonte (desde 17/12):** cada fonte sai como `operacional`, `degradado` (respondeu, mas precisou de nova tentativa ou veio parcial: leituras vencidas, valores ausentes, mais de 25% do Cemaden sem leitura, modelo sem dados) ou `indisponivel` (falhou). A rodada traz `resumo` com a contagem. `ok` continua igual (true nos dois primeiros).
- **HTTP 429:** obedece `Retry-After` (segundos ou data, teto de 60 s); sem ele, espera 5, 10 s com variação aleatória. Outros erros: 5 e 10 s.
- **Execução manual de 17/12 18:18 UTC (pós-commit `6823373`):** sucesso, 5 de 7 fontes. `cemaden_rj` ok: 352 pluviômetros cadastrados no RJ (83 cidades, todos com coordenadas), **205 com leitura e 147 sem leitura** (42%). As estações hidrológicas do Cemaden não são coletadas ainda. `modelos` e `vento_altitude` falharam com **HTTP 429 (Too Many Requests) do Open-Meteo** a partir do runner do GitHub (IP compartilhado), o que é outro risco da infraestrutura atual.
- Decisão sobre trocar o disparador (Cloudflare, disparo externo, PC): em estudo pelo ChatGPT. Nada foi migrado.

## 4. Fontes de dados
| Fonte | Endereço | O que traz | Auth | Uso comercial | Situação |
|---|---|---|---|---|---|
| Defesa Civil de Niterói (ArcGIS) | `services8.arcgis.com/TpaOLI1HCh5AcRQB/ArcGIS/rest/services/Grouplayer_SVIDA_SMDCG/FeatureServer` | camada 15 pluviômetros (1 h, 4 h, 24 h, 96 h; ~30 ativos), 9 estágio, 11 boletim, 12 sirenes, 14 pontos de apoio | não | sem termos publicados; autorização ainda não pedida | em uso [verificado]. A camada 15 também tem estações de nível de rio/canal paradas desde ago/2026 e 2 estações "Teste" |
| Cemaden | `resources.cemaden.gov.br/dados/311_24.json` (JSONP `estacoes(...)`) | Brasil todo, ~2,2 MB; no RJ 352 pluviômetros em 83 cidades; **só acumulado de 24 h**; hora em UTC | não | a confirmar | no protótipo do estado [verificado em 15/12]; no coletor (código pronto, ainda sem rodar no GitHub) |
| INMET avisos | `apiprevmet3.inmet.gov.br/avisos/ativos` | avisos ativos por município | não | a confirmar | em uso; já falhou em teste (timeout de 7 s) |
| Open-Meteo | `api.open-meteo.com/v1/forecast`, `archive-api.open-meteo.com` | previsão (ECMWF IFS 0,25°, GFS, ICON), vento 850/700 hPa, histórico 2000–2026 (reanálise, não pluviômetro) | não | **só não comercial** no gratuito; CC BY 4.0 | em uso |
| NASA GIBS | `gibs.earthdata.nasa.gov` (WMS EPSG:4326) | GOES-East ABI Banda 13 infravermelho, 10 em 10 min, atraso ~30 min | não | a confirmar | em uso, só como contexto |
| RainViewer | `api.rainviewer.com/public/weather-maps.json` | radar das últimas 2 h, 13 quadros; sem nowcast/satélite; baixa resolução de perto | não | **só pessoal/educacional** desde jan/2026 | só nos protótipos |
| Alerta Rio | `alertario.rio.rj.gov.br/upload/Mapa/mc.json` | 33 estações da capital, chuva de 5 min a 96 h | não | **proíbe uso comercial/divulgação sem autorização** | encontrado, não integrado; sem CORS |

**Pesquisadas e não usadas (até agora):** GOES-19 RRQPE (NOAA, NetCDF; precisa de processamento no coletor), IMERG (atraso ~4–5 h, cadastro), MERGE/INPE (só diário), API-REDEMET (radar oficial; cadastro pendente), INMET estações (sem endpoint documentado), Open-Meteo Marine (grade de ~8 km, só indicador), Marinha/tábua de maré (só PDF, Niterói não listado), CPTEC WRF/Eta (FTP, sem API), radares do Cemaden (não cobrem o RJ).

## 5. Como a previsão funciona (`index.html`)
- **Campo de chuva (`idw`, linha ~950):** interpolação pelo inverso da distância ao **cubo**, peso w = 1/d³, com distância em km (longitude corrigida por `KX`). A menos de 0,3 km de uma estação, usa o valor da estação. Fora de 5 km da estação mais próxima, o ponto fica sem valor. O valor interpolado é a chuva da **última hora** (mm).
- **Vento que empurra a chuva (`tryNowcast`, `steerVec`):** média vetorial do vento de 850 e 700 hPa (Open-Meteo, 1 ponto: -22,883, -43,104). Sem esse dado, usa o vento de superfície e avisa que é aproximação.
- **Chegada por bairro (`computeEta`):** se no centro do bairro a chuva estimada é ≥ 0,3 mm, é "chovendo agora". Senão, com vento ≥ 3 km/h, procura de 5 em 5 min até 120 min o ponto "contra o vento" (deslocamento = vento × tempo) com chuva ≥ 0,5 mm; o primeiro achado vira a hora estimada de chegada.
- **Confiança (`confOf`):** 0,6 × proximidade (≤ 2,5 km → 1; ≤ 5 km → 0,6; acima → 0,3) + 0,4 × concordância dos 3 modelos (fração que prevê ≥ 0,5 mm em 3 h). Alta ≥ 0,75; média ≥ 0,5; baixa abaixo.
- **Valor ausente:** fica nulo (mostrado como —) e sai dos cálculos daquele campo. Zero é zero.
- **Idade das leituras (`AGE_CFG` no app, `IDADE` no coletor, em minutos):** até 20 = atual; até 60 = atrasada (usada, sinalizada); até 360 = vencida (aparece esmaecida na aba Dados, fica fora de todas as estimativas atuais: interpolação, chegada, contagens, relatório, acerto); acima de 360 ou nome com "teste" = descartada. Cada leitura mostra a própria idade.
- **"Última hora", não "agora":** o pluviômetro informa o acumulado da última hora. O app diz "chuva registrada na última hora" e não afirma que chove neste momento. A chegada da chuva é rotulada como **experimental**.
- **Observação do teste:** com só 1 estação molhada (2,4 mm em 1 h), a interpolação marcou 39 bairros como "chuva na última hora", porque qualquer ponto a até 5 km herda o valor. Vale revisar o raio e o limiar (0,3 mm) na auditoria dos algoritmos.
- **Índice de atenção diário:** nível pela chuva do dia e de 3 dias, com limiares dos percentis do histórico de 26 anos (modelado). É demonstração e os limiares são editáveis. Referência local: estudo da UFF com 41 mm em 24 h como limite crítico para Niterói.
- **Acerto (`btRecord`/`btEval`):** a cada 10 min registra se cada estação deve receber chuva em até 60 min e compara 55–75 min depois (acerto, alarme falso, perda). Fica só no `localStorage` do navegador. **Não há medição de precisão consolidada.**
- **Limites:** a chuva só é transportada; não nasce, cresce nem some. Fora da área dos pluviômetros não há dado. Temperatura, vento e chuva diária por bairro são de modelo.

## 6. Funcionalidades
| Funcionalidade | Situação |
|---|---|
| Satélite (nuvens) | implementado |
| Previsão por bairro, chegada da chuva, relatório por bairro, modos Morador/Empresa/Defesa Civil | implementado (Niterói) |
| Histórico de chuva | parcial (modelo 2000–2026; histórico medido começando no coletor) |
| Radar, mapa do estado, previsão no ponto clicado | protótipo |
| Risco de enchente | parcial (índice de demonstração) |
| Rios, canais, marés, deslizamentos, bacias | planejado / não estudado |
| Geolocalização, favoritos, notificações, WhatsApp, PWA, relatos colaborativos, API própria, dashboard empresarial | não implementado |
| Agente de IA | planejado (hoje só um resumo por regras no protótipo) |
| Sensores próprios | planejado (boias de nível e pluviômetros comunitários) |

## 7. Pendências antes de publicar como serviço
1. Coletor com cadência confiável.
2. Autorização de uso: Defesa Civil de Niterói e Alerta Rio.
3. Fontes com uso comercial permitido (previsão e radar).
4. Validar o acerto da previsão com histórico medido.
5. Definir quem paga.

## 7.0 Testes
- Coletor: `python -m unittest ponte/test_coleta.py` (15 testes, sem internet): nulo, zero, idade, tudo vencido, 429 com e sem `Retry-After`, indisponibilidade parcial, Cemaden parcial.
- App: `python testes/test_app.py` (Playwright + Chrome, dados simulados): nulo, zero, atrasada, vencida, descartada, teste, fontes fora do ar, todas vencidas, retrato; cada aba em 1100 e 390 px sem erro e sem rolagem lateral.

## 7.1 Como executar
- **App:** abrir `index.html` no navegador do computador (precisa de internet).
- **Protótipos:** abrir os arquivos de `prototipos/` no navegador.
- **Coletor local:** `python ponte/coleta.py --saida dados` (Python 3, sem dependências). Gera `dados/latest.json`, `dados/history/` e `dados/cemaden_rj_estacoes.json`.
- **Coletor no GitHub:** Actions > `ponte` > Run workflow. O resultado vai para a branch `data`.

## 7.2 Roadmap
1. Base de dados: coletor confiável, Cemaden no histórico.
2. Mapa do estado: chuva de 1 h, 24 h e 96 h; Alerta Rio e INEA (com autorização); camadas de encosta e maré.
3. Agente de IA: alerta em linguagem simples, aviso pelo WhatsApp, relatório de evento.
4. Sensores próprios: boias de nível em rios e canais, pluviômetros comunitários, dado calibrado.

## 7.3 Perguntas de pesquisa (para o ChatGPT)
1. Qual agendador gratuito roda a cada 10 min de forma confiável e guarda histórico?
2. INEA e ANA têm endpoint aberto de nível de rio no RJ?
3. Onde ficam e o que medem as 10 estações hidrológicas do Cemaden no RJ?
4. pySTEPS ou fluxo óptico melhoram a chegada da chuva em relação ao transporte pelo vento?
5. Qual fonte de previsão e radar permite uso comercial a custo baixo?
6. As cartas de suscetibilidade do SGB para o RJ podem virar camada no mapa?
7. Há histórico público de alagamentos e deslizamentos de Niterói para validar o índice?
8. Como Prefeitura de Niterói e Alerta Rio liberam dados para terceiros?
9. Custo e funcionamento de um sensor de nível barato (ultrassônico, LoRa).
10. Quem já paga por alerta de chuva no Brasil, e quanto?

## 8. Regras para quem colaborar
Sem chave, senha ou token no código (segredos só nos secrets do GitHub). Rotular medido × modelo × estimativa. Não inventar número. Citar as fontes. Não mudar a visibilidade do repositório.
