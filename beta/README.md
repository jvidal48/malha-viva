# Malha Viva • demo de Niterói

Abra index.html#demo para começar pelo histórico identificado, ou index.html em HTTPS para consultar as fontes. Comparar estações abre comparar.html com duas janelas históricas. Os vídeos ficam em midia/. O estágio municipal e os avisos do INMET são consultas independentes do mapa histórico.

## Revisão de duplicidade • 17/12/2026

Nota de pendências, de 0 a 10. Dois pontos por problema observado entre cópia redundante, falta de teste de lógica, falta de verificação visual, ausência de indicação de período e ausência de fonte. Menor vence. Critério editorial, sem relação com risco meteorológico.

| Candidato | Nota | Resultado |
|---|---:|---|
| beta/index.html | 2 | Principal, falta teste visual executado |
| Malha-Viva-Beta.html avulso | 4 | Cópia idêntica antes desta rodada, sem vantagem e sem validação visual. Omitida do Git |
| Comparador histórico | 2 | Mantido por função distinta. Cálculos conferidos, falta teste visual |

O ZIP da campanha só reunia os mesmos arquivos. Mantidos os originais individuais, sem ZIP nem cache Python. O app de raiz e os protótipos têm funções próprias. A documentação de P&D registra propostas, não autoriza mudanças em produção.

## Validação

- node beta/test.mjs
- python beta/test_mobile.py com Playwright e Chromium instalados.
- Verificar em celular a permissão de localização, o compartilhamento, a reprodução dos vídeos e o acesso às APIs. Confirmar termos de divulgação antes de abrir ao público.
