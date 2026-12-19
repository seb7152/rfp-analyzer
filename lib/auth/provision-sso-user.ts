import type { User } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import {
  displayName,
  emailDomain,
  isSsoUser,
  zitadelOrgId,
  zitadelRole,
} from "@/lib/auth/zitadel";

export type ProvisionResult =
  | { ok: true }
  | { ok: false; reason: "no_email" | "no_organization" | "error"; message?: string };

/**
 * Crée le profil `users` d'un utilisateur SSO et le rattache à son organisation
 * à sa première connexion. Les connexions suivantes ne changent que le rôle,
 * et seulement dans l'organisation liée à son organisation Zitadel, quand
 * Zitadel en transmet un.
 */
export async function provisionSsoUser(user: User): Promise<ProvisionResult> {
  if (!isSsoUser(user)) return { ok: true };
  if (!user.email) return { ok: false, reason: "no_email" };

  const db = createServiceClient();
  const email = user.email.toLowerCase();

  const { data: profile, error: profileError } = await db
    .from("users")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return { ok: false, reason: "error", message: profileError.message };

  if (!profile) {
    const { error } = await db.from("users").insert({
      id: user.id,
      email,
      full_name: displayName(user),
    });
    if (error) return { ok: false, reason: "error", message: error.message };
  }

  const zOrg = zitadelOrgId(user);
  const role = zitadelRole(user);

  let organizationId: string | null = null;
  if (zOrg) {
    const { data } = await db
      .from("organizations")
      .select("id")
      .eq("zitadel_org_id", zOrg)
      .maybeSingle();
    organizationId = data?.id ?? null;
  }

  const { data: memberships, error: membershipsError } = await db
    .from("user_organizations")
    .select("organization_id, role")
    .eq("user_id", user.id);
  if (membershipsError) {
    return { ok: false, reason: "error", message: membershipsError.message };
  }

  if (memberships && memberships.length > 0) {
    const current = organizationId
      ? memberships.find((m) => m.organization_id === organizationId)
      : undefined;
    if (current && role && current.role !== role) {
      await db
        .from("user_organizations")
        .update({ role })
        .eq("user_id", user.id)
        .eq("organization_id", organizationId!);
    }
    return { ok: true };
  }

  if (!organizationId) {
    const domain = emailDomain(email);
    if (domain) {
      const { data } = await db
        .from("organizations")
        .select("id")
        .contains("sso_email_domains", [domain])
        .limit(2);
      // Un domaine partagé par plusieurs organisations reste ambigu : on ne
      // choisit pas à la place de l'administrateur.
      if (data && data.length === 1) organizationId = data[0].id;
    }
  }

  if (!organizationId) return { ok: false, reason: "no_organization" };

  const { error: linkError } = await db.from("user_organizations").insert({
    user_id: user.id,
    organization_id: organizationId,
    role: role ?? "evaluator",
  });
  if (linkError) return { ok: false, reason: "error", message: linkError.message };

  return { ok: true };
}
