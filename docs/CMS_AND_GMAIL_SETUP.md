# Manufolio Supabase CMS Setup Guide

## 1. Supabase Shared Database, Storage & Admin Authentication

1. Create a new project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** in your Supabase Dashboard and execute the migration files in order:
   - `supabase/migrations/001_manufolio_cms.sql`
   - `supabase/migrations/002_auth_and_migration_hardening.sql`
   - `supabase/migrations/003_event_gallery.sql`
   This creates and configures:
   - Tables: `admin_users`, `certificates`, `resume_versions`, `education`, `projects`, `presentations`, `external_links`, `contact_messages`, `portfolio_settings`, `gallery_items`
   - Row Level Security (RLS) policies allowing public read-only access to published records, public insert on `contact_messages` (`source = 'portfolio_form'`), and admin-only writes/deletes
   - Public storage buckets: `portfolio-certificates`, `portfolio-resumes`, `portfolio-projects`, `portfolio-presentations`, `portfolio-gallery`
3. Create your private admin account in **Authentication -> Users -> Add user** (email + strong password, Auto Confirm User checked). Disable public signups in **Authentication -> Providers -> Email** if desired.
4. Register that account in `public.admin_users` via **SQL Editor** (safe against self-registration because client users cannot write to `public.admin_users`):
   ```sql
   INSERT INTO public.admin_users (user_id, email)
   SELECT id, email
   FROM auth.users
   WHERE email = 'your-admin-email@example.com'
   ON CONFLICT (user_id) DO NOTHING;
   ```
5. Add these keys to `frontend/.env.local` (and Vercel / Netlify environment settings):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   ```
   > Never place `service_role` or `sb_secret_*` keys in any `VITE_*` frontend variable.

## 2. Contact Form & Email Delivery

Visitor submissions sent from the public Contact section continue to trigger direct email notifications via EmailJS (`VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY`) straight to your personal email inbox, while saving a structured copy in `public.contact_messages`.

