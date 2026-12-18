# Malha Viva • Pesquisa de pré-lançamento | 17/12/2026

Base consultada em 17/12, rodada de corte 18:37:32 UTC. [Contexto](https://github.com/jvidal48/malha-viva/blob/main/docs/CONTEXTO-PROJETO.md) · [Código](https://github.com/jvidal48/malha-viva/blob/main/index.html) · [Histórico do dia](https://github.com/jvidal48/malha-viva/blob/data/history/2026-12-17.jsonl). Os links das branches podem mudar. Recomendações sujeitas ao João. Alerta oficial sempre em primeiro plano.

## 1. Disparo e histórico

**Fato.** Contei 16 linhas nos [JSONL de 11 a 17/12](https://github.com/jvidal48/malha-viva/tree/data/history), incluindo dias parciais. Entre 12 e 16 foram 9 de 720 janelas esperadas. Linhas gravadas não identificam execuções descartadas. O [workflow](https://github.com/jvidal48/malha-viva/blob/main/.github/workflows/ponte.yml) já aceita dispatch, tem concorrência controlada e timeout de 8 min. O [GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) admite atrasos e descartes.

**Proposta.** Worker agendado só para disparar o Python existente. Medir disparo, fila, coleta e gravação separadamente. Ver comparação e comandos em DECISOES-TECNICAS.md.

**Incógnita.** Frequência efetiva e causas dos 429. Trocar o relógio mantém o runner e sua saída de rede. A resposta 429 não prova a hipótese de IP compartilhado.

## 2. Chuva por bairro

**Reprodução.** Executei a geometria e o IDW do app em Node nos 52 pontos representativos. O [teste misto](https://github.com/jvidal48/malha-viva/blob/main/testes/test_app.py) contém três valores válidos de 1 h. Maceió, com 45 min, ainda participa. O teste atual verifica o texto e não limita a área marcada.

| Entrada | Atual | Simulação proposta |
|---|---:|---:|
| Morro do Estado 2,4 mm, sozinho | 27 | 2 |
| Acima + Cavalão 0 | 30 | não simulada |
| Acima + Maceió 0,5 mm | 39 | 4 |

**Diagnóstico.** Os 5 km limitam a distância à estação mais próxima. Todas as estações entram na média, inclusive distantes. Um zero pode habilitar novos bairros. Com uma única leitura, o peso cancela na divisão, logo mudar apenas o expoente não resolve.

**Hipótese testada.** Usar apenas pontos válidos até 3 km do alvo, ordenados por distância, manter 1/d³ e prioridade do ponto mais próximo a menos de 300 m. Exigir IDW ≥0,5 mm/1 h e suporte de dois códigos distintos com ≥0,5 mm ou um desses a até 1 km. No último caso indicar evidência local isolada. Sem vizinho ou com sinal positivo sem suporte, retornar cobertura insuficiente, nunca zero automático. Manter valor medido na estação mesmo abaixo do limiar. Os 1 km limitam propagação isolada, 3 km permitem corroborar, 0,5 reaproveita o limiar da chegada. Não são limites físicos calibrados.

**Resultado experimental.** Sozinho, Ingá e Morro do Estado. Misto acrescenta Maceió e Largo da Batalha. Isso mede alcance, não acurácia. Antes de publicar, ocultar cada estação por vez em eventos independentes, comparar estimativa à leitura retirada no mesmo horário, medir detecção, falsos alarmes e abstenções. Comparar a cobertura igual e reservar tempestades inteiras para validação. Não promover se o ganho depender só de omitir casos.

## 3. Níveis de rios

| Fonte confirmada | Acesso e formato | Próxima integração proposta |
|---|---|---|
| [Cemaden](https://mapainterativo.cemaden.gov.br/) | [311_24.json](https://resources.cemaden.gov.br/dados/311_24.json), JSONP estacoes([...]) conforme [coletor](https://github.com/jvidal48/malha-viva/blob/main/ponte/coleta.py). Download histórico hidrológico pelo mapa | Reaproveitar a mesma resposta, listar tipos em todos os blocos, filtrar UF RJ, deduplicar código e inventariar nome, município, coordenadas, campos, unidade e hora. |
| [INEA](https://www.inea.rj.gov.br/ar-agua-e-solo/alerta-de-cheias/) | [Histórico oficial](https://drive.google.com/drive/folders/1jOfCAhb8llozzsAOE-KW9NJYC_ivcgNx?usp=share_link), índice XLSX, chuva e nível telemétricos a cada 15 min. [Manual](https://www.inea.rj.gov.br/wp-content/uploads/2025/07/Orienta%C3%A7%C3%B5es_Drive.pdf) | Importação histórica por estação. Horário local até 2014 e UTC a partir de 2015. Confirmar formato por arquivo e solicitar serviço operacional. |
| [ANA](https://www.ana.gov.br/hidrowebservice/swagger-ui/index.html) | REST, base https://www.ana.gov.br/hidrowebservice e GET /EstacoesTelemetricas/HidroinfoanaSerieTelemetricaDetalhada/v1. [Acesso solicitado à ANA](https://www.snirh.gov.br/hidroweb/acesso-api) | Validar autenticação, parâmetros, resposta e unidade com amostra autorizada. Selecionar estações pela bacia e disponibilidade, não só pelo município. |

**Pendências.** Não consegui ler o JSONP bruto diretamente. As cerca de dez hidrológicas são relato do Claude. Quantidade, nomes e grandezas não verificados. O cadastro publicado filtra apenas pluviométricas. Não interpretar acumulado como cota. API aberta ao vivo do INEA e redistribuição comercial das três fontes não confirmadas.

**Contrato sugerido.** fonte, codigo, observado_utc, recebido_utc, grandeza, valor_original, unidade, referencia_vertical, qualidade. Chave única por fonte, código, grandeza e hora observada. Preservar original, bloquear comparação entre réguas distintas. Sem unidade ou referência, manter em diagnóstico.

## 4. Os 147 sem leitura

**Fato.** Nas versões do Cemaden às 18:18:41 e 18:36:44 UTC, os mesmos 205 códigos tinham acumulado. Cruzando o [cadastro](https://github.com/jvidal48/malha-viva/blob/data/cemaden_rj_estacoes.json), 147/352 ficaram sem valor (41,76%). Na primeira rodada 34 zeros foram preservados. O Python exclui acumulado nulo ou ausente, não o zero. O estado degradado é disparado acima de 25% pela regra do projeto.

**Hipóteses.** Falha de transmissão, cadastro inativo, atraso da fonte ou formato não reconhecido. Duas versões em 18 minutos não medem sazonalidade, nem provam falha física.

**Teste.** Por versão distinta de atualizado, registrar contagens por bloco, campo ausente, nulo, inválido, zero, positivo, duplicado e código desaparecido. Comparar bruto, saída e mapa para os mesmos códigos e horários. Valor válido perdido aponta falha local. Nulo já na origem localiza a lacuna a montante. Acompanhar recuperação por código e comparar meses históricos antes de alegar sazonalidade.

## 5. Previsão e radar comerciais

| Fonte | Condição verificada | Decisão |
|---|---|---|
| [WeatherAPI](https://www.weatherapi.com/pricing.aspx) | US$ 0, 100 mil chamadas/mês, previsão de 3 dias, uso comercial leve. Radar listado para EUA e Europa | Testar previsão pontual. Não presumir ventos 700/850 hPa ou redistribuição de dados brutos. |
| [ECMWF Open Data](https://www.ecmwf.int/en/forecasts/datasets/open-data-0) | Subconjunto aberto, licença CC BY 4.0 mais termos do ECMWF. Dados sem tarifa, processamento à parte | Avaliar GRIB2 por recorte do RJ e atribuição. |
| [RainViewer](https://www.rainviewer.com/api.html) e [INEA](https://www.inea.rj.gov.br/ar-agua-e-solo/alerta-de-cheias/) | RainViewer negocia comercial caso a caso. INEA publica imagens de dois radares | Solicitar preço, cobertura, latência, histórico, cache, exibição e direito de derivar previsões por escrito. |

**Desconhecido.** Nenhuma alternativa de radar observado no RJ com preço público e direitos comerciais suficientes foi validada. Manter essa camada desligada no produto pago até autorização. Precipitação modelada ou satélite não devem aparecer como radar.

## 6. Nowcasting

**Fato.** [Lucas–Kanade no pySTEPS](https://pysteps.readthedocs.io/en/v1.0.1/generated/pysteps.motion.lucaskanade.dense_lucaskanade.html) processa uma sequência de imagens em grade. Fluxo óptico é um método disponível dentro do pySTEPS.

**Proposta.** Adiar produção. Obter quadros quantitativos sucessivos georreferenciados, com mesma projeção, resolução, passo temporal, hora UTC, máscara e unidade. Começar com pelo menos dois quadros, preferir sequência maior. Não usar cores de tiles como mm/h. Comparar persistência, vento atual e fluxo em 15/30/60 min com pluviômetros de intervalo compatível. Medir erro de chegada nos acertos, eventos perdidos e alarmes falsos. Separar por tempestade e evitar dados futuros.

**Incógnita.** Ganho real, custo e autorização. Advecção sozinha não resolve formação e dissipação.

## 7. Camadas de risco

- **SGB.** [Niterói, 2015, 1:30.000](https://rigeo.sgb.gov.br/items/1126e7b1-5a90-4ab7-88f7-224a678c00ba) tem ZIP vetorial e MDE. [Rio capital](https://rigeo.sgb.gov.br/items/23490abd-4cc7-43e9-bd12-6f2c8345be7d) tem carta própria. Inspecionar SRC e legenda, converter vetores para GeoJSON EPSG:4326. Mostrar suscetibilidade e escala, sem classificar imóveis.
- **Ocorrências.** [Prefeitura, 16/12/26](https://niteroi.rj.gov.br/niteroi-nao-registra-ocorrencias-graves-apos-forte-chuva/) relata impactos na bacia do Icaraí. [Imprensa, 19/03/24](https://cidadedeniteroi.com/previsao-do-tempo/forte-chuva-causa-alagamentos-em-niteroi/) cita ruas. Extrair registros de HTML com intervalo, geometria, precisão, tipo e evidência. Ausência de relato não é negativo. O histórico do dia 16 tem lacuna na chuva crítica.
- **Maré.** [Tábuas CHM](https://www.marinha.mil.br/chm/dados-do-segnav-publicacoes/tabuas-das-mares) em publicação anual. [Exemplo Ilha Fiscal 2025 em PDF](https://www.marinha.mil.br/chm/sites/www.marinha.mil.br.chm/files/dados_de_mare/4%20-%20PORTO%20DO%20RIO%20DE%20JANEIRO%20-%20ILHA%20FISCAL%20%28ESTADO%20DO%20RIO%20DE%20JANEIRO%29%20-%202025%20-%20P%C3%A1ginas%20129%20a%20131.pdf#page=1). Selecionar ano correto, datum e fuso. Previsão astronômica difere de nível observado.

**Pendências.** Cobertura estadual completa, acervo municipal georreferenciado de alagamentos e deslizamentos, redistribuição e disponibilidade de série maregráfica local automatizada não confirmados.

## 8. Sensor para discutir com Adam

**Referência de bancada.** [DFRobot A02YYUW](https://www.dfrobot.com/product-1935.html/) UART, IP67, faixa nominal 3 a 450 cm. [Anúncio nacional](https://produto.mercadolivre.com.br/MLB-7639552482-sensor-ultrassnico-prova-dagua-a02yyuw-_JM?international_context=true) R$ 208,06 + [Heltec WiFi LoRa 32 V3 915 MHz](https://terraelegado.com/loja/produto/heltec-wifi-lora-32-v3-915-mhz) R$ 299,00 = **R$ 507,06 por nó parcial**. Com segunda placa igual como receptor ponto a ponto, R$ 806,06 pelo par e sensor. Preços anunciados, sem garantia de estoque.

**Proposta.** Sensor fixo sobre a água, régua local independente e suporte estável. Se a boia acompanha a água, a distância boia–água não mede elevação. Cota = altura do transdutor sobre o zero local menos distância vertical. Testar zona cega, espuma, chuva, inclinação e perda de rádio. LoRa ponto a ponto até receptor com internet, HTTPS autenticado para ingestão, fila local e deduplicação por dispositivo e sequência. Registrar distância bruta, cota, hora, bateria e qualidade.

**Falta cotar.** Energia, antenas, caixa, fixação, proteção, conexão, instalação, manutenção, frete e homologação aplicável. Perguntar ao Adam sobre referência fixa, amplitude máxima, autonomia, autorização e cobertura. Sem custo instalado fechado.

## 9. Quem paga

**Evidência.** [Governo do RS, contrato 19/CM/2023](https://www.rs.gov.br/upload/arquivos/202611/19164616-livro-de-transicao-cm-revisado-16-10.pdf#page=24) registra Southern Marine Weather Services (Climatempo) por R$ 30.623.610,98 após aditivo, com radar e monitoramento. Escopo estadual. [Congonhas/MG](https://servidor.congonhas.mg.gov.br/intranet02-uploads/licitacoes/2143fb609d01235b41a50d7b08546f4c.pdf) publicou dispensa eletrônica para monitoramento meteorológico. Edital não comprova pagamento.

**Hipóteses de compra.** Condomínio por garagem e bombas, comércio por estoque, seguradora por exposição de carteira, prefeitura por painel territorial e auditoria. Começar com administradora de condomínios em Icaraí. Entrevistar sobre último incidente, ação possível, antecedência útil, orçamento e aprovador. Oferecer piloto com relatório por imóvel e medir decisões tomadas e intenção de renovação.

**Desconhecido.** Mensalidade paga por esses segmentos no RJ. Não extrapolar contrato público para preço por condomínio. Validar com proposta escrita e aceite antes de definir planos.
