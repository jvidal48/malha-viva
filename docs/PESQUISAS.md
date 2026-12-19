# Malha Viva • Evidências e hipóteses
19 de dezembro de 2026 · Niterói, RJ

## O que foi conferido no projeto

| Evidência | Resultado | Como conferir |
|---|---|---|
| Versões | A comparação de `main` com `a9a126606b8619890a13979d1a989d86e303bec2` retornou referências idênticas. A base visual foi a versão 13 do Sites, commit `2e127de5f941606346fdfe6a964cc86ad1e86cb8`. | [Commit do GitHub](https://github.com/jvidal48/malha-viva/commit/a9a126606b8619890a13979d1a989d86e303bec2) e [site público](https://malha-viva-niteroi-demo.grandmandrill16.chatgpt.site/) |
| Cadência solicitada | Seis horários por hora, ou 144 por dia. O workflow já aceita disparo manual e grava na branch data. | [Workflow original](https://github.com/jvidal48/malha-viva/blob/a9a1266/.github/workflows/ponte.yml) |
| Gravações em 18/12/2026 UTC | Cinco registros, em cinco faixas distintas de dez minutos. Nas cinco havia pelo menos uma leitura de 1 h utilizável segundo a classificação gravada. Maior intervalo de 6 h 02 min 27 s, entre 05:48:45 e 11:51:12 UTC. | [Arquivo diário](https://github.com/jvidal48/malha-viva/blob/data/history/2026-12-18.jsonl) · blob Git `5c0b519b6e62f8193e7d87e9c53c1912264ed2f8` |
| Sucesso parcial | O coletor retorna código zero com ao menos uma fonte bem-sucedida. Uma execução verde pode não ter nenhum pluviômetro utilizável. | [Funções coletar e main](https://github.com/jvidal48/malha-viva/blob/a9a1266/ponte/coleta.py) |
| Diagnóstico anterior | O relato de cerca de quatro execuções por dia é uma aproximação do João. O documento de 17/12 registra outro intervalo de observação. Uma linha de histórico indica gravação, sem distinguir disparo manual de agendado. | [Contexto original](https://github.com/jvidal48/malha-viva/blob/a9a1266/docs/CONTEXTO-PROJETO.md) |

## Documentação consultada

- [GitHub, evento schedule](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Em períodos de carga, execuções podem atrasar ou ser descartadas. A documentação sustenta esse mecanismo possível. O histórico diário sozinho não identifica a causa de cada lacuna.
- [GitHub, disparar um workflow](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event). O identificador pode ser o nome do arquivo. A chamada exige uma referência e permissão de escrita em Actions. O script usa o caminho do repositório, o arquivo ponte.yml e a referência main. [Gestão de tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens).
- [Cobrança do GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions). A recomendação considera o repositório público e o runner padrão Ubuntu já configurado. Reavaliar se qualquer um mudar.
- [Apps Script, agendamento](https://developers.google.com/apps-script/reference/script/clock-trigger-builder#everyMinutes(Integer)). O intervalo de dez minutos é aceito. [Cotas](https://developers.google.com/apps-script/guides/services/quotas) para conta pessoal na consulta incluem 20.000 chamadas de URL e 90 minutos de execução de gatilhos por dia. Uma chamada por disparo soma nominalmente 144 por dia. Os limites são compartilhados por usuário, sujeitos a alteração. O tempo real de execução precisa ser medido.
- [Gatilhos instaláveis](https://developers.google.com/apps-script/guides/triggers/installable), [propriedades](https://developers.google.com/apps-script/guides/properties) e [requisições HTTP](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app). O gatilho usa a conta do criador. Propriedades do script são compartilhadas no projeto. O projeto deve ficar privado e sem editores adicionais.
- [Esri, ponderação pelo inverso da distância](https://pro.arcgis.com/en/pro-app/latest/help/analysis/geostatistical-analyst/how-inverse-distance-weighted-interpolation-works.htm). A potência, a vizinhança e a quantidade de pontos afetam a superfície interpolada. Essa referência explica o método. Os parâmetros abaixo são hipóteses específicas do Malha Viva.

## Por que uma estação espalhava chuva

No [código anterior](https://github.com/jvidal48/malha-viva/blob/a9a1266/index.html), a média normalizada com uma única leitura vale `(w × 2,4) / w = 2,4` para qualquer distância com peso positivo. A função somava inclusive pontos além de 5 km. O corte posterior usava só a distância até o mais próximo. Aumentar a potência ou trocar 0,3 por 0,5 mm isoladamente não resolve isso.

### Hipótese implementada para revisão

1. Conservar peso 1/d³, restringindo a soma a um raio real de 2 km. Isso limita a influência entre áreas distantes. O raio ainda precisa de calibração.
2. Até 300 m, manter o acumulado do ponto mais próximo para a estimativa local de base. É uma exceção de proximidade, sem transportar uma estação isolada pelo vento.
3. Classificar a média usando 0,5 mm em 1 h. Duas posições do mesmo lado do limiar que a estimativa dão confiança normal. Se a categoria estimada tiver só uma posição de apoio, exibir baixa confiança e distinguir leitura única de divergência.
4. Nenhum ponto válido em 2 km significa sem dado. Zero é uma leitura válida.
5. O deslocamento continua exigindo duas posições concordantes na origem deslocada. Sem leitura no destino não se calcula chegada. Um ponto sozinho nunca avança pelo vento.

## Resultado reproduzível

Execute `node testes/idw.mjs`. A bateria usa os 52 centros do aplicativo, inclusive os pontos substitutos usados quando o centroide cai fora da geometria do bairro. A quantidade indicada é de centros classificados, não de moradores afetados.

| Único ponto com 2,4 mm, demais ausentes | Regra anterior | Regra nova |
|---|---:|---:|
| Travessa Beltrão | 38 | 10 |
| Morro do Bumba | 35 | 7 |
| Pé Pequeno | 33 | 9 |
| Ponto artificial em latitude −22,906 e longitude −43,088 | 39 | 9 |

Os 39 relatados não foram reproduzidos com uma única estação dentre as 30 cadastradas. A posição artificial foi escolhida para reproduzir essa contagem com a regra antiga. Não representa uma estação observada. O máximo entre as 30 posições passou de 38 para 1. Nenhuma estação isolada gerou chegada futura. Há também controle positivo com dois pontos molhados e vento simulado.

**Alcance da evidência.** O teste comprova a restrição espacial no cenário construído. Ainda não demonstra ganho de acerto meteorológico. Os centros atingidos por uma estação isolada têm baixa confiança. A contagem não significa chuva em todo o bairro. Para calibrar, guardar previsões emitidas antes do evento, omitir cada estação-alvo, comparar por episódio e bairro, registrar cobertura, falsos alarmes, perdas e quantidade de casos sem suporte. Separar dias de ajuste dos dias de avaliação. Nunca converter abstenções em acertos.


As fontes oficiais de hospedagem, API e licenças estão reunidas na [revisão de lançamento](DECISOES-TECNICAS.md). O ensaio adicional com 20 mm em 1 h verifica cada um dos 52 centros para cada origem, inclusive a sintética. Os dados de teste não descrevem chuva observada.
