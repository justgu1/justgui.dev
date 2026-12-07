# Ambientes homolog e prod

Épico: #31. Issues: #32, #8, #10, #11, #12 e, na infra-k8s, #60 e #36. Situação: aprovada em 2026-12-06.

## Problema

Hoje o merge na `main` publica direto em produção. Não há onde testar o que só funciona na internet (domínio, Cloudflare, e-mail real, integrações em sandbox), e a imagem de produção carrega no build o endereço do site, o que impede de rodar a mesma imagem em outro endereço.

## Solução

Dois ambientes no cluster, com a mesma estrutura: `homolog` (`homolog.justgui.dev`, fechado, com banco próprio e e-mail capturado) e `prod` (`justgui.dev`). Uma imagem só, com a configuração lida na subida. O código entra na branch `homolog`, vai sozinho para o ambiente de homologação e é testado lá. Depois da sua aprovação, a produção passa a rodar exatamente a mesma imagem, fixada por digest.

```text
sua aprovação no local → PR para homolog → CI verde → merge automático → imagem sha-<commit> → homolog atualiza sozinho
→ e2e contra homolog (+ sua conferência, se só dá para testar lá) → SUA APROVAÇÃO
→ PR homolog → main (merge commit, SEU) → promoção grava o digest em k8s/prod
→ ArgoCD aplica → smoke em produção → se falhar, a promoção é revertida
```

## Histórias de usuário

1. Como dono do site, quero testar numa URL de internet antes de ir para produção.
2. Como dono do site, quero que a homologação seja fechada: só eu e o CI entramos, e buscadores não a indexam.
3. Como dono do site, quero que a homologação nunca envie e-mail de verdade, e que eu veja o que seria enviado.
4. Como dono do site, quero que a homologação tenha banco próprio, sem tocar nos dados de produção.
5. Como dono do site, quero que a produção rode exatamente a imagem testada em homologação, sem novo build.
6. Como dono do site, quero que ir para produção seja sempre uma aprovação minha, e que o que vai só para a homologação não me peça merge.
7. Como dono do site, quero que um smoke que falhe em produção volte sozinho ao digest anterior.
8. Como dono do site, quero voltar uma versão com um revert de um commit.
9. Como dono do site, quero saber qual versão está rodando em cada ambiente.
10. Como dono do site, quero mudar endereço, GTM ou WhatsApp sem refazer a imagem.
11. Como dono do site, quero que `robots.txt`, sitemap e endereço canônico sigam o ambiente em que a página é servida.
12. Como desenvolvedor, quero que os manifestos mostrem o que é comum e o que muda em cada ambiente.
13. Como desenvolvedor, quero que o e2e rode contra a homologação sem ser barrado pela proteção.

## Decisões de implementação

- Manifestos em Kustomize: `k8s/base` com o que é igual, `k8s/homolog` e `k8s/prod` só com o que muda. A produção continua no namespace `apps` e com os nomes de hoje; o que renderiza para prod não muda, exceto o digest fixado e a saída do atualizador de imagens. Mover para `justgui-prod` fica para a fase do template.
- Homologação: namespace `justgui-homolog`, aplicação `justgui-homolog` no ArgoCD, uma cópia, atualizada pelo atualizador de imagens a partir da tag `homolog`.
- Produção: aplicação `justgui-web` sem atualizador de imagens; a imagem é a do digest gravado em `k8s/prod/kustomization.yaml`. O primeiro digest fixado é o que roda hoje, para a troca não mudar nada.
- Uma imagem só: tudo que é `PUBLIC_*` é lido na subida. `robots.txt` e sitemaps deixam de ser gerados no build. O número de WhatsApp e o ID do GTM saem do build e passam a vir do segredo de cada ambiente; o build não precisa mais de segredo do GitHub (os dois valores já são públicos na página).
- `PUBLIC_APP_ENV` passa a aceitar `homolog`: sem GTM, com `noindex`, cookies seguros sempre que o endereço for https. Hoje cookie seguro depende de ser `production`.
- Uma rota `/version` devolve o commit da imagem (gravado no build), usada pelo smoke e por mim para conferir o que roda.
- Banco `justgui_homolog` criado pelo mesmo Job de provisionamento da `infra-k8s`, com senha própria.
- E-mail: um Mailpit compartilhado do cluster (`mailpit.shared`, o mesmo para todas as homologações) recebe tudo. A tela abre em `mail-homolog.justgui.dev`, atrás do mesmo Access; o SMTP não tem rota pública.
- Acesso: Cloudflare Access em `homolog.justgui.dev` (código por e-mail para você, token de serviço para o CI, guardado como segredo do GitHub). O DNS passa pela Cloudflare. Restringir a rota ao tráfego vindo da Cloudflare não é possível por ora: a tentativa do tyershop foi desativada porque o balanceador do cluster esconde o IP de origem e a regra bloqueou todo o tráfego. O fechamento da origem fica com a infra-k8s#53 (firewall só para a Cloudflare), que vale para todos os projetos.
- Merges: o merge em `homolog` é automático (meu, com CI verde e a sua aprovação no local registrada no PR); o merge em `main`, que leva à produção, é sempre seu. Quando algo só puder ser testado em homologação (sandbox), o ticket marca e a promoção espera a sua conferência lá. Os PRs deste bloco, como a `homolog` ainda não existe, vão para `main` e o merge é seu; a regra nova vale depois.
- Branches: `homolog` publica em homologação; `main` é produção. A publicação da imagem (build e envio ao registro) passa a rodar no push em `homolog`; em `main` não há build. O PR de `homolog` para `main` é por merge commit, para o commit testado ser o segundo pai.
- `robots.txt` da Cloudflare: o bloco gerenciado dela (`Allow: /` e bloqueio de robôs de IA) vem antes do nosso e é uma configuração da zona inteira, que também protege a produção; por isso não é desligado. A homologação é barrada pelo Access e tem `noindex`; o `Disallow: /` da aplicação fica como defesa extra.
- Promoção: um workflow em `main`, depois do merge vindo de `homolog`, pega o commit testado, exige CI e e2e de homologação verdes nele, resolve o digest de `sha-<commit>` e o grava em `k8s/prod`. Sem build.
- Smoke em produção: espera o ArgoCD aplicar, confere que `/version` devolve o commit promovido e que as páginas e a API respondem. Se falhar, o workflow reverte o commit de promoção.
- e2e contra homologação: os testes de navegador que já existem, apontados para `homolog.justgui.dev` com as credenciais do token de serviço. O contato é conferido pelo Mailpit.

## Decisões de teste

Testar o que se observa de fora.

- Renderizar `k8s/prod` antes e depois da reorganização e comparar: a única diferença esperada é o digest e a saída do atualizador.
- A mesma imagem, rodando com dois conjuntos de configuração, devolve `robots.txt`, sitemap e canonical de cada endereço, e `noindex` só na homologação.
- Homologação no ar: página, consentimento, contato (chega no Mailpit) e `/version`, passando pela proteção com o token e sem ele (sem o token, é barrado).
- Promoção: ensaio com o digest que já roda hoje; depois um caso em que o e2e de homologação do commit está vermelho, e a promoção não acontece.
- Smoke que falha: o revert acontece e a produção volta ao digest anterior.

## Fora de escopo

- Instrumentação com OpenTelemetry, dashboards e alertas (fase 2). Aqui só se prepara o terreno: cada ambiente define `OTEL_RESOURCE_ATTRIBUTES` com `service.name`, `service.namespace` e `deployment.environment.name`, para homologação e produção já nascerem separadas na telemetria.
- Backup do PostgreSQL (infra-k8s#55) e fechamento das portas e do firewall (infra-k8s#53).
- Autoscaling (infra-k8s#54).
- Mover a produção para o namespace `justgui-prod`.
- Agentes de revisão, correção e relatório (fase 5): por enquanto o merge em `homolog` é feito por mim, sem eles; o merge em `main` continua seu.

## Riscos

- A primeira promoção troca `latest` com atualizador por digest fixado: é o passo mais delicado, por isso o ensaio com o digest atual.
- A Cloudflare Access protege só quem passa pela Cloudflare: enquanto a origem continuar alcançável direto (infra-k8s#53), quem souber o IP e o nome do host chega à homologação sem login. O impacto é baixo (banco de teste, e-mail capturado, não indexada), mas existe. Uma defesa extra possível é a própria aplicação validar o token da Access na homologação.
- Enquanto o GitHub não travar a `main`, quem tem permissão ainda consegue empurrar direto para ela. O merge automático em `homolog` só deve acontecer com a aprovação do local registrada; sem ela, o PR fica parado.
