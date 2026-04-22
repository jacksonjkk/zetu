# Supabase Database Setup

This folder contains database-only setup for Zetu.

## Files

- `sql/001_init_schema.sql`: Core schema, indexes, triggers, and RLS policies.

## How To Apply

1. Open Supabase project dashboard.
2. Go to SQL Editor.
3. Paste contents of `sql/001_init_schema.sql`.
4. Run the script.

## Notes

- The schema expects Supabase Auth and links app users via `profiles.id = auth.users.id`.
- Policies are enabled by default (RLS ON).
- If you want stricter or different access rules, edit the policy section in the SQL file.
