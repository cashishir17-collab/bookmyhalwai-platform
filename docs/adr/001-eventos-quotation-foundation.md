# ADR 001: EventOS quotation foundation

## Status

Accepted for Release 1 foundation.

## Context

The legacy enquiry record stored only one amount, one message, and one validity date. It could not prove how a total was calculated, distinguish inclusive from exclusive tax, preserve earlier commercial versions, or render a consistent customer presentation.

The supplied CTO specification requires deterministic financial calculations, immutable sent versions, category-aware rate cards, tenant isolation, human approval, and a manual path that remains usable when AI is unavailable.

## Decision

1. Store all persisted money as integer paise.
2. Store quantities as integer milli-units so hours and quantities can use up to three decimals without floating-point persistence.
3. Use deterministic application code for line totals, discounts, tax, milestones, and grand totals.
4. Keep AI outside the financial calculation boundary.
5. Create a quotation master plus immutable version documents.
6. Generate customer presentations from the exact immutable version payload.
7. Use a 192-bit random share token, direct-document access only, expiry checks in Firestore rules, and `noindex`.
8. Keep catalogue records private to the owning vendor. Customer snapshots contain only the approved scope for that offer.
9. Treat a customer click as acceptance intent only; it does not confirm a booking or payment.

## Firestore objects

- `catalogueItems/{itemId}`
- `quotations/{quotationId}`
- `quotations/{quotationId}/versions/{versionId}`
- `publicQuotationSnapshots/{shareToken}`

## Consequences

- Existing vendor registration, verification, marketplace, and booking paths remain additive and backward compatible.
- Firestore rules must be deployed independently from Vercel.
- Revision authoring, PDF job storage, customer comments, AI narrative generation, and quotation comparison remain later release slices.
- Sent version documents cannot be edited; a revision must create a new version.

## Rollback

The new routes and collections are additive. Rolling back the web deployment leaves created business records intact. The legacy enquiry display fields remain populated for backward-compatible customer/admin screens.
