# BookMyHalwai

BookMyHalwai is an India-first wedding and event-services marketplace. Customers discover verified event professionals, submit structured enquiries, receive itemised quotations, and manage bookings. Vendors use a private workspace for onboarding, catalogue/rate cards, quotations, availability, leads, bookings, reviews, and support.

## Technology

- Next.js 16 App Router and React 19
- Firebase Authentication
- Firestore named database: `default`
- Firebase Storage
- Vercel production hosting
- Vercel AI Gateway / Gemini-backed vendor support with a deterministic fallback knowledge base

## Local setup

```bash
npm ci
npm run dev
```

Required public Firebase configuration:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

Do not connect local or preview builds to production Firebase unless the test is explicitly authorised and read-only.

## Validation

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

## EventOS quotation foundation

The first EventOS release adds:

- Vendor-owned service catalogue and rate cards
- Catering and photography pilot category support
- Integer-paise quotation calculations
- Inclusive, exclusive, and non-applicable tax modes
- Structured line items, discounts, optional add-ons, inclusions, exclusions, validity, and payment milestones
- Immutable quotation version snapshots with SHA-256 content hashes
- High-entropy, expiring, non-indexed customer quotation links
- Print-safe customer presentation generated from the same snapshot used for totals

Primary routes:

- `/vendor/catalogue`
- `/vendor/quotations`
- `/vendor/quotations/new`
- `/quotation/[token]`

Payment collection, booking confirmation, autonomous negotiation, and automated outbound messaging are not part of this release.

## Deployment

Pushing a validated commit to `main` triggers the production Vercel deployment. Firestore rules are a separate backend release:

```bash
firebase deploy --only firestore:rules --project bookmyhalwai-88aaf
```

Deploy the checked-in Firestore rules before enabling a new feature that writes to a new collection.
