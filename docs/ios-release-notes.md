# Hardlight 1.3.1 for iOS

Build **5** · iOS 17+ · app ID `net.chateaulore.hardlight`.

Share past Reading Journal months as an unpaginated Journal, Mosaic (Single), or fixed-size Mosaic (Paginated). Covers retain their proportions and journal order. Suggested Alt Text lists readings; paginated text identifies Image X of Y and includes only that image’s comics.

**Share** opens the system share sheet with images, “My Comics Reading Journal from Danger Room for MONTH YEAR,” and alt text as accompanying text. Receiving apps control acceptance and image-description fields; Copy lets you paste each image’s alt text there. Save opens the system export sheet; choose Save to Files. iPad sharing is anchored to the current screen.

Update DangerRoom to **1.2.4** for the new UI using the [container update guide](https://github.com/erickolb/DangerRoom/blob/main/docs/updating.md). Startup minimum stays **1.2.0**; no database migration. Android 1.3.2 code 26 and iOS 1.3.1 build 5 provide journal sharing at parity.

Install the ad-hoc signed, verified IPA through LiveContainer + SideStore, which re-signs it for your device. Update over the existing app to retain settings. Artifacts: `DangerRoom.ipa`, `DangerRoom.ipa.sha256`.

See the [sharing guide](https://github.com/erickolb/DangerRoom/blob/main/docs/reading-journal-sharing.md). Individual social app acceptance and physical-device installation remain device checks.
