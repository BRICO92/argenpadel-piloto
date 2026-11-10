# Initial administrator bootstrap

This is a guarded, one-time operation for a pristine organization database.

1. Deploy the invite callback to a Preview environment.
2. Enable Supabase only in that Preview environment and configure the exact Preview callback URL in Supabase Auth URL Configuration.
3. Invite and verify the bootstrap account `briancoceresf@gmail.com`; the account must complete the invitation and set its password.
4. Apply `20261110060000_bootstrap_initial_superadmin.sql` only after reviewing the target organization name and slug.
5. While signed in as the verified bootstrap account, call `bootstrap_initial_superadmin(name, slug)` once. It creates the first organization and a `superadmin` membership atomically.
6. Verify the membership through the authenticated session, then proceed with tenant migrations and cloud multi-organization E2E.

The function does not alter `auth.users`, accept user metadata as authority, or grant a role to an unverified email. It refuses to run if any organization or membership already exists. Do not run it in Production until the Preview flow and cloud E2E are proven.
