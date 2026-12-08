# Formulário de contato: tratamento das entradas

Issue: #53. Situação: aprovada em 2026-12-07.

## Problema

O que é digitado vai para o banco e para e-mails, inclusive a resposta automática. A validação só confere se os campos estão preenchidos, o tamanho e um formato básico de e-mail.

## Solução

Tratar o texto no servidor, antes de gravar ou enviar.

| Campo | Regra |
|---|---|
| Nome | Aceita qualquer entrada. Normaliza (Unicode e espaços), tira caracteres invisíveis, quebras de linha e `<` `>`, e desfaz endereços (`site.com` vira `site. com`). Ajusta maiúsculas só quando tudo veio em minúsculas ou em maiúsculas. |
| E-mail | Um endereço só, sem vírgula, ponto e vírgula, aspas ou `<` `>`, com domínio válido. O domínio vai para minúsculas. |
| Mensagem | Mantém as quebras de linha e tira os demais caracteres de controle. |

A resposta automática continua cumprimentando pelo nome, já tratado.

## Campo armadilha

Um campo invisível, fora da ordem do teclado e escondido do leitor de tela. Se vier preenchido, o site responde que enviou, mas não grava nem envia, e registra uma linha no log (`[contact] envio automático descartado`).

## Erros

Entrada recusada responde com a mesma mensagem de validação de antes. Um nome que fica vazio depois do tratamento é recusado.

## Envio

O contato é gravado e respondido na hora; o envio é descrito em [fila-de-contato.md](fila-de-contato.md).

## Fora do escopo

Captcha e verificação de que o endereço existe.
