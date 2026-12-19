"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import {
  MIN_PASSWORD_LENGTH,
  passwordErrorMessage,
  validateNewPassword,
} from "@/lib/auth/password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Status = "checking" | "ready" | "invalid" | "done";

/**
 * Arrivée du lien de réinitialisation envoyé par Supabase. Trois formes de lien
 * sont acceptées :
 * - `?code=…` (flux PKCE, lien demandé depuis /forgot-password) : le client
 *   Supabase échange le code tout seul au chargement ;
 * - `#access_token=…&type=recovery` (lien envoyé depuis le tableau de bord
 *   Supabase, flux implicite) ;
 * - `?token_hash=…&type=recovery` (modèle d'email personnalisé).
 */
export default function ResetPasswordPage() {
  const [status, setStatus] = useState<Status>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
      const hadCode = url.searchParams.has("code");
      const providerError =
        url.searchParams.get("error_description") ||
        hash.get("error_description");

      // getSession attend la fin de l'initialisation, donc de l'échange du code.
      let {
        data: { session },
      } = await supabase.auth.getSession();

      if (!providerError) {
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");
        const tokenHash = url.searchParams.get("token_hash");
        if (accessToken && refreshToken) {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          session = error ? null : data.session;
        } else if (tokenHash && url.searchParams.get("type") === "recovery") {
          const { data, error } = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          session = error ? null : data.session;
        }
      }

      // Retire les jetons de la barre d'adresse.
      window.history.replaceState(null, "", url.pathname);
      if (cancelled) return;

      if (session && !providerError) {
        setEmail(session.user.email ?? null);
        setStatus("ready");
        return;
      }

      setLinkError(
        providerError
          ? "Ce lien de réinitialisation est invalide ou a expiré."
          : hadCode
            ? "Ce lien n'a pas pu être validé. Il a peut-être expiré, ou été ouvert dans un autre navigateur que celui où vous l'avez demandé."
            : "Aucun lien de réinitialisation valide n'a été trouvé."
      );
      setStatus("invalid");
    };

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = validateNewPassword(password, confirmation);
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(passwordErrorMessage(error));
      return;
    }
    setStatus("done");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight">RFP Analyzer</h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Choisir un nouveau mot de passe
          </p>
        </div>

        <div className="mt-8 bg-white dark:bg-gray-800 py-8 px-6 shadow sm:rounded-lg">
          {status === "checking" && (
            <p className="text-center text-sm text-gray-600 dark:text-gray-400">
              Vérification du lien...
            </p>
          )}

          {status === "invalid" && (
            <div className="space-y-6">
              <div className="rounded-md bg-red-50 dark:bg-red-900/20 p-3">
                <p className="text-sm text-red-800 dark:text-red-200">
                  {linkError}
                </p>
              </div>
              <Link href="/forgot-password">
                <Button className="w-full">Demander un nouveau lien</Button>
              </Link>
              <div className="text-center">
                <Link
                  href="/login"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Retour à la connexion
                </Link>
              </div>
            </div>
          )}

          {status === "done" && (
            <div className="space-y-6">
              <p className="text-sm">
                Votre mot de passe a été modifié. Vous êtes connecté.
              </p>
              <Button
                className="w-full"
                onClick={() => window.location.assign("/dashboard")}
              >
                Aller au tableau de bord
              </Button>
            </div>
          )}

          {status === "ready" && (
            <form onSubmit={handleSubmit} className="space-y-6">
              {email && (
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Compte : <strong className="text-foreground">{email}</strong>
                </p>
              )}
              {/* Aide les gestionnaires de mots de passe à rattacher le nouveau mot de passe au bon compte. */}
              <input
                type="hidden"
                name="username"
                autoComplete="username"
                value={email ?? ""}
                readOnly
              />
              <div className="space-y-2">
                <Label htmlFor="password">Nouveau mot de passe</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`${MIN_PASSWORD_LENGTH} caractères minimum`}
                  disabled={loading}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmation">Confirmer le mot de passe</Label>
                <Input
                  id="confirmation"
                  name="confirmation"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="rounded-md bg-red-50 dark:bg-red-900/20 p-3">
                  <p className="text-sm text-red-800 dark:text-red-200">
                    {error}
                  </p>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Enregistrement..." : "Enregistrer le mot de passe"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
