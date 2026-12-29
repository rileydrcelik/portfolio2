# Portfolio: project context

Orientation for subagents. Treat it as a map and verify against the code. Update
it when the architecture changes. The root `README.md` is out of date;
`terraform/README.md` is the reference for infrastructure.

## What it is

A personal portfolio site with an admin-managed feed (art, photo, music,
projects, bio, notes), a shop, and a live now-playing card.

- `frontend/`: Next.js 16 App Router, React 19, TypeScript, Tailwind 4. Vercel.
- `backend/`: FastAPI, SQLAlchemy 2, Postgres. ECS Fargate Spot behind a
  Cloudflare Tunnel at `https://api.rileydrcelik.com`; RDS shared with w_notes.
- `terraform/`: the backend's AWS and Cloudflare setup.

## Backend layout (`backend/app/`)

- `routes/`: `posts`, `albums`, `upload`, `notes_ingest`, `splash`, `presence`, `live`,
  `shop` (Stripe + Printify), `shop_meetup` (in-person sales and offers).
- `lib/`: integrations and pure logic. `feed_order`, `presence_state` and
  `live_relay` are kept free of FastAPI so they can be tested alone.
- `models/`, `schemas/`: SQLAlchemy models and Pydantic schemas.
- `lib/schema_upgrades.py`: additive, idempotent SQL run at every startup.
  Append only; never edit old statements. A laptop can't reach production RDS.

## Frontend layout (`frontend/src/`)

- `app/`: routes, including `[category]/[album]/[slug]`, `shop`, `admin`.
- `components/sections/Feed.tsx`: the packed, infinite-scrolling tile grid.
- `components/ui/ImageModal.tsx`: the post view. `PostModal.tsx` is the create
  form and the largest component; `EditPostModal.tsx` edits.
- `components/ecommerce/`, `components/admin/ShopAdmin.tsx`: the shop.
- `lib/api.ts`: the backend client; also picks the API host.
- `lib/categories.ts`: section slugs. The `shop` section is stored as category
  `apparel`; use `dbCategory()` rather than comparing slugs.

## Invariants

- **Auth.** Admin routes depend on `verify_firebase_token`, which fails closed
  when `FIREBASE_ALLOWED_EMAILS` is empty. Machine ingest (notes, presence, live)
  uses separate shared secrets. Stripe and Printify webhooks are signed.
- **Money.** Never trust a price from the browser. Checkout re-reads Printify
  variant prices. The Stripe webhook, not the success page, marks orders paid.
  Consider retried webhooks, concurrent buyers and stock.
- **Note HTML** is untrusted and sanitized on ingest, then rendered verbatim.
- **Aiko** is a mirror: a post leaving the qualifying set is deleted there.
- **Instagram** is one-way: no edit or delete. It publishes only after Aiko
  accepts the post, and `instagram_media_id` prevents double-posting.
- Aiko and Instagram pushes are background tasks that must never break a save.
- **Single process.** The live relay holds state in memory, so the backend must
  stay at one uvicorn worker and one replica.
- **Now playing.** The public read must not expose the app's track id.

## Checks

Backend, from `backend/` (unittest; pytest is not in requirements). Set a dummy
database URL so nothing can reach a real one:

    DATABASE_URL='postgresql://nobody:x@127.0.0.1:1/none' venv/Scripts/python.exe -m unittest discover -s tests -t .

One module: the same with `-m unittest tests.test_shop`.

Frontend, from `frontend/`: `npx tsc --noEmit -p .` and `npm run lint`. There is
no frontend test runner. Lint already reports errors on `main`, so compare
against the base rather than expecting a clean run.

GitHub Actions only deploys. No workflow runs these checks.

## Safety

- `backend/.env` holds real credentials (Stripe, Printify, AWS, Instagram, Aiko,
  Resend). Never print it. Never start the backend or run its scripts just to
  investigate: startup alters the configured database, and creating a post can
  publish publicly.
- A push to `main` deploys. Subagents never commit, push or deploy.
