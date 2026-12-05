# justgui.dev

Monorepo do site [justgui.dev](https://github.com/justgu1/justgui.dev).

## Ambiente local

Roda em <http://justgui.test>, sobre a [infra-local](https://github.com/justgu1/infra-local) (proxy e Mailpit compartilhados). Não precisa de `.env`.

```bash
./up.sh               # no repositório infra-local, se ainda não estiver no ar
./local.sh            # desenvolvimento: recarrega ao salvar em frontend/src e frontend/public
./local.sh imagem     # a mesma imagem que vai para produção
./local.sh logs
./local.sh parar
```

Na primeira vez, com o site no ar, rode o `hosts.ps1` da infra-local (pede administrador) para o Windows resolver `justgui.test`.

- O formulário de contato nunca envia e-mail de verdade: tudo chega em <http://mail.test>.
- O banco SQLite fica em um volume e sobrevive ao `parar`.
- O botão de WhatsApp usa um número fictício; para outro, defina `PUBLIC_WHATSAPP_NUMBER` em um `.env`.
- Há um só `justgui.test`: ele mostra a cópia de trabalho de onde o `./local.sh` foi rodado por último.
- Mudou dependência ou configuração? Rode `./local.sh` de novo.

Documentação do frontend: [frontend/README.md](frontend/README.md).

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
