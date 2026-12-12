# Prism — Smart Product Comparison

React / Next.js storefront with 50 products, comparison, personalized recommendations, search history, filters, cart and demonstration checkout.

## Run locally

Node.js 24 is recommended. Run `npm ci --include=dev`, then `npm run dev`. Open http://localhost:3000. Test demo storage with `npm run test:storage`; build with `npm run build` and run with `npm start`.

## Hosting

Render: sync the existing Blueprint with render.yaml. It sets the existing findly-smart-product-recommender web service to Node, free plan, main branch, npm ci --include=dev && npm run build, and npm start. Preserve the existing service URL. Vercel: import the existing GitHub repository, main branch, Next.js preset and root directory blank. Use Node.js 24.x.

## Checkout and database

Without database credentials, demo orders use temporary SQLite storage on the server. It is not durable across restarts, redeploys or different serverless instances. No real money is collected or goods shipped. The browser retains its own demo order history. For durable shared orders across both hosting providers, create a Cloudflare D1 database and set these server-only environment variables on each host:

- CLOUDFLARE_ACCOUNT_ID
- CLOUDFLARE_D1_DATABASE_ID
- CLOUDFLARE_D1_API_TOKEN (account-scoped D1 Edit token)

The API creates tables for a fresh database. For an existing database, ensure both original migrations in drizzle/ have already been applied. For optional Razorpay **test-mode only**, additionally set RAZORPAY_KEY_ID (rzp_test_...) and RAZORPAY_KEY_SECRET. Gateway mode is disabled without persistent D1 credentials. Do not commit secrets or use NEXT_PUBLIC prefixes for them.

The original Vinext/Workers version remains recoverable from backup-prism-before-node-hosting.
