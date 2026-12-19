# Malha Viva • Evidências de produção, 19/12/2026

[Site público](https://malha-viva-niteroi-demo.grandmandrill16.chatgpt.site) · mesmo projeto e mesmo endereço da demo v13. A versão final é a v15 do Sites, fonte de hospedagem `946d5118f5bcec4619507cd4939ebc7eb1a15ae5`, implantação final `appgdep_6b26d897d7748191bf46e5e4ce21369f`, revisão 3 de configuração. O GitHub é a origem para as próximas edições. Não confundir o SHA da cópia do Sites com o da branch integrado.

## Testes remotos

Horários UTC. Requisições reais à origem HTTPS acima, sem seguir redirecionamentos. Leitura independente pelo painel de banco do Sites, vínculo DB. Antes da primeira avaliação não havia tabelas. As consultas de contagem retornaram todas as linhas, sem paginação restante.

| Hora | Versão e operação | Resultado | D1 verificado |
|---|---|---|---|
| 19:16:33 | v14 GET / | 200 e texto novo do pluviômetro | Sem tabela de avaliações |
| 19:16:46 | POST /api/opiniao sem convite | 403 | Nenhuma tabela antes da gravação autorizada |
| 19:16:50 | POST /api/manutencao | 400 | O ambiente forneceu um fluxo de corpo mesmo sem conteúdo. Corrigida a validação na v15. |
| 19:17:01 | POST /api/opiniao com convite de teste | 201 | opinioes_v2 passou de inexistente a 1 linha. opinioes com 0, manutencao com 1 |
| 19:18:14 | v15 POST /api/manutencao | 200, dia 2026-12-19 | Data do dia já registrada |
| 19:18:20 | POST /api/opiniao sem convite | 403 | Recusado |
| 19:18:24 | Mesmo convite após remoção da variável e publicação com configuração 2 | 201 | 2 linhas técnicas no total. Remover a variável não garantiu revogação. |
| 19:18:40 | Mesmo convite com nota inválida | 400 | A validação do conteúdo ainda era alcançada |
| 19:19:15 | Após substituir explicitamente o segredo por DESATIVADO e reimplantar, nota inválida | 403 | Recusa antes da validação do conteúdo |
| 19:19:42 | Execução imediata da automação diária salva, POST /api/manutencao | 200, corpo `{"dia":"2026-12-19"}` | manutencao com 1 linha, dia 2026-12-19 |
| 19:19:56 | Antigo convite com conteúdo válido | 403 | opinioes_v2 continuou com 2 linhas, opinioes com 0, manutencao com 1 |

As duas linhas de teste usam nota 5 e texto **TESTE TÉCNICO R4 · excluir das análises**. Não são opiniões de moradores. Devem vencer pela retenção normal. O convite foi descartado e o acesso por novos convites está fechado até João cadastrar os hashes.

## Limpeza

A automação vinculada ao Sites **Limpeza diária do Malha Viva** está ativa às 00h UTC (21h de Brasília no dia anterior). Primeira ocorrência automática prevista para 20/12/2026 às 00h UTC. A prova acima é a execução imediata da tarefa salva, não uma observação da virada automática. A rotina permite apenas o dia corrente do banco, sem parâmetros de data nem acesso aos registros. Usa POST sem corpo com o cabeçalho X-MV-Rotina igual a diaria. O cabeçalho identifica a chamada e não é segredo. Qualquer chamada repetida no mesmo dia é idempotente. A manutenção continua disponível em scheduled e no primeiro POST privado do dia.

O teste remoto confirmou a chamada e a data persistida. Não havia registros vencidos em produção. A exclusão de registros antigos e a retirada de identificadores do dia anterior foram exercitadas no SQLite local. Conferir a próxima execução no painel. Uma automação do Sites usa recursos da conta e pode sofrer atrasos ou limites. Não foi contratado serviço de cron.

## Convites privados

Em terminal local privado, dentro do projeto, execute o exemplo para três convites.

```bash
python scripts/convites.py 3
```

1. O gerador não usa rede. Gera um código aleatório de 32 bytes por convite e imprime o link, o identificador SHA-256 correspondente e a lista de hashes separados por vírgula. Não grave a saída no Git, no chat ou em logs compartilhados.
2. Guarde a correspondência em local privado. Em configurações do Site, adicione ou substitua o segredo de produção **MV_CONVITES** pela lista de hashes, sem espaços. Para manter convites existentes, inclua também os hashes ainda válidos. Não cole os links no segredo. Reimplante a versão para aplicar.
3. Envie cada link em particular. Ao abrir por HTTPS a página guarda o código apenas na memória, remove o fragmento com history.replaceState e abre o formulário. Recarregar perde esse acesso. Para reabrir, use o convite original. O botão de compartilhar usa apenas a página e a aba pública.
4. Para revogar um link, retire o hash correspondente, substitua o segredo pela lista restante e reimplante. Se era o último, defina explicitamente **DESATIVADO**. Não se limite a remover a variável. Verifique uma nova tentativa com o convite revogado, esperando HTTP 403 e contagem inalterada.
