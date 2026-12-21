// Newest first; source for the app version and visible changelog.
export const releases = [{
  version: '1.3.9', date: '2026-12-21', title: 'Faster subscription views',
  changes: ['Refresh subscription release and preferred cover data daily at 3 AM Eastern time. Serve the last complete snapshot immediately, with an optional background refresh from the Subscriptions page.', 'Server-only incremental update. Existing Hardlight clients receive the shared page update. The cache is created automatically.'],
}, {
  version: '1.3.8', date: '2026-12-13', title: 'Keep unowned reading journal entries local',
  changes: ['Sync reading journal entries to Metron only for comics in My Collection. Pending entries are skipped if the issue is unowned when delivery runs. Local reading history is preserved.'],
}, {
  version: '1.3.7', date: '2026-12-10', title: 'Choose whether to keep wanted variants',
  changes: ['After adding a comic, choose whether to keep or remove other covers of the same issue from the Want List. Dismissing the prompt keeps them. The newly owned cover retains its existing automatic Want List removal.', 'Shared web and Hardlight interface update. Android Hardlight remains 1.3.2; iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.3.6', date: '2026-12-05', title: 'Exclude unowned reviews from local synchronization totals',
  changes: ['Count only owned read/rated comics in the DangerRoom-to-Metron review comparison. Unowned local-only reviews no longer appear as differences or lower its percentage.', 'Keep Metron-side matches and inbound review differences accurate with separate directional match counts. Preserve local ratings and reading history.', 'Server/web-only incremental fix. Android Hardlight remains 1.3.2; iOS remains 1.3.1. Run a fresh review synchronization check after updating.'],
}, {
  version: '1.3.5', date: '2026-12-05', title: 'Keep unowned ratings local',
  changes: ['Require My Collection ownership for automatic and manual rating exports to Metron. Skip pending exports if the last owned copy was removed, and recheck ownership immediately before each paced write.', 'Explain unavailable exports in review differences and exclude them from Check all. Preserve local ratings, inbound review synchronization, existing Metron entries, and reading-journal behavior.', 'Server-only incremental update. Android Hardlight remains 1.3.2; iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.3.4', date: '2026-12-05', title: 'Metron review reconciliation',
  changes: ['Add Metron Review Integration when Reviews is enabled. Compare all read or rated comics, ignoring half-star ratings that already map to the same Metron whole star.', 'Show synchronization percentages and text-only selectable differences, with direction choices for conflicts. Reuse quota pacing, automatic 429 retry, and working/progress feedback.', 'Preserve ownership and reading journals during review imports. Keep matching local half-star ratings. Metron cannot be marked unread through its API; affected rows explain the available direction.', 'Server/web-only incremental update. Android Hardlight remains 1.3.2; iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.3.3', date: '2026-12-05', title: 'Metron pacing and synchronization progress',
  changes: ['Pace Metron reads and writes using the shared queue and reported burst/daily quotas. Requeue HTTP 429 rejections and automatically resume after cooldown at a slower pace, retaining the current page or item.', 'Show the existing cover-loading working animation and live progress beside Synchronize, including immediate starting feedback and completion or failure status. Respect reduced-motion preferences.', 'Server/web-only update. Android Hardlight remains 1.3.2; iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.3.2', date: '2026-12-05', title: 'Inventory synchronization checkbox layout',
  changes: ['Keep each inventory synchronization checkbox on the same line as its comic information in both directions, with long titles wrapping beside the checkbox.', 'Server/web-only cosmetic fix. Android Hardlight remains 1.3.2; iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.3.1', date: '2026-12-05', title: 'Metron control panel layout',
  changes: ['Left-align the Metron integration labels and descriptions, keeping compact toggle switches beside each setting.', 'Server/web-only cosmetic fix. Android Hardlight remains 1.3.2; iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.3.0', date: '2026-12-04', title: 'Optional Metron account integration',
  changes: ['Replace the footer diagnostics link with Metron Control Panel. Independently enable future inventory additions, ratings, and reading journal scrobbles; all integrations default off.', 'Check both inventories with confirmation, view synchronization percentages and text-only differences, and synchronize selected issues in either direction. Existing inventory is untouched unless explicitly selected.', 'Metron ratings round down to whole stars, with a minimum of 1; local half-star ratings remain unchanged. Background delivery preserves local saves and avoids automatic replay of uncertain readings.', 'Server/web feature update only. Android Hardlight remains 1.3.2; iOS remains 1.3.1. Settings and events are added automatically in SQLite schema 9. Use the general container update guide; no additional configuration is needed when a Metron token is already configured.'],
}, {
  version: '1.2.5', date: '2026-12-04', title: 'Remember collection sorting',
  changes: ['Remember the My Collection sort choice on each browser/device across navigation and restarts, including Read and Rated Comics and Unread Comics.', 'Server-only incremental update; Android Hardlight remains 1.3.2 and iOS remains 1.3.1. No migration or special update steps.'],
}, {
  version: '1.2.4', date: '2026-11-30', title: 'Share your monthly reading journal',
  changes: ['Share past reading months as an unpaginated journal, single cover mosaic, or fixed-size paginated mosaics. Preserve reading order and cover proportions.', 'Copy text-only journal alt text; paginated text identifies the image and includes only its readings.', 'Android Hardlight 1.3.2 (code 26) and iOS Hardlight 1.3.1 (build 5) add native saving/sharing with the monthly message and accompanying alt text. No migration; update the server for the new UI.'],
}, {
  version: '1.2.3', date: '2026-11-24', title: 'Restore slideshow playback',
  changes: ['Restore slideshow play/pause state alongside the selected cover after restart. Preserve the user’s playback choice when backgrounding temporarily suspends playback.', 'Server-only incremental fix; Android Hardlight remains 1.3.1 and iOS remains 1.3.0. Older recovery snapshots without playback state retain their paused behavior. No migration required.'],
}, {
  version: '1.2.2', date: '2026-11-24', title: 'Cover loading and unavailable artwork',
  changes: ['Replace unavailable-cover text with the approved subdued comic-book icon on charcoal grey.', 'Distinguish pending subscription artwork from confirmed missing covers; show a continuous, subtly swelling three-bar loader until images load, with static artwork for paused loads and reduced motion.', 'Server-only fix for issue #5. Android Hardlight remains 1.3.1; iOS remains 1.3.0. No migration required.'],
},{
  version: '1.2.1', date: '2026-11-24', title: 'Restore companion state',
  changes: ['Restore companion destinations, search and filter drafts, completed UPCs, selected covers, reading drafts, scroll positions, and paused slideshow position after reload or process recreation.', 'Keep recovery bounded, scoped to the instance/device, and separate from server data; never replay submitted changes. Android 1.3.1 also prevents Bluetooth scanner keyboard changes from restarting the app. iOS 1.3.0 receives shared recovery through this server update.'],
}, {
  version: '1.2.0', date: '2026-11-22', title: 'Series subscriptions',
  changes: ['Follow series independently of ownership and Want Lists. Browse this week, upcoming releases, missing issues, and your subscription list.', 'Prefer wanted variants on release cards; show the next or latest release in each subscribed series.', 'Hide slideshow exclusions on unowned covers, show future cover dates on the Want List, fit comic controls to narrow cards, and simplify active Metron search headings.', 'Web UX approved. Android Hardlight 1.3.0-beta.1 (code 23) adds subscription menu and comic controls and requires server 1.2.0. Stable Android and iOS remain at 1.2.0; older native clients keep their existing menu.'],
}, {
  version: '1.1.2', date: '2026-11-18', title: 'Display search matches before enrichment',
  changes: ['Return search matches immediately using supplied, locally known, or cached series types. Fetch missing types sequentially after results display, updating badges and filters in place.', 'Stop optional enrichment at the quota limit, on lookup failure, or when leaving the page. No automatic retry; later searches reuse completed lookups and can fill remaining gaps. Unknown-type matches stay visible and labeled.', 'Default image hash distance is now 14 (range 10–20). Android Hardlight 1.2.0-beta.4 uses code 20; stable Android and iOS stay at 1.1.0.'],
}, {
  version: '1.1.1', date: '2026-11-18', title: 'Image search presentation',
  changes: ['Use Muhammad Adam’s Image Search icon in the Android beta menu, with its embedded credit removed and attribution retained in Credits.', 'Android Hardlight 1.2.0-beta.2 matches capture, review, and editing screens to the app’s typography, colors, header, panels, and buttons.', 'Native minimum-server requirement remains 1.1.0; install server 1.1.1 for the new menu icon. Stable Android and iOS remain at 1.1.0.'],
}, {
  version: '1.1.0', date: '2026-11-18', title: 'Image cover search and reading controls',
  changes: ['Add companion-only image cover search using Metron perceptual hash matching.', 'Unify reading status controls with optional journal entries and preservation of existing readings.', 'Android Hardlight 1.2.0-beta.1 requires server 1.1.0; stable Android and iOS remain at 1.1.0.'],
}, {
  version: '1.0.7', date: '2026-11-10', title: 'Flush Metron query cache',
  changes: ['Add Flush query cache to Metron diagnostics, clearing cached provider responses while preserving saved comics, covers, diagnostics, and provider pauses.', 'Server-only update; Android and iOS Hardlight remain at 1.1.0.'],
}, {
  version: '1.0.6', date: '2026-11-10', title: 'Refresh comic data',
  changes: ['Add Refresh Data from Metron beside full-series search on comic details, with fresh metadata and replacement cover downloads.', 'Preserve copies, ratings, reading history, and slideshow exclusions. Server-only update for web, Android, and iOS; Hardlight stays at 1.1.0.'],
}, {
  version: '1.0.5', date: '2026-11-10', title: 'Collection sorting',
  changes: ['Add Sort By to My Collection: Alphabetical (Series) by default, or Recently Added with newest additions first.', 'Shared server update for web, Android, and iOS; Hardlight remains at 1.1.0.'],
}, {
  version: '1.0.4', date: '2026-11-07', title: 'Centered tile ratings',
  changes: ['Center rating stars within collection tiles, including narrow iPhone and Android layouts.', 'Server-only update; existing Hardlight clients receive the fix after reloading.'],
}, {
  version: '1.0.3', date: '2026-11-06', title: 'Graphic Novel badge',
  changes: ['Show a GN badge with Graphic Novel alt text for Graphic Novel series, replacing the trailing GN display suffix.', 'Server-only update for browsers and existing Android and iOS Hardlight clients.'],
}, {
  version: '1.0.2', date: '2026-11-06', title: 'One-tap reload',
  changes: ['Add Reload to the left of Instance and device settings in the Hardlight main menu to load updated server code in one tap.', 'Server-only update for existing Android and iOS clients; no client update or reinstall.'],
}, {
  version: '1.0.1', date: '2026-11-06', title: 'Slideshow visibility',
  changes: ['Keep controls hidden across cover rotations. Tap to reveal; configure inactivity timeout (default 10 seconds, minimum 3).', 'Configure independent title-only display from off through the full rotation period. Server update applies to existing Android and iOS clients; no mobile reinstall.'],
}, {
  version: '1.0.0', date: '2026-11-05', title: 'DangerRoom 1.0.0',
  changes: ['Graduate DangerRoom to stable version 1.0.0. Keep beta and alpha release history in separate collapsed sections.', 'Retain existing browser, Android, and iOS features and compatibility.'],
}, {
  version: 'β-030', date: '2026-11-05', title: 'UPC lookup mode',
  changes: ['Add same-page UPC-only Metron search, STX/Ctrl+B scanner capture, exact matching above 12 digits and prefix matching at 12 or fewer.', 'Close open dialogs on a new scan, preselect a unique exact UPC cover, and highlight exact covers with a golden glow.', 'Add UPC Mode immediately after Search Metron in both Hardlight menus. Hardlight 1.1.0 adds UPC lookup to both mobile clients.'],
}, {
  version: 'β-029', date: '2026-11-03', title: 'Hardlight for iOS',
  changes: ['Add the iOS companion with device-only Keychain credentials, the shared five-section client, and local slideshow caching. Publish platform-labeled Android and iOS releases with separate sideloading downloads.'],
}, {
  version: 'β-028', date: '2026-11-02', title: 'Hardlight 1.0.2: local slideshow cover cache',
  changes: ['Cache slideshow covers locally for six months (180 days). Default to a 300 MB limit, with an unlimited option and Flush cache button. When full, continue displaying uncached images from the network without evicting existing covers. Remove artwork outside the playlist at slideshow initialization. Requires the server update and Hardlight 1.0.2.'],
}, {
  version: 'β-027', date: '2026-11-01', title: 'Hardlight 1.0.1: three-strike slideshow recovery',
  changes: ['Keep failed covers in rotation until three strikes. A previously failed cover loading successfully clears all remaining cover strikes. Wait 3 seconds after a failure and time out stalled image loads after 20 seconds. When the playlist is empty, show a spinner and reinitialize every 10 minutes. Update the server for playback changes; Hardlight 1.0.1 retains credentials and settings.'],
}, {
  version: 'β-026', date: '2026-11-01', title: 'Recover slideshow after server restarts',
  changes: ['Retry unavailable cover images and inventory automatically every 15 seconds. Preserve the last visible cover and playback intent during outages, distinguish image failures from an empty collection, and recover without reopening the slideshow. Server update only; existing Hardlight APKs remain compatible.'],
}, {
  version: 'β-025', date: '2026-11-01', title: 'Hardlight 1.0.0: retire camera search',
  changes: ['Remove experimental cover scanning, OCR, barcode capture, artwork matching, scan settings, retained-scan endpoints, and export utilities from Hardlight and DangerRoom. Upgrade removes retained diagnostic scans. Release Hardlight 1.0.0 with five menu sections, preserving text search, exact cover selection, inventory, wants, ratings, Reading Log, and slideshow.'],
}, {
  version: 'β-024', date: '2026-11-01', title: 'Retain ten diagnostic scans',
  changes: ['Hardlight 0.1.4 uploads each submitted scan as an exact lossless PNG with its pHash. Retain the last ten image/hash pairs across devices, including failed Metron matches. Show scan IDs and add authenticated retrieval plus server export commands. Server update required before installing the new app.'],
}, {
  version: 'β-023', date: '2026-11-01', title: 'Straighten cover photographs',
  changes: ['Hardlight 0.1.3 uses Lumiere’s four-corner document scanner with magnified corner placement and perspective correction. Review the straightened artwork before hashing. OCR remains off by default. Requires Google Play services; existing β-022 servers support the lookup.'],
}, {
  version: 'β-022', date: '2026-10-31', title: 'Artwork fingerprint scans',
  changes: ['Hardlight 0.1.2 crops cover photos and queries Metron by pHash only by default. Preserve OCR and barcodes behind an unchecked Scan settings checkbox. Exact matching may miss camera photos and variants. Server update required.'],
}, {
  version: 'β-021', date: '2026-10-31', title: 'Hardlight Android identity',
  changes: ['The Android client is nicknamed Hardlight, with application ID net.chateaulore.hardlight and display name Danger Room. Publish signed releases through GitHub Actions and add Install with Obtainium to the download website. Hardlight installs separately from the older app ID.'],
}, {
  version: 'β-020', date: '2026-10-29', title: 'Scan result actions',
  changes: ['Add the shared Add, Want, and Read controls directly to each exact-cover scan result. Reflect saved status and synchronize issue-wide reading across variants without extra provider requests.'],
}, {
  version: 'β-019', date: '2026-10-29', title: 'Recover printed barcode supplements',
  changes: ['When supplement bars are too soft to decode, use the existing on-device OCR result only if a unique five-digit line is positioned beside the detected main UPC/EAN barcode. Preserve leading zeros and reject ambiguous candidates. Android update required.'],
}, {
  version: 'β-018', date: '2026-10-29', title: 'Complete comic barcodes',
  changes: ['Decode the five-digit UPC/EAN supplement from the barcode image and append it to the main barcode, retaining leading zeros. Warn in Android review when only the main barcode was read. Android update required for improved capture.'],
}, {
  version: 'β-017', date: '2026-10-29', title: 'Bound scan lookup requests',
  changes: ['Skip text-search series-format enrichment during scans. Resolve only the current five candidate issues, avoiding unnecessary lookups for every series on the search results page.'],
}, {
  version: 'β-016', date: '2026-10-29', title: 'Aligned Android Want List actions',
  changes: ['Align the centered Want List action buttons at the bottom of each Android tile so different title and cover-label lengths do not stagger buttons within a row.'],
}, {
  version: 'β-015', date: '2026-10-29', title: 'Simplified black-bag icon',
  changes: ['Narrow the black-bag artwork by 15%, remove the arc, and center the slashed eye vertically. Preserve button dimensions and active styling.'],
}, {
  version: 'β-014', date: '2026-10-29', title: 'Lighter black-bag icon',
  changes: ['Reduce the black-bag icon within its button and replace black artwork fills with transparency, preserving the dark active button background.'],
}, {
  version: 'β-013', date: '2026-10-29', title: 'Metron diagnostics',
  changes: ['Add footer-linked provider diagnostics with persistent request counts, scan usage, quota snapshots, pause timers, caching, and recent response statuses. Refreshing diagnostics consumes no Metron requests.'],
}, {
  version: 'β-012', date: '2026-10-29', title: 'Search progress and clearer Metron limits',
  changes: ['Show a spinning Metron logo during text and camera searches, rename the camera page Scan Comic, and distinguish minute and daily request limits with retry times on Android.'],
}, {
  version: 'β-011', date: '2026-10-29', title: 'Smooth cover transitions',
  changes: ['Prevent a new cover flashing before cross-fade by decoding it in a hidden image layer, then fading between stable layers. Cancel and clean up completed animation effects before reusing a layer.'],
}, {
  version: 'β-010', date: '2026-10-29', title: 'Crisp black-bag controls',
  changes: ['Use a clean, small-size SVG version of the black-bag design, with stronger eye/slash shapes, less unused padding, and a tighter white glow for legibility in collection and detail controls.'],
}, {
  version: 'β-009', date: '2026-10-29', title: 'Black bags on comic details',
  changes: ['Keep the black-bag icon black with a white glow for contrast.', 'Add the black-bag toggle immediately after the duplicate-copy button on comic details in both Android and the browser. Collection-tile black-bag controls remain Android-only.'],
}, {
  version: 'β-008', date: '2026-10-29', title: 'Slideshow from the menu',
  changes: ['Replace the Ø placeholder with the approved generated black-bag icon; use the cleaned and attributed Slideshow icon on the menu.', 'Launch Cover Slideshow directly into full-screen playback, including full-screen loading and empty states. Keep Pause full screen and provide Exit to return to the menu.', 'Move slideshow settings beside Instance and device settings on the main menu; center Android Want List controls, reorder My Collection/Search Metron/Scan Comic, and add the approved outline and drop shadow to the startup mask.'],
}, {
  version: 'β-007', date: '2026-10-28', title: 'Mask-only startup',
  changes: ['Show only the centered mask on Android startup, without text, against the icon’s main red edge color (#E7001F). Match the system launch screen and hide system bars during the brief app startup screen.'],
}, {
  version: 'β-006', date: '2026-10-28', title: 'Manage black bags from the collection',
  changes: ['Remove Black bag from the slideshow playback controls. Manage slideshow exclusions with the Ø toggle in the Android collection listing.'],
}, {
  version: 'β-005', date: '2026-10-28', title: 'Android-only black-bag controls',
  changes: ['Show the fourth Ø collection tile control only in the Android app. Browser collection tiles retain their three original controls; shared black-bag storage and slideshow filtering are unchanged.'],
}, {
  version: 'β-004', date: '2026-10-28', title: 'Your Comics Sidekick',
  changes: ['Simplify the Android menu and move Your Comics Sidekick under the top header; shorten Search Metron.', 'Use the full owned inventory for slideshows, with server-saved black bags per cover. Add an Ø toggle to My Collection tiles; remove selection limits, random selection, remembered subsets, and the eligible-cover checklist.', 'Enter full screen automatically during slideshow playback with controls available on tap, and left-align collection and reading-log navigation on Android.'],
}, {
  version: 'β-003', date: '2026-10-28', title: 'Device-only approval by default',
  changes: ['Restore trusted browser access by default in Docker deployments. Android still requires an administrator-issued device ID and secret on every mobile API request; revoked devices remain blocked.', 'Correct deployment and device provisioning instructions. Existing Android β-002 installations remain compatible.'],
}, {
  version: 'β-002', date: '2026-10-28', title: 'Android companion',
  changes: ['Add an Android app with a mask startup screen, six-section menu, configurable HTTPS instance, encrypted device credentials, and phone/tablet layouts.', 'Add administrator-issued device credentials and revocation for mobile APIs and covers.', 'Look up photographed comics using on-device barcode and text recognition, candidate artwork comparison, and exact variant selection.', 'Display owned covers in a slideshow with exclusions, limits, remembered selections, shuffle, timing, full screen, and cross-fades.'],
}, {
  version: 'β-001', date: '2026-10-28', title: 'First beta',
  changes: ['Promote DangerRoom to beta with a non-root Docker container, persistent storage, Compose configuration, and Linux container verification; collapse historical alpha changelog entries.', 'Document home-server deployment, transferring existing data and S3 references, backups, updates, and rollback.'],
}, {
  version: 'α-071', date: '2026-10-27', title: 'Clean unread icon',
  changes: ['Remove the remaining creator text from the Unread Comics icon; retain attribution in Credits.'],
}, {
  version: 'α-070', date: '2026-10-27', title: 'Unread collection',
  changes: ['Add an Unread Comics collection filter with the cleaned New icon and Iconiqu attribution; show owned copies whose issue is unread.'],
}, {
  version: 'α-069', date: '2026-10-27', title: 'Restore empty collection search',
  changes: ['Restore Search Metron in empty collection results, carrying the find text into the search.'],
}, {
  version: 'α-068', date: '2026-10-27', title: 'Simplify collection navigation',
  changes: ['Remove redundant Search Metron buttons from the My Collection page body and empty state.'],
}, {
  version: 'α-067', date: '2026-10-27', title: 'Simplify changelog navigation',
  changes: ['Remove the redundant Search Metron link from the changelog body.'],
}, {
  version: 'α-066', date: '2026-10-27', title: 'This month in the picker',
  changes: ['Move This Month to a button at the bottom of the reading log month picker.'],
}, {
  version: 'α-065', date: '2026-10-27', title: 'Pick a reading month',
  changes: ['Replace the reading log month text entry with a month grid and year navigation picker, consistent across browsers.'],
}, {
  version: 'α-064', date: '2026-10-27', title: 'Release stale name filters',
  changes: ['Automatically clear Series Name selections absent from a submitted search’s results, retaining matching selections and other filters. Pagination preserves selections.'],
}, {
  version: 'α-063', date: '2026-10-27', title: 'Side-by-side filters',
  changes: ['Place Series Type and Series Name filters side by side, stacking them on narrow screens.'],
}, {
  version: 'α-062', date: '2026-10-27', title: 'Filter series names',
  changes: ['Add exact Series Name multiselect filtering alongside series types, preserving selections across searches and pages; Clear and or remove reset both.'],
}, {
  version: 'α-061', date: '2026-10-27', title: 'Clear empty-result filters',
  changes: ['Add an or remove link when filtered search results are empty, clearing series-type and not-in-collection filters while preserving the search.'],
}, {
  version: 'α-060', date: '2026-10-27', title: 'Omnibus badge',
  changes: ['Show an OMNI badge for Omnibus titles throughout the app, matching TPB and HC with Omnibus alt text; omit issue numbers for Omnibus titles.'],
}, {
  version: 'α-059', date: '2026-10-27', title: 'Search controls together',
  changes: ['Move the not-in-collection toggle beside Filters in the Metron results toolbar.'],
}, {
  version: 'α-058', date: '2026-10-27', title: 'Filter by series type',
  changes: ['Add a Filters dropdown beside Metron search results with multi-select series-type checkboxes, Apply, and Clear.', 'Combine series-type filtering with hide-owned, retain selections across searches and pagination, and cache the full type list for 24 hours.'],
}, {
  version: 'α-057', date: '2026-10-27', title: 'Format in the title',
  changes: ['Place white TPB and HC badges with transparent lettering between comic titles and issue numbers across the app, with Trade Paperback and Hardcover alt text.', 'Share title rendering across details, search, collections, wants, reading logs, cover selection, and lightboxes.', 'Reuse known series formats in search and cache one provider series lookup per unknown series.'],
}, {
  version: 'α-056', date: '2026-10-27', title: 'Capture the comic format',
  changes: ['Store Metron series_type ID and name on new collection imports and Want List entries, and display it as Format on comic details.', 'Add a cache-only, backed-up backfill utility for older saved records without changing names, issue numbers, covers, or personal collection data.'],
}, {
  version: 'α-055', date: '2026-10-27', title: 'Rate as you read',
  changes: ['Add optional half-star ratings with the shared hover preview to Mark As Read.', 'Save read status, optional rating, and optional dated log entry atomically when OK is pressed.'],
}, {
  version: 'α-054', date: '2026-10-27', title: 'Search first',
  changes: ['Swap Search Metron and My Collection in the header top row.'],
}, {
  version: 'α-053', date: '2026-10-27', title: 'Wanted issues',
  changes: ['Label Want List counts as wanted issues instead of wanted covers.'],
}, {
  version: 'α-052', date: '2026-10-27', title: 'Choose a reading day',
  changes: ['Keep the reading-date calendar visible in Mark As Read and Log a Reading dialogs.', 'Selecting a date automatically enables Record in Reading Log; browsing calendar months leaves the toggle unchanged.'],
}, {
  version: 'α-051', date: '2026-10-27', title: 'Navigation in two rows',
  changes: ['Arrange header navigation in a 2×2 grid: My Collection and Search Metron above Want List and Reading Log.'],
}, {
  version: 'α-050', date: '2026-10-27', title: 'Stay in the current month',
  changes: ['Hide Next month on the Reading Log when viewing the current calendar month.'],
}, {
  version: 'α-049', date: '2026-10-27', title: 'Dates on the calendar',
  changes: ['Group Reading Log entries beside square calendar-sheet badges, with the abbreviated month above the day in theme highlight colors.'],
}, {
  version: 'α-048', date: '2026-10-27', title: 'Your reading journal',
  changes: ['Add a dated Reading Log with monthly navigation, thumbnails, issue links, repeated readings, and individual entry removal.', 'Add a header Reading Log link and a Log a Reading button on comic details, using the supplied attributed icon with embedded text removed.', 'Show Mark As Read with optional journal recording and a date picker; marking unread offers to keep or remove all issue log entries.', 'Show issue-wide Reading Log Entries beneath the series ratings graph, across all variants; removing entries preserves read status.'],
}, {
  version: 'α-047', date: '2026-10-26', title: 'Label the rating axis',
  changes: ['Label the graph Y-axis Rating and reserve space beside the half-star tick labels.'],
}, {
  version: 'α-046', date: '2026-10-26', title: 'Single section dividers',
  changes: ['Remove the final owned-copy row border so adjacent detail sections have one divider.'],
}, {
  version: 'α-045', date: '2026-10-26', title: 'Only gaps are dotted',
  changes: ['Start the series graph at issue 1 and end at the latest locally known issue, without extra inferred lead-in or tail.', 'Draw transitions between consecutive rated issues as solid lines; reserve dotted lines for missing ratings.'],
}, {
  version: 'α-044', date: '2026-10-26', title: 'Ratings across your run',
  changes: ['Show Ratings In This Series above the owned-series shelf when at least two issues have ratings.', 'Chart local issue ratings on a half-star scale with dots, solid rated bands, and dotted stepped bridges across missing ratings; use the latest locally saved issue for the range.'],
}, {
  version: 'α-043', date: '2026-10-26', title: 'Changelog presentation',
  changes: ['Show only version, date, and change bullets for each changelog entry, omitting release titles.'],
}, {
  version: 'α-042', date: '2026-10-26', title: 'Wine and scarlet',
  changes: ['Shift the app to deep wine surfaces, scarlet accents, warm text, and rose borders while preserving distinct status colors and gold ratings.'],
}, {
  version: 'α-041', date: '2026-10-26', title: 'Find the gaps',
  changes: ['Add Search Full Series on Metron below the owned-series shelf, carrying the series name into search.', 'Add a collection icon with a slashed-circle toggle to hide owned issues in search, including any owned variant; preserve it through searches and pagination.'],
}, {
  version: 'α-040', date: '2026-10-26', title: 'Manage your run',
  changes: ['Add collection, Want List, and read toggles to Owned Issues In Series tiles, sharing status with the current detail page.', 'Keep untoggled tiles available for restoring ownership and update their copy counts immediately.'],
}, {
  version: 'α-039', date: '2026-10-26', title: 'Dollars by default',
  changes: ['Display cover prices with $ when no currency is supplied.'],
}, {
  version: 'α-038', date: '2026-10-26', title: 'The rest of your run',
  changes: ['Add Owned Issues In Series beneath Owned Copies on comic details, ordered by series year, volume, and issue number.', 'Group owned issues across same-title series runs, with one linked tile per issue and a copy count; use owned variant artwork when available.'],
}, {
  version: 'α-037', date: '2026-10-26', title: 'Matching detail notes',
  changes: ['Style both detail instructions with the same small italic text and existing hint color.'],
}, {
  version: 'α-036', date: '2026-10-26', title: 'Series at a glance',
  changes: ['Add Publisher and Volume at the top of comic metadata, and show publisher, series name, and volume in the detail header.'],
}, {
  version: 'α-035', date: '2026-10-26', title: 'A quieter rating note',
  changes: ['Make the shared reading-status note below ratings much smaller, grey, and italic.'],
}, {
  version: 'α-034', date: '2026-10-26', title: 'A closer look',
  changes: ['Open saved full-resolution cover images in a responsive lightbox from comic details; close with Escape, the close button, or the backdrop.'],
}, {
  version: 'α-033', date: '2026-10-26', title: 'Another copy',
  changes: ['Use the supplied duplicate icon for adding another copy, removing embedded bottom text and retaining creator attribution.'],
}, {
  version: 'α-032', date: '2026-10-26', title: 'A quieter clear control',
  changes: ['Replace Clear rating with an accessible circled X beside the score, visible only for saved ratings.'],
}, {
  version: 'α-031', date: '2026-10-26', title: 'Click to rate',
  changes: ['Save detail and cover-picker ratings immediately when a half-star is clicked; remove Save rating and retain Clear rating.', 'Prevent overlapping saves and restore the saved score if a request fails.'],
}, {
  version: 'α-030', date: '2026-10-26', title: 'Two halves, one star',
  changes: ['Center star glyphs within their clipping boxes so half-stars align correctly.', 'Preview all half-stars up to the hovered or focused score in the detail rating editor.'],
}, {
  version: 'α-029', date: '2026-10-26', title: 'A simpler collection link',
  changes: ['Remove the arrow from the header My Collection button.'],
}, {
  version: 'α-028', date: '2026-10-26', title: 'Collection in the header',
  changes: ['Add the white boxes icon to the header My Collection button.'],
}, {
  version: 'α-027', date: '2026-10-26', title: 'One way to Metron',
  changes: ['Remove redundant Search Metron buttons from the Want List body, retaining the header link.'],
}, {
  version: 'α-026', date: '2026-10-26', title: 'A simpler Want List',
  changes: ['Remove the introductory sentence beneath the Want List heading.'],
}, {
  version: 'α-025', date: '2026-10-26', title: 'A shopping list for your pulls',
  changes: ['Update the Want List page heading to The Shopping List For Your Next Pulls.'],
}, {
  version: 'α-024', date: '2026-10-26', title: 'Your next pulls',
  changes: ['Refresh Want List empty-state wording and find-field placeholder, hiding the visible field label while retaining accessibility.'],
}, {
  version: 'α-023', date: '2026-10-26', title: 'Ready to launch discourse',
  changes: ['Update the Read and Rated Comics empty state with a new heading and an invitation to rate a comic.'],
}, {
  version: 'α-022', date: '2026-10-26', title: 'A tighter collection toolbar',
  changes: ['Hide the visible collection find-field label while preserving its accessible name, and reduce spacing below the mode buttons.'],
}, {
  version: 'α-021', date: '2026-10-26', title: 'An orderly shelf',
  changes: ['Hide standard-cover captions and show variant names in smaller italics on collection tiles.', 'Align ratings and action buttons along the bottom of each tile row, leaving spare space above the controls.'],
}, {
  version: 'α-020', date: '2026-10-26', title: 'Let the icons speak',
  changes: ['Remove redundant Read and Unread labels from collection tiles; reading status remains on the icon.'],
}, {
  version: 'α-019', date: '2026-10-26', title: 'In reading order',
  changes: ['Default collection views to series name, series start year, and numeric issue order, keeping covers and duplicate copies together.'],
}, {
  version: 'α-018', date: '2026-10-26', title: 'Rate from your shelf',
  changes: ['Rate collection tiles in half-star steps with grey unrated stars and hover preview.', 'Save ratings immediately across copies and variants, marking the issue read; five stars glow brighter.', 'Match collection Search Metron to the unselected tabs.'],
}, {
  version: 'α-017', date: '2026-10-26', title: 'An atom of navigation',
  changes: ['Use the Metron atom mark without lettering, black on collection search buttons and white in the header.', 'Move collection Search Metron alongside the collection tabs and remove its arrow.'],
}, {
  version: 'α-016', date: '2026-10-26', title: 'Search with Metron',
  changes: ['Add the official Metron logo in black to My Collection search buttons on a light background.'],
}, {
  version: 'α-015', date: '2026-10-26', title: 'Clean icon artwork',
  changes: ['Remove embedded text beneath the five Noun Project icons while preserving artwork, transparency, and creator credits.'],
}, {
  version: 'α-014', date: '2026-10-26', title: 'Collection and reading',
  changes: ['Rename collection tabs to My Collection and Read and Rated Comics, with supplied boxes and star icons and creator credits.'],
}, {
  version: 'α-013', date: '2026-10-26', title: 'Find here, search Metron',
  changes: ['Use Find for collection and curated-list lookups, and Search for Metron throughout navigation, forms, and guidance.'],
}, {
  version: 'α-012', date: '2026-10-26', title: 'Pull your next issue',
  changes: ['Update the homepage heading to Pull your next issue.'],
}, {
  version: 'α-011', date: '2026-10-26', title: 'Keep searching',
  changes: ['Carry collection search text into Metron search from the Search comics and Find a comic links.'],
}, {
  version: 'α-010', date: '2026-10-26', title: 'DangerRoom for everyone',
  changes: ['Use standalone DangerRoom branding throughout the header, footer, browser title, metadata, and documentation.'],
}, {
  version: 'α-009', date: '2026-10-26', title: 'Quiet copy labels',
  changes: ['Style tile copy identifiers as small, uppercase grey text.'],
}, {
  version: 'α-008', date: '2026-10-26', title: 'Your cover, your collection',
  changes: [
    'Show an owned variant cover in search results instead of the standard artwork.',
    'Prefer the most recently added owned variant when several covers are collected; fall back to an owned standard cover or Metron artwork.',
    'Reuse saved cover images from local storage or S3 without additional Metron lookups.',
  ],
}, {
  version: 'α-007', date: '2026-10-26', title: 'A spectrum of stories',
  changes: [
    'Highlight search tiles when any cover of an issue is owned, wanted, or read.',
    'Give active icons a consistent left-to-right coral, green, and violet glow.',
    'Keep the Want List cover picker available when another variant is already owned.',
  ],
}, {
  version: 'α-006', date: '2026-10-25', title: 'Covers in the cloud',
  changes: [
    'Support private AWS S3 image storage alongside local files, with stable cover URLs.',
    'Add a resumable migration command that verifies uploads before updating database locations.',
    'Document S3 configuration, scoped permissions, migration, and backups.',
  ],
}, {
  version: 'α-005', date: '2026-10-25', title: 'Status at a glance',
  changes: [
    'Use icon-only collection, Want List, and read toggles with green, amber, and purple active states.',
    'Save status changes immediately; untoggle collection to remove just that copy and toggle it back on to restore ownership.',
    'Keep separate duplicate-copy controls and an icon for adding another copy, with accessible labels and tooltips.',
    'Update shared read status across visible copies and variants without a page reload.',
  ],
}, {
  version: 'α-004', date: '2026-10-25', title: 'Find your next cover',
  changes: [
    'Add a cover-specific Want List with lightweight local metadata, saved cover images, and links to each comic on Metron.',
    'View, search, remove, and acquire wanted covers from their own screen.',
    'Acquiring an exact cover removes its want; already-owned covers have a quietly disabled want-list option.',
    'Add the shopping-list icon and creator credit.',
  ],
}, {
  version: 'α-003', date: '2026-10-25', title: 'Rate your reads',
  changes: [
    'Rate comics from half a star to five stars, in half-star steps, when adding them or from their details.',
    'Saving a rating automatically marks the issue as read and shares the rating across every copy and cover variant.',
    'Show personal ratings in Owned and Read collections; clear a rating without changing read status.',
  ],
}, {
  version: 'α-002', date: '2026-10-25', title: 'A new universe',
  changes: ['Change the default-page tagline to “Open up a whole new universe.”'],
}, {
  version: 'α-001', date: '2026-10-25', title: 'The collection begins',
  changes: [
    'Search Metron by series, issue number, series year, or UPC and choose the exact cover before saving.',
    'Keep ownership and read status independent, with a separate inventory entry for every owned copy.',
    'Browse owned comics or read history and search your saved collection without contacting Metron.',
    'Save essential metadata and original-resolution cover files locally; cache lookups and respect Metron rate limits.',
    'Add the default dark styling, supplied app and action icons, collapsible credits, and a footer-linked changelog.',
  ],
}];
