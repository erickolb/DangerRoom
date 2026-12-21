# TODO

- [x] Improve Subscription page performance by precomputing subscription releases and covers on a daily schedule and caching the results.
- [x] When adding a comic to the collection while a different variant is on the wish list, prompt the user whether to keep or remove the wish-listed variant.
- [x] Persist sort type setting on My Collection page.
- [x] Reading journal post to social media — monthly image exports, per-image alt text, and native sharing; see [sharing guide](docs/reading-journal-sharing.md).
- [x] Add optional integration with Metron’s inventory — future additions and selective two-way inventory reconciliation; see [integration guide](docs/metron-account-integration.md).
- [x] Add optional integration with Metron’s reviews — future ratings, rounded down for Metron while preserving local half stars.
- [x] Add optional integration with Metron’s reading journal — future journal entries scrobbled independently of inventory and reviews.

- [x] Review project docs.
- [x] Subscriptions and upcoming releases.
- [x] Implement image-based cover search — see [Metron discussion #680](https://github.com/Metron-Project/metron/discussions/680).
- [x] Revisit the behavior of the Mark As Read button.

- [x] Enable local caching of cover images for Cover Slideshow (300 MB default limit, unlimited option, 180-day freshness, playlist cleanup, and Flush cache).
- [x] Remove optional browser authentication and its configuration: a weak, experimental design that was abandoned.
- [x] Create an iOS version of Hard Light.
- [x] Add an instance-version compatibility check to Android and iOS Hardlight that displays an error when the connected instance does not meet the client's required minimum version (e.g. Hardlight v1.1.0 requires β-30 or later).
