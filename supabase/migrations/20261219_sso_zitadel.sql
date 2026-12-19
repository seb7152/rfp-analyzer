-- SSO Zitadel : rattachement automatique des comptes SSO à une organisation.
--
-- Un utilisateur qui se connecte par Zitadel (fournisseur OIDC Supabase
-- `custom:zitadel`) est rattaché à l'organisation dont `zitadel_org_id` vaut
-- l'organisation Zitadel de l'utilisateur (claim
-- `urn:zitadel:iam:user:resourceowner:id`), sinon à celle dont
-- `sso_email_domains` contient le domaine de son adresse.

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS zitadel_org_id TEXT,
  ADD COLUMN IF NOT EXISTS sso_email_domains TEXT[] NOT NULL DEFAULT '{}';

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_zitadel_org_id
  ON organizations (zitadel_org_id)
  WHERE zitadel_org_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_organizations_sso_email_domains
  ON organizations USING GIN (sso_email_domains);

COMMENT ON COLUMN organizations.zitadel_org_id IS
  'Identifiant de l''organisation Zitadel dont les utilisateurs SSO rejoignent cette organisation.';
COMMENT ON COLUMN organizations.sso_email_domains IS
  'Domaines email (minuscules, sans @) rattachés à cette organisation lors d''une première connexion SSO.';
