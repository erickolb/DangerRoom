# Metron account integration

Open **Metron Control Panel** from the web application's footer. It uses the Metron account associated with the server's existing `METRON_API_TOKEN` (or legacy username/password configuration). Credentials stay on the server. The bottom **Metron Diagnostics** section retains provider quota snapshots, request history, refresh, and query-cache flushing.

## Optional future synchronization

All switches start off and persist in the instance's SQLite database. Each can be changed independently:

- **Inventory**: adding an owned comic sends an idempotent request to `POST /api/collection/add/`. Existing Metron entries are returned unchanged. Adding another DangerRoom copy does not increase an existing Metron item's quantity.
- **Reviews**: only a newly submitted rating for a comic currently in **My Collection** can export. Ratings on unowned comics stay local and do not create outbound events. An eligible rating ensures a Metron collection item exists, then uses its rating-only `PATCH` endpoint. Half stars round down, with a minimum of 1: 4.5 becomes 4 and 0.5 becomes 1. The DangerRoom rating stays unchanged. This does not send reading dates or change Metron read status.
- **Reading journal**: each new journal entry uses `POST /api/collection/scrobble/`, preserving the chosen calendar date as noon UTC because DangerRoom journal entries have no time of day. Re-read entries are separate scrobbles. Simply marking a comic read without a journal entry does not scrobble it. A scrobble does not send a rating.

Metron stores ratings and readings on collection items. Enabling Reviews for an owned comic or enabling Reading journal can therefore create a Metron collection item even with Inventory switched off. Reviews cannot export an unowned comic, even if it already has a Metron collection entry. Enabling any switch does **not** backfill existing data in either system. Events submitted through the existing Hardlight clients follow these server settings, but the settings and reconciliation controls are web-only; no client update is needed.

Removing a copy, clearing a rating, marking unread, or deleting a journal entry does not remove data from Metron. DangerRoom remains the local source of truth; these are optional outbound additions, not continuous bidirectional mirroring.

## Check and reconcile inventory

With Inventory enabled, the **Metron Inventory Integration** section appears between Account Integration and Diagnostics.

1. Choose **Check Synchronization** and confirm the API usage warning. The server reads every page of the Metron account's inventory; this can consume substantial quota. The check itself changes neither inventory and downloads no covers.
2. Wait for the background check to finish. You can leave the page and return while the same server process is running. Progress and the completed snapshot remain available until another check or a restart.
3. Review the two percentages: shared issue IDs divided by the Metron inventory's distinct issue count, and shared issue IDs divided by DangerRoom's distinct owned issue count. An empty inventory is 100% synchronized in its direction.
4. Check individual text entries under **Missing from Metron** or **Missing from DangerRoom**. **Check all** and **Check none** appear above and below the lists. No entries start selected.
5. Choose **Synchronize**. The cover-loading working animation and live status beside the button show the current issue, pacing/cooldown waits, and completion or failure. Reduced-motion preferences use static artwork. Selected missing issues are added in their indicated direction. Incoming issues create one standard-cover owned copy, using the saved or authoritative Metron metadata and available cover. They do not import quantities, variants, ratings, journal dates, purchase information, or grading. Existing local reading/rating data is preserved, and imports do not echo back as outbound events.

Percentages compare **issue membership**, not cover editions, formats, copy quantities, or reading/review metadata. A Metron item created by a review or scrobble counts as part of its inventory. No entries are deleted or overwritten to force agreement. The snapshot is not a live balance; check again after other applications or users change either inventory. Imports revalidate selected remote entries, and already-owned issues are not duplicated.

After synchronization, the report reflects successful changes against the checked snapshot; failed and unprocessed entries remain available. Failures are listed per issue. HTTP 429 rejections keep the current page or item queued: the job waits for the provider cooldown and automatically resumes at a slower pace. Burst and daily reset deadlines are both respected, even when a daily pause lasts many hours. Other provider request failures stop the batch; resolve the failure and select remaining entries again. A server restart clears the report and any running manual operation; run a fresh check to see what completed. Idempotent additions prevent duplicate Metron entries, and already-owned local issues are skipped.

## Check and reconcile reviews

With Reviews enabled, **Metron Review Integration** appears below inventory reconciliation (or directly after Account Integration if Inventory is off). It is independent of the Inventory switch.

Choose **Check Synchronization** and confirm the API usage warning. The check reads every page of Metron's collection and compares owned DangerRoom comics marked read **or** rated with Metron's read/rated comics. Unowned local-only readings/ratings are excluded from the differences and DangerRoom-to-Metron denominator; owned-but-unread/unrated comics are also excluded. Each direction uses its own match count: the local percentage measures owned local reviews, while Metron's percentage can also match an existing unowned local review. Remote-only reviews remain available for import. An empty set counts as 100%.

Text-only difference rows show both read statuses and ratings. A local half-star rating already mapping to Metron's value is a match, not a conflict: local 4.5 and remote 4 are equivalent, as are local 0.5 and remote 1. Use the checkboxes and Check all / Check none controls to select differences. Rows with a single supported direction display that direction. Exporting to Metron requires current My Collection ownership. Unowned local-only differences are omitted entirely and do not lower the DangerRoom percentage. Check all omits rows with no available direction. Inbound imports remain available for remote reviews of unowned comics. Conflicts offer a direction selector; every selected conflict must have a direction before **Synchronize** is enabled. Checking all does not silently choose conflict winners.

- **DangerRoom → Metron** requires the issue to be currently owned in My Collection and applies the local mapped rating (including clearing a rating when explicitly selected). A locally read issue not yet read on Metron receives one scrobble with the existing local marked-read timestamp. Already-read Metron issues are not scrobbled again. Metron's API does not expose marking unread, so that export direction is unavailable when it would require clearing Metron read status.
- **Metron → DangerRoom** applies the remote read status and rating. A new local issue is saved without ownership or journal entries. Existing owned copies and journal entries remain unchanged. A matching local half-star value is preserved even when importing a read-status difference. Explicitly selected conflicting imports may replace or clear a local rating or mark an issue unread while retaining its journal entries. Imports do not create outbound integration events.

Both directions use inventory synchronization's shared pacing, cooldown/requeue behavior, working animation, and live status near **Synchronize**. No historical journal entries are copied. If a checked local or remote review changes before synchronization, that row is skipped with an explanation; run a new check. Provider failures are listed per item; ambiguous failed scrobbles are not replayed automatically. Inventory reports are cleared after review synchronization because Metron can create collection items for reviews; run a fresh inventory check if needed. Reports reset on server restart.

## Delivery and failures

Local writes and their outbound event records commit together. A background worker sends events through the same rate-limited request queue as searches; provider writes appear in Diagnostics and consume quota. All API reads and writes share one serialized queue and wait for the full next-request delay. Burst and sustained remaining/reset headers proactively adjust the pace; HTTP 429 increases the persisted minimum spacing. Integration jobs wait while Metron's provider pause is active; interactive requests report the pause without consuming more quota. Normal local saves do not wait for outbound requests.

Expand **Recent synchronization events** to see pending, sent, failed, uncertain, or cancelled deliveries. Failed inventory/review events have an explicit Retry button while their integration is enabled. Explicit HTTP 429 rejections return to pending and retry automatically after cooldown. Other failed requests do not automatically retry. A reading scrobble interrupted by a network failure or restart may already have reached Metron: it is marked uncertain and is never replayed automatically or through Retry, avoiding duplicate read dates. Check the Metron account before manually recording such a reading there.

Removing the last owned copy before a queued rating exports cancels that export. Ownership is checked again after pacing waits, immediately before each provider write. Acquiring an already-rated comic does not retroactively enqueue its old rating; rate it again or use an explicit review check.

Disabling a switch cancels its queued/failed events; a request already in flight may finish. Re-enabling does not replay cancelled events. Changing server credentials and restarting resets all switches to off and cancels pending events for the previous credentials; old events are never sent to a different account. Even rotating a token for the same account requires re-enabling the desired switches.

## Updating and API reference

DangerRoom 1.3.0 adds SQLite schema 9 for integration settings and the durable event outbox. Back up and update through the [container update guide](updating.md); no special deployment step or additional environment variable is required. Hardlight versions stay independent and unchanged.

Provider behavior was verified against the [Metron API documentation](https://github.com/Metron-Project/metron/blob/master/api/README.md), [collection views](https://github.com/Metron-Project/metron/blob/master/api/v1_0/views/collection.py), [rate-limit guidance](https://github.com/Metron-Project/metron/blob/master/api/RATELIMIT.md), and [collection rating model](https://github.com/Metron-Project/metron/blob/master/user_collection/models.py). DangerRoom's API is documented in [API and data model](api.md).
