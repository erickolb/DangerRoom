# Changelog

## DangerRoom 1.3.9 - 2026-12-21

- Precompute subscribed series releases, gap data, and preferred covers daily at 3 AM Eastern time. Persist the last complete snapshot and populate the page without live Metron requests.
- Use Refresh subscription data at the bottom of the page to regenerate in the background. Previous results remain available while the job runs or if it fails.
- Server-only incremental update; the cache table is created automatically. Existing Android and iOS builds are compatible. Follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.8 · 2026-12-13

- Keep reading journal entries for unowned comics local. Verify ownership before adding a journal event to the sync queue and again immediately before the Metron request. This prevents Metron from creating collection items through journal sync for unowned comics. Fixes [#7](https://github.com/erickolb/DangerRoom/issues/7).
- Existing Metron entries require separate cleanup. This server update requires no migration or special deployment steps. [Container update guide](docs/updating.md)

## DangerRoom 1.3.7 · 2026-12-10

- After successfully adding a comic to the collection, prompt whether to keep or remove other wish-listed covers of the same issue. Identify the covers in the prompt; keeping or dismissing leaves them wanted. Adding the exact wanted cover still removes that cover automatically.
- Applies to the shared web and Hardlight interface, including adding another copy. Resolve the variant Want List TODO.
- Server/web-only incremental update; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special deployment steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.6 · 2026-12-05

- Exclude unowned local-only read/rated comics from review synchronization differences and the DangerRoom-to-Metron denominator. Its percentage now measures only owned read/rated comics eligible to export.
- Use separate directional match counts so matching unowned reviews already on Metron do not inflate the owned local percentage. Keep Metron-side comparison and inbound review synchronization available. Local ratings and reading history are unchanged.
- Server/web-only incremental fix; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. Run a fresh review check after updating. No migration or special deployment steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.5 · 2026-12-05

- Keep ratings for comics outside **My Collection** local. Automatic ratings enqueue only for owned issues. Pending exports are cancelled if the last owned copy is removed before delivery; retries and every paced write recheck current ownership.
- Require My Collection ownership for **DangerRoom → Metron** review reconciliation. Explain unavailable directions, disable rows with no supported direction, and omit those rows from Check all. Existing Metron entries are not deleted or modified by this policy change; inbound review imports and reading-journal synchronization remain available.
- Server-only incremental update; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special update steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.4 · 2026-12-05

- Add **Metron Review Integration** between inventory controls and diagnostics, visible only with Reviews enabled. Compare all comics marked read **or** rated in either system, including rated-but-unread comics. Already-equivalent whole-star mappings (4.5 → 4; 0.5 → 1) are synchronized.
- Show two synchronization percentages and text-only checkbox rows with each side's read status and personal rating. Check all / Check none appear above and below. Selected conflicts require an explicit direction before Synchronize is enabled; unsupported Metron unread changes are explained and unavailable.
- Reuse the shared provider queue, proactive quota pacing, automatic HTTP 429 retry, confirmation before checking, working animation, and live progress. Revalidate checked values before overwriting changes made since the snapshot.
- Review imports never add owned copies or journal entries, never echo into outbound integrations, and preserve matching local half-star ratings. Explicit imports can replace or clear a rating or change read status while retaining existing journal entries. Exporting a previously unread Metron issue requires one scrobble using the local marked-read timestamp; already-read Metron issues are not scrobbled again. Ratings use the rating-only endpoint.
- Server/web-only incremental update; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special update steps; follow the [container update guide](docs/updating.md). See [Metron integration](docs/metron-account-integration.md) for reconciliation behavior.

## DangerRoom 1.3.3 · 2026-12-05

- Pace all Metron reads and writes through the same queue, honoring the full persisted next-request delay and proactively spacing requests using burst and sustained remaining/reset headers. Persist a slower pace after HTTP 429.
- Requeue rate-limited inventory reads/writes and continue manual checks/synchronization automatically after Retry-After and quota reset deadlines. Daily quota pauses wait for their reset instead of failing the job. Explicitly rejected background inventory/review/journal events return to pending for automatic retry; ambiguous reading failures are still never replayed.

- Show the existing cover-loading working animation beside **Synchronize**, with immediate starting feedback and live per-issue progress. Keep completion/failure status and item errors near the button, including when all differences have been resolved. Use the static loading artwork for reduced-motion preferences.
- Server/web-only update; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special update steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.2 · 2026-12-05

- Keep inventory synchronization checkboxes beside their comic information in both directional lists. Long titles wrap beside the checkbox.
- Server/web-only cosmetic fix; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special update steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.1 · 2026-12-05

- Left-align the Metron integration labels and descriptions and keep their toggle switches beside the text at a consistent 48 × 28 pixels. Override the shared label column layout that stretched the switches vertically.
- Server/web-only cosmetic fix; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special update steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.3.0 · 2026-12-04

- Rename the footer link to **Metron Control Panel**. Add independent Inventory, Reviews, and Reading journal switches above the retained **Metron Diagnostics** section. All switches default off and only apply to future events handled by the server, including existing Hardlight clients' events.
- Add a confirmation before **Check Synchronization**, which pages through the configured Metron account's inventory. Show the percentage synchronized in each direction and text-only checkbox lists of missing issues, with Check all / Check none above and below. **Synchronize** adds only selected missing issues in the appropriate direction.
- Inventory comparison measures distinct issue membership, not covers or copy quantities. Incoming issues add one standard-cover copy without importing ratings or reading history. No automatic deletions, cleared ratings, backfills, or unselected imports.
- Send new ratings through Metron's rating-only endpoint, rounding down to whole stars with a minimum of 1 (4.5 → 4; 0.5 → 1), while retaining the original local rating. Reading journal entries use Metron's scrobble endpoint, independently of review synchronization. Metron can create collection entries for either feature, even when Inventory is off.
- Save outbound events atomically with local writes and deliver in the background through the existing provider request queue, cooldowns, and diagnostics. Preserve local data if Metron fails. No automatic retries after request failures; uncertain/interrupted readings are never replayed. Failed inventory and review events can be retried explicitly.
- Server/web-only feature update; Android Hardlight stays **1.3.2**, iOS stays **1.3.1**. SQLite schema **9** automatically adds settings and an event outbox; existing inventory/history is unchanged. Integrations are bound to the configured credentials; changing the token resets switches and cancels old pending events. No new environment variables are required. Back up and update using the [general container update guide](docs/updating.md). See the [integration guide](docs/metron-account-integration.md) for behavior and API limitations.

## DangerRoom 1.2.5 · 2026-12-04

- Remember My Collection's sort choice on each browser/device across navigation and restarts. Share the preference with Read and Rated Comics and Unread Comics. Explicit sort links take precedence; new browsers default to Alphabetical (Series).
- Server-only incremental update; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. Existing clients receive the shared UI update. No migration or special update steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.2.4 / Android Hardlight 1.3.2 / iOS Hardlight 1.3.1 · 2026-11-30

- Add **Share** beside past Reading Log months with entries. Export a branded, unpaginated Journal image, Mosaic (Single), or Mosaic (Paginated) with fixed 1,200 × 1,200 pixel pages. Preserve reading order, repeated readings, and cover proportions; mosaic covers have no captions.
- Show **Suggested Alt Text** with Copy. Paginated text includes Image X of Y and only the displayed image's readings. Journal and single mosaic text cover the whole month.
- Add native saving and system sharing on Android 1.3.2 (code 26) and iOS 1.3.1 (build 5). Share images, the monthly message, and alt text as accompanying text. Receiving apps control acceptance and alt fields; copy per-image text if needed. No social account integration.
- See the [sharing guide](docs/reading-journal-sharing.md) for saving and export limits. The new UI requires server 1.2.4; client startup minimum stays 1.2.0. Existing clients remain compatible. No migration or special update steps; follow the [container update guide](docs/updating.md).

## DangerRoom 1.2.3 · 2026-11-24

- Restore the slideshow’s playing or paused state alongside the selected cover. Playing slideshows resume timed rotation after restart; paused slideshows stay paused.
- Background/lifecycle suspension pauses active rendering without overwriting the saved playback choice. Explicit Play/Pause changes checkpoint immediately. Older snapshots without playback state retain paused recovery.
- Server-only incremental fix. Android remains 1.3.1 and iOS remains 1.3.0. No migration or special deployment steps; follow the [general container update guide](docs/updating.md).

## DangerRoom 1.2.2 · 2026-11-24

- Fix [issue #5](https://github.com/erickolb/DangerRoom/issues/5): replace unavailable-cover text with a larger, subdued comic-book icon on charcoal grey. Use the same placeholder throughout the shared UI, including compact subscription thumbnails.
- Show a subtle continuous three-bar loading GIF while subscription artwork is pending or an image is loading. Stop the animation when loading fails or is paused; respect reduced motion. Track each series through pagination before declaring its cover unavailable.
- Server-only incremental update; Android Hardlight remains 1.3.1 and iOS remains 1.3.0. No migrations or special update steps. Follow the [general container update guide](docs/updating.md).

## DangerRoom 1.2.1 / Android Hardlight 1.3.1 · 2026-11-24

- Fix issue #1: handle Android keyboard and navigation configuration changes in both native activities so Bluetooth HID scanner connections do not recreate the screen. Android code 25; iOS remains 1.3.0 build 4.
- Add bounded, versioned, instance/device-scoped companion recovery for destinations, submitted searches/filters, unsaved input, completed UPCs, cover selection, reading-dialog drafts, scroll positions, and the selected slideshow cover (paused on recovery). Re-fetch server data; never replay write requests or partial scanner frames.
- Preserve Android nonsecret connection-settings drafts and image-search distance. Interrupted captures return to a usable capture screen; photographs and device secrets are excluded from recovery.
- Full shared recovery requires server 1.2.1; Android 1.3.1 remains compatible with server 1.2.0. Existing iOS 1.3.0 receives the shared recovery automatically after the server update. No database migration or special deployment steps. Follow the [general container update guide](docs/updating.md).
- See [recovery behavior and acceptance checks](docs/state-recovery.md) for persistence limits and physical-device validation.

## Hardlight 1.3.0 · 2026-11-22

- Promote subscriptions to stable at Android/iOS feature parity: Android code 24, iOS build 4. DangerRoom server remains 1.2.0.
- Port the subscription capability and authenticated PUT transport to iOS, expose the eight-item menu and shared comic controls, and require server 1.2.0 on both clients. Preserve the branded loading screen, image cover search, credentials, and caches.
- Publish separate platform artifacts, release notes, checksums, updated installation links, and SideStore metadata. Android code 24 upgrades beta code 23 without reinstalling.
- Android beta testing was approved. Automated validation includes both platform builds and tests, authenticated companion browser checks, and signed artifact verification; physical-device iOS acceptance is not claimed.


## Android Hardlight 1.3.0-beta.1 · 2026-11-22

- Android beta, code 23. Add Subscriptions to the top-level menu and enable the approved four-view interface and synchronized series buttons.
- Add authenticated PUT support for subscription toggles. Advertise native subscription support explicitly so existing stable Android/iOS clients retain their existing menu and controls.
- Require DangerRoom server **1.2.0** because subscription endpoints are a breaking client dependency. Keep initial compatibility checks behind the branded loading screen. Update the server container before using this beta; follow [the general update guide](docs/updating.md).
- Stable Android and iOS remain 1.2.0. iOS subscription parity follows successful Android beta testing and stable promotion. The subscription TODO remains unchecked until stable publication.

## DangerRoom 1.2.0 · 2026-11-22

- Add series subscriptions independent of collection and Want List status, with direct toggles and four views: Releasing This Week, Upcoming Releases, Missing Issues, and Subscription List. Use local Sunday–Saturday weeks and store release dates; undated issues are excluded from date views.
- Prefer the earliest-added wanted variant on release cards. Series thumbnails use the next dated release or most recent release, preferring wanted or collected variants. Load pages progressively and retain results if the provider pauses requests.
- Resolve issue #2 by showing slideshow-hide controls only on owned covers. Show future cover dates beneath Want List cover names, fit action buttons to card width, and collapse neutral search copy for active queries.
- Add the subscriptions table without altering collection, reading, or Want List records. Back up the database before updating; use [the general update guide](docs/updating.md).
- Web UX is approved. Use four equal-width compact icon-and-text buttons in a single row: List, Missing, This Week, Upcoming. Enable native subscription controls only for clients advertising compatible subscription support.


## Hardlight 1.2.0 · 2026-11-22

- Release Android code 22 and iOS build 3 at feature parity, with server unchanged at 1.1.2.
- Port image cover search to iOS using Apple's document scanner for capture, corner adjustment, perspective correction, and rotation. Save computes the hash locally and opens normal Metron results, without another review screen. Default distance 14; range 10–20. Camera permission text explains on-device photographs and hash-only transmission.
- Port the ImageHash-compatible luminance/Lanczos/DCT implementation and validate against Android/Python golden vectors. Add the iOS minimum-server gate (1.1.0) behind the loading screen, with Retry and settings on incompatibility or connection failure.
- Shared server 1.1.2 supplies the read-status modal and progressive enrichment with quota-stop behavior to both clients. Retain the native bridge after presenting/dismissing capture so menu, search, and cache controls remain usable.
- Publish the cover image search walkthrough and gallery with both platform releases. Validation covers Android build/lint/tests, signed artifacts, seven iOS simulator tests, and 105 server tests. Physical-device camera/sideload acceptance was not performed.

## Android Hardlight 1.2.0-beta.5 · 2026-11-19

- Android-only update, version code 21. Keep server-version and device-authorization checks behind the branded loading screen instead of showing a separate Connecting / Checking server compatibility screen.
- Show the existing blocking update-required message only after an incompatible server is detected. Preserve actionable connection errors, Retry, and instance settings. Restore normal app bars when opening the app, setup, or an error screen. Back during loading exits rather than scheduling another check.
- DangerRoom server remains 1.1.2 and the native minimum remains 1.1.0. No server container update is needed for this beta. Stable Android/iOS remain at 1.1.0; three feature TODOs remain unchecked.

## 1.1.2 · 2026-11-18

- Return regular and image-search matches immediately using types already supplied, saved, or cached. Missing series types are fetched sequentially only after results display.
- Update format badges and type filter options in place; preserve filter edits and match order. Mark pending/unavailable types and retain those matches under explicit type filters.
- Stop optional enrichment at the quota limit, after lookup errors, on navigation, or when the companion pauses. No automatic retry or background resumption. Successful lookups are cached for 24 hours so later searches can fill remaining gaps.
- Android Hardlight 1.2.0-beta.4 (code 20) defaults hash distance to 14, retaining range 10–20. Native minimum remains server 1.1.0; server 1.1.2 provides deferred enrichment. Stable Android and iOS remain at 1.1.0; three feature TODOs stay unchecked.
- Rebuild the server container using [the update guide](docs/updating.md).

## Android Hardlight 1.2.0-beta.3 · 2026-11-18

- Android-only beta update, version code 19. The scanner’s **Next** confirmation now computes the cover hash and opens Metron search results directly.
- Remove the redundant Review cover screen and separate DangerRoom bounding-box/rotation editor. Cropping, corner adjustment, rotation, and confirmation remain in Android’s scanner. Cancel/discard returns to setup without searching; processing errors allow recapture.
- DangerRoom server stays at 1.1.1; minimum supported server remains 1.1.0. No server container update is required for beta 3. Stable Android and iOS stay at 1.1.0, and the three feature TODOs remain unchecked.

## 1.1.1 · 2026-11-18

- Give Image Cover Search its own Muhammad Adam / Noun Project menu icon. Clear only the original PNG’s bottom credit margin; retain attribution in Credits and documentation.
- Android Hardlight 1.2.0-beta.2 (code 18) matches image-search setup, review, and bounding-box/rotation screens to the rest of the app: DangerRoom header, serif titles, wine panels, coral primary buttons, quiet secondary actions, and warm text colors.
- Minimum server stays 1.1.0 because this is a presentation update. Rebuild server 1.1.1 for the menu icon. Stable Android and iOS remain at 1.1.0, and all three feature TODOs stay unchecked.
- See [container update instructions](docs/updating.md).

## 1.1.0 · 2026-11-18

- Add companion-only image cover search through the standard Metron issue list, using hash distance 10–20 (default 16) and existing result cards, filters, pagination, and actions.
- Unify the read-status dialog for lit and unlit buttons, with independent optional journal recording, automatic recording on date selection, and preservation of readings by default when marking unread.
- Android Hardlight 1.2.0-beta.1 (code 17) adds CPHTest-style document capture and editing, local perceptual hashing, and a blocking minimum-server check requiring DangerRoom 1.1.0. Images are never uploaded.
- Android beta only: stable Android and iOS remain at 1.1.0. The three feature TODOs remain open until stable promotion.
- Rebuild the server container using [the update guide](docs/updating.md) before installing the Android beta.

## 1.0.7 · 2026-11-10

- Add **Flush query cache** to Metron diagnostics while preserving saved comics, covers, diagnostic counters, and rate-limit pauses.
- Server-only update; Android and iOS Hardlight remain at 1.1.0.

## 1.0.6 · 2026-11-10

- Add Refresh Data from Metron with a reload icon beside full-series search on comic details. Fetch fresh metadata and replacement artwork while preserving personal collection data.
- Shared server update for web, Android, and iOS; Hardlight stays at 1.1.0.

## 1.0.5 · 2026-11-10

- Add Sort By to My Collection on web, Android, and iOS: Alphabetical (Series) by default, or Recently Added, newest first.
- Server-only update; Hardlight stays at 1.1.0.

## 1.0.4 · 2026-11-07

- Center rating stars within collection tiles, removing the fixed horizontal inset that shifted stars toward the right on narrow tiles.
- Server-only update for browsers and existing Android/iOS Hardlight clients.

## 1.0.3 · 2026-11-06

- Show a matching GN badge with Graphic Novel alt text for Graphic Novel series, replacing the trailing GN display suffix.
- Server-only update for browsers and existing Android/iOS clients; retain issue numbers and stored metadata.

## 1.0.2 · 2026-11-06

- Add Reload to the left of Instance and device settings in the Hardlight main menu.
- Reload the server app in one tap on existing Android and iOS clients; no client version change or reinstall.


## 1.0.1 · 2026-11-06

- Keep slideshow controls hidden across rotations; tap to reveal. Inactivity timeout defaults to 10 seconds, configurable with a 3-second minimum.
- Add independent title-only rotation display: 0 disables, less than the rotation period fades out, equal durations keep titles visible.
- Server-only update for browser and existing Android/iOS clients; no client release or reinstall.


## Licensing and attribution · 2026-11-05

- License original DangerRoom and Hardlight code under AGPL-3.0-only.
- Add shared browser/Android/iOS source access and Metron CC BY-SA 4.0 notices.
- Document metadata adaptations, ShareAlike, separate artwork rights, and deployment obligations.

## 1.0.0 · 2026-11-05

- Graduate DangerRoom to stable 1.0.0 with existing browser, Android, and iOS compatibility.
- Collapse beta history separately from alpha history in the app changelog.

<details>
<summary>Beta releases (β)</summary>

## β-030 · 2026-11-05

- Add shared UPC lookup mode, scanner capture, exact-cover matching, and Hardlight 1.1.0 menu support.

## β-028 · 2026-11-02

- Add local slideshow cover caching with Hardlight 1.0.2.

## β-029 · 2026-11-03

Add Hardlight for iOS with shared client screens, Keychain credentials, slideshow cache and SideStore distribution. Label past and future releases by platform.

## β-027 / Hardlight 1.0.1 · 2026-11-01

- Count image failures per cover; retain each cover until its third strike. A successful load of a cover with strikes resets all remaining strikes. Successful covers with no strikes do not reset broken covers.
- Wait 3 seconds before the next attempt after a failure; time out image loading and decoding after 20 seconds. Preserve the outgoing image during failures.
- Show a spinner when no covers remain and reinitialize the full eligible collection with fresh strikes every 10 minutes. Inventory errors and empty collections use the same wait. Exit cancels pending timers and loads.
- Release signed Hardlight 1.0.1 with Android versionCode 14 and the existing application ID and signing certificate. Update the server to β-027 to receive the slideshow behavior; existing APKs also receive the server fix after reopening the slideshow.


## β-025 / Hardlight 1.0.0 · 2026-11-01

- Release Hardlight 1.0.0, Android versionCode 13, retaining the application ID and signing certificate for in-place updates.
- Remove experimental camera cover search, OCR, barcodes, perspective correction, hashing, scan settings, camera file provider, recognition dependencies, and related tests/assets.
- Remove DangerRoom scan lookup/retention APIs, diagnostic export utilities, and scan-only metrics. Schema 7 deletes retained diagnostic scan images/hashes and cover-hash search caches while preserving inventory, wants, ratings, logs, and provider covers.
- Keep five menu sections: Want List, My Collection, Search Metron, Cover Slideshow, and Reading Log. Update the server before Android so the served menu matches the app.


## β-024 / Hardlight 0.1.4 · 2026-11-01

- Retain the last ten submitted scan images and client pHashes in SQLite, atomically pruning older pairs. Upload exact lossless PNGs before Metron search in both camera modes, with idempotent retries and visible scan IDs.
- Require authentication for all scan-image retrieval; add list/export CLI and diagnostic comparison guide, including the Absolute Martian Manhunter #6 Amy Reeder variant case.
- Android versionCode 12; requires server β-024. Update upload limits on reverse proxies if necessary. Only hashes and search terms go to Metron; captured PNGs remain on your DangerRoom instance.


## β-023 / Hardlight 0.1.3 · 2026-11-01

- Replace the two-corner crop with Lumiere’s ML Kit document scanner: four-corner placement, magnified adjustment, perspective correction, and a corrected cover preview before hashing.
- Use scanner base mode without document-cleanup filters. Keep OCR/barcodes dormant unless enabled in Scan settings.
- Android versionCode 11; server β-022 remains compatible. Google Play services downloads scanner components on first use.


## β-022 / Hardlight 0.1.2 · 2026-10-31

- Default Scan Cover to cropped, on-device pHash and Metron exact cover-hash lookup. No automatic text/barcode fallback.
- Preserve OCR/barcode lookup behind an unchecked Scan settings modal checkbox.
- Android versionCode 10; requires server β-022. Exact main-cover matching is experimental.

## Hardlight 0.1.1 · 2026-10-31

- Apply the approved loading-screen style to the Android launcher icon: red background, thin near-black circle outline, and dark-red lower-right shadow. Include an adaptive foreground/background and five legacy icon densities.
- Android versionCode 9; no server update required.

## Hardlight 0.1.0 · 2026-10-31

- Publish the first non-prerelease Hardlight Android build, versionCode 8, signed using the repository’s GitHub Actions secrets. Display name remains Danger Room and app ID remains `net.chateaulore.hardlight`.
- Retain the existing feature set and update path from Hardlight β-021. The DangerRoom server remains β-021.
- Obtainium can track the normal release without enabling prereleases.

## β-021 · 2026-10-31

- Adopt `net.chateaulore.hardlight` as the Android application ID, with display name **Danger Room** and nickname **Hardlight**. Keep the DangerRoom server name and existing client/server bridge compatible.
- Increment Android versionCode to 7. This installs alongside the previous app ID and needs its own instance/device configuration.
- Show the actual installed Android version in connection-screen credits. Publish signed APKs with checksums and certificate metadata through GitHub Actions using repository signing secrets.
- Add Install with Obtainium to the download website, with beta-update instructions.

## β-020 · 2026-10-29

- Add shared Add/Want/Read buttons to each scan-result cover, preserving exact variants and local ownership, Want List, and reading state. Share state across variants and align action rows. No Black Bag control here.
- Enrich scan results using local state only, without additional Metron calls. No APK update required.

## β-019 · 2026-10-29

- Fix the tablet-photo supplement failure: combine the detected main UPC with a unique five-digit OCR line positioned beside either end of that barcode when bars-only decoding fails. Preserve leading zeros; reject distant, overlapping, nonnumeric, and ambiguous candidates. Use the already-completed OCR pass without additional network calls.
- Regression-tested on the connected Fire tablet using the supplied failing photo and a cropped barcode fixture.
- Publish signed Android versionCode 6; install the new APK for this native capture fix.

## β-018 · 2026-10-29

- Android barcode capture now uses ZXing to read the five-digit UPC/EAN supplement and joins it to the main barcode without dropping leading zeros. For example, 759606215584 plus 00111 becomes 75960621558400111. Support horizontal and vertical barcodes.
- Keep ML Kit for text and fallback main-barcode capture. Warn when review contains only a main barcode; never invent a supplement.
- Publish Android versionCode 5 with signed APK and checksum.

## β-017 · 2026-10-29

- Stop Scan Comic from enriching format metadata for every series on the search results page before resolving the five visible issue candidates. Fresh scans now use at most six API requests per cover-results page, or seven when an empty barcode search falls back to title. Cached responses reduce these counts.
- No APK update is required.

## β-016 · 2026-10-29

- Use the collection-style flexible tile layout for Android Want List cards so buttons align across each row, preserving centered actions.
- No APK update is required.

## β-015 · 2026-10-29

- Apply the approved black-bag icon: 15% narrower artwork, no arc, and a vertically centered slashed eye. Button dimensions and dark active styling stay the same.
- No APK update is required.

## β-014 · 2026-10-29

- Reduce black-bag artwork from 30px to 22px and replace its black fill and slash gap with transparency. Preserve the dark active button background.
- No APK update is required.

## β-013 · 2026-10-29

- Add Metron diagnostics in the footer: persistent request and scan counters, last scan usage, last reported quotas, active pause, cache size, and recent request outcomes. No secrets or search terms are exposed.
- Diagnostics refresh reads local state without spending provider quota; counters start with this feature and persist across restarts.
- Explain scan request costs and cached/shared lookups. No APK update required.

## β-012 · 2026-10-29

- Add a spinning Metron logo beside search progress, respecting reduced-motion preferences.
- Rename the camera page Scan Comic.
- Explain short-term versus daily Metron limits and preserve retry times in Android errors.
- No APK update is required.

## β-011 · 2026-10-29

- Fix the flash of the upcoming cover before a cross-fade. Load and decode each next image in a hidden layer before fading, leaving the displayed image untouched until the transition.
- Clean up animation effects before reusing layers; handle rapid navigation, cuts, failed images, and exiting during a transition.
- No APK update is required.

## β-010 · 2026-10-29

- Replace the downscaled black-bag raster in controls with a clean SVG tuned for 30px display. Preserve the black body, white arc, and slashed eye; simplify and strengthen their geometry and tighten the glow.
- No APK update is required; the existing Android client loads the updated server asset.

## β-009 · 2026-10-29

- Render the original black bag and white details with a white outer glow instead of inverting it into a white bag.
- Add the black-bag toggle immediately to the right of duplicate copy on Android and browser comic details. Use the tooltip “Black Bag - Hide from Cover Slideshow display”.
- Keep browser collection tiles at three controls; Android collection tiles retain their black-bag toggle. No APK update is required.

## β-008 · 2026-10-29

- Use the approved generated black-bag icon instead of Ø, only in Android collection tiles. Use the original Slideshow icon by Sentya Irma, with embedded text cleared and attribution preserved.
- Launch Cover Slideshow directly into full-screen playback. Pause stays full screen; Exit returns to the menu. Loading, empty, and error states use the full-screen black backdrop.
- Move slideshow settings to the main menu beside Instance and device settings. Reorder the menu to Want List, My Collection, Search Metron, Scan Comic, Cover Slideshow, Reading Log.
- Center the two Android Want List tile controls.
- Add a thin near-black outline and a lower-right dark-red shadow to the startup badge, preserving the original mask artwork.
- Android 0.1.0-beta.8, version code 4, with the existing release signing identity.

## β-007 · 2026-10-28

- Replace the Android startup heading and tagline with just the mask, centered on a background matching its main red edge (#E7001F).
- Match the Android system launch screen and brief in-app startup screen. Restore the usual wine theme after loading.
- Android version 0.1.0-beta.7, version code 3; signed with the existing release identity.

## β-006 · 2026-10-28

- Remove Black bag from slideshow controls. The Android collection listing's Ø toggle remains the place to manage exclusions. No APK update is required.

## β-005 · 2026-10-28

- Show the Ø black-bag control on My Collection tiles only in the Android app. Browser tiles retain their original three controls. No APK update is required; Android β-004 uses the updated server screens.

## β-004 · 2026-10-28

- Remove the centered Android menu logo/title and put Your Comics Sidekick below the top DangerRoom header; rename the search menu item Search Metron.
- Use all owned covers except server-saved black bags. Remove maximum covers, random selection, remembered subsets, and the eligible-cover checklist. Retain shuffled playback order, timing, and cross-fades.
- Rename the slideshow exclusion action Black bag and add a fourth Ø toggle on My Collection tiles. The exact cover's state is shared across copies and devices; other variants remain independent.
- Enter full screen for playback and reveal controls on tap. Left-align Android collection and Reading Log navigation.
- Add schema 6 for persistent cover exclusions; migrate prior device-local exclusions when that device next opens the slideshow.

## β-003 · 2026-10-28

- Restore the original trusted-browser access model by default in Docker deployments; browser sign-in is now opt-in.
- Keep server-issued device IDs and secrets mandatory for Android mobile routes, including revocation checks on each request.
- Correct setup instructions and verify browser access and approved, unapproved, and revoked devices together. Android β-002 remains compatible; no new APK is required.

## β-002 · 2026-10-28

- Add the Android companion with configurable instance, encrypted device credentials, branded startup, and six-section menu.
- Keep collection, Want List, Metron text search, ratings, and Reading Log behavior shared with the responsive web app.
- Add on-device barcode/text recognition and approximate candidate artwork ranking, with explicit issue/variant confirmation.
- Add the owned-cover slideshow with RoguesGallery-style selection, exclusions, playback and transition settings.
- Require browser sign-in or approved device credentials for Docker-hosted data APIs and saved covers. Add device issuance/revocation commands.

## β-001 · 2026-10-28

- Collapse alpha changelog entries under a closed Alpha releases header.
- Promote the app to beta and add Docker/Compose deployment with non-root execution and persistent data.
- Document deployment, data transfer, backups, updates, and rollback; add container CI verification.

</details>

<details>
<summary>Alpha releases (α)</summary>

## α-071 · 2026-10-27

- Remove remaining corner text from the Unread Comics icon.

## α-070 · 2026-10-27

- Add Unread Comics to collection filters with the cleaned, attributed Iconiqu icon.

## α-069 · 2026-10-27

- Restore the empty-state Search Metron button and preserve the collection search text.

## α-068 · 2026-10-27

- Remove redundant Search Metron buttons from the My Collection page body and empty state.

## α-067 · 2026-10-27

- Remove the redundant Search Metron link from the changelog body.

## α-066 · 2026-10-27

- Move This Month into the bottom of the reading log month picker.

## α-065 · 2026-10-27

- Replace the reading log month entry with a month-and-year picker widget.

## α-064 · 2026-10-27

- Clear Series Name selections absent from newly submitted search results; retain matching names, other filters, and pagination behavior.

## α-063 · 2026-10-27

- Arrange Series Type and Series Name filters side by side, stacking on narrow screens.

## α-062 · 2026-10-27

- Add exact Series Name multiselect filters using names on the current results page, combined with type and collection filters.

## α-061 · 2026-10-27

- Add an “or remove” link in empty filtered results to clear both filters while preserving the search.

## α-060 · 2026-10-27

- Add the matching OMNI badge for Omnibus titles throughout the app, with Omnibus alt text; omit issue numbers for Omnibus titles.

## α-059 · 2026-10-27

- Move the not-in-collection toggle beside Filters in the Metron results toolbar.

## α-058 · 2026-10-27

- Add a results Filters dropdown with series-type checkboxes, Apply, and Clear.
- Preserve multi-select filters across searches/pagination and combine them with hide-owned; cache the type catalog for 24 hours.

## α-057 · 2026-10-27

- Add TPB/HC title badges with transparent lettering and expanded alt text throughout the app.
- Use one shared title renderer and cached series-type enrichment for search results.

## α-056 · 2026-10-27

- Retain series_type ID/name on collection imports and lightweight wants; show Format on details.
- Add a backed-up offline backfill from retained issue-detail cache, preserving all other saved data.

## α-055 · 2026-10-27

- Add optional half-star ratings to Mark As Read with the shared hover preview.
- Save read status, rating, and optional journal entry in one transaction on OK.

## α-054 · 2026-10-27

- Swap the header top row to Search Metron / My Collection.

## α-053 · 2026-10-27

- Change Want List count wording from wanted covers to wanted issues.

## α-052 · 2026-10-27

- Replace the collapsed date picker with an always-visible reading calendar.
- Automatically enable journal recording when a date is selected, preserving the off default until a date or toggle is clicked.

## α-051 · 2026-10-27

- Arrange header navigation as My Collection / Search Metron above Want List / Reading Log in a 2×2 grid.

## α-050 · 2026-10-27

- Hide Reading Log Next month navigation when viewing the current month.

## α-049 · 2026-10-27

- Display journal dates as square calendar badges with highlighted month strips and entries grouped to the right.

## α-048 · 2026-10-27

- Add a dated, month-paginated Reading Log with thumbnails, issue links, repeated entries, and individual removal.
- Add Reading Log header navigation, Log a Reading on details, and issue-wide log entries beneath the chart.
- Prompt when marking read to optionally record a date; offer to remove or keep all issue entries when marking unread.
- Add the supplied manual-guide icon with embedded text removed and creator attribution retained.

## α-047 · 2026-10-26

- Label the graph Y-axis Rating with room beside its numeric ticks.

## α-046 · 2026-10-26

- Remove the final copy-row border to avoid duplicate dividers between detail sections.

## α-045 · 2026-10-26

- Remove graph lead-in before #1 and extra tail past the latest known issue.
- Use solid transitions between consecutive ratings and dotted lines only for missing ratings.

## α-044 · 2026-10-26

- Add a local-only series ratings graph when more than one issue is rated, above Owned Issues In Series.
- Use a 0–5 half-star scale, rating dots, solid rated bands, and dotted stepped lines across gaps.

## α-043 · 2026-10-26

- Omit release titles from the in-app changelog; retain version, date, and change bullets.

## α-042 · 2026-10-26

- Replace the plum/lavender palette with deep wine surfaces, scarlet accents, warm text, and rose borders.
- Preserve distinct action status colors and gold ratings.

## α-041 · 2026-10-26

- Link from the owned-series shelf to a Metron search for the series name.
- Add an accessible slashed-collection toggle that hides owned issues across any cover on each search page, retaining pagination and provider totals.

## α-040 · 2026-10-26

- Add collection, want, and read toggles to Owned Issues In Series tiles with immediate copy counts and synchronized current-issue controls.

## α-039 · 2026-10-26

- Assume dollars for display when a cover price has no supplied currency, using $.

## α-038 · 2026-10-26

- Capitalize Owned Copies and add Owned Issues In Series below it.
- List owned issues across same-title series runs in year/volume/numeric order, grouping copies per issue and linking to the owned cover.

## α-037 · 2026-10-26

- Match both comic detail instruction lines with small italic text in the existing hint color.

## α-036 · 2026-10-26

- Add Publisher and Volume as the first metadata fields.
- Show publisher, series name, and volume in the comic detail header.

## α-035 · 2026-10-26

- Make the note about ratings marking copies and variants read smaller, grey, and italic.

## α-034 · 2026-10-26

- Open detail cover images in an accessible, responsive lightbox using the saved original-resolution file.
- Support closing with Escape, a close button, or the backdrop.

## α-033 · 2026-10-26

- Use the supplied duplicate icon for adding another copy, with bottom text removed and creator credit retained.

## α-032 · 2026-10-26

- Replace Clear rating with a circled X beside the score, shown only for saved ratings.

## α-031 · 2026-10-26

- Remove Save rating; clicking detail or cover-picker stars immediately saves the score.
- Keep Clear rating, prevent overlapping requests, and restore the saved score on failure.

## α-030 · 2026-10-26

- Center clipped star glyphs so both halves align correctly in rating controls.
- Preview the full hovered or focused score in the detail rating editor.

## α-029 · 2026-10-26

- Remove the arrow from My Collection in the header.

## α-028 · 2026-10-26

- Add the existing boxes icon, inverted to white, to My Collection in the header.

## α-027 · 2026-10-26

- Remove redundant Want List body Search Metron buttons; keep the header link.

## α-026 · 2026-10-26

- Remove the introductory sentence beneath the Want List heading.

## α-025 · 2026-10-26

- Change the Want List page heading to The Shopping List For Your Next Pulls.

## α-024 · 2026-10-26

- Update the Want List empty state to Your Next Pulls and Which issue will you pull next?
- Hide the visible find label and clarify the Want List field placeholder.

## α-023 · 2026-10-26

- Update the Read and Rated Comics empty-state heading and add the requested comic-rating encouragement.

## α-022 · 2026-10-26

- Hide the visible collection find label and tighten spacing below the mode buttons, retaining an accessible field name.

## α-021 · 2026-10-26

- Hide standard cover captions and style variant names as smaller italic text on collection tiles.
- Align ratings and buttons at the bottom of each row, placing spare space above them.

## α-020 · 2026-10-26

- Remove redundant Read/Unread badges from collection tiles while retaining reading status icons.

## α-019 · 2026-10-26

- Sort collection views by series name, start year, and numeric issue number, grouping variants and duplicate copies.

## α-018 · 2026-10-26

- Add immediate half-star ratings to collection tiles with grey unrated stars, hover/focus preview, and brighter five-star glow.
- Match Search Metron styling to unselected collection tabs.

## α-017 · 2026-10-26

- Use only the Metron atom mark, black in collection buttons and white in the header.
- Align collection Search Metron with the two collection tabs and remove its arrow.

## α-016 · 2026-10-26

- Add the official black Metron logo to collection-page Search Metron buttons, using a light button background for contrast.

## α-015 · 2026-10-26

- Clear the embedded text strip below all five Noun Project icons without altering the artwork or canvas.
- Preserve creator attributions and document the image modifications.

## α-014 · 2026-10-26

- Rename the collection tabs to My Collection and Read and Rated Comics.
- Add the supplied boxes and star icons with creator credits in the app and README.

## α-013 · 2026-10-26

- Reserve Find for local collection/list lookups and Search for Metron in interface labels and guidance.

## α-012 · 2026-10-26

- Change the homepage heading to “Pull your next issue”.

## α-011 · 2026-10-26

- Preserve collection search text when following Search comics or Find a comic into Metron search.

## α-010 · 2026-10-26

- Use standalone DangerRoom branding in the app, page metadata, documentation, and release history.

## α-009 · 2026-10-26

- Make comic tile copy identifiers small, uppercase, and grey.

## α-008 · 2026-10-26

- Show saved owned variant artwork in search tiles, preferring the latest owned variant over the standard cover.
- Fall back to an owned standard image or provider artwork when no owned variant image remains.

## α-007 · 2026-10-26

- Aggregate search tile ownership and wants across all variants, alongside issue-level read status.
- Add consistent coral, green, and violet active glows from left to right.
- Keep search Want List controls available when another cover is owned.


## α-006 — 2026-10-25

- Add private S3 cover storage with per-image database locations and unchanged cover URLs.
- Add verified, resumable local-to-S3 migration and deployment configuration documentation.

## α-005 · 2026-10-25

- Replace collection, Want List, and read action text with icon-only toggles, using green, amber, and purple for active status.
- Save toggles immediately; untoggle ownership to remove one copy, then re-toggle to restore it without a delete button or dialog.
- Preserve distinct copy controls, add another copy with a plus-marked icon, and synchronize shared read state across visible copies.
- Keep tooltips, accessible names, pressed states, keyboard access, and local metadata reuse.


## α-004 · 2026-10-25

- Add an exact-cover Want List with lightweight local metadata and cover files, separate from inventory.
- Browse/search wanted covers, open their Metron pages, remove wants, or add the selected cover to the collection.
- Acquiring a cover cancels its want atomically; already-owned covers quietly disable the want-list action.
- Include the shopping-list icon and attribution to Atif Arshad / Noun Project (CC BY 3.0).


## α-003 · 2026-10-25

- Add personal five-star ratings with half-star increments on comic intake and details, displayed throughout the collection.
- Saving a rating marks the issue read and shares the score across all owned copies and variants.
- Clear a rating without clearing read status; preserve existing inventory through an automatic database migration.


## α-002 · 2026-10-25

- Change the default-page tagline to “Open up a whole new universe.”

## α-001 · 2026-10-25

- Prominent Metron search with issue, series year, UPC, and pagination.
- Explicit cover selection with exact variant metadata and local original-resolution cover files.
- Independent ownership and read status; one inventory entry per owned copy, including duplicates.
- Owned and Read collection views, local search, issue details, and Deep Search on Metron.
- Cached and paced provider requests with persistent rate-limit cooldowns.
- Dark visual defaults, supplied icons and attributions, footer Credits, and an in-app changelog driven by `public/releases.js`.

</details>
