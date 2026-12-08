# Banco em PostgreSQL, com várias cópias

Issue: #9. Situação: aprovada em 2026-12-05. A medição própria, o registro de visitantes e a limpeza de 90 dias descritos aqui foram removidos depois (ver `medicao-de-uso.md`).

## Problema

O site grava contatos, consentimentos e contagens em um arquivo SQLite preso a um único servidor. Só uma cópia da aplicação pode usar esse arquivo: cada publicação derruba o site por alguns instantes, e não há como crescer acrescentando cópias.

## Solução

Os dados passam para o PostgreSQL. A aplicação não guarda nada no próprio container e aguenta várias cópias. Em uso normal roda uma; a publicação sobe a nova antes de desligar a antiga. Os dados antigos não são levados: em 2026-12-06 a produção não tinha contatos, visitantes nem consentimentos gravados, e as poucas contagens anônimas foram descartadas.

## Histórias de usuário

1. Como visitante, quero que o site continue respondendo durante uma publicação, para não ver erro.
2. Como visitante, quero enviar o formulário e ser respondido, mesmo que o banco esteja fora do ar naquele momento.
3. Como visitante que recusou o consentimento, quero continuar sem identificador.
4. Como visitante que aceitou, quero que meu consentimento valha em qualquer cópia que me atenda.
5. Como visitante, quero que meu histórico continue sendo apagado após 90 dias se eu não tiver enviado contato.
6. Como dono do site, quero que uma publicação com mudança de banco falha não tire a versão anterior do ar.
7. Como dono do site, quero que duas cópias subindo juntas não apliquem a mesma mudança de banco duas vezes.
8. Como dono do site, quero que a limpeza diária rode uma vez, não uma por cópia.
9. Como dono do site, quero ver no log quando uma gravação falhar, em qualquer ambiente.
10. Como desenvolvedor, quero que o ambiente local use o PostgreSQL compartilhado, sem subir um banco só do projeto.
11. Como desenvolvedor, quero subir duas cópias no local e conferir o comportamento.
12. Como desenvolvedor, quero que os testes rodem contra um PostgreSQL de verdade, aqui e no CI.

## Decisões de implementação

- Acesso com Drizzle ORM, o ORM padrão dos projetos em Node, com versão fixada (a 1.0 ainda é candidata a lançamento). O Prisma foi testado e trocado antes da primeira publicação: a ferramenta de migration dele quase dobrava a imagem.
- Os repositórios continuam sendo a única porta para o banco; o resto do código não conhece o ORM.
- Os repositórios passam a ser assíncronos. Quem os chama continua sem falhar a requisição quando o banco falha, e passa a registrar o erro sempre.
- A conexão vem de `DATABASE_URL`, que substitui `DATABASE_PATH`.
- A aplicação não altera o banco durante uma requisição. O entrypoint do container aplica as migrations antes de iniciar o servidor (ver ADR 0001).
- Migrations são só para a frente e compatíveis com a versão anterior: primeiro acrescentam, a remoção vem em outra publicação.
- Criar visitante é uma operação única no banco, sem "procurar e depois inserir", para duas requisições simultâneas não colidirem.
- A limpeza de 90 dias continua dentro da aplicação, protegida por uma trava: a cópia que não conseguir a trava não faz nada.
- A verificação de prontidão não depende do banco: o site funciona sem ele.
- Uma publicação só: troca o banco, remove o volume e passa a troca gradual, mantendo uma cópia em uso normal.

## Decisões de teste

Testar o que se observa de fora, não a forma como o código faz.

- Pela porta mais alta: a imagem de produção ligada a um PostgreSQL real, com o e2e e a conferência de gravação que o CI já faz.
- Repositórios e retenção contra um PostgreSQL real, no lugar do banco em memória.
- Dois processos de migration iniciados juntos: as mudanças são aplicadas uma vez e os dois terminam bem.
- Limpeza com a trava ocupada por outra conexão: nada é apagado.
- Duas cópias no local, só durante o teste: consentimento e contato funcionam alternando entre elas.

## Fora de escopo

- Autoscaling.
- Rotina de spam (#21).
- Painel para ler os contatos.
- Réplica ou alta disponibilidade do próprio PostgreSQL.
- Backup do banco.

## Observações

- Conferir tamanho da imagem e memória da migration dentro do limite atual.
- A escolha de aplicar migrations no entrypoint está no ADR 0001.
- Na troca gradual, uma página da versão antiga pode pedir um arquivo que só existe nela e cair em uma cópia nova.
- Voltar à versão anterior ao PostgreSQL religa o site com um SQLite vazio: o que foi gravado depois continua no PostgreSQL, mas ela não enxerga. Os contatos também chegam por e-mail.
