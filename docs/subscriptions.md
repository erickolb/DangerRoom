# Subscriptions

Subscriptions follow a specific Metron series, independently of individual issues, collection copies, reading status, and wanted covers. Use the books button on a comic to subscribe or unsubscribe immediately, without a confirmation window. Every displayed comic in that series shares the same subscription status.

Open **Subscriptions** from the web navigation or the Hardlight menu:

- **Releasing This Week** includes store release dates from Sunday through Saturday of the current week, using your browser's local date.
- **Upcoming Releases** includes store release dates after that Saturday.
- **Missing Issues** includes store release dates before that Sunday, excluding issues where you own any cover. A read or rated issue outside the collection can still be missing.
- **Subscription List** lists subscribed series alphabetically. Each thumbnail represents the next release on or after today, or the most recent release if none is upcoming. Use **×** to unsubscribe and remove the series from the list.

Date views show one card per issue. If you want a variant, the earliest-added wanted variant takes precedence; otherwise the standard cover is used. Multiple wanted variants are resolved by their addition time, with insertion order breaking ties. Subscription List thumbnails also prefer collected variants when no variant is wanted, matching the existing collection artwork preference.

Issues without a store date are excluded from date views. Collection and Want List actions do not change subscriptions. Subscribing does not add issues to either list.

Release dates, preferred cover selections, and collection status are cached in a persistent snapshot that refreshes daily at 3 AM Eastern time. The views filter that snapshot using your local date. Subscriptions display the last complete results while a refresh is running. Newly followed series receive release data after a refresh completes.

Select **Refresh subscription data** at the bottom of the page to start an immediate background refresh. The link is disabled while the job runs and the page updates automatically when it completes. If Metron is unavailable or its quota is exhausted, the previous snapshot remains available; retry the refresh once Metron is available. The server timezone for the daily refresh can be configured with `SUBSCRIPTION_REFRESH_TZ` (default `America/New_York`).

## Client availability

DangerRoom **1.2.0** provides subscriptions for the web and Hardlight **1.3.0** on Android (code **24**) and iOS (build **4**). Both clients require server **1.2.0** for the new endpoints. Update the instance before using these clients. Existing Hardlight 1.2.0 clients retain their previous menu until upgraded.

The database upgrade adds a separate subscriptions table without rewriting collection, Want List, or reading records. Back up the database before updating; follow the [general update and rollback guide](updating.md).
