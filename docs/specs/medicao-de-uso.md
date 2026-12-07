# Medição de uso

Issue: #59. Relacionada: #58. Situação: aprovada em 2026-12-07.

## Problema

O Tag Manager deixou de ser carregado em produção na mudança de hospedagem, e os eventos que o site dispara se perdem. Ao lado dele existe uma medição própria, parcial. Não há um lugar que responda de onde vêm as visitas e quantas viram contato.

## Solução

Um caminho só:

```text
site → trackEvent() → Tag Manager → GA4 ← Search Console (vinculado)
```

O banco continua guardando os contatos recebidos, que são o registro do lead e não medição.

## Eventos

| Evento | Quando | Conversão |
|---|---|---|
| `page_view` | toda página (automático no GA4) | não |
| `contact_click` | links para a seção de contato | não |
| `whatsapp_click` | links do WhatsApp | sim |
| `email_click` | link de e-mail | sim |
| `form_submit` | formulário enviado com sucesso | sim |
| `calendly_click` | reservado: o site ainda não tem agenda | sim |
| `cv_download` | clique para baixar o currículo | não |
| `portfolio_project_click` | links de projetos | não |

Todo evento novo passa por `trackEvent()` e entra nesta tabela. Nenhum outro script de medição vai no código do site.

## Ambientes

Só produção carrega o Tag Manager. Local e homolog não têm ID, para não sujar os dados. O ID é configuração do ambiente, aparece no HTML e não é segredo.

## Consentimento

Como hoje: o consentimento começa negado e muda quando o visitante aceita. Sem aceite, o GA4 não usa cookies. Quem usa bloqueador não aparece.

## Etapas

1. Ativar o ID em produção.
2. No Tag Manager e no GA4: uma tag por evento, conversões marcadas e Search Console vinculado (painéis externos, feitos pelo dono do site; guia em `docs/gtm-setup.md`).
3. Conferir por alguns dias que o GA4 recebe os eventos.
4. Remover a medição própria (contagem de páginas e registro de visitantes) e as tabelas que só serviam a ela, atualizar a política de privacidade e fechar a #58. O vínculo entre contato e visitante deixa de existir.

A etapa 4 apaga dados e só começa com nova aprovação.

## Fora do escopo

Anúncios (Meta, Google Ads) e o acompanhamento do que cada contato virou.
