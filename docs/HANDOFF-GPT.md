# Rodada 5 • 19/12/2026 (branch rodada-5, sem push na main)

Auditoria, escopo, validações pendentes e pontuação em [AUDITORIA-R5.md](AUDITORIA-R5.md). Testes: [SAIDA-R5.txt](SAIDA-R5.txt). Capturas em `docs/r5/`.

- **index.html**: `policy()` é a única fonte de verdade de segurança (emergência, cautela, dados, normal). Modo emergência no Início, apoio e sirenes só das camadas 14 e 12 da Defesa Civil com data, faixa "Atualizado às" e estado salvo offline, destaques de leitura atrasada/parada/variação rápida, bairro único, linha de 2 h, avisos com início e fim, calor com orientação do Ministério da Saúde, Brisa com fonte, hora, incerteza e "não sei", contraste AA, 16 px e "Texto grande".
- **Testes**: `python testes/test_r5.py` (novo), `python testes/test_app.py`, `bash scripts/build.sh` e `node scripts/test.mjs`, `python testes/rede.py`. `test_app.py` usa Vigilância por padrão; com Atenção o herói some de propósito.
- **Pendente**: service worker, CSP, faixas oficiais de calor (não encontradas), calibrar limiares (+10 mm/30 min, 10 mm/h) e decidir se aviso amarelo do INMET deve ativar a emergência.
- Não houve migração para Cloudflare, relatos da população, coletor alimentando o app nem mudança no site publicado.

---

# Rodada 4 • 19/12/2026

[Produção no Sites](https://malha-viva-niteroi-demo.grandmandrill16.chatgpt.site) · v15, configuração 3. O endereço foi preservado. [Evidência de HTTP, D1, agendamento e revogação](PRODUCAO-R4.md) · [Saída completa](SAIDA-TESTES.txt) · [Migração futura](MIGRACAO-CLOUDFLARE.md).

- index.html agora exibe a resposta de tempo seco solicitada e explica a baixa confiança quando só existe um pluviômetro no raio. A leitura do fragmento já existia na v3. O código agora cobre também links abertos com mudança do fragmento na mesma página. O botão de compartilhar só inclui a aba pública. Código privado apenas em memória.
- scripts/test.mjs cobre as sete condições e a oitava resposta de poucos dados. testes/test_app.py testa também a mensagem de uma única estação e a URL compartilhada. testes/rede.py trata a interrupção do download dos vídeos pelo navegador quando a aba fecha, sem ignorar erros de outros arquivos. A primeira bateria havia registrado ConnectionResetError após a troca de vídeo. O registro vinculando esta entrega é da repetição completa.
- worker/index.js inclui o pulso de manutenção, restrito ao dia UTC atual e sem dados de usuário na resposta. A v14 rejeitou um POST de corpo vazio. A v15 corrigiu o teste de comprimento. Automação do Sites ativa diariamente, UTC 00h. Execução imediata verificada. O avanço automático de data e o expurgo de dados realmente vencidos ainda precisam de observação no ambiente publicado.
- scripts/convites.py gera os links localmente. testes/convites.py confere quantidade, formato e hashes. O segredo MV_CONVITES está explicitamente desativado. Para liberar o piloto privado, cadastrar a lista de hashes e reimplantar. A revogação deve substituir a lista, inclusive quando se revoga o último convite. Duas avaliações de teste estão marcadas para exclusão das análises.
- Não houve migração à Cloudflare nem push na main. Antes do merge pelo João, conferir o diff da integrado. Em próximas publicações, copiar scripts, worker, web, index.html da raiz, package.json e .openai/hosting.json. Nunca manter outro web/index.html. Executar bash scripts/verificar.sh, python testes/test_app.py, python testes/rede.py e python testes/convites.py. A credencial da cópia do Sites e os convites não pertencem ao repositório.

---

# Rodada 3 • versão vigente

Consulte [mudanças, segurança, preparação da main e custos](RODADA-3.md). Esta revisão substitui as instruções de avaliações por IP, limpeza em GET, custos e apresentação da taxa de acerto das rodadas anteriores.

---

## Arquivo histórico da rodada 2

# Malha Viva • Handoff de revisão de 19/12/2026

A fonte oficial é o [GitHub, branch integrado](https://github.com/jvidal48/malha-viva/tree/integrado) para auditoria. Base da main preservada em a9a1266. O chatgpt.site continua como demonstração anterior. Não houve implantação pública, alteração na main, criação de credenciais, operação no banco real nem ativação do Google.

## Alterações desta rodada

1. **index.html e testes/idw.mjs**. 1/d³ até 2 km, ponto mais próximo até 300 m, corte de 0,5 mm para classificação. Uma estação informa todo o raio com baixa confiança. Duas leituras que apoiam a classe estimada dão confiança normal. Divergência sem apoio duplo é mostrada com baixa confiança. Pontilhado, rótulo do bairro, perfil e relatório explicitam a estimativa. Sem cobertura resulta em nulo e listras. A medição por zona segue independente. A chegada experimental não transporta uma leitura isolada.
2. **worker/index.js, scripts/test.mjs e formulário**. Hash diário com sal no D1, quota de cinco por conexão e 300 global no dia UTC, incluindo legado. Limites avaliados na própria instrução de inserção. Aviso de finalidade e retenção, tratamento de 429 e limpeza de opiniões após 30 dias. SQLite local exercitado. Não há garantia de região física ou de limpeza pontual sem agendamento. Ver [condições de operação](DECISOES-TECNICAS.md).
3. **ponte/disparador/Code.gs**. Versão 2026-03-10 verificada e preservada. O [roteiro](ATIVAR-COLETOR.md) cobre restrição ao repositório, expiração de 90 dias, teste, instalação e revogação. O teste do disparador é simulado.
4. **index.html, web/midia e testes/rede.py**. O ZIP anterior continha dois MP4 de 3.438.353 bytes somados, sem player na página. A seção de demonstração só atribui src e capa ao clicar. As duas capas passaram de 631.718 a 85.169 bytes. A foto WebP foi redimensionada e recomprimida. HTML final com 307.998 bytes. Uma execução a 390 px, servidor HTTP local sem compressão e HTTPS externo bloqueado, 400 kb/s e 400 ms de latência, registrou primeira pintura de conteúdo em 2,712 s e load em 6,733 s. Zero requisições de mídia ao abrir ou expandir. Cada botão solicitou seu MP4. O teste verifica as requisições, sem avaliar decodificação ou tempo real de APIs.
5. **index.html, prototipos e README.md**. Faixa de origem visível, identificação do modelo de vento e exemplos, vídeos de demonstração e aviso de protótipo. Comparação histórica continua datada. Protótipos ficam fora do build. GitHub centraliza o código. A página inicial gerada deriva sempre da raiz.
6. **docs/PESQUISAS.md, DECISOES-TECNICAS.md**. Corrigidos resultados da IDW, registradas limitações de licenciamento, hospedagem e alternativas sem novas despesas.

## Conferência

Saída da rodada 2 no commit f452ee8. A saída no diretório atual é da rodada 3. O comando de build deve preceder o teste de scripts/test.mjs. Use Node 24, Python com Playwright e Chromium disponível. Se o Chromium padrão estiver ausente, defina CHROME_BIN com o caminho do executável. Aqui foi usado Chromium 133.0.6943.0. No teste inicial, o título experimental estava dentro do painel recolhido. O teste agora abre o painel, verifica visibilidade e compara o texto sem depender da capitalização do CSS.

```bash
bash scripts/verificar.sh
python testes/test_app.py
python testes/rede.py
```

- Build e validação ESM, 15 testes Python do coletor e suítes Node passaram. Avisos de degradação, 429 e timeout são entradas de teste.
- **testes/test_app.py** passou nas sete abas com medições simuladas a 360, 390, 768, 1100, 1366 e 1920 px. Há casos de leituras vencidas, fonte indisponível e 20 mm em uma única estação. Painel experimental aberto. Nenhuma falha. O ensaio não valida serviços externos.
- **IDW**. O exemplo artificial passou de 39 para 9 centros próximos de baixa confiança, nenhum fora de 2 km. O máximo entre as 30 posições reais isoladas foi 10. Ainda falta calibração com chuva real.

## Antes de liberar

João deve testar e ativar o agendador e aferir a cadência. Validar D1 e cabeçalho do proxy em ambiente hospedado, região, política de backups, expurgo diário e canal de privacidade. Revisar as permissões de fontes para o uso pretendido. Revalidar a gratuidade antes de 31/01/2027. Só depois da revisão integrar via PR e publicar a partir do commit aprovado.

## Origem de cada componente

| Origem | O que foi preservado ou integrado |
|---|---|
| Sites v13, commit `2e127de5f941606346fdfe6a964cc86ad1e86cb8` | Interface e ilustração do MAC embutida em WebP, Brisa por regras, escolha persistente entre 52 bairros, previsão horária e semanal, cinco camadas, alertas, vento, relatórios, modos, simulação sinalizada, satélite, avaliação em `worker/index.js`, configuração do Sites, comparador, duas capas e dois vídeos em `web/midia`. |
| [GitHub em 17/12](https://github.com/jvidal48/malha-viva/tree/a9a126606b8619890a13979d1a989d86e303bec2) | Aplicados os critérios para nulos e zeros, classes de idade, atraso, descarte e separação do histórico, vocabulário de última hora e projeção experimental. Mantidos o workflow, coletor Python com estados por fonte e tratamento de HTTP 429, regressões, protótipos, documentação e exclusões do Git. |
| Integração de 19/12 | Corrigidos o caso de todas vencidas, ausência de 1 h com 24 h disponível, denominadores do relatório, reclassificação por idade, IDW restrita e abstenção, separação de estatísticas antigas, testes e proposta do disparador. |

A comparação da main com o commit retornou zero commits de diferença. Os arquivos recuperados foram verificados contra o identificador de conteúdo do GitHub. O blob do index anterior é `1ec0942103d0df2b9af760a1f741343f719fc3b1`. Use o link do commit para recuperar a versão anterior. A conferência não depende de arquivos privados do computador.
