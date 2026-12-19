"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SSO_PROVIDER, safeNextPath } from "@/lib/auth/zitadel";

const SSO_ENABLED = process.env.NEXT_PUBLIC_SSO_ENABLED === "true";
const SSO_LABEL = process.env.NEXT_PUBLIC_SSO_LABEL || "Continuer avec le SSO";

const SSO_ERRORS: Record<string, string> = {
  no_organization:
    "Votre compte SSO n'est rattaché à aucune organisation RFP Analyzer. Contactez votre administrateur.",
  no_email: "Le fournisseur SSO n'a pas transmis d'adresse email.",
  missing_code: "La connexion SSO a été interrompue. Réessayez.",
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    // Lien de récupération envoyé sans adresse de retour (ex. depuis le tableau
    // de bord Supabase) : il arrive sur l'URL du site puis ici, jetons dans le hash.
    if (new URLSearchParams(window.location.hash.replace(/^#/, "")).get("type") === "recovery") {
      window.location.replace(`/reset-password${window.location.hash}`);
      return;
    }
    const ssoError = new URLSearchParams(window.location.search).get("sso_error");
    if (ssoError) {
      setError(SSO_ERRORS[ssoError] || `Connexion SSO impossible : ${ssoError}`);
    }
  }, []);

  const handleSso = async () => {
    setError(null);
    setSsoLoading(true);
    const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
    const { error } = await supabase.auth.signInWithOAuth({
      provider: SSO_PROVIDER as any,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setError(error.message || "Connexion SSO impossible");
      setSsoLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // Le cache peut encore contenir « pas d'utilisateur » (déconnexion
      // récente) : on repart de zéro pour que le tableau de bord recharge
      // le profil et les organisations du compte connecté.
      queryClient.clear();
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Une erreur est survenue lors de la connexion");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight">RFP Analyzer</h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Connectez-vous à votre compte
          </p>
        </div>

        <div className="mt-8 bg-white dark:bg-gray-800 py-8 px-6 shadow sm:rounded-lg">
          {SSO_ENABLED && (
            <div className="mb-6 space-y-6">
              <Button
                type="button"
                className="w-full"
                onClick={handleSso}
                disabled={ssoLoading || loading}
              >
                {ssoLoading ? "Redirection..." : SSO_LABEL}
              </Button>
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300 dark:border-gray-600" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white dark:bg-gray-800 px-2 text-gray-500">
                    ou avec votre mot de passe
                  </span>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Adresse email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@exemple.com"
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Mot de passe</Label>
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Votre mot de passe"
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

            <Button type="submit" className="w-full" disabled={loading || ssoLoading}>
              {loading ? "Connexion en cours..." : "Se connecter"}
            </Button>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300 dark:border-gray-600" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="bg-white dark:bg-gray-800 px-2 text-gray-500">
                  Nouveau sur RFP Analyzer ?
                </span>
              </div>
            </div>

            <div className="mt-6">
              <Link href="/register">
                <Button variant="outline" className="w-full">
                  Créer un compte
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
