/** Règles et messages communs aux pages de changement de mot de passe. */

export const MIN_PASSWORD_LENGTH = 8;

/** Message d'erreur si le nouveau mot de passe ne convient pas, sinon null. */
export function validateNewPassword(
  password: string,
  confirmation: string
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  }
  if (password !== confirmation) {
    return "Les deux mots de passe ne correspondent pas.";
  }
  return null;
}

/** Traduit les erreurs courantes de Supabase Auth. */
export function passwordErrorMessage(err: unknown): string {
  const message = (err as { message?: string } | null)?.message || "";
  const code = (err as { code?: string } | null)?.code || "";
  if (code === "same_password" || /different from the old/i.test(message)) {
    return "Le nouveau mot de passe doit être différent de l'ancien.";
  }
  if (code === "weak_password" || /weak|at least/i.test(message)) {
    return "Mot de passe trop faible : allongez-le ou variez les caractères.";
  }
  if (
    code === "over_email_send_rate_limit" ||
    /rate limit|security purposes/i.test(message)
  ) {
    return "Trop de demandes. Patientez une minute avant de réessayer.";
  }
  if (code === "reauthentication_needed") {
    return "Reconnectez-vous puis recommencez.";
  }
  return message || "Une erreur est survenue.";
}
