# Invite Rewards — Vercel + Supabase

This version includes a real server-side redemption flow and a password-protected admin area. The website is designed for Vercel Functions and Supabase.

## 1. Create your Supabase project

1. Create a project at https://supabase.com.
2. Open **Project Settings → API** and copy the Project URL and `service_role` key.
3. In Supabase **SQL Editor**, paste and run `supabase/schema.sql`.
4. Keep the `service_role` key private. It belongs only in Vercel Environment Variables.

## 2. Set Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add:

- `SUPABASE_URL` = your Supabase Project URL
- `SUPABASE_SERVICE_ROLE_KEY` = your Supabase `service_role` key
- `INVITE_REWARDS_ADMIN_PASSWORD` = your chosen admin password (at least 16 characters; use a long, unique password)

Apply to Production (and Preview only if needed), then redeploy. Do not put these values in `config.js`, HTML, JavaScript, GitHub, or any public file.

The admin dashboard now uses the single password in `INVITE_REWARDS_ADMIN_PASSWORD`. A successful login receives a 12-hour, signed, HttpOnly, Secure, SameSite=Strict cookie. The password itself is never sent back to the browser or stored in the repository. Changing the Vercel password invalidates existing admin sessions.

## 3. Deploy

1. Upload this project to a GitHub repository.
2. Import that repository in Vercel.
3. Framework preset: **Other**. Build command can be left empty; output directory can be left as the project root.
4. Deploy, then visit your domain and open **Rewards Admin**.

## How the system works

- Every reward claim requires a code.
- Codes are imported by an authenticated admin in the dashboard, one per line, or can be inserted through the Supabase table.
- The server checks that the code exists, is unused, is not expired, and belongs to the selected reward.
- A Postgres function locks the code row and marks it used inside the same transaction as claim creation. Concurrent attempts cannot successfully redeem the same code twice.
- The claim is stored in Supabase and appears in the admin dashboard.
- Admins can update claim status to pending, approved, rejected, or delivered.
- Admin can import up to 1,000 codes per request.
- Claim IDs can be checked with the public tracker.
- A successful claim receives a server-generated delivery deadline exactly three days after validation. The confirmation page displays a live countdown.

## Security notes

- Admin password is stored only in the Vercel `INVITE_REWARDS_ADMIN_PASSWORD` environment variable.
- Admin API requests require a signed, expiring HttpOnly cookie.
- The service-role key exists only in Vercel server environment variables.
- Row Level Security is enabled. There are no public read/write policies for claims, codes, or admin allowlist.
- Do not put the admin password or service-role key in client-side files or commit them to Git.
- For a public launch, add CAPTCHA and rate limiting to `/api/claims` and `/api/track`, and configure Supabase Auth password reset / SMTP.
- Only distribute rewards and codes you own or are authorized to provide. Do not request users' account passwords.

## Reward IDs

`nitro`, `netflix`, `minecraft`, `roblox`, `youtube`

The code's reward ID must match the reward selected by the visitor.
