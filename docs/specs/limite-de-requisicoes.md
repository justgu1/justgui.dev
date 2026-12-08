# Limite de requisições

Issue: #52. Relacionadas: #53 (formulário), #54 (template) e, na infra-k8s, #69 (usuários do Redis). Situação: aprovada em 2026-12-07.

## Problema

As APIs aceitam quantas requisições vierem. O formulário de contato grava no banco e envia dois e-mails por chamada.

## Solução

O app limita cada rota, por visitante. O que o cache do navegador ou da borda responde não chega ao app e não conta.

## Limites

| Rota | Limite |
|---|---|
| `POST /api/contact` | 3 a cada 10 minutos |
| `/api/consent` | 30 por minuto |
| `GET /cv/<arquivo>.pdf` | 5 por minuto |

Os valores são o ponto de partida e serão revistos olhando quantas respostas 429 aparecem.

## Comportamento

1. Acima do limite, a resposta é 429 com `Retry-After`, em segundos.
2. No formulário, o 429 mostra uma mensagem própria no idioma da página, e o que foi digitado permanece.
3. Cada rota tem contagem separada: estourar uma não afeta as outras.
4. A contagem é por janela fixa, a partir da primeira requisição. Toda requisição conta, inclusive a recusada por dado inválido.
5. A contagem fica no Redis e vale para todas as cópias do app. As chaves usam o prefixo do ambiente e expiram sozinhas.
6. O visitante é identificado pelo IP repassado pela borda; sem ele (ambiente local), pelo IP da conexão. A chave guarda só o hash.
7. Se o Redis falhar ou demorar, o app conta em memória, registra o erro e volta ao Redis quando ele responder. É a única exceção à regra de não guardar estado em memória, e vale só nesse modo de falha.
8. Toda rota em `pages/api/` declara o seu limite. Rota sem declaração faz o CI falhar.
9. O primeiro bloqueio de cada janela vai para o log (`ratelimit bloqueado`), com a rota, o começo do hash do visitante e a espera. O IP não é registrado. Toda recusa soma na métrica `app.ratelimit.blocked`, só por rota (ver `observabilidade.md`).

## Currículo

- O endereço do PDF não muda. Ele passa a ser entregue por uma rota do app, lido uma vez e servido da memória.
- A borda guarda o arquivo; o navegador sempre revalida (`ETag`), para não ficar com cópia antiga.
- Quando o arquivo muda, a promoção limpa o cache da borda. Isso pede um segredo no CI com permissão apenas de limpar cache.

## Testes

- Unitários: contagem, janela, `Retry-After`, escolha do IP e queda para a memória.
- Integração com o Redis local e o do CI: duas instâncias do limitador dividem a mesma contagem.
- E2E: o formulário mostra a mensagem do 429; o PDF responde com os cabeçalhos de cache.
- Em homolog: o limite vale com o Redis do ambiente, e o PDF é servido pela borda (`cf-cache-status`).

## Fora do escopo

Proteção contra volume na infra, validação e campo armadilha do formulário (#53) e a regra no template (#54).
