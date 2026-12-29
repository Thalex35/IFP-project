# Supabase local development

`config.jsonc` configures the local Supabase CLI stack. Its `project_id` identifies this local stack only; it is not the IFP Cloud project reference or credentials.

The initial schema and its starter groups/program are in `migrations/202612260001_initial_ifp_schema.sql`. No separate seed file is configured.
The subsequent migrations add optional student profile fields and group-capacity checks, program enrollment fee snapshots and payment receipt/idempotency safeguards, then generated group codes and program assignment. The student details, payments, and groups routes require all migrations in timestamp order.

## Local setup

Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) and Docker, then run:

```sh
supabase start
supabase db reset
```

`supabase db reset` recreates the local database and applies the checked-in migrations. It does not modify a hosted project.

The application reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the ignored root `.env.local` file. Use only the dedicated IFP project for production and a separate test project for Vercel Preview. Set these variables in Vercel's Preview and Production environments respectively; never commit environment files or place secret/service-role keys in `VITE_` variables.

Public signups are disabled in the local Auth configuration. Create staff accounts through a trusted administrative process and assign roles in `app_metadata`.
