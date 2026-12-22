# Cartão inicial de chuva

Capturas de cenários simulados em Chromium a 390 × 720. [Zero](04-amarelo.png) · [Chuva moderada](chuva-moderada.png) · [Sem medição](02-cor-2.png) · [Limite de alerta](limite-alerta.png)

A frase usa estações a até 2 km da referência do bairro e com leitura de até 20 minutos. Se as leituras locais divergirem, uma medição positiva tem precedência sobre zero. A linha menor identifica a estação, o volume e a hora. Dados atrasados são identificados e não sustentam uma afirmação de tempo seco.

O [COR.Rio](https://cor.rio/forte-ou-muito-forte-fraca-moderada-voce-sabe-como-a-meteorologia-classifica-a-intensidade-da-chuva/) informa duas faixas para chuva moderada. Usamos a classificação detalhada e resolvemos a sobreposição de 25 mm incluindo o valor em forte. Em uma hora, a frase usa fraca para mais de zero e menos de 5 mm, moderada de 5 a menos de 25 mm e forte a partir de 25 mm. Acima de 50 mm, o detalhe preserva “muito forte”. A cor de alerta mantém suas regras próprias.

[Suíte e histórico](suite.txt) · [Testes no navegador](navegador.txt) · [Regressão](regressao.txt)

A partir da raiz, execute bash testes/verificar-site.sh e python testes/auditoria.py com Playwright e a variável CHROMIUM apontando para o navegador. A reprodução da série usa node testes/reproduzir.mjs com o caminho para history da branch data.
