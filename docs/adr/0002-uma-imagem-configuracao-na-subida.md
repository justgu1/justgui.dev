# Uma imagem para todos os ambientes

Situação: aceita em 2026-12-06.

A produção precisa rodar exatamente a imagem testada em homologação. Por isso nada que muda entre ambientes pode ficar gravado no build: endereço do site, ambiente, número de WhatsApp e ID do GTM são lidos quando o container sobe, do segredo ou da configuração de cada ambiente. Páginas que dependem desses valores, como `robots.txt` e os sitemaps, são geradas na hora, não no build.

Alternativa considerada: uma imagem por ambiente, cada uma com seus valores no build. É mais simples de escrever, mas o que foi testado em homologação não é o que vai para produção, e o teste perde o sentido.

Consequências:

- O build não usa segredos.
- Quem lê configuração passa a ler da execução; um valor esquecido só aparece na subida, por isso a subida falha com mensagem clara quando falta um valor obrigatório.
