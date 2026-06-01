# TicketValidate

AI-powered airline ticket validation tool that compares PNR/GDS data against confirmation email HTML to detect mismatches in passenger names, flights, ticket numbers, fares, and other fields.

## What it does

1. You paste raw **Amadeus PNR data** (or upload a `.txt` file) in the left panel.
2. You paste the **confirmation email HTML** (or upload a `.html` file) in the right panel.
3. Click **Run Validation** - the AI (GPT-4o) parses both, compares every field, and returns:
   - **Status**: PASS / WARNING / CRITICAL with a confidence score
   - **Issues list**: any critical mismatches or warnings
   - **Comparison table**: field-by-field breakdown (Booking Ref, each passenger name, each flight, ticket numbers, IATA, fares, etc.) with ✓/✗ match indicators
   - **Raw extracted data**: what the AI parsed from each source (collapsible)

The AI understands Amadeus GDS formats - `SURNAME/FIRSTNAME(ADT)`, flight lines like `DL3991 T 11JUN 4 SEASFO HK3`, FA ticket lines, SSR records, and more. It knows that name format reversal (`TEST/ABC` → `ABC TEST`) is not a mismatch, but different name text is.

## Prerequisites

- **Node.js** 18+ and **npm**
- A **GitHub personal access token** with access to GitHub Models (GPT-4o)

## Setup

1. Clone the repo and install dependencies:

   ```bash
   git clone <repo-url>
   cd genai
   npm install
   ```

2. Create a `.env` file in the project root:

   ```env
   NEXTAUTH_URL=http://localhost:3000
   NEXTAUTH_SECRET=<any-random-string>

   ADMIN_EMAIL=<your-login-email>
   ADMIN_PASSWORD=<your-login-password>
   ADMIN_NAME=<your-display-name>

   GITHUB_TOKEN=<your-github-personal-access-token>
   ```

   | Variable | What it is |
   |----------|------------|
   | `NEXTAUTH_URL` | The URL where the app runs. Keep `http://localhost:3000` for local dev. |
   | `NEXTAUTH_SECRET` | Any random string used to encrypt sessions. Generate one with `openssl rand -base64 32`. |
   | `ADMIN_EMAIL` | The email you'll use to log in. No database - this is checked in code. |
   | `ADMIN_PASSWORD` | The password you'll use to log in. |
   | `ADMIN_NAME` | Display name shown in the top nav after login. |
   | `GITHUB_TOKEN` | A GitHub PAT with access to GitHub Models. Used to call GPT-4o via `https://models.inference.ai.azure.com`. |

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Open **http://localhost:3000** in your browser and log in with the email/password you set in `.env`.

## How to use

1. **Load data** - either:
   - Paste raw PNR text in the left panel and email HTML in the right panel, or
   - Click **Load Sample** to auto-fill both panels with built-in test data (`samplepnr.txt` and `sampleemail.txt` in the project root).
   - Use the **upload file** links above each panel to load from `.txt` / `.html` files.

2. **Run Validation** - click the button and wait a few seconds for the AI to respond.

3. **Review results** - scroll down to see:
   - Overall status and confidence score
   - Critical issues and warnings (if any)
   - Field-by-field comparison table
   - Raw extracted data (click "show raw extracted data" to expand)

4. **Export** - use the "copy json" or "download json" links to save the full validation report.

### Testing mismatch detection

To verify the tool catches real problems, modify passenger names or other fields in the PNR before validating. For example:

| Change in PNR | Expected result |
|---------------|-----------------|
| `TEST/ABC` → `KY/ABC` | CRITICAL - surname mismatch (email still says `ABC TEST`) |
| Change a ticket number digit | CRITICAL - ticket number mismatch |
| Change booking ref | CRITICAL - booking reference mismatch |
| Change flight number | CRITICAL - flight mismatch |

Test files are available in the `testing/` folder for reference.

## PNR fields the AI understands

The system prompt teaches the AI to parse these Amadeus PNR elements:

| PNR Line | Meaning |
|----------|---------|
| Header (`RP/...`) | Office ID, booking reference (last token) |
| `1.SURNAME/FIRST(ADT)` | Passenger name + type (ADT/CHD/INF) |
| `(INFSRI/JAIM/06FEB26)` | Infant attached to preceding adult |
| `DL3991 T 11JUN 4 SEASFO` | Flight number, class, date, route (IATA codes) |
| `APA` / `AP` | Phone number |
| `APE` | Email address |
| `FA PAX 618-xxx/ETSQ/22MAY26/OFFICEID/IATA` | Ticket number, issuing airline, date, office, IATA |
| `SSR DOCS` | Passport / travel document info |
| `SSR CTCM` / `SSR CTCE` | Contact mobile / email |
| `SSR FQTV` | Frequent flyer number |
| `FP CASH` | Form of payment |
| `FE` | Fare endorsement / restrictions |
| `FV` | Validating carrier |

## Project structure

```
ai/
  github-ai.ts              # Core AI validation - builds prompt, calls GPT-4o, parses response
app/
  page.tsx                   # Main validation page
  layout.tsx                 # Root layout
  actions/
    validation.ts            # Server action: calls AI, assembles FinalReport
  login/
    page.tsx                 # Login page (email + password)
  api/auth/                  # NextAuth route handler
components/
  layout/
    app-shell.tsx            # Auth-gated layout shell
    top-nav.tsx              # Top navigation bar
  ui/                        # shadcn/ui components (button, card, input, etc.)
features/
  validation/
    validation-workspace.tsx # Input panels, controls, file upload
    validation-report.tsx    # Results: status, issues, comparison table, raw data
lib/
  auth.ts                    # NextAuth config (credentials provider, no DB)
  html-to-text.ts            # Strips email HTML → plain text (~40KB → ~2KB for token limits)
  utils.ts                   # Tailwind merge helper
types/
  index.ts                   # TypeScript interfaces (AIValidationResult, FinalReport, ComparisonRow)
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run tunnel` | Expose localhost via Cloudflare tunnel (requires `cloudflared` installed) |

## Tech stack

- **Next.js 16** - App Router, React Server Components, Turbopack
- **React 19**
- **GPT-4o** via GitHub Models API (`https://models.inference.ai.azure.com`)
- **NextAuth 5** - credentials-based login, JWT sessions, no database
- **Tailwind CSS 4**
- **TypeScript 5**

## Notes

- There is **no database**. Authentication is env-based (single admin user). Validation results are not persisted.
- The email HTML is preprocessed server-side to strip tags, styles, scripts, and reduce token count before sending to the AI.
- The AI response is limited to 4000 tokens. If the response is truncated, the tool will show a clear error instead of a broken result.
- The system prompt includes detailed Amadeus PNR field documentation so the AI can accurately parse GDS formats without additional training.
