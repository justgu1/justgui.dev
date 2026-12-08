# Tag Manager e GA4

O que o site mede e por quê está em `docs/specs/medicao-de-uso.md`. Anúncios (Meta, Google Ads) estão fora do escopo.

O site só carrega o contêiner do Tag Manager. O GA4 é configurado dentro dele; não colar `gtag.js` nem outro script de medição no código.

## No site

- O ID do contêiner fica em `k8s/prod/env.yaml` (`PUBLIC_GTM_CONTAINER_ID`). Só produção o carrega; local e homolog ficam sem ID.
- Antes de o contêiner carregar, o consentimento é enviado como negado. Quando o visitante aceita, é atualizado para concedido.
- Os eventos saem por `dataLayer.push({ event: "..." })`, via `trackEvent()`.

## No Tag Manager

- Uma única Google tag, com o ID da propriedade GA4, em todas as páginas. `page_view` vem dela.
- Para cada evento da spec: um acionador de evento personalizado e uma tag de evento do GA4 com o mesmo nome.
- Consentimento: não exigir consentimento adicional nas tags. O modo de consentimento já faz o GA4 trabalhar sem cookies quando o visitante não aceita.
- Parâmetros opcionais dos cliques: `location`, `project`, `project-name` (`data-analytics-*`).

Deixar desligados, porque enviariam o que o visitante digita ou repetiriam eventos:

- coleta de dados fornecidos pelo usuário;
- detecção de interações com formulários (medição otimizada).

Ao consolidar tags do Google, conferir que sobrou um só destino; destinos repetidos multiplicam o `page_view`.

## No GA4

- Marcar como eventos principais: `form_submit`, `whatsapp_click`, `email_click`.
- Vincular o Search Console.

## Conferir depois de publicar

Em um navegador, aceitando o analytics, olhar as requisições que saem: um `page_view` por visita e cada evento uma vez. Sem aceitar, nenhum cookie. O Tag Assistant mostrar a regra atendida não prova que o evento saiu.
