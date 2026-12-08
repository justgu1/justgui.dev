# justgui.dev

Monorepo do site [justgui.dev](https://github.com/justgu1/justgui.dev).

## Ambiente local

Roda em <http://justgui.test>, sobre a [infra-local](https://github.com/justgu1/infra-local) (proxy, PostgreSQL e Mailpit compartilhados). Não precisa de `.env`.

```bash
./up.sh               # no repositório infra-local, se ainda não estiver no ar
./provision.sh justgui  # no repositório infra-local, cria o banco (uma vez)
./local.sh            # desenvolvimento: recarrega ao salvar em frontend/src e frontend/public
./local.sh imagem     # a mesma imagem que vai para produção
./local.sh telemetria # a mesma imagem, com um coletor que imprime traces e métricas
./local.sh logs
./local.sh parar
```

Na primeira vez, com o site no ar, rode o `hosts.ps1` da infra-local (pede administrador) para o Windows resolver `justgui.test`.

- O formulário de contato nunca envia e-mail de verdade: tudo chega em <http://mail.test>.
- O banco é o PostgreSQL da infra-local, banco `justgui`, o mesmo para todas as cópias de trabalho. O `./local.sh` lê a credencial de `~/orca/infra-local/projects/justgui.env` (ou de `INFRA_LOCAL_DIR`).
- O container aplica as migrations ao subir. Mudança no esquema: edite `frontend/src/server/db/schema.ts`, rode `yarn db:generate` em `frontend/` e versione o que aparecer em `frontend/drizzle/`.
- O botão de WhatsApp usa um número fictício; para outro, defina `PUBLIC_WHATSAPP_NUMBER` ao rodar o `./local.sh`. Número de WhatsApp e ID do GTM só vêm da execução, não do build.
- Há um só `justgui.test`: ele mostra a cópia de trabalho de onde o `./local.sh` foi rodado por último.
- Mudou dependência ou configuração? Rode `./local.sh` de novo.

Documentação do frontend: [frontend/README.md](frontend/README.md).

## Testes com banco

Os testes de banco apagam e recriam um PostgreSQL cujo nome termina em `_test`. Por padrão usam `postgresql://postgres:postgres@127.0.0.1:5432/justgui_test`; para outro, defina `TEST_DATABASE_URL`. Na infra-local, crie com `./provision.sh justgui_test` e rode os testes em um container na rede `dev-infra-pessoal`.

## `.env` e histórico Git

O `.env` **não** está na branch `main` atual, mas commits antigos num repositório **público** chegaram a incluí-lo. Qualquer pessoa com clone pode ver esses commits (`git show a1682db:.env`).

**O que vazou (só valores de desenvolvimento):** portas locais e URLs `PUBLIC_*` (já públicas por desenho no Astro).

**Se alguma vez colocou segredos reais no `.env` versionado:** rode credenciais (DB, GA4, Meta Pixel, etc.).

**Para apagar o ficheiro de todo o histórico** (requer `force push` e coordenação com quem clona o repo):

```bash
# requer: pip install git-filter-repo  (ou equivalente)
git filter-repo --path .env --invert-paths --force
git push origin --force --all
```

Depois do push, peça a colaboradores um clone limpo ou `git fetch --all && git reset --hard origin/main`.

## Ambientes e promoção

| Ambiente | Endereço | Origem da imagem | Quem muda |
|---|---|---|---|
| local | justgui.test | build local | você |
| homologação | homolog.justgui.dev (fechado pelo Cloudflare Access) | tag `homolog`, publicada no push em `homolog` | merge em `homolog` |
| produção | justgui.dev | digest fixado em `k8s/prod/kustomization.yaml` | merge de `homolog` em `main` |

A imagem é uma só e não carrega ambiente: `PUBLIC_APP_ENV`, `PUBLIC_SITE_URL`, WhatsApp e GTM vêm da configuração de cada ambiente (`k8s/homolog`, `k8s/prod`). Veja `docs/specs/ambientes-homolog.md` e os ADRs 0002 e 0003.

Fluxo: o PR vai para `homolog`; com CI verde ele é mergeado. O CI (`frontend-ci.yml`) roda estáticos e unitários (`static`) em paralelo com a construção da imagem (`image`); depois `e2e` e `checks` (SEO, acessibilidade, Lighthouse) testam **essa imagem**, em paralelo, e só então ela é publicada (`publish`), a mesma que foi testada. Em outro workflow (`homolog-verify.yml`), a homologação sobe a imagem e o e2e de homologação (`yarn test:e2e:homolog`) roda contra ela, gravando o status `homolog-verify` no commit. Depois da conferência, o PR de `homolog` para `main` (merge commit) leva à produção: o `promote.yml` exige CI e `homolog-verify` verdes no commit testado, grava o digest em `k8s/prod`, espera a produção rodar o commit (`/version`) e reverte sozinho se o smoke falhar.

- `/version` devolve o commit da imagem que está rodando.
- O e2e de homologação usa o token de serviço do Access (secrets `CF_ACCESS_CLIENT_ID` e `CF_ACCESS_CLIENT_SECRET`) e confere o e-mail de contato no Mailpit compartilhado da infra.
- `robots.txt`: a Cloudflare acrescenta um bloco gerenciado antes do nosso. Na homologação quem bloqueia de fato é o Access, mais o `noindex` na página.

## Limites de qualidade

Valem no projeto todo, localmente e no CI (job `static`): `yarn lint` e `yarn check:duplication`.

| Métrica | Limite |
|---|---|
| Complexidade ciclomática por função | 10 (erro) |
| Aninhamento de blocos | 4 (erro) |
| Linhas por arquivo, sem comentários e linhas em branco | 300 (erro) |
| Linhas por função | 50 (erro) |
| Parâmetros por função | 4 (erro) |
| Duplicação (6 linhas ou 60 tokens), com `src/langs/**` fora | até 2% do projeto (erro) |

A complexidade 10 vem da recomendação de McCabe (1976) e do NIST 500-235; aninhamento 4 e arquivo 300 são os padrões do ESLint. Os limites cobrem `src/` e `scripts/`, fora os testes. Uma função que só monta conteúdo (HTML, dados estruturados) pode ter `eslint-disable` com a justificativa escrita ao lado.

## Telemetria

O app envia traces e métricas por OpenTelemetry e escreve logs em JSON, uma linha por evento, com o `trace_id` (spec em `docs/specs/observabilidade.md`). Sem `OTEL_EXPORTER_OTLP_ENDPOINT`, não envia nada e funciona igual.

- Nenhum dado pessoal sai do app: os atributos permitidos são uma lista fechada em `frontend/telemetry/policy.mjs`. Atributo novo entra por revisão.
- Log novo usa `log()` de `frontend/src/server/telemetry/log.ts`; erro entra só com tipo e código (`errorFields`).
- Para ver o que seria enviado: `./local.sh telemetria` e `docker compose --profile telemetria logs -f justgui_coletor`.
- O CI prova isso na imagem, com duas cópias e valores-isca: `frontend/scripts/smoke-telemetry.sh <imagem>`.
- Em homolog e produção o token do coletor vem do segredo `justgui-web-otel` (`k8s/*/sealed-secret-otel.yaml`).

## Limite de requisições

Cada rota de API e o download do currículo têm limite próprio por visitante, declarado na própria rota com `limited(...)` (spec em `docs/specs/limite-de-requisicoes.md`). Rota sem limite quebra os testes. Acima do limite: 429 com `Retry-After`.

A contagem fica no Redis (`REDIS_URL` e `REDIS_PREFIX`; o `./local.sh` lê os da infra-local). Sem Redis, ou se ele falhar, conta em memória e registra no log.

O currículo fica em `frontend/cv/`. A borda guarda o arquivo; ao trocá-lo, a promoção limpa o cache, com o segredo `CLOUDFLARE_PURGE_TOKEN` (permissão só de limpar cache) e a variável `CLOUDFLARE_ZONE_ID` do repositório.
