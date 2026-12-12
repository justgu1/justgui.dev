# Teste de carga (k6)

Roda na pipeline contra a **homologação** (`homolog-verify.yml`, depois do deploy, junto do e2e). Carga sobre o que um visitante faz: páginas por idioma, privacidade, `/ready`, `robots.txt` e o formulário de contato.
O contato é enviado com o campo armadilha (`hp_ref`) preenchido: o app descarta sem enviar e-mail e não depende de SMTP (sem SMTP responde 503, também aceito).

Na homologação o POST de contato fica de fora (`CONTATO=nao`): a Cloudflare sobrescreve `cf-connecting-ip`, todo o tráfego sai de um IP e o limite do formulário daria 429. Em stack local, o limite de requisições é por IP (`cf-connecting-ip`): cada iteração usa um IP próprio, senão o teste mediria o rate limit.

| Perfil | Uso | Resultado |
| --- | --- | --- |
| `ci` (padrão) | pipeline (homologação), ~75 s, até 60 req/s | reprova se erros ≥ 1 %, P95 da página ≥ 500 ms ou P95 do `/ready` ≥ 200 ms |
| `stress` | achar o ponto de quebra (até 800 req/s) | só observa; o ponto de quebra sai no resumo |

## Rodar

```bash
docker run --rm --network host -v "$PWD/k6:/scripts:ro" -e BASE_URL=http://127.0.0.1:4321 \
  grafana/k6:2.4.0 run /scripts/load.js
# ponto de quebra:  -e PROFILE=stress
```

Contra o homolog de fora do cluster, informe `CF_ACCESS_CLIENT_ID` e `CF_ACCESS_CLIENT_SECRET`. Nunca rode `stress` em produção.
