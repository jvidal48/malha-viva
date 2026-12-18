# Malha Viva • sábado 19/12/2026

João aprova as decisões. Claude implementa em branch isolada. Se a data pretendida for 20/12, é domingo. Sem aprovação, ficar em testes e simulações. Não repetir correções de nulos, idade, textos, estados ou 429.

| Ordem e arquivo | Mudança | Aceitação | Risco |
|---|---|---|---|
| 1. ponte/test_coleta.py e testes/test_app.py | Trocar /tmp/teste_ponte fixo por tempfile.TemporaryDirectory() no teste Cemaden. Permitir navegador configurável mantendo Chrome atual como padrão. | 15 testes passam em diretório limpo. Playwright passa em 1100 e 390 px, sem erro de página ou rolagem lateral. | Falso negativo por máquina ou pasta residual. |
| 2. ponte/coleta.py e .github/workflows/ponte.yml | Input opcional slot_utc, run_id, deduplicação e registro de falha total. Preservar formato e horários originais. | Duas chamadas com mesmo slot gravam uma linha. Testar virada UTC, manual sem slot, falha total e recuperação. | Duplicar ou esconder falhas. |
| 3. infra/disparo/worker.mjs e wrangler.toml | Aplicar D1 de DECISOES-TECNICAS.md somente com autorização. Testar POST simulado antes do deploy. | 200 com ID, 204 sem corpo, 401, 429 e timeout tratados. Confirmar primeira linha em data. Iniciar medição de 24 h e monitor independente. | Fila, token, cron duplicado. Reverter se houver lacuna acima de 20 min. |
| 4. ponte/coleta.py e ponte/test_coleta.py | Inventariar tipos dos blocos do JSONP na mesma consulta. Separar hidrológicas e contabilizar nulos, ausentes, inválidos, duplicados e zeros. | Massa sintética com dois blocos e código repetido. Zero mantido. Sem nível inferido do acumulado. Conferir lista real com o mapa e documentar divergências. | Duplicar códigos ou confundir grandezas. |
| 5. index.html e testes/test_app.py | Criar função experimental pura com regra da pesquisa 2. Comparar com IDW antigo em paralelo, sem ativar no mapa público. | Com geometria de 17/12, isolado 27→2 e misto 39→4. Testar limites 1/3 km e 0,5 mm, vizinhos ausentes e ordem invertida. Sem regressão em ETA, mapa ou aviso oficial. | Redução de área sem ganho real de precisão. |
| 6. docs/CONTEXTO-PROJETO.md | Atualizar situação do Cemaden, registrar resultados, versões e pendências. | Retornar commit, run_id, horários, contagens e testes realmente executados. | Marcar piloto como aprovado cedo demais. |

## Comandos na raiz

~~~sh
python -m unittest ponte/test_coleta.py
python testes/test_app.py
~~~

**Reprodução independente.** Em 17/12, 14/15 em ambiente limpo e 15/15 após criar a pasta esperada. A falha foi FileNotFoundError no teste de cadastro, sem evidência de falha em produção. Playwright bloqueado por falta do executável Chrome/Chromium neste ambiente. Geometria e IDW simulados separadamente em Node. O teste de texto com all(...) também aceita lista vazia. Adicionar confirmação dos nomes esperados.

**Se faltar tempo**, concluir 1–3 e deixar 4–5 em testes. Sem compra de sensores, publicação de índice de risco, migração de banco ou contato externo.
