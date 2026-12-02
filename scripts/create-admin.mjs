#!/usr/bin/env node
/**
 * Cria (ou promove) um usuário do painel administrativo.
 *
 * Uso:
 *   node --env-file=.env.local scripts/create-admin.mjs --email voce@exemplo.com --password "SenhaForte123" --name "Daniel" [--role owner|manager|barber] [--professional <slug-ou-id>]
 *
 * Requer SUPABASE_SERVICE_ROLE_KEY — execute apenas em ambiente confiável (nunca no navegador).
 */
import { createClient } from "@supabase/supabase-js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => (cur.startsWith("--") ? [...acc, [cur.slice(2), arr[i + 1]]] : acc), []),
);
const { email, password, name, role = "owner", professional } = args;
if (!email || !password || !name) {
  console.error("Informe --email, --password e --name.");
  process.exit(1);
}
if (!["owner", "manager", "barber"].includes(role)) {
  console.error("--role deve ser owner, manager ou barber.");
  process.exit(1);
}
if (password.length < 10) {
  console.error("Use uma senha com pelo menos 10 caracteres.");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (ex.: --env-file=.env.local).");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// barbeiro: aceita o slug do profissional (ex.: "joao-silva") ou o id
let professionalId = null;
if (professional) {
  const isUuid = /^[0-9a-f-]{36}$/i.test(professional);
  const { data, error } = await db.from("professionals").select("id, name").eq(isUuid ? "id" : "slug", professional).maybeSingle();
  if (error || !data) {
    console.error(`Profissional "${professional}" não encontrado.`);
    process.exit(1);
  }
  professionalId = data.id;
  console.log(`Vinculando ao profissional: ${data.name}`);
}
if (role === "barber" && !professionalId) {
  console.error("Para --role barber informe --professional <slug-ou-id>.");
  process.exit(1);
}

let userId;
const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) {
  // usuário já existe: localiza e atualiza a senha
  const { data: list, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  const existing = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!existing) {
    console.error("Erro ao criar usuário:", created.error.message);
    process.exit(1);
  }
  userId = existing.id;
  const upd = await db.auth.admin.updateUserById(userId, { password });
  if (upd.error) throw upd.error;
  console.log("Usuário já existia — senha atualizada.");
} else {
  userId = created.data.user.id;
}

const { error } = await db
  .from("admin_users")
  .upsert({ user_id: userId, name, role, professional_id: professionalId, is_active: true }, { onConflict: "user_id" });
if (error) {
  console.error("Erro ao registrar permissão:", error.message);
  process.exit(1);
}
console.log(`OK: ${email} agora tem acesso ao painel como "${role}".`);
