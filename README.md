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
- `GET /api/portfolio` — public availability checks for portfolio sites
- `POST /api/leads` — validate and save an inquiry and its project selections

Lead requests use JSON fields `name`, `whatsapp`, `service` (service slug), `budget`, `message`, and `selections`. The API validates selections against the chosen service. SQLite stores inquiries and their selections in `server/data/craftoza.sqlite`, which is ignored by Git. Service descriptions, selection options, and starting rates are seeded from `server/services.js` at startup.

Portfolio entries and URLs are maintained in `server/portfolio.js`. The homepage polls `/api/portfolio` every two minutes and hides projects whose public URL does not return a successful HTML response. This checks website availability, not the hosting provider's billing or subscription state.

## Craftoza assistant

The website assistant answers from the local service catalog and FAQ rules; it does not call an external AI service. The homepage publishes a factual AI-chat FAQ and a direct `/#ai-assistant` link; external AI search visibility or ranking is not guaranteed. It detects English, Hindi, and Hinglish, and an explicit language request stays in effect until the chat is closed or the user requests another language. For website price/build requests, it asks for the project type, page count, platform/stack, and required features before giving a starting estimate. It uses catalog prices only: extra pages and integrations without listed rates are identified as custom-quote items, not assigned invented prices. E-commerce has itemized starting estimates: Shopify ₹35,000+, custom PHP ₹75,000+, other custom stacks ₹85,000+, and Node.js + React/Vite ₹1,00,000+. Business and basic education websites start from ₹7,999. SEO starts at ₹4,999 one-time or ₹9,999/month for ongoing support; scope and deliverables are agreed before work. These are estimates and exclude third-party fees unless the quote explicitly includes them. The assistant provides the published support email when asked and clarifies that the support number accepts WhatsApp messages only, not regular voice calls. Video editing uses the single source-of-truth starter rate in the service catalog; exact professional pricing is confirmed by the video-editing team. The assistant respects an explicitly rejected service rather than recommending it. When there is not enough context to recommend responsibly, it asks for the project type, needs, and budget. Final custom pricing and schedules are confirmed by the Craftoza team.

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

For Vercel production deployments, root-level functions in `api/` provide the service catalog, health check, and lead endpoints. `vercel.json` rewrites service-detail requests to their function and caches the generated homepage and service pages for 2 minutes in browsers and 1 day at the edge; Vercel invalidates the edge cache on deployment. Add `GOOGLE_SHEETS_WEBHOOK_URL` and `GOOGLE_SHEETS_WEBHOOK_TOKEN` under the Vercel project's Environment Variables, then redeploy. Production leads are stored in the Google Sheet; the Vercel function filesystem is not used as persistent storage. Failed submissions return an error instead of being reported as saved.

Craftoza offers Web Development, SEO, Cybersecurity, and Video Editing. Web development includes responsive business and education websites, LMS/student portals, Shopify/WooCommerce e-commerce stores, and redesigns. Cybersecurity inquiries include defensive reviews, vulnerability assessments, and authorization confirmation for systems the client owns or is permitted to manage. Video editing covers Reels, YouTube, ads, and brand stories.

Current indicative starting rates include business/basic education websites from ₹7,999, SEO foundation setup from ₹4,999, ongoing SEO from ₹9,999/month, Shopify e-commerce from ₹35,000, custom e-commerce from ₹75,000 (PHP), ₹85,000 (other stacks), or ₹1,00,000 (Node.js + React/Vite). Video editing's short-video starter rate is maintained in the service catalog; exact professional editing rates are confirmed by the video-editing team. LMS/education portal pricing depends on modules and stack. Cybersecurity is quoted based on the authorized scope. Third-party platform, payment gateway, hosting, domain, and messaging charges are separate unless included in writing. Confirm the final scope and quote with the client before starting work.

Payment terms displayed on service and pricing pages: 50% advance before work starts, with the remaining 50% due on completion before final handover.
