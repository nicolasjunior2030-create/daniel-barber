# API REST — Daniel Barber

Base: `https://SEU-DOMINIO/api` · Formato: JSON (UTF-8) · Fuso de referência: `America/Fortaleza` (configurável).

## Padrões

**Sucesso**

```json
{ "ok": true, "data": { ... } }
```

**Erro**

```json
{ "ok": false, "error": { "code": "SLOT_TAKEN", "message": "Este horário acabou de ser reservado...", "details": [ ... ] } }
```

| HTTP | Códigos comuns |
| --- | --- |
| 400 | `INVALID_JSON`, `REJECTED` (anti-bot) |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `INVALID_ORIGIN` (CSRF), `NOT_STAFF` |
| 404 | `NOT_FOUND`, `SERVICE_NOT_FOUND`, `PROFESSIONAL_NOT_FOUND` |
| 409 | `SLOT_TAKEN`, `HAS_APPOINTMENTS`, `DUPLICATE`, `IN_USE`, `CANCEL_NOT_ALLOWED`, `RESCHEDULE_NOT_ALLOWED`, `NOT_CANCELLABLE` |
| 413 / 415 | `PAYLOAD_TOO_LARGE`, `FILE_TOO_LARGE` / `UNSUPPORTED_MEDIA_TYPE`, `INVALID_IMAGE` |
| 422 | `VALIDATION_ERROR` (com `details[]` por campo), `INVALID_SLOT`, `SERVICE_NOT_OFFERED`, `INVALID_DATA` |
| 429 | `RATE_LIMITED` |
| 503 | `BOOKING_DISABLED` |

Datas: `AAAA-MM-DD`. Instantes: ISO 8601 com fuso (ex.: `2026-12-07T13:00:00.000Z`). Valores monetários em **centavos** (`price_cents: 4500` = R$ 45,00; `null` = "sob consulta"). Telefones são normalizados para `55DDDNÚMERO`.

## Autenticação

Rotas administrativas aceitam:

1. **Cookie de sessão** (painel): obtido com `POST /api/auth/login`. Requisições que alteram dados precisam do cabeçalho `Origin` do próprio site (proteção CSRF — o navegador envia automaticamente).
2. **Bearer token** (integrações): `Authorization: Bearer <access_token do Supabase Auth>`.

Funções (`admin_users.role`):

| Função | Pode |
| --- | --- |
| `owner` | Tudo, inclusive gerenciar usuários do painel (via banco/script). |
| `manager` | Cadastros, configurações, galeria, clientes, todos os agendamentos. |
| `barber` | Ver/atualizar **somente a própria agenda**, bloquear os próprios horários, consultar clientes. |

As permissões são aplicadas na API **e** reforçadas pela Row Level Security no Postgres.

## Limites (rate limiting por IP)

| Rota | Limite |
| --- | --- |
| `POST /api/appointments` (público) | 6 / 10 min |
| `GET /api/availability` | 120 / min |
| `GET /api/bookings/:token` | 60 / 10 min |
| `PUT`/`DELETE /api/bookings/:token` | 10 / 10 min |
| `POST /api/auth/login` | 8 / 15 min |

---

## Público

### `GET /api/settings`
Dados da empresa, regras de agendamento e `business_hours` (grade semanal; `weekday` 0 = domingo).

### `GET /api/services`
Serviços ativos. `?all=1` (equipe autenticada) inclui inativos.

### `GET /api/services/:id`

### `GET /api/professionals`
Profissionais ativos com `professional_services` (preço/duração individuais; `null` = usa o padrão do serviço) e `schedules` (vazio = segue o horário da barbearia). `?all=1` (equipe) inclui inativos.

### `GET /api/professionals/:id`

### `GET /api/schedules[?professional_id=]`
Grade semanal da barbearia ou de um profissional.

### `GET /api/gallery[?category=degrade|social|tesoura|barba|infantil|outros]`
Fotos publicadas. `?all=1` (equipe) inclui ocultas.

### `GET /api/availability?date=&professional_id=&service_id=`
Grade de horários do dia. Considera funcionamento, jornada do profissional, almoço/intervalos, duração do serviço, agendamentos ativos, bloqueios, antecedência mínima e janela máxima.

```json
{ "ok": true, "data": {
  "date": "2026-12-07", "open": true, "window": { "open": "09:00", "close": "18:00" },
  "slots": [ { "time": "09:00", "starts_at": "2026-12-07T12:00:00.000Z", "available": true } ],
  "timezone": "America/Fortaleza", "duration_minutes": 30, "price_cents": 5000, "booking_enabled": true } }
```
Quando `open` é `false`, `reason` ∈ `closed`, `professional_off`, `past`, `too_far`.

### `POST /api/appointments` (cliente)

```json
{ "service_id": "uuid", "professional_id": "uuid", "starts_at": "2026-12-07T13:00:00.000Z",
  "customer_name": "Nome", "customer_phone": "(84) 99999-0000", "customer_notes": "opcional" }
```

`201` →
```json
{ "id": "...", "code": "AB12CD34", "status": "confirmed", "starts_at": "...", "ends_at": "...",
  "service": "...", "professional": "...", "price_cents": 5000,
  "manage_token": "...", "manage_url": "https://.../agendamento/<token>",
  "whatsapp_url": "https://wa.me/5584988050331?text=..." }
```
`status` é `confirmed` se “Confirmar automaticamente” estiver ativo, senão `pending` (o horário fica reservado mesmo assim). O `whatsapp_url` apenas **avisa** a barbearia — a confirmação é o registro no banco. Conflito (inclusive simultâneo) → `409 SLOT_TAKEN`, garantido por constraint de exclusão no Postgres.

### `GET /api/bookings/:token`
Consulta pelo link privado do cliente. Retorna `can_cancel`/`can_reschedule` conforme as regras.

### `PUT /api/bookings/:token` — reagendar `{ "starts_at": "ISO" }`
### `DELETE /api/bookings/:token` — cancelar
Permitidos até `cancel_min_hours` antes do horário (configurável).

## Autenticação

| Método | Rota | Corpo / Resposta |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ email, password }` → `{ name, role }` + cookies de sessão |
| POST | `/api/auth/logout` | encerra a sessão |
| GET | `/api/auth/me` | `{ id, email, name, role, professional_id }` |

## Administração (requer login)

| Método | Rota | Função mínima | Descrição |
| --- | --- | --- | --- |
| PUT | `/api/settings` | manager | Atualização parcial dos dados da empresa e regras. |
| POST | `/api/services` | manager | `{ name, description?, category?, duration_minutes, price_cents\|null, is_active?, display_order? }` |
| PUT | `/api/services/:id` | manager | Atualização parcial. |
| DELETE | `/api/services/:id` | manager | `409 HAS_APPOINTMENTS` se houver histórico (desative). |
| POST | `/api/professionals` | manager | `{ name, slug?, role_title?, bio?, specialties[], photo_url?, instagram?, is_active?, display_order?, services?: [{service_id, price_cents?, duration_minutes?}], schedules?: [dia] }` |
| PUT | `/api/professionals/:id` | manager | Parcial; `services`/`schedules` substituem a lista (transação única). |
| DELETE | `/api/professionals/:id` | manager | `409` se houver histórico ou usuário vinculado. |
| PUT | `/api/schedules` | manager | `{ professional_id: uuid\|null, days: [{ weekday, is_open, open_time, close_time, break_start?, break_end?, note? }] }` |
| GET | `/api/appointments` | barber | Filtros: `from`, `to`, `status` (csv), `professional_id`, `customer_id`, `q`, `limit`, `order=desc`. |
| POST | `/api/appointments` | barber | Agendamento de balcão/WhatsApp: mesmo corpo do público + `status` (`pending`/`confirmed`), `source` (`admin`/`whatsapp`). Ignora a antecedência mínima, mantém todas as demais regras. |
| GET | `/api/appointments/:id` | barber | |
| PUT | `/api/appointments/:id` | barber | `{ status?, starts_at?, professional_id?, service_id?, price_cents?, paid_amount_cents?, payment_method?, internal_notes?, cancel_reason? }` — mudanças de horário são revalidadas. |
| DELETE | `/api/appointments/:id` | barber | Cancela (mantém histórico). `?permanent=true` exclui (manager). |
| GET | `/api/blocked-times` | barber | `?from=ISO&professional_id=` |
| POST | `/api/blocked-times` | barber | `{ professional_id\|null, starts_at, ends_at, reason? }` (barbeiro: só a própria agenda). |
| DELETE | `/api/blocked-times/:id` | barber | |
| GET | `/api/customers` | barber | `?q=&page=&page_size=` → `{ items, total, page, page_size }` |
| GET | `/api/customers/:id` | barber | Inclui histórico de agendamentos. |
| PUT | `/api/customers/:id` | manager | `{ name?, phone?, email?, notes? }` |
| DELETE | `/api/customers/:id` | manager | Exclui cliente e histórico (LGPD). |
| POST | `/api/gallery` | manager | `multipart/form-data`: `file`, `category`, `title?`, `description?`, `professional_id?`, `width?`, `height?` |
| PUT | `/api/gallery/:id` | manager | `{ title?, description?, category?, professional_id?, is_published?, display_order? }` |
| DELETE | `/api/gallery/:id` | manager | Remove registro e arquivo do Storage. |
| POST | `/api/uploads` | manager | `multipart/form-data`: `file`, `folder` (`professionals`\|`site`) → `{ url, path }` |
| GET | `/api/admin/stats` | barber | `?from=&to=` → agenda de hoje, próximos, totais, faturamento registrado, serviços mais agendados, por profissional. |

Uploads: JPG, PNG, WebP ou AVIF, até 5 MB; o tipo é verificado pelo conteúdo do arquivo (não pela extensão).

## Exemplo (curl)

```bash
# disponibilidade
curl "https://SEU-DOMINIO/api/availability?date=2026-12-07&professional_id=UUID&service_id=UUID"

# integração com token do Supabase Auth
curl -H "Authorization: Bearer $ACCESS_TOKEN" "https://SEU-DOMINIO/api/appointments?from=2026-12-07&to=2026-12-07"
```
