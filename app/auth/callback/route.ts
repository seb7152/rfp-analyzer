import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { provisionSsoUser } from "@/lib/auth/provision-sso-user";
import { safeNextPath } from "@/lib/auth/zitadel";

/**
 * GET /auth/callback
 * Retour du fournisseur SSO (Zitadel via Supabase Auth, flux PKCE) : échange le
 * code contre une session, prépare le profil et l'organisation, puis redirige.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(url.searchParams.get("next"));
  const origin = url.origin;

  const fail = (reason: string) =>
    NextResponse.redirect(`${origin}/login?sso_error=${encodeURIComponent(reason)}`);

  const providerError = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (providerError) return fail(providerError);
  if (!code) return fail("missing_code");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail(error?.message || "exchange_failed");

  const result = await provisionSsoUser(data.user);
  if (!result.ok) {
    if (result.message) console.error("SSO provisioning error:", result.message);
    await supabase.auth.signOut();
    return fail(result.reason);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
