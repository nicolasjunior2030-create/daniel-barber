/**
 * Testes de integração ponta a ponta: API (Next.js) + Supabase (Postgres, Auth, Storage, RLS).
 *
 * Pré-requisitos: Supabase local rodando (npx supabase start), app rodando (npm run dev)
 * e um usuário owner criado (npm run create-admin -- --email ... --password ... --name ...).
 *
 *   BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run test:integration
 *
 * Todos os dados criados são removidos ao final.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "dono@teste.local";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "SenhaTeste12345";
const TZ_OFFSET = "-03:00"; // America/Fortaleza

const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });

let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✗ ${name}\n    ${e.message}`);
  }
}

let ipCounter = 1;
const freshIp = () => `10.9.${Math.floor(ipCounter / 250)}.${ipCounter++ % 250}`;

function jar() {
  const cookies = new Map();
  return {
    store(res) {
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const [pair] = c.split(";");
        const i = pair.indexOf("=");
        const k = pair.slice(0, i);
        const v = pair.slice(i + 1);
        if (v === "" || /max-age=0/i.test(c)) cookies.delete(k);
        else cookies.set(k, v);
      }
    },
    header: () => [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; "),
  };
}

async function call(method, path, { body, cookie, ip, origin = BASE, form, headers = {} } = {}) {
  const h = { "x-forwarded-for": ip || freshIp(), ...headers };
  if (cookie) h.cookie = cookie.header();
  if (origin && method !== "GET") h.origin = origin;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    h["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, { method, headers: h, body: payload, redirect: "manual" });
  cookie?.store(res);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json, text };
}

/** Próxima segunda-feira (no fuso da barbearia) com pelo menos 2 dias de distância. */
function nextWeekday(target, minDaysAhead = 2) {
  const now = new Date(Date.now() - 3 * 3600_000);
  for (let i = minDaysAhead; i < minDaysAhead + 8; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
    if (d.getUTCDay() === target) return d.toISOString().slice(0, 10);
  }
}
const at = (date, hhmm) => new Date(`${date}T${hhmm}:00${TZ_OFFSET}`).toISOString();

const created = { services: [], professionals: [], customersPhones: [], gallery: [], users: [] };

const owner = jar();
const monday = nextWeekday(1);
const sunday = nextWeekday(0);
let svcCut, svcBeard, proA, proB;

console.log(`\nIntegração — ${BASE}  (segunda de teste: ${monday})\n`);

console.log("Dados públicos");
await test("GET /api/settings retorna dados reais da empresa", async () => {
  const r = await call("GET", "/api/settings");
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.data.whatsapp, "5584988050331");
  assert.match(r.json.data.address_street, /Rua Trairi, 433/);
  const fri = r.json.data.business_hours.find((h) => h.weekday === 5);
  assert.equal(fri.close_time.slice(0, 5), "20:30");
  const sun = r.json.data.business_hours.find((h) => h.weekday === 0);
  assert.equal(sun.is_open, false);
});

console.log("Autenticação e proteção");
await test("rotas administrativas sem login retornam 401", async () => {
  for (const [m, p] of [["GET", "/api/appointments"], ["POST", "/api/services"], ["PUT", "/api/settings"], ["GET", "/api/customers"], ["GET", "/api/admin/stats"]]) {
    const r = await call(m, p, { body: m === "GET" ? undefined : {} });
    assert.equal(r.status, 401, `${m} ${p} -> ${r.status}`);
    assert.equal(r.json.ok, false);
  }
});
await test("login com senha errada retorna 401", async () => {
  const r = await call("POST", "/api/auth/login", { body: { email: ADMIN_EMAIL, password: "errada-123456" } });
  assert.equal(r.status, 401);
});
await test("login do proprietário cria sessão", async () => {
  const r = await call("POST", "/api/auth/login", { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }, cookie: owner });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.data.role, "owner");
  const me = await call("GET", "/api/auth/me", { cookie: owner });
  assert.equal(me.status, 200);
});
await test("mutação com cookie mas origem externa é bloqueada (CSRF)", async () => {
  const r = await call("POST", "/api/services", { cookie: owner, origin: "https://site-malicioso.com", body: { name: "X", duration_minutes: 30, price_cents: 100 } });
  assert.equal(r.status, 403);
  assert.equal(r.json.error.code, "INVALID_ORIGIN");
});
await test("página /admin redireciona para login sem sessão", async () => {
  const res = await fetch(BASE + "/admin", { redirect: "manual" });
  assert.equal(res.status, 307);
  assert.match(res.headers.get("location"), /\/admin\/login/);
});

console.log("Cadastros (serviços e profissionais)");
await test("valida entrada ao criar serviço", async () => {
  const r = await call("POST", "/api/services", { cookie: owner, body: { name: "", duration_minutes: 2 } });
  assert.equal(r.status, 422);
  assert.equal(r.json.error.code, "VALIDATION_ERROR");
});
await test("cria serviços", async () => {
  const a = await call("POST", "/api/services", { cookie: owner, body: { name: "TESTE Corte", duration_minutes: 30, price_cents: 4000 } });
  const b = await call("POST", "/api/services", { cookie: owner, body: { name: "TESTE Barba <script>", duration_minutes: 45, price_cents: null } });
  assert.equal(a.status, 201, a.text);
  assert.equal(b.status, 201, b.text);
  assert.equal(b.json.data.name, "TESTE Barba script", "remove < > (sanitização)");
  svcCut = a.json.data;
  svcBeard = b.json.data;
  created.services.push(svcCut.id, svcBeard.id);
});
await test("cria profissional A (preço individual + almoço) e B (jornada própria)", async () => {
  const week = [1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, is_open: true, open_time: "09:00", close_time: "18:00", break_start: "12:00", break_end: "13:00" }));
  const a = await call("POST", "/api/professionals", {
    cookie: owner,
    body: {
      name: "Teste Profissional A",
      specialties: ["Degradê", "Barba"],
      services: [{ service_id: svcCut.id, price_cents: 5000 }, { service_id: svcBeard.id }],
      schedules: week,
    },
  });
  assert.equal(a.status, 201, a.text);
  proA = a.json.data;
  assert.equal(proA.slug, "teste-profissional-a");
  assert.equal(proA.professional_services.length, 2);
  assert.equal(proA.schedules.length, 6);
  const b = await call("POST", "/api/professionals", {
    cookie: owner,
    body: { name: "Teste Profissional B", services: [{ service_id: svcCut.id }], schedules: [] },
  });
  assert.equal(b.status, 201, b.text);
  proB = b.json.data;
  created.professionals.push(proA.id, proB.id);
});
await test("grade inválida (intervalo fora do expediente) é rejeitada", async () => {
  const r = await call("PUT", `/api/professionals/${proB.id}`, {
    cookie: owner,
    body: { schedules: [{ weekday: 1, is_open: true, open_time: "09:00", close_time: "12:00", break_start: "13:00", break_end: "14:00" }] },
  });
  assert.equal(r.status, 422);
});
await test("lista pública mostra profissionais ativos", async () => {
  const r = await call("GET", "/api/professionals");
  assert.equal(r.status, 200);
  assert.ok(r.json.data.some((p) => p.id === proA.id));
});

console.log("Disponibilidade");

await test("disponibilidade respeita jornada, almoço e preço individual", async () => {
  const r = await call("GET", `/api/availability?date=${monday}&professional_id=${proA.id}&service_id=${svcCut.id}`);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.data.open, true);
  assert.equal(r.json.data.price_cents, 5000);
  const times = r.json.data.slots.map((s) => s.time);
  assert.equal(times[0], "09:00");
  assert.ok(!times.includes("12:00") && !times.includes("11:45"), "almoço removido");
  assert.equal(times.at(-1), "17:30");

});
await test("domingo (não confirmado) não oferece horários", async () => {
  const r = await call("GET", `/api/availability?date=${sunday}&professional_id=${proB.id}&service_id=${svcCut.id}`);
  assert.equal(r.json.data.open, false);
  assert.equal(r.json.data.reason, "closed");
});
await test("profissional sem o serviço retorna 422", async () => {
  const r = await call("GET", `/api/availability?date=${monday}&professional_id=${proB.id}&service_id=${svcBeard.id}`);
  assert.equal(r.status, 422);
  assert.equal(r.json.error.code, "SERVICE_NOT_OFFERED");
});
await test("parâmetros inválidos retornam 422", async () => {
  const r = await call("GET", `/api/availability?date=2026-02-30&professional_id=x&service_id=y`);
  assert.equal(r.status, 422);
});

console.log("Agendamento e conflitos");
const phone1 = "84999990001";
let booking1;
await test("cliente agenda (201) e recebe confirmação registrada no banco", async () => {
  const r = await call("POST", "/api/appointments", {
    body: { service_id: svcCut.id, professional_id: proA.id, starts_at: at(monday, "10:00"), customer_name: "Cliente Teste Um", customer_phone: `(84) 99999-0001` },
  });
  assert.equal(r.status, 201, r.text);
  booking1 = r.json.data;
  created.customersPhones.push("55" + phone1);
  assert.equal(booking1.status, "confirmed");
  assert.equal(booking1.price_cents, 5000);
  assert.match(booking1.whatsapp_url, /^https:\/\/wa\.me\/5584988050331\?text=/);
  assert.ok(decodeURIComponent(booking1.whatsapp_url).includes("Situação no sistema: Confirmado"));
  const { data } = await service.from("appointments").select("status, ends_at").eq("id", booking1.id).single();
  assert.equal(data.status, "confirmed");
  assert.equal(new Date(data.ends_at).toISOString(), at(monday, "10:30"));
});
await test("mesmo horário e mesmo profissional é recusado (409)", async () => {
  const r = await call("POST", "/api/appointments", {
    body: { service_id: svcCut.id, professional_id: proA.id, starts_at: at(monday, "10:00"), customer_name: "Outro Cliente", customer_phone: "84999990002" },
  });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, "SLOT_TAKEN");
});
await test("horário que se sobrepõe pela duração (barba 45min às 09:30) é recusado", async () => {
  const r = await call("POST", "/api/appointments", {
    body: { service_id: svcBeard.id, professional_id: proA.id, starts_at: at(monday, "09:30"), customer_name: "Outro Cliente", customer_phone: "84999990002" },
  });
  assert.equal(r.status, 409);
});
await test("mesmo horário com outro profissional é aceito", async () => {
  const r = await call("POST", "/api/appointments", {
    body: { service_id: svcCut.id, professional_id: proB.id, starts_at: at(monday, "10:00"), customer_name: "Cliente Teste Dois", customer_phone: "84999990002" },
  });
  assert.equal(r.status, 201, r.text);
  created.customersPhones.push("5584999990002");
});
await test("horário no almoço, fora da grade ou no domingo é recusado (422)", async () => {
  for (const startsAt of [at(monday, "12:15"), at(monday, "10:07"), at(sunday, "10:00"), at(monday, "18:00")]) {
    const r = await call("POST", "/api/appointments", {
      body: { service_id: svcCut.id, professional_id: proA.id, starts_at: startsAt, customer_name: "X Teste", customer_phone: "84999990003" },
    });
    assert.equal(r.status, 422, `${startsAt} -> ${r.status} ${r.text}`);
  }
});
await test("telefone inválido e honeypot são rejeitados", async () => {
  const bad = await call("POST", "/api/appointments", {
    body: { service_id: svcCut.id, professional_id: proA.id, starts_at: at(monday, "11:00"), customer_name: "X Teste", customer_phone: "123" },
  });
  assert.equal(bad.status, 422);
  const bot = await call("POST", "/api/appointments", {
    body: { service_id: svcCut.id, professional_id: proA.id, starts_at: at(monday, "11:00"), customer_name: "Bot", customer_phone: "84999990009", website: "spam" },
  });
  assert.equal(bot.status, 400);
});
await test("10 requisições simultâneas no mesmo horário: exatamente 1 sucesso", async () => {
  const reqs = Array.from({ length: 10 }, (_, i) =>
    call("POST", "/api/appointments", {
      body: { service_id: svcCut.id, professional_id: proA.id, starts_at: at(monday, "15:00"), customer_name: `Concorrente ${i}`, customer_phone: `8499998${String(i).padStart(4, "0")}` },
    }),
  );
  const res = await Promise.all(reqs);
  for (let i = 0; i < 10; i++) created.customersPhones.push(`558499998${String(i).padStart(4, "0")}`);
  const ok = res.filter((r) => r.status === 201).length;
  const conflict = res.filter((r) => r.status === 409).length;
  assert.equal(ok, 1, `sucessos: ${ok}`);
  assert.equal(conflict, 9);
  const { count } = await service.from("appointments").select("id", { count: "exact", head: true }).eq("professional_id", proA.id).eq("starts_at", at(monday, "15:00"));
  assert.equal(count, 1);
});
await test("disponibilidade passa a mostrar os horários ocupados", async () => {
  const r = await call("GET", `/api/availability?date=${monday}&professional_id=${proA.id}&service_id=${svcCut.id}`);
  const s = (t) => r.json.data.slots.find((x) => x.time === t).available;
  assert.equal(s("10:00"), false);
  assert.equal(s("09:45"), false);
  assert.equal(s("10:30"), true);
  assert.equal(s("15:00"), false);
});
await test("rate limiting: 7ª tentativa do mesmo IP em 10 min recebe 429", async () => {
  const ip = "10.250.250.250";
  let last;
  for (let i = 0; i < 7; i++) last = await call("POST", "/api/appointments", { ip, body: { invalid: true } });
  assert.equal(last.status, 429);
  assert.equal(last.json.error.code, "RATE_LIMITED");
});

console.log("Gerenciamento pelo cliente (link privado)");
await test("consulta pelo token", async () => {
  const r = await call("GET", `/api/bookings/${booking1.manage_token}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.data.can_cancel, true);
  assert.equal(r.json.data.professional.name, "Teste Profissional A");
  assert.equal(r.json.data.customer_phone, undefined, "não expõe telefone");
});
await test("token inválido retorna 404", async () => {
  const r = await call("GET", `/api/bookings/tokeninvalido1234567890abc`);
  assert.equal(r.status, 404);
});
await test("reagendar para horário ocupado é recusado; para horário livre funciona", async () => {
  const busy = await call("PUT", `/api/bookings/${booking1.manage_token}`, { body: { starts_at: at(monday, "15:00") } });
  assert.equal(busy.status, 409);
  const ok = await call("PUT", `/api/bookings/${booking1.manage_token}`, { body: { starts_at: at(monday, "16:00") } });
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.json.data.starts_at.slice(0, 16), at(monday, "16:00").slice(0, 16));
  const av = await call("GET", `/api/availability?date=${monday}&professional_id=${proA.id}&service_id=${svcCut.id}`);
  assert.equal(av.json.data.slots.find((x) => x.time === "10:00").available, true, "horário antigo liberado");
});
await test("cancelamento pelo cliente libera o horário", async () => {
  const r = await call("DELETE", `/api/bookings/${booking1.manage_token}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.data.status, "cancelled");
  assert.equal(r.json.data.can_cancel, false);
  const again = await call("POST", "/api/appointments", {
    body: { service_id: svcCut.id, professional_id: proA.id, starts_at: at(monday, "16:00"), customer_name: "Cliente Teste Um", customer_phone: phone1 },
  });
  assert.equal(again.status, 201, "horário cancelado pode ser reservado novamente");
  booking1 = again.json.data;
});

console.log("Painel: agenda, bloqueios, clientes, estatísticas");
await test("lista agendamentos com filtros e busca por cliente", async () => {
  const r = await call("GET", `/api/appointments?from=${monday}&to=${monday}&professional_id=${proA.id}`, { cookie: owner });
  assert.equal(r.status, 200);
  assert.ok(r.json.data.length >= 3);
  const q = await call("GET", `/api/appointments?from=${monday}&to=${monday}&q=Teste%20Dois`, { cookie: owner });
  assert.equal(q.json.data.length, 1);
  assert.equal(q.json.data[0].customers.name, "Cliente Teste Dois");
});
await test("admin conclui atendimento registrando pagamento", async () => {
  const r = await call("PUT", `/api/appointments/${booking1.id}`, { cookie: owner, body: { status: "completed", paid_amount_cents: 5000, payment_method: "pix" } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.data.status, "completed");
});
await test("admin reagenda com checagem de conflito", async () => {
  const list = await call("GET", `/api/appointments?from=${monday}&to=${monday}&professional_id=${proB.id}`, { cookie: owner });
  const appt = list.json.data[0];
  const ok = await call("PUT", `/api/appointments/${appt.id}`, { cookie: owner, body: { starts_at: at(monday, "11:00") } });
  assert.equal(ok.status, 200, ok.text);
  const conflict = await call("PUT", `/api/appointments/${appt.id}`, { cookie: owner, body: { professional_id: proA.id, starts_at: at(monday, "15:00") } });
  assert.equal(conflict.status, 409);
});
await test("admin cria agendamento de balcão", async () => {
  const r = await call("POST", "/api/appointments", {
    cookie: owner,
    body: { service_id: svcBeard.id, professional_id: proA.id, starts_at: at(monday, "13:00"), customer_name: "Cliente Balcão", customer_phone: "84999990004", source: "whatsapp" },
  });
  assert.equal(r.status, 201, r.text);
  created.customersPhones.push("5584999990004");
});
let block;
await test("bloqueio de horário remove a disponibilidade", async () => {
  const r = await call("POST", "/api/blocked-times", { cookie: owner, body: { professional_id: proA.id, starts_at: at(monday, "09:00"), ends_at: at(monday, "09:45"), reason: "Teste" } });
  assert.equal(r.status, 201, r.text);
  block = r.json.data;
  const av = await call("GET", `/api/availability?date=${monday}&professional_id=${proA.id}&service_id=${svcCut.id}`);
  const s = (t) => av.json.data.slots.find((x) => x.time === t).available;
  assert.equal(s("09:00"), false);
  assert.equal(s("09:30"), false);
  assert.equal(s("09:45"), true);
  const del = await call("DELETE", `/api/blocked-times/${block.id}`, { cookie: owner });
  assert.equal(del.status, 200);
});
await test("clientes: listagem, busca e histórico", async () => {
  const r = await call("GET", `/api/customers?q=Cliente%20Teste`, { cookie: owner });
  assert.equal(r.status, 200);
  assert.ok(r.json.data.items.length >= 2);
  const c = r.json.data.items.find((x) => x.phone === "5584999990001");
  const d = await call("GET", `/api/customers/${c.id}`, { cookie: owner });
  assert.equal(d.json.data.appointments.length, 2);
});
await test("estatísticas do painel (faturamento, serviços, por profissional)", async () => {
  const r = await call("GET", `/api/admin/stats?from=${monday}&to=${monday}`, { cookie: owner });
  assert.equal(r.status, 200, r.text);
  assert.ok(r.json.data.revenue_cents >= 5000);
  assert.ok(r.json.data.top_services.some((s) => s.name === "TESTE Corte"));
  assert.ok(r.json.data.by_professional.some((p) => p.name === "Teste Profissional A"));
});
await test("excluir profissional com histórico retorna 409 (deve desativar)", async () => {
  const r = await call("DELETE", `/api/professionals/${proA.id}`, { cookie: owner });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, "HAS_APPOINTMENTS");
});
await test("configurações: validação e atualização", async () => {
  const bad = await call("PUT", "/api/settings", { cookie: owner, body: { whatsapp: "123" } });
  assert.equal(bad.status, 422);
  const ok = await call("PUT", "/api/settings", { cookie: owner, body: { min_advance_minutes: 60 } });
  assert.equal(ok.status, 200);
});

console.log("Galeria e uploads (Storage)");
// PNG 1x1 válido
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
let photo;
await test("upload para a galeria e leitura pública", async () => {
  const form = new FormData();
  form.set("file", new Blob([PNG], { type: "image/png" }), "corte.png");
  form.set("category", "degrade");
  form.set("title", "Teste degradê");
  const r = await call("POST", "/api/gallery", { cookie: owner, form });
  assert.equal(r.status, 201, r.text);
  photo = r.json.data;
  const img = await fetch(photo.image_url);
  assert.equal(img.status, 200);
  const pub = await call("GET", "/api/gallery?category=degrade");
  assert.ok(pub.json.data.some((g) => g.id === photo.id));
});
await test("arquivo que não é imagem é rejeitado (415)", async () => {
  const form = new FormData();
  form.set("file", new Blob(["<?php echo 1; ?>"], { type: "image/png" }), "x.png");
  form.set("category", "outros");
  const r = await call("POST", "/api/gallery", { cookie: owner, form });
  assert.equal(r.status, 415);
});
await test("ocultar e remover foto (remove também do Storage)", async () => {
  const h = await call("PUT", `/api/gallery/${photo.id}`, { cookie: owner, body: { is_published: false } });
  assert.equal(h.json.data.is_published, false);
  const pub = await call("GET", "/api/gallery");
  assert.ok(!pub.json.data.some((g) => g.id === photo.id), "oculta não aparece no público");
  const d = await call("DELETE", `/api/gallery/${photo.id}`, { cookie: owner });
  assert.equal(d.status, 200);
  const { data } = await service.storage.from("media").list("gallery", { search: photo.storage_path.split("/")[1] });
  assert.equal(data.length, 0);
});

console.log("Permissões por função (barbeiro) e RLS");
const barber = jar();
await test("barbeiro vê apenas a própria agenda e não acessa cadastros", async () => {
  const email = `barbeiro.${Date.now()}@teste.local`;
  const u = await service.auth.admin.createUser({ email, password: "SenhaBarbeiro123", email_confirm: true });
  created.users.push(u.data.user.id);
  await service.from("admin_users").insert({ user_id: u.data.user.id, name: "Barbeiro Teste", role: "barber", professional_id: proB.id });
  const l = await call("POST", "/api/auth/login", { body: { email, password: "SenhaBarbeiro123" }, cookie: barber });
  assert.equal(l.status, 200, l.text);
  const list = await call("GET", `/api/appointments?from=${monday}&to=${monday}`, { cookie: barber });
  assert.equal(list.status, 200);
  assert.ok(list.json.data.length >= 1);
  assert.ok(list.json.data.every((a) => a.professional_id === proB.id), "somente agenda própria");
  const svc = await call("POST", "/api/services", { cookie: barber, body: { name: "Hack", duration_minutes: 30, price_cents: 1 } });
  assert.equal(svc.status, 403);
  const blockOther = await call("POST", "/api/blocked-times", { cookie: barber, body: { professional_id: proA.id, starts_at: at(monday, "09:00"), ends_at: at(monday, "10:00") } });
  assert.equal(blockOther.status, 403);
  const other = await call("GET", `/api/appointments/${booking1.id}`, { cookie: barber });
  assert.equal(other.status, 404, "agendamento de outro profissional é invisível");
});
await test("RLS: chave anon não lê dados privados nem escreve", async () => {
  const c = await anon.from("customers").select("*");
  assert.ok(c.error || c.data.length === 0, "customers bloqueado");
  const a = await anon.from("appointments").select("*");
  assert.ok(a.error || a.data.length === 0, "appointments bloqueado");
  const ins = await anon.from("professionals").insert({ slug: "hack", name: "Hack" });
  assert.ok(ins.error, "insert bloqueado");
  const upd = await anon.from("business_settings").update({ whatsapp: "5500000000000" }).eq("id", 1).select();
  assert.ok(upd.error || upd.data.length === 0, "update bloqueado");
  const rpc = await anon.rpc("book_appointment", {});
  assert.ok(rpc.error, "RPC de agendamento bloqueada para anon");
  const rl = await anon.rpc("rate_limit_hit", { p_key: "x", p_limit: 1, p_window_seconds: 60 });
  assert.ok(rl.error, "RPC de rate limit bloqueada para anon");
});
await test("RLS: banco impede sobreposição mesmo inserindo direto (constraint de exclusão)", async () => {
  const { data: cust } = await service.from("customers").select("id").eq("phone", "5584999990002").single();
  const { error } = await service.from("appointments").insert({
    customer_id: cust.id, professional_id: proA.id, service_id: svcCut.id,
    starts_at: at(monday, "15:10"), ends_at: at(monday, "15:40"), status: "pending",
  });
  assert.equal(error?.code, "23P01");
});
await test("logout encerra a sessão", async () => {
  await call("POST", "/api/auth/logout", { cookie: barber });
  const r = await call("GET", "/api/auth/me", { cookie: barber });
  assert.equal(r.status, 401);
});

// ------------------------------------------------------------------ limpeza
console.log("\nLimpando dados de teste...");
for (const id of created.users) await service.auth.admin.deleteUser(id);
await service.from("customers").delete().in("phone", created.customersPhones);
await service.from("appointments").delete().in("professional_id", created.professionals);
await service.from("professionals").delete().in("id", created.professionals);
await service.from("services").delete().in("id", created.services);
await service.from("rate_limits").delete().neq("key", "");

console.log(`\n${passed} passaram, ${failures.length} falharam`);
if (failures.length) {
  console.log("Falhas:\n - " + failures.join("\n - "));
  process.exit(1);
}
