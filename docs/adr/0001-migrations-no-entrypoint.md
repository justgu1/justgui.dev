# Migrations no entrypoint, sob trava

Situação: aceita em 2026-12-05.

A aplicação precisa rodar com várias cópias, e cada uma pode subir ao mesmo tempo que as outras. O entrypoint aplica as migrations antes do servidor, sob um advisory lock do PostgreSQL: uma cópia aplica o que falta e as demais esperam e não encontram nada a fazer. A ferramenta de migration do Drizzle não trava sozinha, então o entrypoint pega a trava. Se falhar, o container não inicia e a versão anterior continua atendendo.

Alternativa considerada: um job separado antes de cada publicação. Ele depende do orquestrador, não vale para o ambiente local e ainda precisaria ser seguro para rodar duas vezes.

Consequências:

- Toda migration precisa ser compatível com a versão que ainda está no ar.
- Com o banco fora do ar, um container que reinicia não sobe até o banco voltar. Quem já está no ar continua atendendo.
