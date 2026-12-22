# Malha Viva · Pré-lançamento de 22/12/2026

O commit 3695ac6 é o espelho da versão 29 do Sites, origem f43a426d3a6aa9afe6ab31c4a3dfdf182f385c24. Os dois têm a árvore Git 47dbcb22b47cd5b02f6f4e147665ccaa6ee7d3d4. O build reproduziu o diretório dist da cópia publicada. A versão inclui a expansão regional, rotas e painel Mais. Não há número de rodada editorial confiável no registro de publicação. O histórico anterior da main contém arquivos de outro layout. Não mesclar a branch inteira sem reconciliar coletor, documentação e workflows.

## Primeira tela em Chromium, 390 × 720

| Cidade | Antes | Depois |
|---|---|---|
| Niterói | ![Antes Niterói](antes-nit.png) | ![Depois Niterói](depois-nit.png) |
| Rio | ![Antes Rio](antes-rio.png) | ![Depois Rio](depois-rio.png) |
| São Gonçalo | ![Antes São Gonçalo](antes-sg.png) | ![Depois São Gonçalo](depois-sg.png) |

Capturas locais dos dois builds na mesma URL relativa, sem hash. O anterior abria o mapa. Niterói usa Icaraí, histórico de 22/12 às 11h15 de Brasília, convertido para o formato dos serviços, e a resposta Open-Meteo da mesma hora. As cidades regionais usam Centro, Cemaden e COR às 11h27, com previsão indisponível no ensaio e consulta do INMET sem confirmação. Não houve publicação. [Tela offline](offline.png) e [Precisão parcial](precisao.png).

## Como conferir

Rode na raiz com Node 24.

```sh
bash testes/verificar-site.sh
node testes/nivel.mjs evidencias/serie.ndjson
node testes/reproduzir.mjs /caminho/da/branch-data/history
```

[Saída](testes.txt). Em cada linha de serie.ndjson estão horário da coleta UTC, estágio, avisos do dia e acumulados horários numéricos válidos de até 60 minutos. A série foi conferida com os JSONL da branch data. A janela começa em 19/12 à meia-noite de Brasília e acaba em 22/12 às 11h15min45s. Cada observação vale até a próxima, limitada a 15 minutos. Intervalos restantes são lacunas. A última observação fecha a janela. As cores indicam o que seria exibido com as fontes disponíveis. Se falta fonte e nenhuma condição dispara, o intervalo é inconclusivo. Uma fonte ausente pode esconder um nível mais alto.

O arquivo histórico identifica avisos de hoje sem horas de vigência. O cálculo usa a severidade observada na coleta. Na tela, início futuro e término conhecido são respeitados. Atenção com menos de 0,5 mm fica amarela, inclusive sem medição disponível. Sem medição continua inconclusivo para chuva local. O vermelho prevalece e pode ser disparado só por medição. COR.Rio mantém sua própria escala e São Gonçalo não tem estágio municipal automático.

A precisão compara 19 a 21/12, em pares estação/hora completos, com limiar de 0,1 mm. A referência perde todas as chuvas, sem falsos alarmes. Os resultados representam apenas os pares disponíveis. A aba usa 30 dias completos e informa falhas e cobertura.

## Por que o Rio pode ter zero

[Recorte do Cemaden](cemaden.csv) obtido em 22/12 às 14h27min26s UTC no [serviço oficial](https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?uf=RJ). Rio teve 17 horários vencidos, 10 recentes com traço e um acumulado numérico válido. São Gonçalo teve cinco vencidos e um traço recente. A tela conta acumulados de 1 h, não conexões. O traço não é zero. O serviço atualiza horários inclusive sem acumulado numérico. Não há evidência de paralisação total ou de transmissão exclusiva durante chuva. Sem a resposta bruta do instante original, a causa exata do 0/28 permanece aberta. O leitor agora aceita IDs e acumulados numéricos em texto e preserva valores ausentes.

## Limites

Sem teste físico de instalação ou de envio de SMS. A reabertura offline exige uma visita online anterior. O service worker guarda somente arquivos públicos e a interface preserva o horário da última leitura. As APIs ficam fora do cache. A imagem Open Graph usa a capa já existente no endereço de produção. O cartão real no WhatsApp depende da publicação e atualização do cache externo.

[SMS da Defesa Civil](https://www.gov.br/pt-br/servicos/solicitar-cadastro-para-recebimento-de-avisos-e-alertas-de-desastres) · [Hospedagem Sites](https://learn.chatgpt.com/docs/sites/usage-and-cost?site_variant=chatgpt). Na consulta de 22/12, gratuidade até 31/01/2027 e cobrança prevista do excedente em 01/02. Plus inclui 125 créditos mensais compartilhados entre Sites. Um site com armazenamento consome cerca de 25 créditos por mês antes de tráfego e volume armazenado.
