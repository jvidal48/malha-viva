# Malha Viva • Decisões do João
19 de dezembro de 2026 · Proposta para revisão

## Revisão de lançamento • 19/12/2026

**Fonte oficial do código** · [GitHub, branch integrado](https://github.com/jvidal48/malha-viva/tree/integrado) durante a revisão. Após aprovação, a main receberá o PR. O endereço chatgpt.site é a demonstração anterior. Para evitar divergência, gerar o site exclusivamente do commit aprovado com `bash scripts/build.sh`. Registrar o SHA em cada implantação. Não editar direto na cópia hospedada.

**Operação** · [Roteiro de cinco minutos](ATIVAR-COLETOR.md). O [exemplo oficial do GitHub](https://docs.github.com/en/rest/actions/workflows?apiVersion=2026-03-10#create-a-workflow-dispatch-event) confirma X-GitHub-Api-Version 2026-03-10 e Actions com escrita. Mantido o cabeçalho. A execução chama a main vigente, não a branch em revisão.

### Avaliações, custo e localização

O arquivo `.openai/hosting.json` declara o vínculo D1 chamado DB do projeto Sites. As opiniões vão ao banco gerenciado, nunca ao GitHub. A [OpenAI](https://help.openai.com/pt-br/articles/20001339-creating-and-using-chatgpt-sites) informa hospedagem gratuita para Plus e Pro até **31/01/2027**, sujeita aos limites do plano. Sem contratação adicional nesta revisão. Não há informação no manifesto sobre valor após essa data, região física ou contratação separada de D1. Não assumir gratuidade permanente. Rever antes do fim do período e interromper antes de eventual cobrança.

A [Cloudflare documenta a localização do D1](https://developers.cloudflare.com/d1/configuration/data-location/) e [uma franquia própria](https://developers.cloudflare.com/d1/platform/pricing/). Isso não prova qual plano ou país o Sites utiliza neste projeto. Confirmar região e retenção de backups com o operador antes de receber opiniões reais. Como alternativa sem custo adicional, manter a coleta privada desligada até esclarecer esses pontos.

A aplicação usa HMAC-SHA-256 com sal aleatório rotacionado por dia UTC, nunca grava o IP recebido do proxy nem o inclui em logs da aplicação. A plataforma pode manter registros próprios. Só habilitar com proxy que sobrescreva CF-Connecting-IP e sem acesso direto ao Worker. Cabeçalho ausente retorna 503. Definimos cinco envios aceitos por origem/dia e 300 no total, incluindo registros antigos. Redes compartilhadas dividem cota e mudanças de rede conseguem nova cota. É proteção parcial. O texto continua potencialmente pessoal.

O Worker grava em opinioes_v2. A tabela opinioes antiga é preservada até os registros vencerem. Ao virar o dia UTC o identificador expira. A limpeza remove o sal anterior e anula hashes antigos. Opiniões com dia de coleta igual ou anterior a hoje menos 30 dias são excluídas. A limpeza roda ao receber envio válido, em visitas à raiz com waitUntil e pelo método scheduled quando houver agendador configurado. Sem tráfego nem agendador, a exclusão física pode atrasar. Validar a rotina diária, o canal de atendimento ao titular e o aviso de privacidade antes da abertura. Não há agendador D1 provisionado neste pacote.

### Fontes e licenças

| Fonte | Limitação | Alternativa e custo |
|---|---|---|
| [Open-Meteo](https://open-meteo.com/en/terms) | API gratuita só para uso não comercial. Houve relato de HTTP 429 no runner. A suíte local simula 429. | No beta sem monetização, manter atribuição e limitar consultas usando cache e dados já coletados, sem custo de licença dentro das cotas. Se indisponível, indicar exemplo ou falta de dado. Para uso comercial, [licença paga](https://open-meteo.com/en/pricing) com preço a confirmar antes de contratar, ou suspender o modelo e manter as medições permitidas sem contratar API. |
| [RainViewer](https://www.rainviewer.com/api.html) | Os termos de uso da API restringem o acesso gratuito a uso pessoal ou educacional. Tratar a regra mais restrita como aplicável aos protótipos. | Manter protótipos fora do build. Usar no site a camada experimental de estações, sem custo novo e sem alegar cobertura de radar. Para radar público pedir autorização e cotação, sem preço confirmado. |

A versão pública comercial continua condicionada à licença de cada fonte, inclusive municipal. Nenhuma assinatura foi contratada.

## Decisões de produto e operação

| Decisão recomendada | Vantagem | Limitação ou risco | Custo |
|---|---|---|---|
| Revisar o ZIP em uma branch separada antes de publicar | Preserva o site e o histórico atual | A avaliação exige o Worker com acesso ao banco no ambiente de destino | Nenhuma contratação nesta entrega |
| Usar um único gatilho privado do Google Apps Script para chamar o GitHub | Roda sem PC ligado e mantém o coletor atual | Depende de duas plataformas, pode atrasar, exige renovação do token e uma exceção à regra de segredos | Sem cobrança ou cartão no cenário de conta pessoal, repositório público e runner padrão dentro das cotas |
| Manter a interpolação nova como experimental | Evita propagação indevida de uma estação isolada | Uma leitura isolada informa até 2 km, com baixa confiança e sem projeção | Sem serviço adicional, exige validação histórica |
| Adiar uso comercial das fontes até validar licenças | Evita reutilização sem autorização | Restringe divulgação e monetização | Eventual preço de licença não apurado |

## Disparador recomendado • Google Apps Script

O Google envia um POST autenticado a cada dez minutos. O GitHub executa o Python e faz o commit na branch `data`. O objetivo é 144 oportunidades por dia, sem garantia de pontualidade. Filas, falhas das fontes e HTTP 429 continuam possíveis. Consulte [as evidências](PESQUISAS.md).

**Decisão de segurança antes de ativar.** O contexto original restringe segredos ao GitHub. O agendador externo precisa se autenticar antes que o Actions inicie. Um secret de Actions não fica disponível ao Google. Esta proposta requer que João aprove guardar um único token restrito nas propriedades de um projeto privado do Apps Script. Se não aprovar, deixe o cron atual e não crie o token. Nada foi ativado nesta entrega.

### Arquivos e credenciais

| Item | Onde fica e para que serve |
|---|---|
| `ponte/disparador/Code.gs` | Copiar para o editor privado do Apps Script. Contém somente código e o endereço público do workflow. |
| `MV_GITHUB_TOKEN` | Único segredo manual, em **Configurações do projeto → Propriedades do script**. Nunca colocar no arquivo, no chat, em logs, em variáveis públicas ou na URL. Quem puder editar o projeto poderá ler o segredo. |
| `MV_ULTIMO_OK` | Propriedade interna criada automaticamente para impedir disparos consecutivos em menos de cinco minutos. Não é segredo. |
| `GITHUB_TOKEN` | Fornecido automaticamente pelo Actions durante o job. O checkout usa a credencial do job para gravar em data. Não copiar para o Google. |
| `.github/workflows/ponte.yml` | Mantido como no GitHub até a troca. Já aceita workflow_dispatch. |
| `ponte/disparador/ponte-manual.yml` | Versão sem schedule para substituir o arquivo anterior somente após validar o POST. Fora da pasta de workflows, não cria outro job. |

### 1. Conferir antes da troca

No PowerShell com Git, Python e Node instalados, use uma pasta de trabalho nova. Os comandos pressupõem que o ZIP foi extraído na pasta irmã `Malha-Viva-Integrado`. O token do disparador não é usado pelo Git local.

```powershell
git clone https://github.com/jvidal48/malha-viva.git
Set-Location malha-viva
git switch main
git pull --ff-only
git status --short
Get-Content .github/workflows/ponte.yml
node ../Malha-Viva-Revisado/ponte/disparador/test.mjs
```

Confira que Actions está habilitado, que o arquivo na branch padrão ainda tem `workflow_dispatch`, que o repositório continua público e que o job usa `ubuntu-latest`. Se houver novas mudanças no workflow, preserve-as e retire apenas o bloco schedule na etapa 4. O teste Node simula as chamadas e não exige token.

### 2. Criar a credencial pessoalmente

1. No [GitHub](https://github.com/settings/personal-access-tokens), abra **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Use um nome identificável, como `malha-viva-disparo`. Defina expiração de 90 dias e lembrete para renovar. Em **Resource owner**, escolha `jvidal48`. Em **Only select repositories**, selecione somente `malha-viva`.
3. Em **Repository permissions**, atribua **Actions → Read and write**. Mantenha apenas a leitura obrigatória de metadados. Não adicione escrita em Contents, Workflows ou Administration. A permissão Actions é mais ampla que disparar um único fluxo. Não compartilhe o projeto.
4. Gere o token e transfira o valor diretamente para a propriedade da etapa seguinte. Não envie a chave ao Claude nem ao ChatGPT.

### 3. Testar uma execução real

1. Use uma conta pessoal do Google. Abra [Apps Script](https://script.google.com/home) e crie um projeto independente privado. Não publique como aplicativo web, não adicione editores, serviços pagos, projeto com faturamento ou cartão.
2. Substitua o conteúdo de Code.gs pelo arquivo fornecido. Salve. Nas propriedades do script, adicione `MV_GITHUB_TOKEN` com o valor gerado. Salve e limpe a área de transferência.
3. Selecione **disparar** e clique em **Executar**. Revise e autorize as permissões de requisição externa e gerenciamento dos gatilhos do próprio projeto. Não autorize permissões inesperadas.
4. Verifique o registro da execução. O código reconhece HTTP 200 ou 204. Um retorno aceito confirma só a solicitação. Em [Actions → ponte](https://github.com/jvidal48/malha-viva/actions/workflows/ponte.yml), confirme uma rodada manual na main, o término do job e o novo commit na [branch data](https://github.com/jvidal48/malha-viva/tree/data).
5. Abra [latest.json](https://github.com/jvidal48/malha-viva/blob/data/latest.json) e confira `coletado`, `resumo`, `fontes.pluviometros.estado` e as estações. Verifique a nova linha em history pelo dia UTC. Se falhar, mantenha o agendamento atual.

### 4. Substituir o agendamento

Só após confirmar a gravação, com a cópia local limpa e atualizada, use a autenticação habitual do Git. A conta que publica a mudança precisa poder editar workflows.

```powershell
git switch -c operacao/disparo-externo
Copy-Item ../Malha-Viva-Revisado/ponte/disparador/ponte-manual.yml .github/workflows/ponte.yml
git diff -- .github/workflows/ponte.yml
```

O diff deve apenas remover o bloco schedule e seu comentário. Se outras partes mudarem, interrompa a cópia, restaure o arquivo com `git restore -- .github/workflows/ponte.yml` nessa branch limpa e remova somente schedule no editor.

```powershell
git add .github/workflows/ponte.yml
git commit -m "Mantém ponte por workflow_dispatch e retira cron interno"
git push -u origin operacao/disparo-externo
```

Abra o pull request e integre na main. Em seguida execute **instalar** uma vez no Apps Script e confira **Gatilhos**. Deve existir um único gatilho para disparar a cada dez minutos. Reinstalar substitui o gatilho da mesma função e da mesma conta. Não deixe os dois agendamentos permanentes. O job mantém o grupo de concorrência ponte.

### 5. Medir e reverter

Depois de 24 h, compare uma janela completa com a referência de 18/12. Execute a partir da pasta do clone.

```powershell
git clone --single-branch --branch data --depth 1 https://github.com/jvidal48/malha-viva.git ../mv-historico
python ../Malha-Viva-Revisado/ponte/disparador/auditar.py ../mv-historico --fim 2026-12-19T00:00:00+00:00
git -C ../mv-historico pull --ff-only
python ../Malha-Viva-Revisado/ponte/disparador/auditar.py ../mv-historico
```

Repita apenas as últimas duas linhas nas próximas verificações. Compare faixas atendidas, maior intervalo e rodadas com medição utilizável. A contagem de faixas evita esconder lacunas com disparos duplicados. O horário medido é o início da coleta, não o momento do push.

- **401 ou 403**. Verifique expiração, titular, permissões e bloqueios. **404 ou 422**. Confira repositório, nome do arquivo, evento e referência. **429**. Respeite a limitação, sem laço de novas tentativas. Separe o erro do disparador dos avisos dos provedores dentro do job.
- **Renovação**. Substitua a propriedade, teste após o intervalo de proteção e revogue a credencial anterior. Em caso de vazamento, revogue imediatamente.
- **Reversão**. Execute **parar**, confirme que o gatilho sumiu, reverta o PR de troca no GitHub e confirme a volta do bloco schedule na main. Remova as duas propriedades e revogue o token. O histórico continua na branch data.
