# AGENTS.md

Este arquivo define as regras obrigatórias para qualquer agente trabalhando neste repositório.

## Escopo

- Aplica-se ao projeto inteiro, com foco principal no frontend em `frontend/`.
- O frontend é um projeto Astro SSR (Node adapter) com i18n (`en`, `pt`, `es`), negociação de locale via middleware (`Accept-Language`, cookie `justgui_lang`, rotas `/en` `/pt` `/es`), SEO, acessibilidade WCAG 2.1 AA e pipeline CI própria.

## Regras obrigatórias

- O agente DEVE respeitar todas as regras do repositório e os checklists em `.cursor/skills/*`.
- O agente DEVE tratar CI como fonte de verdade de qualidade.
- O agente SÓ pode considerar uma tarefa concluída quando o comando abaixo passar sem falhas:

```bash
cd frontend && yarn ci
```

## Specs

- Funcionalidade nova ou mudança de comportamento começa por uma spec em `docs/specs/<funcionalidade>.md`, em pt-BR. O arquivo é a única cópia: as issues apontam para ele.
- Decisões de arquitetura vão para `docs/adr/`; os termos do domínio, para `GLOSSARY.md`.
- Mudança trivial não pede spec. Correção só altera a spec se mudar o que ela diz.

## Várias cópias

- Toda mudança deve funcionar com mais de uma cópia da aplicação: nada de estado só em memória ou no disco do container; tarefas agendadas não podem duplicar efeito.
- Dependências são instaladas na imagem. O entrypoint fica para migrations, sob trava e compatíveis com a versão anterior.
- O banco é PostgreSQL e o container não guarda estado: a publicação sobe a versão nova antes de desligar a anterior.
- Em uso normal roda uma cópia; duas ou mais só em teste ou sob autoscaling.
- O banco é acessado com Drizzle, pelos repositórios.

## Telemetria

- Log novo usa `log()` e erro entra só por tipo e código; nada de `console.log` com dado do visitante.
- Atributo novo de span ou métrica entra na lista de `frontend/telemetry/policy.mjs`, nunca com dado pessoal.
- Ver `docs/specs/observabilidade.md`.

## Tickets, épicos e PRs

- Todo trabalho tem uma issue antes de começar.
- Mudança normal: uma issue, um worktree, um PR.
- Mudança trivial (só estilo ou texto): várias entram no mesmo PR. Basta conferir em modo de desenvolvimento (`./local.sh`). Se tocar em lógica, banco, configuração ou dependência, não é trivial.
- Ajuste maior: um épico com sub-issues, em um PR só, com um commit por sub-issue (`Refs #n`). O PR é vinculado ao épico e a cada sub-issue.

## Encerramento

Uma mudança só termina depois que chega à `main` e a promoção passa. Então o agente:

- remove o worktree pelo Orca (`orca worktree rm`) e apaga a branch local; a branch remota fica, pelo histórico;
- antes de remover, confere que não há alteração pendente, que o trabalho está na `main` e se há arquivo fora do git que precise ser guardado;
- fecha o ticket e o marca como `Done`.

`main` e `homolog` são protegidas contra exclusão e force push. Worktrees são criados pelo Orca, ligados à issue.

## Verificação local antes do PR

Antes de abrir o PR, o agente confere a mudança em <http://justgui.test> com `./local.sh imagem` (mudança trivial: `./local.sh`; ver `README.md`), deixa o ambiente no ar, diz o que olhar e **espera a aprovação do usuário**. Sem ela, não há PR. A descrição do PR diz o que foi conferido lá. Se a mudança for alterada depois da aprovação, pede outra.

A aprovação pode ser feita pelo celular, no navegador do Orca: o agente deixa a aba de <http://justgui.test> aberta e diz o que olhar. Porta pública na internet não é usada.

## Se o CI falhar

- O agente DEVE iterar até corrigir as falhas de CI.
- Se houver bloqueio externo real (ex.: dependência de credencial, indisponibilidade de serviço, limitação do ambiente), o agente DEVE documentar claramente o bloqueio e o impacto.

## Documentação obrigatória por mudança

Toda alteração relevante deve atualizar documentação em conjunto:

- `development-progress.md` (history line do produto)
- `frontend/README.md` (quando afetar uso/processo/arquitetura/comandos)
- `AGENTS.md` (quando houver mudança de processo, qualidade, regras ou Definition of Done)

## Convenções do frontend (resumo)

- **i18n**: strings em `frontend/src/langs/{en,pt,es}/*.ts`; nunca copy hardcoded em componentes.
- **Projetos**: `src/data/projects.mock.ts` + `ProjectAccordion` / `ProjectAccordionItem`; scripts `projects-accordion.client.ts`.
- **About**: timeline em `about.ts`; compromisso a11y em `AboutCommitment.astro` (coluna esquerda).
- **Assets**: previews WebP em `public/projects/`; reconverter com `cd frontend && yarn images:projects:webp` (requer `cwebp`).
- **Astro**: no frontmatter, só lógica TS; HTML/condicionais no template (sem `const x = (<div>…</div>)`).

## Checklists de referência

O agente deve usar e respeitar:

- `.cursor/skills/justgui-accessibility/checklist.md`
- `.cursor/skills/justgui-semantic-html5/checklist.md`
- `.cursor/skills/justgui-responsive/checklist.md`
- `.cursor/skills/justgui-seo/checklist.md`
- `.cursor/skills/justgui-marketing-ads/checklist.md`
- `.cursor/skills/justgui-frontend-best-practices/checklist.md`
- `.cursor/skills/justgui-css-best-practices/checklist.md`

## Regra de consistência

Este arquivo deve ser um retrato real do projeto. Se stack, pipeline, processos ou critérios de conclusão mudarem, `AGENTS.md` deve ser atualizado no mesmo ciclo de mudança.
