# Malha Viva · Correção pós-auditoria

Branch pre-lancamento, origem 75f30f93046a19cf029b3452f4b749b362d05b89. Execução local em Chromium. Nenhuma chamada telefônica feita e nenhum cenário enviado ao site público.

## Capturas a 390 × 720

Dados simulados para testar a interface. As imagens mostram o primeiro quadro sem rolagem.

| Caso | Evidências |
|---|---|
| 1. Vermelho salvo, sem rede, reabertura | [Último aviso e horário](01-offline.png) |
| 2. COR.Rio | [Estágio 1](02-cor-1.png) · [Estágio 2](02-cor-2.png) · [Estágio 3](02-cor-3.png) · [Estágio 4](02-cor-4.png) · [Estágio 5](02-cor-5.png) |
| 3. Alerta máximo ao abrir | [Atalhos 199, 193 e apoio](03-alerta-maximo.png) |
| 4. O que fazer | [Sem aviso](04-sem-aviso.png) · [Amarelo seco](04-amarelo.png) · [Vermelho](03-alerta-maximo.png) · [Sem rede](01-offline.png) |
| 5. INMET Perigo com início futuro no dia | [Faixa amarela e início às 12h15](05-futuro.png) |

## Execução

[Base original](antes.txt) · [Revisão de ed2fd2c](intermediario.txt) · [Após correção](depois.txt) · [Suíte Node e histórico](suite.txt) · [Regressão com respostas arquivadas](regressao.txt)

As três cidades passaram pela matriz de 360, 390, 768 e 1100 px de largura por 720 px de altura. O teste da versão original falhou em 104 verificações. A versão ed2fd2c falhou em 12 casos de bairro sem leitura local com estação distante marcando zero. Na correção, 144 passaram, incluindo 12 verificações adicionais do destino do atalho que só executam quando o elemento existe. O teste offline desativa a rede, fecha a aba e abre outra no mesmo contexto com o service worker instalado. Não simula o encerramento do sistema operacional. Os destinos externos dos atalhos não foram testados em celulares físicos.

Para reproduzir, use Node 24 e Python com Playwright. Defina CHROMIUM com o caminho do executável. Para a comparação, primeiro compile o commit original em uma cópia separada. Na versão corrigida, execute a partir da raiz.

```sh
bash testes/verificar-site.sh
python testes/auditoria.py /caminho/da/base/dist/client
python testes/auditoria.py
node testes/reproduzir.mjs /caminho/da/branch-data/history
```

A execução contra a base retorna código de erro de propósito. O último comando usa o arquivo histórico da branch data até o corte indicado no script.

## Decisões e limites

- A cor usa a rede municipal. Para informar que não há chuva medida no bairro, a tela exige uma estação local com leitura zero e até 20 minutos de idade, sem chuva registrada nas demais estações válidas. Um zero distante, isoladamente, mantém a medição local inconclusiva.

- Uma cor salva vale por menos de seis horas desde a coleta, sem renovar o relógio em caso de falha. Avisos antigos sem cor recebem amarelo. O horário exibido usa Brasília. No Rio, o COR participa da mesma regra de prioridade por gravidade.
- Em Niterói o atalho ativa a camada de apoio do mapa. No Rio abre a [camada municipal no ArcGIS](https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Defesa_Civil/Defesa_Civil/FeatureServer/1). Em São Gonçalo abre a [página de rotas e pontos de apoio](https://www.pmsg.rj.gov.br/defesa-civil-2/rota-segura-e-ponto-de-apoio/). Os dois destinos externos dependem de rede.
- Sem teto especificado, o limite inicial é de 10.000 eventos por dia de Brasília, contando todas as cidades e tipos numa instrução SQL atômica. A API devolve 429 no excedente. A tabela de eventos só tem dia, cidade, tipo e contador. O teto não limita requisições, consultas ou custos do provedor.
- O contato de privacidade usa o canal público existente no GitHub com aviso para não incluir dados pessoais. Não foi fornecido um canal privado.
- [Documentação de custos do Sites](https://learn.chatgpt.com/docs/sites/usage-and-cost?site_variant=chatgpt) consultada em 22/12/2026. A OpenAI prevê cobrança acima da franquia em 01/02/2027. A página não documenta um teto rígido configurável para o Plus. Não se pode garantir gasto zero com base nessa documentação.
