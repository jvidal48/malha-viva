# Malha Viva · verificação de 21/12/2026

## Escopo e achados

- A versão anterior já calculava deslocamento experimental em Niterói. O novo acesso reaproveita o cálculo e bloqueia a demonstração. Rio e São Gonçalo usam vento a 850 hPa, duas estações com chuva na direção de origem do vento, leitura local em até 2 km e idade máxima de 20 minutos. Projeção de movimento uniforme, sem radar ou previsão de inundação. A cobertura pode ser insuficiente.
- O histórico comparável encontrado foi o de Niterói. A janela móvel usa os 30 dias completos anteriores em Brasília. Para cada hora cheia, filtra a última previsão coletada de 60 a menos de 120 minutos antes do fim da hora, valida coordenadas e exige leitura da mesma hora na estação mais próxima a até 2 km. O relógio usado é o da coleta, não a rodada de emissão do modelo. O corte é 0,1 mm. Dias sem dados não entram no denominador. O período inclui lacunas e não autoriza extrapolar as taxas para outros municípios.
- A consulta por percurso usa bairros indicados, com horário de chegada pela duração escolhida. A parada opcional usa metade da duração. Os pontos não constituem um traçado viário. A Brisa interpreta perguntas por regras, sem transmitir o texto livre.
- As abas cabem em uma grade no celular e admitem teclado. O mapa tem lista textual. A verificação não certifica conformidade WCAG. Os horários das rotas e do mural usam Brasília.
- A coleta de avaliações e o mural anteriores usam convite. Relatos novos também exigem convite e revisão. São categorias fechadas, sem endereço, anexo ou texto livre. A publicação expira em 3 h contadas do envio. A remoção dos registros de 24 h ocorre na manutenção ou próximo envio. O teto diário por identificador não equivale a um limite por pessoa.
- O painel fica em outro Site privado. A API exige segredo entre os dois servidores. Manter o Site administrativo restrito ao proprietário. Quem tiver acesso a esse Site poderá moderar. O navegador não recebe o segredo. As contagens são agregadas por cidade, evento e dia. Cliques sintéticos podem alterar as contagens. Não usar como contagem de pessoas. As falhas dependem de o navegador ainda conseguir contatar o serviço.
- O carregamento da precisão é sob demanda com até três consultas concorrentes. As previsões de favoritos usam lotes de até três pontos. Não houve teste de carga em produção, auditoria independente ou avaliação física em dispositivos.

## Regressão

Execute bash testes/verificar-site.sh com Node 24. O teste de moderação usa banco em memória. Não inserir relatos de emergência fictícios na produção. A tabela de telemetria inicia na implantação.
