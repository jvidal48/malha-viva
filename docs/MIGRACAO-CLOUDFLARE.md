# Migração planejada • até 15/01/2027

Consulta de 19/12/2026. **Não executada.** A produção segue no ChatGPT Sites. Não criei conta, serviço ou cobrança na Cloudflare.

## Franquias sem cartão

As páginas oficiais de [Pages](https://www.cloudflare.com/products/pages/), [Workers](https://www.cloudflare.com/products/workers/) e [D1](https://www.cloudflare.com/products/d1/) anunciam início gratuito sem cartão. Não testamos a inscrição de uma conta. Escolher Free e interromper se o painel exigir pagamento ou cartão. Não contratar domínio. Revalidar as condições antes da mudança.

| Recurso | Franquia Free | Como contar |
|---|---|---|
| [Pages estático](https://developers.cloudflare.com/pages/functions/pricing/) | Requisições estáticas gratuitas e ilimitadas quando não invocam Functions | [500 builds por mês](https://developers.cloudflare.com/pages/platform/limits/), não por dia |
| [Workers e Pages Functions](https://developers.cloudflare.com/workers/platform/limits/) | 100.000 requisições por dia, reinício à meia-noite UTC | As Functions compartilham a franquia dos Workers da conta |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | 5 milhões de linhas lidas e 100.000 linhas escritas por dia | Inclui efeitos de índices. Não equivale a 100.000 opiniões. Consultar rows_read e rows_written no painel |
| [Capacidade D1](https://developers.cloudflare.com/d1/platform/limits/) | 500 MB por banco, 5 GB totais, até 10 bancos | Capacidade acumulada, sem renovação diária |

As cotas diárias são por conta. Ao atingir o limite, o serviço gratuito pode recusar operações. Manter a interface estática disponível mesmo com a API indisponível.

## Roteiro futuro

1. Até 05/01, revisar o commit aprovado em uma cópia separada. Instalar Node, Python e Wrangler. Entrar com a própria conta e confirmar Free. Não colocar credenciais no repositório. Rodar o build da raiz e a suíte. Estes comandos de migração são instruções futuras.

```bash
bash scripts/verificar.sh
python testes/test_app.py
python testes/rede.py
python testes/convites.py
npx wrangler login
npx wrangler whoami
npx wrangler d1 create malha-viva-avaliacoes
```

2. Registrar o identificador retornado e verificar a [localização e jurisdição](https://developers.cloudflare.com/d1/configuration/data-location/) antes de habilitar texto livre. Começar com banco de homologação vazio, sem copiar os dois testes do Sites nem dados pessoais. Planejar a retenção do banco anterior. [Guia D1](https://developers.cloudflare.com/d1/get-started/).
3. Em uma pasta local **worker**, criar wrangler.toml para o código worker/index.js. O nome abaixo é proposto. Confirmar disponibilidade e substituir o identificador antes de executar. Desativar o endereço direto de produção do Worker e usar o vínculo de serviço com Pages. O manipulador scheduled já existe. [Cron em UTC](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

```toml
name = "malha-viva-avaliacoes"
main = "index.js"
compatibility_date = "2026-12-19"
workers_dev = false
preview_urls = false

[[d1_databases]]
binding = "DB"
database_name = "malha-viva-avaliacoes"
database_id = "SUBSTITUIR_PELO_ID_RETORNADO"

[triggers]
crons = ["0 0 * * *"]
```

4. Criar a implantação de teste do Worker. No comando de segredo, digitar DESATIVADO inicialmente. Depois, para o teste privado, substituir pelo hash temporário. Não registrar o convite no shell. A limpeza inicial cria as tabelas no banco vazio. Conferir o primeiro dia e verificar que a segunda chamada não duplica o registro.

```bash
cd worker
npx wrangler deploy
npx wrangler secret put MV_CONVITES
cd ..
```

5. Em uma pasta de implantação separada, preparar Pages com os conteúdos de dist/client em public/. Não enviar dist/server, docs, .git ou os protótipos. Criar o projeto Pages Free no painel com um subdomínio pages.dev disponível. Em Settings → Bindings, adicionar um [Service binding](https://developers.cloudflare.com/pages/functions/bindings/) chamado MV_API para o Worker. Não ligar previews a dados reais. Criar functions/api/opiniao.js ao lado de public/, com a função abaixo. A requisição original mantém o mesmo endereço e Origin. A limpeza fica a cargo do cron nativo do Worker.

```js
export function onRequest({ request, env }) {
  return env.MV_API.fetch(request);
}
```

6. Em public/_routes.json limitar a função à rota da API conforme [roteamento oficial](https://developers.cloudflare.com/pages/functions/routing/).

```json
{"version":1,"include":["/api/opiniao"],"exclude":[]}
```

7. Publicar da pasta que contém functions e public via `npx wrangler pages deploy public`, escolhendo o projeto correto. Até 10/01 trocar BASE em scripts/convites.py pelo endereço HTTPS confirmado, regenerar links para esse domínio e repetir os testes. Verificar as sete abas, caminhos de mídia e respostas 403 sem convite, 201 com convite, 429 na sexta tentativa e 403 após revogar. Confirmar registros agrupados, sem exportar texto ou identificadores.

```bash
cd worker
npx wrangler d1 execute malha-viva-avaliacoes --remote --command "SELECT dia,COUNT(*) FROM opinioes_v2 GROUP BY dia"
npx wrangler d1 execute malha-viva-avaliacoes --remote --command "SELECT dia FROM manutencao"
```

8. Até 12/01, observar ao menos uma execução automática após mudança de data UTC, conferir limites, revisar privacidade, verificar o expurgo apenas com dados de teste e retirar convites de homologação. Até 15/01 mudar o endereço divulgado se todos os critérios passarem. Manter a versão anterior disponível para reversão durante o corte. Ao encerrar o Sites, desativar a automação antiga, revogar convites anteriores e confirmar tratamento dos dados remanescentes antes do fim da gratuidade.
9. Se exigir cartão, exceder cota ou falhar a homologação, interromper. Preservar a cópia aprovada e manter avaliações desativadas até existir alternativa gratuita validada. Não anunciar a migração antes da conferência.
