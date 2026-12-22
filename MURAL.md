# Mural da chuva

O mural aparece no fim de Início ao selecionar um bairro. A navegação pública permite apenas consultar os registros aprovados. Os convites de teste já configurados liberam o formulário. Não distribua convites ou chaves de revisão no endereço público do site.

## Revisão pelo responsável

1. Consulte a tabela privada `mural_v1` no D1 do site. Ela é criada na primeira manutenção ou no primeiro envio autorizado. Cada registro pendente contém uma chave individual na coluna `revisao`. Mantenha o acesso à tabela restrito aos responsáveis.
2. Abra `/?bairro=icarai&revisar=1#inicio` no site e procure **Revisar envios** no fim de Início. Essa tela permite revisar qualquer bairro. Cole a chave no campo de senha. A chave autoriza ações apenas naquele registro.
3. Confira o código do bairro, a referência, o horário de envio e todo o conteúdo, inclusive o áudio. Rejeite mídia com pessoas identificáveis, placas, números de imóveis, localização sensível, dados pessoais, conteúdo enganoso ou sem permissão de uso. O formulário reprocessa imagens, mas preserva os arquivos de vídeo. Na dúvida sobre os metadados ou a autorização, remova o registro.
4. Clique em **Publicar no mural** ou **Remover registro** e confirme. Para retirar uma publicação, use a mesma chave. O mural lista até 12 publicações por bairro, da mais recente para a mais antiga. O horário é de envio, em Brasília.
5. O servidor bloqueia a consulta após sete dias. A remoção dos objetos e linhas ocorre no próximo ciclo de manutenção ou envio. A rotina aceita o pulso já existente e também o evento agendado. Se nenhum ocorrer, a remoção física fica pendente. O limite é de 50 registros armazenados e três registros por identificador diário. Cada arquivo tem no máximo 8 MB.

## Testes locais

Execute `bash testes/verificar-site.sh` com Node 24. Os testes usam SQLite em memória e um armazenamento simulado. Não criam fotos, votos ou publicações no ambiente público.
