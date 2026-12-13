# Craftoza

Craftoza is a React/Vite services website with a Node.js API and a local SQLite database. Use Node.js 22.13 or newer.

## Run locally

```sh
npm install
npm run dev
```

The frontend is served at `http://127.0.0.1:5173` and the API at `http://127.0.0.1:3001`. The dev command starts both processes; Vite proxies `/api` requests to the API.

## Build and run in production

```sh
npm run build
npm start
```

The Node server serves the built frontend and API on port `3001` by default. Set `PORT` to change the port and `HOST` to change the bind address. Set `CORS_ORIGIN` to the exact frontend origin when the frontend and API are deployed on different domains. For a separately hosted frontend, set `VITE_API_BASE_URL` to the API origin before building it.

## Search indexing and SEO

The production build generates crawlable HTML for the homepage and each service route, plus `robots.txt` and an XML sitemap that includes the Craftoza logo image. Canonical and structured-data URLs currently use `https://craftoza-web-dxim.vercel.app`; update the site URL in `index.html`, `src/App.jsx`, `scripts/generate-seo-pages.js`, `public/robots.txt`, and `public/sitemap.xml` if the production domain changes. After deployment, add the production property to Google Search Console, verify ownership, submit `/sitemap.xml`, and request indexing for the homepage and key service pages. Technical and on-page SEO improve crawlability and relevance, but search ranking and a top position cannot be guaranteed.

## API

- `GET /api/health` — API readiness
- `GET /api/services` — service catalog and packages
- `GET /api/services/:slug` — service details and pricing
- `POST /api/leads` — validate and save an inquiry and its project selections

Lead requests use JSON fields `name`, `whatsapp`, `service` (service slug), `budget`, `message`, and `selections`. The API validates selections against the chosen service. SQLite stores inquiries and their selections in `server/data/craftoza.sqlite`, which is ignored by Git. Service descriptions, selection options, and starting rates are seeded from `server/services.js` at startup.

## Craftoza assistant

The website assistant answers from the local service catalog and FAQ rules; it does not call an external AI service. It detects English, Hindi, and Hinglish, and an explicit language request stays in effect until the chat is closed or the user requests another language. It can explain services, listed starting prices, scope, payment terms, and indicative timelines; answer Craftoza/assistant questions; and suggest a service when the visitor shares their use case. It respects an explicitly rejected service rather than recommending it. When there is not enough context to recommend responsibly, it asks for the business type, needs, and budget. Final custom pricing and schedules are confirmed by the Craftoza team.

## Send leads to Google Sheets

1. Open the **Croftoza Leads** spreadsheet, choose **Extensions → Apps Script**, and paste the complete code from [`server/google-sheets-webhook.gs`](./server/google-sheets-webhook.gs) into `Code.gs`.
2. In Apps Script, run `authorizeSpreadsheetAccess` and `generateWebhookToken` once, approving the requested permissions. Copy the generated token from the execution log. Run `testCraftozaEmail` once if email notifications should continue, and approve Mail access.
3. Deploy as a **Web app**, execute as your Google account, and allow access to **Anyone**. The script checks a private token before writing. It writes to a tab named `Leads` when present, otherwise the active tab. It adds any missing recommended headers without removing existing columns, and reuses legacy `Timestamp` and `Message` headers.
4. Copy `.env.example` to `.env`, then set the deployed `/exec` URL and the generated token:

   ```text
   GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
   GOOGLE_SHEETS_WEBHOOK_TOKEN=the-token-from-the-execution-log
   ```

5. Restart `npm run dev`. In production, set the same two environment variables in the hosting provider's environment settings.

The recommended columns are `Submitted At`, `Lead ID`, `Name`, `WhatsApp`, `Service`, `Work Type`, `Website/Product Type`, `Technology/Platform`, `Requirements`, `Budget`, `Project Details`, `Authorization`, and `Status`. If Sheets is not configured or a sync fails, the API keeps the lead in SQLite and the form explicitly tells the visitor that it was not copied to the sheet. When the API starts with valid webhook settings, it automatically retries saved leads that have not yet synced; the Apps Script's Lead ID duplicate check prevents duplicate rows.

For Vercel production deployments, root-level functions in `api/` provide the service catalog, health check, and lead endpoints. `vercel.json` rewrites service-detail requests to their function. Add `GOOGLE_SHEETS_WEBHOOK_URL` and `GOOGLE_SHEETS_WEBHOOK_TOKEN` under the Vercel project's Environment Variables, then redeploy. Production leads are stored in the Google Sheet; the Vercel function filesystem is not used as persistent storage. Failed submissions return an error instead of being reported as saved.

Web development requests can specify frontend-only, backend/API and database integration for an existing frontend, or a full-stack build. Website types include e-commerce, education, business, portfolio, booking, healthcare, real estate, community, and more. Custom builds recommend a React + Node.js stack; platform-based builds are also selectable. Video editing, SaaS, graphic design, e-commerce, mobile apps, redesign, digital marketing, and defensive cybersecurity each have service-specific project and feature selections. Cybersecurity inquiries include an authorization confirmation and are scoped to systems the client owns or is permitted to manage.

Current indicative starting rates include web development from ₹7,999, video editing from ₹999/video, SaaS software from ₹29,999, graphic design from ₹499/design, and e-commerce from ₹14,999. Cybersecurity and digital marketing are quoted based on the agreed scope. Confirm the final scope and quote with the client before starting work.

Payment terms displayed on service and pricing pages: 50% advance before work starts, with the remaining 50% due on completion before final handover.
