# Decisões propostas • 17/12/2026

Status de todas as decisões: aguardando João. Nenhuma implantação feita. Sábado 19/12, domingo 20/12.

## D1. Trocar primeiro o disparador, mantendo Python e branch data

| Alternativa | Vantagem | Limite e custo |
|---|---|---|
| [Worker Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/) → [workflow_dispatch](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event) | Reutiliza testes, histórico e workflow. Reversível | Piloto previsto US$ 0 dentro da franquia, [runner padrão público](https://docs.github.com/en/actions/concepts/billing-and-usage). Mantém filas, IP compartilhado, dependência de GitHub e credencial. |
| Worker com coleta + [D1](https://developers.cloudflare.com/d1/platform/pricing/) + [R2](https://developers.cloudflare.com/r2/pricing/) | Separa execução do GitHub, consultas por estação e arquivo bruto | [Free: 10 ms de CPU por cron](https://developers.cloudflare.com/workers/platform/limits/), risco ao processar JSONP nacional. [Pago desde US$ 5/mês](https://developers.cloudflare.com/workers/platform/pricing/), excedentes à parte. Requer adaptar coletor. |
| [cron-job.org](https://cron-job.org/en/faq/) → dispatch | Gratuito, até uma vez por minuto, sem código para o agendador | Terceiro recebe credencial se chamada direta, pode desativar tarefa com falhas. Mesma fila do GitHub. |
| [EventBridge Scheduler](https://aws.amazon.com/eventbridge/pricing/) + [Lambda Python](https://aws.amazon.com/lambda/pricing/) + S3 | Preserva Python, elimina fila Actions, agendador com 14 milhões de invocações mensais gratuitas | IAM, empacotamento, armazenamento, logs e transferência. Total depende de região e consumo. |

**Conta.** 144 disparos/dia, 4.464 em 31 dias. D1 Free tem 100 mil linhas escritas/dia e 5 GB totais. Com 352 estações por rodada seriam 50.688 linhas/dia antes de índices e outras fontes. Uma escrita extra de índice por linha já daria 101.376. R2 Standard inclui 10 GB-mês e 1 milhão de operações classe A/mês. Arquivar 2,2 MB nacionais por rodada geraria cerca de 9,82 GB em 31 dias antes de compressão. Evitar guardar resposta repetida, medir bytes reais e limitar retenção. Franquia de armazenamento não reinicia o acervo.

### Implantação somente após aprovação

1. Abrir branch de trabalho a partir da main sincronizada. Criar infra/disparo. Instalar Node compatível com Wrangler. Usar conta do proprietário. Nunca inserir credencial no código, chat ou histórico do shell.

~~~sh
git switch -c piloto-disparo
mkdir -p infra/disparo
cd infra/disparo
npm init -y
npm install --save-dev wrangler
npx wrangler login
~~~

2. Criar infra/disparo/wrangler.toml. Para o primeiro teste local omitir a seção triggers até aprovar a troca.

~~~toml
name = "malha-viva-disparo"
main = "worker.mjs"
compatibility_date = "2026-01-01"
workers_dev = false
preview_urls = false

[triggers]
crons = ["7,17,27,37,47,57 * * * *"]
~~~

3. Criar infra/disparo/worker.mjs. Sem rota HTTP pública. Exemplo de referência para teste com fetch simulado.

~~~js
export default {
  async scheduled(event, env) {
    const slot = new Date(event.scheduledTime).toISOString()
    const url = "https://api.github.com/repos/jvidal48/malha-viva/actions/workflows/ponte.yml/dispatches"
    const r = await fetch(url, {
      method: "POST",
      headers: {
        "User-Agent": "malha-viva-disparo",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2026-03-10",
        "Content-Type": "application/json",
        Authorization: "Bearer " + env.GH_DISPATCH
      },
      body: JSON.stringify({ref:"main", inputs:{slot_utc:slot}})
    })
    if (!r.ok) throw new Error("dispatch HTTP " + r.status + " " + slot)
    const id = r.status === 200 ? (await r.json()).workflow_run_id : null
    console.log(JSON.stringify({slot, status:r.status, run_id:id}))
  }
}
~~~

4. Em .github/workflows/ponte.yml adicionar input opcional em on.workflow_dispatch.inputs.slot_utc (type string, required false). Usar variável de ambiente no Python, validar UTC, guardar slot_utc, coletado e run_id. Para execução manual sem input manter funcionamento. Tratar slot repetido antes de chamar fontes e antes de publicar. Verificar o arquivo do dia UTC do slot inclusive na virada. Manter concorrência ponte, timeout de 8 min e branch data. Se todas falharem, registrar tentativa indisponível antes de propagar falha, sem apagar último dado válido nem mostrá-lo como atual.

5. No GitHub, proprietário cria credencial fine-grained restrita a jvidal48/malha-viva, Actions write, expiração curta. Esse escopo vai além de um único workflow. Se não aceitar, não ativar. O GITHUB_TOKEN interno continua cuidando do push. Ignorar node_modules, .wrangler e .dev.vars. Versionar package-lock. Publicar primeiro o workflow compatível na main com o cron original ainda ativo. Testar input pelo Run workflow manual. Preparar Worker sem triggers.

~~~sh
npx wrangler deploy --dry-run
npx wrangler deploy
npx wrangler secret put GH_DISPATCH
~~~

6. Após o primeiro teste aprovado, retirar só on.schedule na main e ativar triggers no Worker com novo deploy. Acompanhar a primeira janela manualmente. A propagação pode levar 15 min. Evitar dois relógios simultâneos. Não repetir POST às cegas em timeout.

~~~sh
npx wrangler deploy
npx wrangler tail
~~~

7. Monitor independente lê latest.json e histórico com cache controlado, verifica avanço do slot e das fontes, avisa João se não houver publicação há 20 min. Comparar logs do Worker, fila Actions, início, término e linha gravada. Não contar HTTP 200 como coleta entregue. Monitorar crescimento da branch e tempo de checkout. Separar 429 de falha de disparo.

**Meta proposta.** Em 24 h completas após propagação, pelo menos 143 de 144 slots distintos publicados antes do slot seguinte, zero duplicatas e nenhuma lacuna maior que 20 min. Registrar separadamente fontes degradadas. Repetir por sete dias antes de concluir confiabilidade. Sem SLA prometido. Se falhar por fila ou execução, testar Lambda com EventBridge antes de reescrever Python. Se falhar só Open-Meteo, investigar cotas e cache.

**Reversão.** Aplicar crons = [] no Worker, publicar, confirmar inatividade, restaurar on.schedule, executar manualmente uma vez e revogar a credencial externa. Preservar data.

## Outras decisões

| Proposta | Benefício | Custo ou risco |
|---|---|---|
| D2. Validar regra de 3 km e suporte local em modo sombra | Limita extrapolação e mede falsos alarmes | Pode perder chuva localizada. Custo de teste e validação, sem API nova. |
| D3. Inventariar hidrológicas na resposta já baixada | Evita segunda consulta | Forma e unidade incertas. Nenhuma cota publicada até validação. |
| D4. Medir perdas por versão do arquivo | Separa erro local de lacuna externa | Mais metadados. Manter resumo compacto por rodada. |
| D5. Separar camadas comerciais por licença | Viabiliza piloto de previsão | WeatherAPI grátis dentro das condições. Radar RJ sem cotação validada. |
| D6. Adiar pySTEPS e índice de risco público | Preserva tempo e evita precisão enganosa | Depende de radar quantitativo e eventos rotulados. |
| D7. SGB e histórico só para análise inicialmente | Permite estudar bacias | Curadoria, atualização e licença pendentes. |
| D8. Bancada fixa com Adam antes de campo | Valida referência física | R$ 507,06 por nó parcial, R$ 806,06 com receptor, sem instalação. |
| D9. Entrevistar administradoras antes de precificar | Identifica ações e orçamento | Tempo do João, demanda ainda incerta. |

Evidências, testes e fontes complementares em PESQUISAS.md.
