"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import {
  MIN_PASSWORD_LENGTH,
  passwordErrorMessage,
  validateNewPassword,
} from "@/lib/auth/password";
import { PageHeader } from "@/components/shell/PageHeader";
import { PageState } from "@/components/shell/PageState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Mon compte : changement du mot de passe une fois connecté. Le mot de passe
 * actuel est vérifié quand le compte en a un ; un compte créé par le SSO peut
 * s'en définir un pour se connecter aussi par email.
 */
export default function AccountPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      setEmail(user?.email ?? null);
      setHasPassword(
        (user?.identities ?? []).some((i) => i.provider === "email")
      );
      setLoaded(true);
    });
  }, []);

  if (!loaded) return <PageState kind="loading" title="Chargement" />;
  if (!email) return <PageState kind="error" title="Session introuvable" />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = validateNewPassword(password, confirmation);
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (hasPassword) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: current,
        });
        if (error) {
          setError("Le mot de passe actuel est incorrect.");
          return;
        }
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(passwordErrorMessage(error));
        return;
      }
      setCurrent("");
      setPassword("");
      setConfirmation("");
      setHasPassword(true);
      toast.success("Mot de passe modifié.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 pb-8">
      <PageHeader title="Mon compte" lead={email} />

      <section className="panel mx-4 max-w-xl md:mx-8">
        <div className="border-b border-border px-4 py-3 md:px-5">
          <h2 className="text-base font-semibold">
            {hasPassword
              ? "Changer le mot de passe"
              : "Définir un mot de passe"}
          </h2>
          {!hasPassword && (
            <p className="mt-1 text-xs text-muted-foreground">
              Vous vous connectez par le SSO. Un mot de passe vous permet aussi
              de vous connecter avec votre email.
            </p>
          )}
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-4 py-4 md:px-5">
          <input
            type="hidden"
            name="username"
            autoComplete="username"
            value={email}
            readOnly
          />
          {hasPassword && (
            <div className="space-y-2">
              <Label htmlFor="current-password">Mot de passe actuel</Label>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                disabled={saving}
              />
              <p className="text-xs text-muted-foreground">
                Oublié ?{" "}
                <Link
                  href="/forgot-password"
                  className="font-medium text-primary hover:underline"
                >
                  Recevoir un lien de réinitialisation
                </Link>
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="new-password">Nouveau mot de passe</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={`${MIN_PASSWORD_LENGTH} caractères minimum`}
              disabled={saving}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">
              Confirmer le nouveau mot de passe
            </Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              disabled={saving}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? "Enregistrement..." : "Enregistrer"}
          </Button>
        </form>
      </section>
    </div>
  );
}
