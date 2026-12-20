# Rodada 5 · auditoria e entrega (19/12/2026)

Branch `rodada-5`, a partir da main `8de0db3`. Nada foi enviado à main, não houve migração para Cloudflare. Saída completa dos testes: [SAIDA-R5.txt](SAIDA-R5.txt). Capturas de tela a 390 px em [r5/](r5/).

## Caso real de 19/12 (history/2026-12-19.jsonl, branch data)
- Estágio **ATENÇÃO** aparece na coleta de 17h25 (20:25 UTC). Antes, "VIGILÂNCIA".
- Primeira chuva medida: coleta de 18h15 (Brasília), 4,2 mm/h em Morro do Palácio. Salto de 0,2 para 10,6 mm/h entre as coletas de 17h55 e 18h25.
- Pico medido: 13,6 mm/h (Coronel Leôncio) nas coletas de 18h45 a 19h05. A maior leitura cai para 3,6 mm/h às 19h45 e fica abaixo de 5,1 mm/h até a última coleta analisada (20h35).
- Coletas do dia anteriores ao disparador de 10 min foram espaçadas (às 11h03, 15h51 e 19h18 UTC).
- Com a regra desta rodada o app entra em modo emergência no primeiro ciclo de consulta depois que a Defesa Civil publica Atenção (inferência pela regra, não medição). A variação rápida (+10 mm em 30 min) só é detectada com 2 consultas do mesmo aparelho a 15–45 min de distância.

## Etapa 1 · auditoria (antes da rodada)
Esforço: P pequeno, M médio, G grande. Prioridade 1 = fazer já.

| # | Problema | Gravidade | Impacto | Esforço | Prior. | Situação |
|---|---|---|---|---|---|---|
| 1 | Cartões, mapa, Brisa e "Posso sair" usavam regras separadas; cartão de chuva podia ficar verde com aviso oficial ativo; Brisa só falava de previsão | Alta | Contradição em hora crítica | M | 1 | Corrigido (`policy()`) |
| 2 | Sem tela simples para emergência | Alta | Informação demais com aviso ativo | M | 1 | Corrigido |
| 3 | Aviso do INMET valia o dia todo, sem início/fim | Média | Alerta vencido seguia ativo; futuro era tratado como agora | P | 2 | Corrigido |
| 4 | Leitura atrasada, estação parada e salto rápido pouco visíveis | Alta | Dado ruim parecia dado bom | M | 1 | Corrigido |
| 5 | Sirenes e pontos de apoio embutidos, sem nome nem data | Média | Origem e atualidade desconhecidas | M | 2 | Corrigido (camadas 12 e 14) |
| 6 | Sem estado salvo com hora; sem conexão mostrava exemplo de 09/12 | Alta | Pessoa lê situação antiga como atual | M | 1 | Corrigido (limite: ver abaixo) |
| 7 | Contraste de `--att` 3,49:1, `--ok` 4,33:1, `--high` 4,39:1; texto base 15 px; rótulos de 8 a 11 px no celular | Média | Leitura difícil ao ar livre | P | 2 | Corrigido |
| 8 | Bairro diferente no Início, Mapa e Previsão | Média | Respostas de bairros distintos | P | 2 | Corrigido |
| 9 | Hora passada destacada como chuvosa | Baixa | Confusão | P | 3 | Corrigido |
| 10 | Calor sem orientação oficial | Média | Risco de saúde no verão | M | 2 | Parcial (sem faixas, ver abaixo) |
| 11 | Sem aviso de que pancadas de verão superam a previsão | Média | Subestimar chuva | P | 2 | Corrigido |
| 12 | Sem service worker: página fechada e sem rede não abre | Média | Offline real | G | 3 | Planejado |
| 13 | Sem CSP (meta) e texto externo só neutralizado por `limpa()` | Baixa | Defesa em camadas | M | 3 | Planejado |
| 14 | Texto sobre a foto do herói não é medido pelo teste de contraste | Baixa | Contraste não verificado | P | 3 | Precisa validação visual |

Segurança da informação: o app não guarda chave, não envia dados do usuário. Novos dados no aparelho (`localStorage`): último estado público (`mv_last`), histórico de acumulados por estação (`mv_tr`), lista de apoio oficial (`mv_apoio`), bairro e texto grande. Nada pessoal. Todo texto externo novo (nome de ponto, endereço, status) passa por `limpa()` e por escape ao compor a tela de emergência.

## Etapa 2 · implementado × planejado × validar
**Implementado (index.html)**
1. Modo emergência: estágio ≥ Atenção ou aviso INMET em vigor. Tela com o que acontece, o que fazer (frases do INMET quando existem, mais três orientações gerais rotuladas), 199, 193 e pontos de apoio. "Ver a tela completa" não remove nada. Sem conexão, aviso oficial salvo há menos de 6 h mantém a emergência rotulada como "último estado salvo".
2. Política única `policy()`: níveis emergência, cautela, dados e normal. Faixa idêntica em Início, Previsão, Mapa e Alertas; cartões, "Posso sair agora?" e Brisa leem o mesmo objeto. Aviso oficial prevalece. "Normal" nunca diz que está seguro. Ausência de dado nunca vira "normal".
3. Destaques: leitura atrasada, estação parada (mais de 60 min, mais de 6 h) e variação rápida (+10 mm no acumulado de 24 h entre leituras da mesma estação com 15 a 45 min).
4. Pontos de apoio e sirenes: apenas camadas 14 e 12 da Defesa Civil de Niterói, com nome, endereço, status informado, data de edição da camada (`editingInfo`) e hora da consulta. A lista embutida só vale como retrato sem data até a primeira consulta.
5. Offline essencial: faixa fixa "Atualizado às HH:MM de DD/MM"; sem conexão, "último estado salvo" em destaque, sem entrar nas estimativas.
6. Acessibilidade: cores AA (teste automático sobre todo texto visível a 390 px, 0 abaixo de 4,5:1), base de 16 px, textos do celular a partir de 13 px (principais 16 px), botão "Texto grande" (125%) que lembra a escolha.
7. Calor: sensação térmica máxima prevista (modelo), aviso oficial de calor do INMET quando houver e cuidados do Ministério da Saúde com link.
8. Correções anteriores: hora passada nunca destacada; bairro único (Início, Mapa, Previsão, Relatório); próximas 2 h em linha contínua; avisos com início, fim e situação; aviso de pancadas de verão.
9. Brisa (etapa 3): botão "Como está agora?"; todas as respostas trazem local, fonte oficial com hora, chuva medida do pluviômetro mais próximo (ou "não sei dizer"), incerteza e alerta de dado antigo. Sem previsão: "Não sei". Sem IA generativa, só regras.

**Planejado (não feito)**: service worker/PWA para abrir sem rede; CSP; faixas numéricas de sensação térmica (não localizei faixas oficiais do Ministério da Saúde nem do INMET, então não criei); histórico de variação vindo do coletor (fora do escopo desta rodada).

**Precisa validação com a Defesa Civil / especialista**
- Qualquer aviso INMET em vigor (inclusive amarelo "Perigo Potencial") ativa a tela de emergência, como pedido. Pode gerar muitas emergências; considerar limitar a laranja/vermelho.
- Limiar de +10 mm em 30 min e `≥ 10 mm/h` como "forte" são regras do pedido, não calibradas.
- Janela de 6 h para tratar o aviso salvo como ativo sem conexão.
- Significado de "Desmobilizada" para sirenes e se a camada traz data confiável.
- As três orientações gerais da tela de emergência (rotuladas como gerais).

## Notas para quem testa
- Foram necessários ajustes nos testes antigos: `test_app.py` agora usa estágio Vigilância por padrão (com Atenção a tela de emergência esconde o herói de propósito) e `scripts/test.mjs` ganhou um stub de `trendPush`.
- O teste de contraste não mede texto sobre imagem (herói). Revise a olho.

## Pontuação 0 a 10 (avaliação minha, não métrica medida)
| Critério | Antes | Depois |
|---|---|---|
| Consistência entre telas | 5 | 8 |
| Clareza em emergência | 4 | 8 |
| Dado atrasado / parado visível | 5 | 8 |
| Offline | 3 | 5 (sem service worker) |
| Acessibilidade (contraste, tamanho) | 5 | 8 |
| Brisa honesta (fonte, hora, "não sei") | 4 | 8 |
| Calor | 2 | 5 (sem faixas oficiais) |
| Segurança da informação | 7 | 7 |

## Arquivos alterados
`index.html`; `testes/test_r5.py` (novo, 4 cenários × 6 larguras, contraste, offline, apoio, política); `testes/test_app.py`; `scripts/test.mjs`; `docs/AUDITORIA-R5.md`, `docs/SAIDA-R5.txt`, `docs/r5/*.png`, `docs/HANDOFF-GPT.md`. Backup local (fora do git): `index.v5.html`.
