# Cache do HTML público

Ordem de um pedido: Cloudflare, depois Redis, e só então o servidor renderiza.

## Classes

| Classe | O que é | Cabeçalhos |
|---|---|---|
| Pública | `/pt`, `/en`, `/es` e as páginas de privacidade | `Cache-Control: public, max-age=0` e `Cloudflare-CDN-Cache-Control: max-age=86400` |
| Privada | todo o resto: é o padrão de quem não declara | `Cache-Control: private, no-store` |

- Uma página pública é igual para todos: não lê cookie no servidor nem manda `Set-Cookie`.
- A página pede cache com `Astro.cache.set`. Resposta com erro ou com cookie nunca é compartilhada.
- O Astro apaga o `CDN-Cache-Control` da resposta final; por isso o cabeçalho da borda é o da Cloudflare.

## Idioma e aviso inicial

- Só o endereço sem idioma (`/`, por exemplo) negocia, pelo cookie `justgui_lang` ou pelo `Accept-Language`. `/en` e `/pt` não redirecionam mais.
- O cookie de idioma e o do aviso inicial são gravados pelo navegador.
- O identificador da medição antiga (`justgui_vid`, `HttpOnly`) é apagado por um `DELETE /api/consent`, uma vez por navegador.

## Redis

- Chave `<REDIS_PREFIX>html:<GIT_SHA>:<caminho>`: publicar troca a chave.
- Endereço com parâmetros não é guardado no Redis.
- Sem Redis, o site renderiza cada pedido.

## Borda

- Cache Rule da Cloudflare: os caminhos com idioma são elegíveis e seguem os cabeçalhos do app.
- A verificação da homologação e a promoção limpam o cache da borda depois de a versão nova estar no ar.

## Aceite

- Duas sessões recebem o mesmo corpo, sem `Set-Cookie` (`e2e/cache.spec.ts`).
- Na homologação, a segunda visita vem da borda (`cf-cache-status: HIT`).
