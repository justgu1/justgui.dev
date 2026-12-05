# Banco em PostgreSQL, com várias cópias

Issue: #9. Situação: aprovada em 2026-12-05.

## Problema

O site grava contatos, consentimentos e contagens em um arquivo SQLite preso a um único servidor. Só uma cópia da aplicação pode usar esse arquivo: cada publicação derruba o site por alguns instantes, e não há como crescer acrescentando cópias.

## Solução

Os dados passam para o PostgreSQL. A aplicação não guarda nada no próprio container e aguenta várias cópias. Em uso normal roda uma; a publicação sobe a nova antes de desligar a antiga. Os dados já gravados são levados junto.

## Histórias de usuário

1. Como visitante, quero que o site continue respondendo durante uma publicação, para não ver erro.
2. Como visitante, quero enviar o formulário e ser respondido, mesmo que o banco esteja fora do ar naquele momento.
3. Como visitante que recusou o consentimento, quero continuar sem identificador.
4. Como visitante que aceitou, quero que meu consentimento valha em qualquer cópia que me atenda.
5. Como visitante, quero que meu histórico continue sendo apagado após 90 dias se eu não tiver enviado contato.
6. Como dono do site, quero que nenhum contato já recebido se perca na troca de banco.
7. Como dono do site, quero conferir que a quantidade de registros copiados bate com a original.
8. Como dono do site, quero poder voltar à versão anterior se a troca der errado.
9. Como dono do site, quero que uma publicação com mudança de banco falha não tire a versão anterior do ar.
10. Como dono do site, quero que duas cópias subindo juntas não apliquem a mesma mudança de banco duas vezes.
11. Como dono do site, quero que a limpeza diária rode uma vez, não uma por cópia.
12. Como dono do site, quero ver no log quando uma gravação falhar, em qualquer ambiente.
13. Como desenvolvedor, quero que o ambiente local use o PostgreSQL compartilhado, sem subir um banco só do projeto.
14. Como desenvolvedor, quero subir duas cópias no local e conferir o comportamento.
15. Como desenvolvedor, quero que os testes rodem contra um PostgreSQL de verdade, aqui e no CI.

## Decisões de implementação

- Acesso com Prisma ORM 7, o ORM padrão dos projetos em Node. A versão 8 ainda é candidata a lançamento. A versão fica fixada, porque `npm install prisma` já instala a 8.
- Os repositórios continuam sendo a única porta para o banco; o resto do código não conhece o Prisma.
- Os repositórios passam a ser assíncronos. Quem os chama continua sem falhar a requisição quando o banco falha, e passa a registrar o erro sempre.
- A conexão vem de `DATABASE_URL`, que substitui `DATABASE_PATH`.
- A aplicação não altera o banco durante uma requisição. O entrypoint do container roda `prisma migrate deploy` antes de iniciar o servidor (ver ADR 0001).
- Migrations são só para a frente e compatíveis com a versão anterior: primeiro acrescentam, a remoção vem em outra publicação.
- Criar visitante é uma operação única no banco, sem "procurar e depois inserir", para duas requisições simultâneas não colidirem.
- A limpeza de 90 dias continua dentro da aplicação, protegida por uma trava: a cópia que não conseguir a trava não faz nada.
- A verificação de prontidão não depende do banco: o site funciona sem ele.
- A cópia dos dados do SQLite é feita pelo entrypoint, uma única vez, sob a mesma trava das migrations, e preserva os identificadores. O arquivo original não é apagado.
- A entrega tem duas publicações:
  1. troca o banco e copia os dados, ainda com uma cópia;
  2. depois de conferido, remove o volume e passa a troca gradual, mantendo uma cópia em uso normal.

## Decisões de teste

Testar o que se observa de fora, não a forma como o código faz.

- Pela porta mais alta: a imagem de produção ligada a um PostgreSQL real, com o e2e e a conferência de gravação que o CI já faz.
- Repositórios e retenção contra um PostgreSQL real, no lugar do banco em memória.
- Dois processos de migration iniciados juntos: as mudanças são aplicadas uma vez e os dois terminam bem.
- Cópia de dados a partir de um SQLite de exemplo: contagens iguais e, repetida, não duplica.
- Duas cópias no local, só durante o teste: consentimento e contato funcionam alternando entre elas.

## Fora de escopo

- Autoscaling.
- Rotina de spam (#21).
- Painel para ler os contatos.
- Réplica ou alta disponibilidade do próprio PostgreSQL.
- Backup do banco.

## Observações

- A imagem de produção passa a levar a ferramenta de migration. Conferir tamanho e memória dentro do limite atual.
- A documentação do Prisma recomenda rodar migrations em um passo separado. A escolha pelo entrypoint está no ADR 0001.
- Na troca gradual, uma página da versão antiga pode pedir um arquivo que só existe nela e cair em uma cópia nova. Conferir na segunda publicação.
- Voltar atrás depois da primeira publicação perde o que tiver sido gravado só no PostgreSQL.
