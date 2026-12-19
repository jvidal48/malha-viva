# Ponte do Malha Viva

> Atualização de 19/12/2026. O coletor já grava na branch data. As instruções de criação abaixo são históricas. Para operação e troca de agenda use [o guia atual](../docs/DECISOES-TECNICAS.md).

Coleta as fontes que o app já usa e guarda o histórico, mesmo com o app fechado. É a base do backtest.


## O que ela grava (branch `data`)
- `latest.json`: a última rodada.
- `history/AAAA-MM-DD.jsonl`: uma linha por rodada, dia em UTC. Cerca de 6,4 KB por rodada, perto de 0,9 MB por dia a cada 10 minutos.

Cada fonte vem com `tipo` (medida, oficial, modelo), `fonte`, `ok` e `dados` ou `erro`. Fonte que falha não repete dado antigo. Estação com leitura de mais de 6 horas fica fora.

Não usa chave nem segredo. Alerta Rio fica de fora até haver autorização.

## Testar no computador
```powershell
python ponte/coleta.py --saida dados
```

## Antes de publicar, decidir

**1. Redistribuição.** O serviço de pluviômetros da Defesa Civil de Niterói é aberto, mas não tem termos publicados. Guardar e republicar é diferente de consultar: peça autorização, principalmente com repositório público ou uso comercial. O Open-Meteo gratuito é só para uso não comercial (dados CC BY 4.0, com crédito).

**2. Público ou privado.**

| | Público | Privado (plano Free) |
|---|---|---|
| Custo do Actions | sem cobrança nos runners padrão | cota mensal de cerca de 2.000 minutos Linux |
| A cada 10 min (~4.300 rodadas/mês) | ok | estoura a cota, mesmo com rodada de 1 min |
| A cada 30 min (~1.440 rodadas/mês) | ok | cabe, se cada rodada ficar em 1 min |
| Dados | qualquer pessoa vê | só quem tem acesso |
| Agendamento | para após 60 dias sem atividade | |

Confira a cota atual em https://docs.github.com/en/billing/concepts/product-billing/github-actions. Para 30 minutos, troque o `cron` em `.github/workflows/ponte.yml` por `7,37 * * * *`.

GitHub Pages em repositório privado depende do plano. Para o backtest não precisa de Pages.

## Ativar (quando decidir)
1. Criar o repositório vazio no GitHub e ativar o secret scanning.
2. Usar o e-mail `noreply` do GitHub nos commits, para não expor o e-mail pessoal.
3. Enviar a pasta. O `.gitignore` já deixa de fora os backups `index.v*.html` e os rascunhos `email-*.md`.
4. Em **Actions**, rodar `ponte` com **Run workflow** e conferir a branch `data`.
5. Só se for publicar para o app: **Settings > Pages > Deploy from a branch > data**.

## Quando o app for ler o `latest.json`
Passar todo texto por `limpa()` e mostrar "atualizado há X min". O GitHub pode atrasar ou pular agendamentos.
