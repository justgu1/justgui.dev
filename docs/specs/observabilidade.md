# Observabilidade do app

Issues: #71 e #72. Situação: aprovada em 2026-12-07.

## Problema

O app só tem linhas de log em texto. Não dá para saber a taxa de erro, a latência, nem onde um pedido falhou.

## Solução

O app emite traces e métricas por OpenTelemetry (OTLP) e escreve logs estruturados ligados ao trace. Marketing e tráfego continuam no GA4 e fora desta spec.

## Identificação

| Atributo | Valor |
|---|---|
| `service.name` | `justgui-web` |
| `service.namespace` | `justgui` |
| `deployment.environment.name` | `homolog` ou `prod` |
| `service.version` | commit da imagem (o mesmo de `/version`) |
| `service.instance.id` | nome da cópia |
| `customer.id` | `interno` (em projeto de cliente, o identificador do cliente) |

## Sinais

- **Traces:** HTTP de entrada, PostgreSQL, Redis e SMTP. A rota é o padrão da rota (ex.: `/[lang]`), nunca o caminho com valores.
- **Métricas:** duração das requisições (`http.server.request.duration`, em segundos), memória e event loop do Node, bloqueios do limite por rota, contatos por resultado (enviado, falhou, descartado).
- **Logs:** JSON na saída padrão, com nível, mensagem, `trace_id` e `span_id`. Não há envio de log por OTLP: a coleta da plataforma já lê a saída padrão, e um segundo caminho duplicaria as linhas.

## Comportamento

1. Um envio do formulário aparece como um único trace: requisição, gravação no banco e envios de e-mail, com o erro marcado no passo que falhou.
2. Sem destino configurado, a telemetria fica desligada e o app funciona igual.
3. Destino lento ou fora do ar não atrasa nem derruba nenhuma requisição; o que não couber na fila é descartado.
4. Ao desligar, o app envia o que está pendente, com tempo limite.
5. Rotas de verificação (`/version`) e testes sintéticos são identificáveis e ficam fora da taxa de erro.
6. Vale com várias cópias: nada é agregado entre cópias dentro do app.

## Sem dado pessoal

- Nunca vão para a telemetria: nome, e-mail, mensagem, endereço IP, user agent, cookies, query string, corpo, parâmetros de SQL, valores de chave do Redis, endereços de remetente e destinatário.
- A lista de atributos permitidos é fechada: atributo novo entra por revisão.
- Erros são registrados por tipo e código, sem o objeto inteiro.
- Exceção: o log de bloqueio do limite mantém o começo do hash do visitante (item 9 de `limite-de-requisicoes.md`), para distinguir um visitante insistente de muitos. Fica só no log, nunca em métrica ou span.

## Testes

- Automático: um contato com valores-isca, com falha e sucesso; nenhuma isca aparece em span, métrica ou log. Roda no CI.
- Local: um coletor descartável, opcional no compose, imprime o que o app envia. Prova com 2 cópias.
- Imagem: memória e tempo de subida medidos antes e depois, dentro do limite atual do container.
- Homolog: o trace do contato é encontrado e a busca pelas iscas volta vazia.

## Fora do escopo

Instrumentação no navegador, profiling, e os painéis e alertas (spec da plataforma).

## Carga da instrumentação (#94)

- Sem gancho de carregamento ESM: os módulos instrumentados são pré-carregados antes do app. Módulo novo a instrumentar entra na lista de `frontend/telemetry/register.mjs`.
- O teste de telemetria contra a imagem é o que prova que os spans continuam saindo.
