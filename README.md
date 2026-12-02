# Daniel Barber — site e plataforma de agendamento

Site institucional premium + agendamento online + painel administrativo para a **Daniel Barber**
(Rua Trairi, 433, em frente ao Nordestão — Cidade Alta, Natal/RN · WhatsApp +55 84 98805-0331).

## O que está incluído

| Área | Recursos |
| --- | --- |
| **Site** | Abertura cinematográfica (1× por sessão), hero animado, manifesto, serviços com preço/duração, profissionais (cards 3D + perfil completo), galeria com filtros e visualização ampliada (teclado e gesto de arrastar), horário de funcionamento com “aberto agora”, mapa e rotas, CTA, botão flutuante do WhatsApp e barra fixa de agendamento no celular. Respeita `prefers-reduced-motion`. |
| **Agendamento** | Serviço → profissional → data → horário → dados → confirmação. Considera duração, almoço/intervalos, jornada de cada profissional, dias de funcionamento, bloqueios, antecedência mínima e janela máxima. Tela de confirmação com código, link privado para **consultar/cancelar/reagendar**, arquivo de calendário (.ics) e mensagem pronta para o WhatsApp. |
| **Painel** (`/admin`) | Visão geral (agenda do dia, próximos, clientes, serviços mais agendados, faturamento registrado, números por profissional), agendamentos (confirmar, concluir com pagamento, reagendar, faltou, cancelar, criar agendamento de balcão/WhatsApp, avisar cliente), profissionais (foto, especialidades, serviços com preço/duração individuais, jornada própria), serviços, horários da barbearia e bloqueios, clientes (busca, histórico, edição, exclusão LGPD), galeria (envio múltiplo, categorias, publicar/ocultar) e dados da empresa/regras. |
| **Banco** | Supabase (PostgreSQL) com migrations, chaves estrangeiras, índices, validações (`check`), RLS em todas as tabelas, Storage e **constraint de exclusão** que impede dois agendamentos sobrepostos para o mesmo profissional — mesmo com requisições simultâneas. |
| **API** | REST documentada em [`docs/API.md`](docs/API.md), com validação (Zod), respostas padronizadas, autenticação, funções, CSRF, rate limiting e tratamento de erros. |
| **SEO** | Metadados, Open Graph (imagem gerada), favicon/ícones, `sitemap.xml`, `robots.txt`, manifest e dados estruturados `BarberShop` (endereço, horários, ação de reserva). |

### Dados reais x dados a cadastrar

Já vêm cadastrados apenas os dados fornecidos pela empresa: nome, endereço, WhatsApp e horários
(segunda a quinta 08:00–19:00; sexta e sábado 08:00–20:30; **domingo marcado como “Não confirmado”**,
sem agendamento online). **Nenhum profissional, serviço, preço ou foto foi inventado**: enquanto não
forem cadastrados no painel, o site mostra estados elegantes de “em atualização” com botão para o WhatsApp,
e o agendamento online direciona para o WhatsApp.

Para a capa do site, envie uma fotografia real em **Painel → Empresa → Foto principal**. Sem ela, a capa usa
uma composição gráfica (navalha e tesoura em traço dourado), nunca uma foto de terceiros.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · Motion (Framer Motion) ·
Supabase (Postgres, Auth, Storage) · Zod · Vitest.

## Estrutura

```
src/
  app/
    page.tsx                 site (ISR, revalidado ao salvar no painel)
    agendar/                 fluxo de agendamento
    agendamento/[token]/     consulta/cancelamento/reagendamento do cliente
    admin/login, admin/(panel)/*   painel
    api/**                   API REST (route handlers)
    sitemap.ts robots.ts manifest.ts opengraph-image.tsx icon.svg apple-icon.tsx
  components/site | booking | admin | ui
  lib/
    availability.ts          motor de horários (função pura, testada)
    booking.ts               regras de agendamento no servidor
    auth.ts                  sessão, funções e CSRF
    validation.ts            esquemas Zod e sanitização
    rate-limit.ts api.ts upload.ts data.ts seo.ts time.ts whatsapp.ts
    supabase/                clientes (público, sessão, service_role — este só no servidor)
  proxy.ts                   renova sessão e protege /admin
supabase/
  migrations/                esquema, segurança/RLS/storage, dados iniciais, funções atômicas
  config.jsonc               ambiente local (cadastro público desativado)
scripts/create-admin.mjs     cria usuários do painel
tests/unit                   motor de disponibilidade
tests/integration            API + banco ponta a ponta (44 cenários)
docs/API.md                  documentação da API
```

## Rodando localmente

Pré-requisitos: Node 20+ e Docker (para o Supabase local).

```bash
npm install
npx supabase start            # sobe Postgres/Auth/Storage locais e aplica as migrations
cp .env.example .env.local    # preencha com os valores exibidos pelo comando acima
                              # (API URL, anon key, service_role key)
npm run create-admin -- --email voce@exemplo.com --password "UmaSenhaForte123" --name "Daniel" --role owner
npm run dev                   # http://localhost:3000  ·  painel em /admin
```

## Testes

```bash
npm run typecheck
npm run lint
npm test                      # unitários (motor de horários e fuso)
# integração: precisa do Supabase local + app rodando + usuário owner
ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD="UmaSenhaForte123" npm run test:integration
```

A suíte de integração cria dados temporários, cobre autenticação, CSRF, validação, cadastros,
disponibilidade, conflitos (inclusive 10 requisições simultâneas), cancelamento/reagendamento pelo cliente,
painel, estatísticas, uploads, permissões de barbeiro e RLS — e remove tudo ao final.

## Publicação (Supabase + Vercel)

1. **Supabase** — crie um projeto em <https://supabase.com> (região recomendada: `sa-east-1`, São Paulo).
2. **Migrations** — com a CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_REF
   npx supabase db push
   ```
   (ou cole os arquivos de `supabase/migrations/` em ordem no SQL Editor).
3. **Auth** — em *Authentication → Sign In / Providers*: **desative “Allow new users to sign up”** (somente
   administradores criam acessos) e mantenha e-mail/senha habilitado. Em *URL Configuration*, defina o
   *Site URL* com o domínio do site.
4. **Vercel** — importe o repositório e configure as variáveis de `.env.example`
   (`NEXT_PUBLIC_SITE_URL` com o domínio final). `SUPABASE_SERVICE_ROLE_KEY` **somente** como variável de
   servidor (sem `NEXT_PUBLIC_`).
5. **Primeiro acesso** — rode localmente, apontando para o projeto de produção:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs \
     --email dono@... --password "..." --name "Daniel" --role owner
   ```
   Barbeiros com acesso próprio: cadastre o profissional no painel e depois use
   `--role barber --professional <slug>` (o slug é o nome em minúsculas com hífens, ex.: `joao-silva`).
6. **Domínio** — aponte o domínio na Vercel e atualize `NEXT_PUBLIC_SITE_URL`. Envie o `sitemap.xml` ao
   Google Search Console e cadastre/atualize o Perfil da Empresa no Google com o mesmo endereço e horários.

> Hospedagem própria (fora da Vercel): use um proxy reverso que **sobrescreva** o cabeçalho
> `X-Forwarded-For` com o IP real do cliente, pois o rate limiting usa esse valor.

## Segurança — resumo

- RLS habilitada em todas as tabelas; dados de clientes e agendamentos nunca são legíveis com a chave pública.
- `service_role` só existe em módulos `server-only`; o navegador nunca a recebe.
- Autorização por função (owner/manager/barber) na API **e** no banco; barbeiro só enxerga a própria agenda.
- Login via servidor com cookies httpOnly do Supabase SSR; `proxy.ts` protege `/admin`; cadastro público desativado.
- CSRF: mutações autenticadas por cookie exigem `Origin` do próprio site.
- Validação e sanitização com Zod em todas as entradas; consultas parametrizadas via PostgREST (sem SQL dinâmico).
- Rate limiting persistente no Postgres (login, agendamento, consulta de link); honeypot anti-bot.
- Uploads verificados pelo conteúdo (magic bytes), limite de 5 MB, bucket com MIME restrito.
- Link do cliente usa token aleatório de 192 bits; no banco fica apenas o hash SHA-256.
- Cabeçalhos: HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Exclusão de cliente e histórico disponível no painel (LGPD).
