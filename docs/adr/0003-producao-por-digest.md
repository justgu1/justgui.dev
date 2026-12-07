# Produção fixada por digest, promovida depois da aprovação

Situação: aceita em 2026-12-06.

A produção deixa de seguir a tag `latest` e passa a rodar o digest gravado em `k8s/prod`. Depois que o merge de `homolog` em `main` é feito pelo dono, um workflow pega o commit testado, confere que o CI e o e2e de homologação desse commit passaram, resolve o digest de `sha-<commit>` e o grava em `k8s/prod`. Não há novo build. Se o smoke em produção falhar, o commit de promoção é revertido e o ArgoCD volta ao digest anterior.

Alternativa considerada: manter o atualizador de imagens em `latest` na produção. Dispensa o workflow, mas a imagem de produção deixa de ser a testada e voltar uma versão exige descobrir qual era.

Consequências:

- A volta é um revert de um commit.
- O primeiro digest fixado é o que já roda, para a troca não mudar nada.
- A produção só muda por um commit em `k8s/prod`, o que deixa o histórico auditável.
