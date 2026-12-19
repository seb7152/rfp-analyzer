/**
 * Lecture des claims Zitadel portés par un utilisateur Supabase connecté via le
 * fournisseur OIDC `custom:zitadel`.
 *
 * Supabase range les claims standards du jeton OIDC dans `user_metadata` et les
 * autres dans `user_metadata.custom_claims` ; la même chose se trouve dans
 * `identities[].identity_data`. On regarde partout pour ne pas dépendre de la
 * répartition exacte.
 */

export const SSO_PROVIDER =
  process.env.NEXT_PUBLIC_SSO_PROVIDER || "custom:zitadel";

const RESOURCE_OWNER_CLAIM = "urn:zitadel:iam:user:resourceowner:id";
const PROJECT_ROLES_CLAIM = "urn:zitadel:iam:org:project:roles";

export const APP_ROLES = ["admin", "evaluator", "viewer"] as const;
export type AppRole = (typeof APP_ROLES)[number];

type ClaimBag = Record<string, unknown>;

interface UserLike {
  email?: string | null;
  app_metadata?: ClaimBag | null;
  user_metadata?: ClaimBag | null;
  identities?: Array<{ provider?: string; identity_data?: ClaimBag | null }> | null;
}

function claimBags(user: UserLike): ClaimBag[] {
  const bags: ClaimBag[] = [];
  const push = (bag: unknown) => {
    if (bag && typeof bag === "object") {
      bags.push(bag as ClaimBag);
      const custom = (bag as ClaimBag).custom_claims;
      if (custom && typeof custom === "object") bags.push(custom as ClaimBag);
    }
  };
  for (const identity of user.identities ?? []) {
    if (identity.provider === SSO_PROVIDER) push(identity.identity_data);
  }
  push(user.user_metadata);
  return bags;
}

function findClaim(user: UserLike, name: string): unknown {
  for (const bag of claimBags(user)) {
    if (bag[name] !== undefined && bag[name] !== null) return bag[name];
  }
  return undefined;
}

/** Vrai si l'utilisateur a une identité issue du fournisseur SSO. */
export function isSsoUser(user: UserLike): boolean {
  return (user.identities ?? []).some((i) => i.provider === SSO_PROVIDER);
}

/** Organisation Zitadel de l'utilisateur (scope `urn:zitadel:iam:user:resourceowner`). */
export function zitadelOrgId(user: UserLike): string | null {
  const value = findClaim(user, RESOURCE_OWNER_CLAIM);
  return typeof value === "string" && value ? value : null;
}

/**
 * Rôle applicatif tiré des rôles du projet Zitadel (`admin`, `evaluator`,
 * `viewer`). Le plus élevé l'emporte ; null si aucun ne correspond.
 */
export function zitadelRole(user: UserLike): AppRole | null {
  const value = findClaim(user, PROJECT_ROLES_CLAIM);
  if (!value || typeof value !== "object") return null;
  const keys = Object.keys(value as ClaimBag);
  return APP_ROLES.find((role) => keys.includes(role)) ?? null;
}

export function emailDomain(email: string | null | undefined): string | null {
  const at = email?.lastIndexOf("@") ?? -1;
  if (!email || at < 0) return null;
  return email.slice(at + 1).trim().toLowerCase() || null;
}

export function displayName(user: UserLike): string | null {
  for (const key of ["full_name", "name"]) {
    const value = findClaim(user, key);
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  const given = findClaim(user, "given_name");
  const family = findClaim(user, "family_name");
  const parts = [given, family].filter((p): p is string => typeof p === "string" && !!p);
  return parts.length ? parts.join(" ") : null;
}

/** Chemin interne sûr pour la redirection après connexion. */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/dashboard";
  }
  return next;
}
