# Teste de carga (k6)

Roda na pipeline contra a **homologação** (`homolog-verify.yml`, depois do deploy, junto do e2e). Carga sobre o que um visitante faz: páginas por idioma, privacidade, `/ready`, `robots.txt` e o formulário de contato.
O contato é enviado com o campo armadilha (`hp_ref`) preenchido: o app descarta sem enviar e-mail e não depende de SMTP (sem SMTP responde 503, também aceito).

Atrás da Cloudflare o k6 não pode enviar `cf-connecting-ip` (403, erro 1000) e a pipeline sai de um IP só. Com `LOAD_TEST_TOKEN` (o mesmo segredo do app na homologação) cada visitante simulado manda `x-load-test` e `x-load-test-visitor`, e o rate limit vale para cada um. Em stack local use `SEND_IP=sim`.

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
