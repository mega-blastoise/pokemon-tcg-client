---
title: Inventories & Receipts
description: The two human-review artifacts that gate every release.
order: 3
---

Release readiness needs **two independent human reviews per set**. A source count cannot answer either question, and neither can a model.

| Artifact | Question it answers | Path in the fork |
| --- | --- | --- |
| Inventory | "Which card identities belong in this *complete* set?" | `inventories/en/<setId>.json` |
| Printed-field receipt | "Is required printed information resolved, or genuinely absent?" | `provenance/en/<setId>.json` |

## Inventory

```json
{
  "schemaVersion": 1,
  "setId": "me1",
  "kind": "fixed",
  "cutoff": null,
  "expectedIds": ["me1-1", "me1-2", "…"],
  "sources": [{ "kind": "official", "url": "https://…/checklist" }],
  "review": { "approved": true, "reviewedBy": "maintainer", "reviewedAt": "2026-11-01T12:00:00-05:00" }
}
```

`validateInventory` raises an issue when:

- the review is unapproved, has no `reviewedBy`, or `reviewedAt` is not ISO with a timezone (`reviewIssues`);
- `setId` does not match, or `expectedIds` contains duplicates;
- any expected ID is missing, or any actual ID is unexpected. **Exact identity sets**, not counts;
- `kind: "rolling"` lacks a valid `YYYY-MM-DD` cutoff, or `kind: "fixed"` has one;
- there is no supporting source with a `url` or `id`.

Finish and stamp variants (`variants[]`) are metadata on a primary card and never count as identities.

## Printed-field receipt

```json
{
  "schemaVersion": 1,
  "setId": "me1",
  "review": { "approved": true, "reviewedBy": "…", "reviewedAt": "…" },
  "unresolvedRequiredFields": [],
  "inapplicableFields": [
    { "cardId": "me1-3", "field": "artist", "reason": "No artist credit printed on this card (checked scan)" }
  ],
  "sources": [{ "kind": "official", "id": "scan-batch-2026-10" }]
}
```

`validateProvenance` raises an issue when:

- the review is unapproved or incomplete;
- `unresolvedRequiredFields` is non-empty;
- an entry references an unknown card or a field not on `Card`;
- a card has `artist === null`, `rarity === null`, or (for Pokémon) `hp === null` **without** a matching `inapplicableFields` entry;
- there are no sources.

> [!WARNING]
> "Unreadable" is not "inapplicable". A field someone could not read stays unresolved until it is corrected. Never mass-toggle `approved` to clear a gate.

## `loadInventoryReview`

It reads committed files from `<sourceDir>/inventories/en` (or `--inventories-dir` for drafts) and `provenance/en`. For sets without committed files it falls back to the candidates, which carry issues. It then recomputes every issue and returns `{ inventories, provenance, issues, hash }`. The `hash` becomes `manifest.inventoryHash`, and each set's `completeness.inventoryHash` is attached only when its inventory passes.

Release inventories **must** live in the pinned fork. An external `--inventories-dir` is accepted for draft builds but adds a release issue.
