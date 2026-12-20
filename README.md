# Mirante

Painel que reúne os meus apps num lugar só, com visão **diária, semanal, mensal, trimestral, semestral e anual**. Cada cartão mostra um resumo e, ao tocar, abre o app.

- App web (PWA): funciona no navegador e pode ser instalado na tela inicial do celular.
- Login pelo Supabase (o mesmo projeto e a mesma conta dos outros apps). O Mirante **só lê** os dados dos outros apps; nada é alterado.
- Publicado no GitHub Pages: https://ventinjadi.github.io/Mirante/

## O que aparece em cada visão

| Visão | Conteúdo |
|---|---|
| Diária | Google Agenda, Astral (texto do dia), Degrau, Ritmo, Gota, Pausa, Pulso (déficit), Estante, Fichário, Maré, Menu, Acervo, Camarim (look do dia) |
| Semanal | Google Agenda, Grifo (frases da semana passada), Pódio, Vitrola (sugestão), Etiqueta (compras), Postal, Prosa e Divã, Ensaio, Pulso (médicos e exames), Pauta, Fichário, Sequência |
| Mensal | Google Agenda, Pião, Pêndulo, Pipoca, Maratona, Garimpo, Pauta |
| Trimestral | Google Agenda, Pião, Cultivo (promessas) |
| Semestral | Google Agenda, Pião |
| Anual | Google Agenda, Pião, Maratona, Postal, Acervo |

## Ver todos os apps

Na barra lateral, **Ver todos** (logo abaixo de Anual) lista todos os apps. Ao tocar em um, ele abre do lado direito, dentro do próprio Mirante, já com a mesma conta: na primeira vez em cada aparelho, a Edge Function `mirante-embed` gera um login próprio para aquele app (sem compartilhar a sessão do Mirante). Se algum app pedir login, use o botão **Usar meu login**. No celular, o mesmo acontece pela aba **Apps**.

## Google Agenda

A agenda é lida pela Edge Function `mirante-google` (somente leitura, escopo `calendar.readonly`). O token de acesso fica criptografado no servidor, nunca no navegador.

Configuração única no Google Cloud (mesmo cliente OAuth usado pelo Pausa/Ritmo):

1. Em **APIs e serviços → Biblioteca**, ative a **Google Calendar API**.
2. Em **Credenciais → cliente OAuth**, adicione o URI de redirecionamento:
   `https://xnqhbicvmjzqxzqnatqp.supabase.co/functions/v1/mirante-google`
3. Se a tela de consentimento estiver em modo de teste, confira se sua conta está como usuária de teste.

## Login

Para o login com Google funcionar, autorize `https://ventinjadi.github.io/Mirante/` em Supabase → Authentication → URL Configuration → Redirect URLs.

## Atualizações

A cada mudança, aumente a versão em `sw.js` (`mirante-shell-vN`), no `app.js?v=N` e na meta `mirante-version` do `index.html`.
