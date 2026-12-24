# Dialbase — MVP

Records, a compliant call queue and a network overview, for service-area businesses.
React (Vite) on Vercel, with Supabase for sign-in and data.

## What's in it

**Organisations.** Everything belongs to an organisation, and you work in one at a time. The selector under the logo switches between them or creates a new one. On first sign-in you're asked to create your first organisation. Each organisation has its own networks, records, calls and calling rules.

**Networks.** A network is one service type you're building coverage for, like Plumbing. Each has its own services list (with suggested starters for common trades) and target postcode districts. A record can sit in several networks, with the services it offers in each, plus the districts it covers. A target district counts as covered once a business in that network that covers it has joined.

**Record fields, Draft and Verified.** Each network can have its own record fields (text, yes/no, number, date, choice or company list). Fields marked **Ask on call** appear on the call screen beside the dialler; fields marked **Required to verify** must be answered before a record can be Verified. Answers save as you type.
- A record is a **Draft** while any core field (contact name, phone number, email) is missing.
- A **Joined** record becomes **Verified** automatically once it isn't a Draft and every required field in its networks is answered, and goes back to Joined if one is cleared. Verified records are the ones ready to hand off.

The navigation has three sections, the same on desktop (sidebar) and mobile (bottom bar).

**Dashboard**: where the day's work happens. The arrows and dots next to the title switch between four views (the left/right arrow keys and swiping on a phone work too, and it remembers the last one you used):
- **Today:** the summary below.
- **Network:** overall completion across networks, gaps, and completion for each network.
- **Pipeline:** records by status, interested records, and callbacks booked.
- **Calls:** today's call numbers, outcomes and the most recent calls.

Today shows:
- Network completion, work queue count, calls today, joined.
- The work queue: due callbacks first, then new records. **Start queue** opens the call screen.
- Alerts (missed callbacks, records with no movement in 7 days, interested records to follow up) and today's call outcomes.

**The call screen** checks each call before the Call button unlocks:
- you're inside your call hours and calling days
- the number has been checked against TPS/CTPS (one tap: "Checked, not listed" or "It's listed", which marks it do-not-call)
- there's a phone number and the record isn't do-not-call.
Pick an outcome (keys 1–8 on desktop), add notes, then **Save & next call**. No answer and voicemail come back the next day. Call back asks for a time.

**Admin**: where the network is built.
- **Records:** add, edit, delete, search, filter by network, status or district, and import a CSV (columns are matched automatically and can be changed before importing; you can put the whole import into one network). Adding a record warns you if a business with the same name already exists. Each record has its details, networks and services, areas covered, call history and a call logger.
- **Networks & coverage:** create and edit networks, and see each one's completion with its target districts marked covered, in progress or gap.
- **Campaigns & sequences** and **Handoff:** placeholders for now.

**AI Add record** (Admin): type what kind of business and where, and Dialbase searches Google (Places API) for them, reads each business's website for an email and contact name, and uses AI to match them to your networks, services and areas covered. Tick the ones to add. Duplicates (same name or phone) are flagged. Records come in as New and not TPS-checked. It runs in `api/ai-search.js` on Vercel, so it needs the keys in step 2 below and doesn't run on `npm run dev` (use `vercel dev` locally).

**More**: Analytics (every postcode area by record status, with gaps; plus pipeline and today's outcomes), Compliance (call hours, calling days, TPS/CTPS rule), Settings (account), and Help & support work now. Agents & automations, Phone system, Integrations, Team & users, Templates and Billing show as coming soon.

**Notifications** (More): turn them on for each device (Mac Dock app, browser or phone). Callback reminders and a morning summary arrive even when Dialbase is closed. Run `supabase/migrations/20261224200000_notifications.sql` in the SQL Editor to switch it on. Every minute the database checks what's due and calls `api/push.js`, which delivers it. The words and rules are in `notify_collect()` in that file.

Without Supabase keys the app runs in **demo mode**: sample data, kept in that browser only.

**Added by.** Each record saves how it was added (Manually, AI Add record, CSV import or Via extension), shown in its details and filterable on the records list. Run `supabase/migrations/20261220000000_record_source.sql` in the SQL Editor to switch it on; until then records save as before without it. Then run `supabase/migrations/20261222000000_chrome_extension_source.sql` so records added with the Chrome extension show "Via extension"; until then they save as "Manually".

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

## Put it live on dialbase.com

### 1. Supabase (database and logins)

1. Create a project at supabase.com. Pick the **London (eu-west-2)** region.
2. **SQL Editor → New query**, paste all of `supabase/migrations/20261219000000_init.sql`, and **Run**. It creates the tables and the rules that let each user see only their own data. It's safe to run again.
3. **Authentication → URL Configuration:**
   - Site URL: `https://dialbase.com`
   - Redirect URLs: add `https://dialbase.com/**` and `http://localhost:5173/**`
4. **Project Settings → API:** copy the **Project URL** and the **anon public** key for step 2.
5. Optional, for launch: under **Authentication → Sign In / Providers**, turn off "Allow new users to sign up" once your account exists, so strangers can't create accounts.

### 2. Vercel (hosting)

1. Put this folder in a GitHub repo, then in Vercel: **Add New → Project → import the repo**. Vercel detects Vite. Leave the build settings as they are.
2. Before deploying, open **Environment Variables** and add:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon public key
   - For AI Add record: `GOOGLE_PLACES_API_KEY` = a Google Cloud API key with **Places API (New)** enabled (Google Cloud Console → APIs & Services → Enable "Places API (New)" → Credentials → Create API key; restrict it to that API). Google bills per search; there's a monthly free allowance.
   - Optional, for the AI matching: `ANTHROPIC_API_KEY` from console.anthropic.com. Without it, results still come in but go into the network you pick, with no services or contact names filled in.
3. **Deploy.** You'll get a `*.vercel.app` address to test on.

### 3. The domain

1. In the Vercel project: **Settings → Domains → Add** `dialbase.com`. Let it add `www.dialbase.com` as a redirect too.
2. At the registrar where dialbase.com is managed, add the records Vercel's domain card shows:
   - an **A** record for `@` (usually `76.76.21.21`, but copy the value on your card)
   - a **CNAME** for `www` pointing to the target on your card.
   Delete any old A or AAAA records on `@` first. Leave MX records alone so email keeps working.
3. Wait for the domain card to go green (minutes to a few hours). Vercel adds HTTPS automatically.

## Data model

- `organisations` and `org_members`: who belongs to which organisation (owner, admin or member). New organisations are created with `create_organisation()`, which makes you the owner.
- `settings`: each organisation's call hours, calling days and TPS rule.
- `networks`: name, services list and target districts, per organisation.
- `records`: one business. `source` is how it was added (manual, ai_add, csv_import). Core fields, postcode (its `district` is worked out), `areas` it covers, status, TPS and consent flags.
- `record_networks`: which networks a record is in, and its services in each.
- `network_fields`: each network's record fields, with Ask on call and Required to verify flags.
- `record_answers`: a record's answers to those fields (JSON values).
- `records.is_draft` is worked out by the database from the core fields.
- `feature_requests`: ideas for Dialbase (run `supabase/migrations/20261223000000_feature_requests.sql` to add it).
- `feature_feedback`: each person's ratings and notes on the features in `src/lib/features.js` (run `supabase/migrations/20261223010000_feature_feedback.sql` to add it).
- `calls`: one row per call attempt. Saving a call updates its record (status, next call, call count) in the database.

Row level security is on for every table: you can only see and change data in organisations you're a member of. Only owners and admins can change calling rules.

## Not in this MVP (next steps)

- In-app calling, numbers and call routing (Twilio or similar). For now, Call opens your phone or softphone with `tel:`.
- Inviting teammates into an organisation (the database already supports members and roles; the invite screen isn't built).
- Email and SMS outreach, automations and bots.
- Sending records on to an admin panel (webhook or API).
- Time and profit forecasting.

Compliance note: the call-window and TPS/CTPS checks are there to help, not legal advice. Check what applies to your calls, and screen numbers against TPS/CTPS before you dial.
