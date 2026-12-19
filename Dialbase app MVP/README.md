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

**More**: Analytics (pipeline and today's outcomes), Compliance (call hours, calling days, TPS/CTPS rule), Settings (account), and Help & support work now. Agents & automations, Phone system, Integrations, Team & users, Templates and Billing show as coming soon.

Without Supabase keys the app runs in **demo mode**: sample data, kept in that browser only.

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
- `records`: one business. Core fields, postcode (its `district` is worked out), `areas` it covers, status, TPS and consent flags.
- `record_networks`: which networks a record is in, and its services in each.
- `network_fields`: each network's record fields, with Ask on call and Required to verify flags.
- `record_answers`: a record's answers to those fields (JSON values).
- `records.is_draft` is worked out by the database from the core fields.
- `calls`: one row per call attempt. Saving a call updates its record (status, next call, call count) in the database.

Row level security is on for every table: you can only see and change data in organisations you're a member of. Only owners and admins can change calling rules.

## Not in this MVP (next steps)

- In-app calling, numbers and call routing (Twilio or similar). For now, Call opens your phone or softphone with `tel:`.
- Inviting teammates into an organisation (the database already supports members and roles; the invite screen isn't built).
- Email and SMS outreach, automations and bots.
- Sending records on to an admin panel (webhook or API).
- Time and profit forecasting.

Compliance note: the call-window and TPS/CTPS checks are there to help, not legal advice. Check what applies to your calls, and screen numbers against TPS/CTPS before you dial.
