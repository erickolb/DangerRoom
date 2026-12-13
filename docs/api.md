# DangerRoom API and data model

All endpoints are local to DangerRoom. JSON mutations require `Content-Type: application/json`. Server binds to `127.0.0.1:4340` by default. Browser access is trusted, including Docker hosting. Mobile routes always require an enabled device (`X-Device-Id` plus `Authorization: Bearer SECRET`). Host and same-origin checks remain active.

## Hardlight clients and authentication

`/mobile/` maps to the same application and API, but every route under that prefix always requires a device credential. Invalid supplied device credentials fail closed on both route prefixes, including trusted-network browser access. Device secrets are not sent to Metron or artwork hosts. Both Android and iOS Hardlight clients make same-instance requests natively with credentials on every request, refuse redirects, and send image-host requests separately without credentials.

| Method and path | Behavior |
| --- | --- |
| `GET /api/device` | Authentication check. Mobile settings require `authorized:true`, meaning an enabled device. |
| `GET /api/slideshow` | `{items}` of all unique owned `(issue ID, edition key)` pairs with saved cover files, excluding black bags. No provider calls or selection limit. |
| `PATCH /api/issues/:id/black-bag` | `{edition_key,black_bagged:boolean}` toggles a saved cover's slideshow exclusion and returns the refreshed issue. Shared across copies/devices; does not change ownership, wants, reading, or rating. |

The `devices(id,label,token_hash,enabled)` table stores device authorization separately from inventory records. Device management is a server CLI operation; there is no public provisioning endpoint. See [device token management](mobile-device-token-management.md), [Android setup](hardlight-for-mobile.md#android), and [iOS setup](hardlight-for-mobile.md#ios).

| Method and path | Behavior |
| --- | --- |
| `GET /api/health` | Build label and whether Metron credentials are configured; no secret values. |
| `GET /api/search?q=Batman&number=1&year=2024&page=1` | Cached provider issue search. `year` means series start year. `upc` can be used without `q`. |
| `GET /api/metron/issues/:id` | Cached provider issue metadata and cover selections, enriched with current local ownership/want flags, copy IDs, shared read status and personal rating. Local status is never cached as provider metadata. |
| `POST /api/entries` | `{issue_id, edition_key, owned: boolean, read: boolean, rating?: number|null}`; at least one status flag true or a non-null rating. Fetch authoritative metadata, validate exact edition, persist cover, then atomically save the entry/status. Every `owned:true` request intentionally adds another distinct copy. |
| `GET /api/collection?view=owned&q=…` | Local copy list, owned by default. Optional `sort=recent` orders newest copy additions first; default/unknown sort uses alphabetical series order. In `view=read`, recent uses marked-read dates. Every copy is a separate item. `view=read` returns each read issue once. |
| `GET /api/issues/:id` | Local metadata, saved editions/covers, copies, and read record. No Metron call. |
| `PATCH /api/issues/:id/read` | `{read: boolean, edition_key}`. Mark read/unread independent of owned copies; a saved edition is required when setting true. |
| `PATCH /api/issues/:id/rating` | `{rating: number|null, edition_key}`. 0.5–5 in half-star steps; `null` clears. A non-null rating atomically marks the issue read. `edition_key` must reference a saved edition when rating. All copies and variants share the score. Clearing it preserves read status. |
| `GET /api/wants?q=…` | Lightweight wanted covers with local image filenames and official Metron links; no provider call. |
| `POST /api/wants` | `{issue_id, edition_key}`. Resolve authoritative cover metadata, save its image, and store only a lightweight want. Idempotent; owned covers silently return `{added:false,owned:true,wanted:false}`. |
| `DELETE /api/wants/:id/:edition_key` | Remove one exact wanted cover; idempotent, no effect on ownership/read/rating. |
| `DELETE /api/copies/:uuid` | Remove exactly one copy. Read status and other copies are preserved. The UI triggers this by untoggling the icon, without a separate delete button or confirmation. Local metadata/covers remain available for re-addition. |
| `GET /covers/:sha256.extension` | Locally stored cover. Only validated filenames and raster formats are served. |

See [Metron data mapping](metron-data-mapping.md) for imported fields, variant identity, and provenance rules.

## Companion image search (server 1.1.0)

`GET /mobile/api/search?cover_hash_near=<16 hex characters>&cover_hash_max_distance=14&page=1` uses the authenticated device API. Hash distance accepts integers 10–20, default 14. It forwards Metron’s production issue-list filters, preserving closest-first ordering and pagination in the usual search response. Browser `/api/search` requests containing a hash return 403. No photograph upload endpoint is provided, and scanned-hash results are not cached. Main covers are currently matched; variant selection remains available through normal result actions.

Android Hardlight 1.2.0-beta.1 checks authenticated `/mobile/api/health` before opening the application and requires server 1.1.0. Its minimum is raised only for breaking server dependencies, independently from normal server version changes. Stable Android/iOS 1.1.0 remain supported; iOS gets the native check at stable feature promotion.

## Deferred search enrichment (server 1.1.2)

Regular and image search return issue matches immediately, with series types from the list response, saved metadata, or unexpired series cache. Each row has `series_type_pending` when a separate optional lookup is still needed. No series-detail provider calls block the search response.

`GET /api/metron/series/:id/type` (also `/mobile/api/metron/series/:id/type` with device credentials) returns `{series_id, series_type, quota_exhausted}`. It shares the provider queue, coalesces concurrent lookups, validates the returned series ID, and caches successful responses for 24 hours. A resolved null type is distinct from a pending lookup. Rate-limit failures use the normal 429 response.

After cards paint, the UI requests distinct pending series sequentially. Each response updates badges and filter options without replacing cards or checkboxes. Unknown-type matches remain visible under explicit type filters and are labeled pending/unavailable. A successful lookup that exhausts quota stops subsequent lookups; any error also stops enrichment. Navigation, visibility loss, and companion pause stop future scheduling. One already-in-flight lookup may finish into cache, but its result is ignored after leaving. There is no timer or automatic resumption. A later search reuses cached types and can request remaining ones.

Hardlight beta 4 changes its default distance to 14 without adding a native server dependency; its native minimum remains 1.1.0. Update the server to 1.1.2 for deferred enrichment.

## Tables

- `issues`: Metron issue ID, essential metadata JSON, first save timestamp.
- `editions`: composite `(issue_id,key)` identity, exact edition metadata JSON, optional cover filename. Only saved selections are persisted here.
- `copies`: UUID per owned copy, issue and edition references, added timestamp. No quantity column or uniqueness constraint on issue/edition.
- `reads`: one row per read issue, selected edition and original marked-read timestamp. No owned copy required.
- `issue_ratings`: one row per issue, integer `half_stars` (1–10) and updated timestamp; exposed as `user_rating` (0.5–5 or null). Separate from the provider content-rating metadata. Schema version 2 adds this table without altering existing inventory.
- `wants`: composite `(issue_id,edition_key)` identity, explicitly allowlisted high-level metadata JSON, local cover filename, added timestamp. Independent of the inventory tables. Schema version 3 adds this table without altering existing records. Saving ownership atomically deletes the matching want; the add-want transaction rechecks ownership to prevent stale/racing submissions.
- `cache`: expiring provider search/detail payloads. Removed expired rows on cache writes.
- `provider_state`: durable next-request and provider cooldown timestamps.

SQLite foreign keys enforce valid edition references. Mutations use prepared statements. A save transaction creates issue/edition and owned/read records together only after its cover downloads. Concurrent requests may create multiple intended copies, sharing the saved image. Copy deletion never triggers image deletion in this MVP.

Status errors use `{error}`. HTTP 429 includes `Retry-After`. Provider credentials never reach browser responses, URLs, or logs. Images are fetched without authorization headers, only from approved Metron HTTPS media hosts; redirects are refused.

## Cover storage locations (α-006)

`cover_objects(filename PRIMARY KEY, bucket, object_key)` records verified S3 objects. An absent location row means the filename remains in local `DATA_DIR/covers`. Existing edition/Want List cover references and `/covers/` routes are stable across migration. Database schema version is 7. `black_bags(issue_id,edition_key)` references saved editions and records per-cover slideshow exclusions; existing covers start unbagged. Issue editions expose `black_bagged`. See [S3 configuration and migration](aws-s3-setup.md).

`GET /api/issues/:id/owned-series` returns `{ items }` from saved collection data only. It groups owned issues by matching series title across runs (case-insensitive, trimmed, Unicode-normalized), sorts by start year, volume, and numeric issue, and returns one row per issue with `copy_count`. It prefers owned variant artwork. Read-only and wanted-only entries are excluded.

`GET /api/issues/:id/series-ratings` returns `{ max_issue, points: [{ number, rating }] }` from saved metadata and personal ratings only, restricted to the exact Metron series ID. The range includes read-only issues and retained local issue records. Positive numeric issue labels are charted; nonnumeric specials are omitted. The UI shows the section only with two or more points. No provider calls occur.

## Reading journal (schema 5)

`reading_log(id TEXT PRIMARY KEY, issue_id, edition_key, read_date, created_at)` references a saved issue/edition; each reading has its own UUID, even on the same date. Dates are validated calendar strings `YYYY-MM-DD` and never timezone-shifted. Existing read flags create no inferred history. Issue responses expose `reading_log_count` across all covers.

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/api/reading-log?month=YYYY-MM` | Required calendar month; entries ordered date descending, then creation time/ID descending, with issue and selected-cover metadata. |
| GET | `/api/issues/:id/reading-log` | All dated entries for the issue across variants, newest first. |
| POST | `/api/issues/:id/reading-log` | `{ edition_key, log_date }`; adds a distinct entry and atomically marks read, without ownership. |
| DELETE | `/api/reading-log/:uuid` | Deletes only the entry; does not alter read status, ratings, or copies. |
| PATCH | `/api/issues/:id/read` | Existing `{ read, edition_key }`; optional `log_date` when true creates an entry in the same transaction. `remove_log_entries: true` when false deletes all entries across covers atomically with marking unread; omitted/false retains entries. |
| POST | `/api/entries` | Optional `log_date` is validated before provider/image requests and saved atomically with import and read status. |

The UI asks about journal removal before marking unread when entries exist. Rating alone does not create a log entry. The monthly view and saved-issue journal changes make no Metron calls. The issue log section appears after the chart and includes all editions.

Mark-as-read requests may additionally include `rating` (0.5–5 in half-star steps). When provided, the saved issue's read status, rating and optional `log_date` are committed together. Omitting `rating` preserves an existing score. Ratings cannot be submitted when marking unread. Unsaved-issue imports already support the same combined fields through `/api/entries`.

`series.series_type` is persisted as `{ id, name }` (null when unavailable) on issue metadata and lightweight Want List metadata as of α-056. The detail UI displays its name as Format. This is separate from the series run's `volume` and the issue/collected-book `number`. The offline `scripts/backfill-series-types.mjs` utility fills only missing values from retained detail-cache data, backs up SQLite before updates, and refuses incomplete or concurrently changed plans. No schema version bump is needed for this JSON metadata addition.

Search results now expose `series.series_type` for title badges. If the issue list omits it, DangerRoom first reuses stored issue/Want List types or retained issue-detail cache data for that series. Otherwise a single shared `/api/series/:id/` provider lookup per series is cached for 24 hours, using the existing request pacing and cooldown handling. No per-issue lookup is needed for badges. Types without a TPB/HC/OMNI/GN badge retain their existing title presentation.

`GET /api/series-types` supplies the series-type dropdown catalog from the provider's `series_type/` endpoint. Catalog pages are cached for 24 hours and honor existing pacing/cooldowns. Search URL `series_types=10,13` stores OR selections for client-side filtering of the current provider page, combined with `hide_owned=1`. An empty selection shows all types; `0` means an absent format. Provider totals and page links remain intact.


`POST /api/issues/:id/refresh` bypasses cached Metron issue metadata and downloads saved-cover artwork again, then atomically replaces local metadata and cover references. Preserves copy IDs/dates, read status, ratings, logs, and black bags. Unmatched variants or failed downloads leave saved comic data unchanged. Available through authenticated mobile routes too.


## Optional Metron account integration (server 1.3.0, schema 9)

These management endpoints are available only through the web API, not `/mobile/api/`. They expose no provider credentials. Existing shared comic mutation endpoints, including mobile mutations, atomically enqueue only the enabled future events. See [Metron account integration](metron-account-integration.md).

| Method and path | Behavior |
| --- | --- |
| `GET /api/metron/integration` | Local settings, configured status, delivery counts/latest 20 events, current manual job, and comparison report. No provider requests. |
| `PATCH /api/metron/integration` | Partial `{inventory?:boolean,reviews?:boolean,journal?:boolean}`. Defaults off. Disabling cancels queued/failed events for that feature; enabling never backfills. Requires credentials to enable. Settings changes are blocked while a manual job runs. |
| `POST /api/metron/integration/check` | `{confirmed:true}` acknowledges quota usage; returns 202 with a background job. Poll GET for progress. Compares all pages before publishing a report; an incomplete/failed check publishes no partial percentages. |
| `POST /api/metron/integration/synchronize` | `{report_id,selected:["to-metron:42","to-dangerroom:73"]}` or `{report_id,all:true}`. Returns 202 and adds only selected missing issue memberships from the current report. Requires Inventory enabled. Imports preserve local history and suppress outbound echo. |
| `POST /api/metron/integration/events/:id/retry` | Requeue a failed inventory/review event for the current credentials while that feature is enabled. Journal/uncertain events cannot be retried through this endpoint. |

A report includes `id`, `checked_at`, `local_count`, `metron_count`, `shared`, `local_percent`, `metron_percent`, and `missing` entries (`key`, `direction`, `issue_id`, `label`, plus `collection_id` for imports). Percentages use distinct issue IDs; empty denominators yield 100. Manual jobs/report snapshots are process-local and reset on restart. Jobs include `status`, `type`, `progress`, per-item `errors`, and an optional overall `error`.

`metron_integration_settings` stores the feature switches and a one-way credential fingerprint; it does not store raw credentials. `metron_events` stores kind, issue ID, event payload, fingerprint, timestamp, delivery status, and a sanitized error. Event insertion participates in the local mutation transaction. Pending inventory/review events survive restart; interrupted scrobbles become uncertain instead of being resent. A credential change resets the switches and cancels old pending deliveries.


Journal events are queued only for issues with an owned copy when the entry is saved. Delivery checks ownership again immediately before sending the scrobble and cancels queued events for unowned issues. The journal entry stays in DangerRoom.

### Metron request pacing (server 1.3.3)

All provider reads and writes use the same serialized queue and honor the full persisted `next_request` deadline. Burst and sustained remaining/reset response headers proactively increase spacing; explicit HTTP 429 responses increase the persisted minimum `request_interval`. `Retry-After` (seconds or HTTP date), exhausted burst/daily reset headers, and the next-request deadline all constrain the next attempt.

Manual integration jobs retain their page/item on HTTP 429 and automatically resume after the cooldown. Their status remains `running`, with `retry_at` and `rate_limit_retries` when applicable; GET integration state reports pacing waits in `job.progress`. Rate-limited background events return to `pending` for automatic delivery after cooldown. Other failures retain their existing handling, including no automatic replay for an uncertain reading scrobble. Provider waits are cancellable during server shutdown; manual snapshots remain process-local and a restart requires a fresh check.


### Review reconciliation (server 1.3.4)

`GET /api/metron/integration` also returns `review_report`; manual `job.scope` distinguishes `inventory` and `reviews`. One manual/provider job runs at a time. Review management remains web-only and requires `reviews:true`, independently of Inventory.

| Method and path | Behavior |
| --- | --- |
| `POST /api/metron/integration/reviews/check` | `{confirmed:true}` starts a 202 background comparison of all local/remote read OR rated issues. Shared quota pacing and automatic HTTP 429 retry apply to every provider read. |
| `POST /api/metron/integration/reviews/synchronize` | `{report_id,selected:["review:42"],directions:{"review:42":"to-metron"}}` starts a 202 job. Every selected entry requires an allowed direction (`to-metron` or `to-dangerroom`). No implicit conflict resolution. |

Review reports use the inventory report's counts/percentages and `missing` array, but each row has `key:"review:<id>"`, `issue_id`, `collection_id`, `label`, `local:{read,rating}`, `metron:{read,rating}`, `directions`, and an optional explanatory `note`. A match requires identical read state and equal ratings after the established local-to-Metron rounding. Rows are validated against current values before applying. Imports atomically update read/rating data without owned copies, journal entries, or outbound event echo; matching local half-stars are retained. Metron unread exports are unavailable because its API has no unread action. Read exports scrobble only if Metron is not already read, using the local marked-read timestamp.


### Rating export ownership (server 1.3.5)

Automatic review events are recorded only if the issue has at least one owned copy at the time of the local rating change. Delivery, manual retry, and each paced provider write verify current ownership; pending automatic exports for issues no longer owned become `cancelled` without creating/updating a Metron collection item. Manual review reports omit `to-metron` from unowned rows' `directions` and explain the ownership requirement in `note`. Rows with no directions remain informational and are not selectable. Existing remote records, local ratings, inbound imports, and journal synchronization are unchanged.


### Owned review comparison totals (server 1.3.6)

Review `local_count`, `local_shared`, and `local_percent` measure only owned read/rated DangerRoom issues. Unowned local-only reviews are omitted from `missing`. `metron_shared` counts Metron read/rated issues matching existing local reviews, including unowned ones; `metron_percent` uses that independent numerator. The legacy `shared` field remains an alias for `local_shared`. Remote-only reviews and conflicting remote reviews still support inbound synchronization. Run a new check after updating to replace any previous snapshot.
