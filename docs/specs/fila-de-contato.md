# Fila de envio do formulário de contato

Issues: #77 e #76. Situação: aprovada em 2026-12-08.

## Problema

A resposta do formulário esperava o envio de dois e-mails. Além disso, o primeiro pedido depois de o app subir pagava a carga das bibliotecas do formulário.

## Solução

- O contato é gravado como `pending` e a resposta sai na hora.
- A tabela de contatos é a fila. Cada cópia reserva um contato por vez (`FOR UPDATE SKIP LOCKED`), então só uma o envia.
- O envio começa logo após a gravação; uma varredura a cada 30 s pega o que sobrou de reinícios e novas tentativas.
- Falha no e-mail ao dono: nova tentativa em 1 min, 5 min, 30 min, 2 h e 6 h. Depois disso o contato fica `failed`.
- A resposta automática continua opcional: se só ela falhar, o contato conta como enviado.
- Sem banco, o envio é feito na hora, como antes, e o visitante vê o erro se ele falhar.
- `GET /ready` carrega o formulário e liga a fila; a plataforma o consulta antes de mandar visitas.

## Efeitos aceitos

- A entrega é de pelo menos uma vez: se a cópia morrer depois de enviar e antes de marcar, o contato é reenviado em 5 minutos.
- O visitante recebe "enviado" quando o contato está guardado; a falha de e-mail é tratada pelos alertas.
- Linhas `pending` anteriores à fila não são reenviadas.

## Medidas

`app.contact.submissions` (`sent`, `retry`, `failed`, `discarded`), `app.contact.pending`, `app.contact.pending.age` e `app.contact.delivery.duration`. O envio tem um trace próprio (`contact.deliver`).

## Pronto quando

A resposta não depende do servidor de e-mail, nenhum contato se perde em reinício e o primeiro pedido depois da subida responde como os demais.
