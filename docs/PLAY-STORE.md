# Publishing to Google Play

Checked 27 December 2026. Google changes these rules, so confirm them in Play Console.

## Before the first upload

1. **The app ID is `com.haqstudio.murajaahku`.** It can never change after the first upload. To change it, edit `capacitor.config.ts`, delete
   `android/`, run `npx cap add android`, then restore the icon, splash and signing changes
   from git.
2. **Have someone who knows the Qur'an review it** on a real phone: the text, the word
   splitting in Susun, and the marks.
3. **Create the upload key** and back it up with its password. Losing either means this app can
   no longer be updated on phones that installed it outside Google Play.
   ```bash
   keytool -genkeypair -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=haqstudio"
   ```
4. **Add two secrets** in GitHub, Settings > Secrets and variables > Actions:
   `UPLOAD_KEY_BASE64` (the output of `base64 -w0 upload.jks`) and `UPLOAD_KEY_PASSWORD`.
5. **Run it:** Actions > Signed app > Run workflow, on `main`. The result holds the APK to install
   and the AAB to upload to Google Play. The summary shows the key's fingerprints. It also publishes
   the APK as a GitHub release; the download link on `/orang-tua.html` always gives the newest one.
   A version can be published once, so raise it first.
6. **Add the SHA-1 and SHA-256 fingerprints** to the Android app in Firebase, or Google login fails.

To build on your own computer instead, put the key at `android/upload.jks` and create
`android/keystore.properties` (gitignored) with `storeFile=upload.jks`, `storePassword`,
`keyAlias=upload` and `keyPassword`, then run `npm run android && cd android && ./gradlew bundlePlayRelease`.

A phone with the test build must uninstall it first, because the key is different. Back up before.

For every later upload, raise `versionCode` in `android/app/build.gradle` by one.

## Two editions

| Edition | Built as | Updates |
|---|---|---|
| `site` | APK, published as a GitHub release | The app offers and downloads them itself |
| `play` | AAB, for Google Play | Google Play only. No updater and no install permission inside |

Google Play forbids an app to update itself. Never upload the `site` build there.
[Source](https://support.google.com/googleplay/android-developer/answer/16273414),
[permission](https://support.google.com/googleplay/android-developer/answer/12085295)

Running **Signed app** on `main` is what sends an update to phones, so test first and raise
`version` in `package.json` with `versionName` and `versionCode` in `android/app/build.gradle`.

## Google's requirements

- **Account:** a Play Console developer account, paid and identity-verified.
- **Testers:** personal accounts created after 13 November 2023 need a closed test with at
  least 12 testers opted in for 14 days in a row before applying for release.
  [Source](https://support.google.com/googleplay/android-developer/answer/14151465)
- **Android version:** new apps must target API 36 or higher. This project targets 37.
  [Source](https://support.google.com/googleplay/android-developer/answer/11926878)

## Store listing

- **Title:** `MurajaahKu: Game Ayat & Puzzle`, exactly the 30 characters Google allows. The phone shows `MurajaahKu`.
  [Source](https://support.google.com/googleplay/android-developer/answer/9898842)
- Icon, banner, screenshots and the text to paste (`listing-id.md`) are in `store/`.
- Privacy policy: the public address of `/privasi.html` on the deployed site.
- Data safety form: with the optional Google backup the app collects name, email address, user ID
  and app activity (progress). Optional, for app functionality and account management, encrypted
  in transit, deletable. Not shared, no ads.
- Account deletion address for the Data safety form: `/hapus-akun.html` on the deployed site.
  [Source](https://support.google.com/googleplay/android-developer/answer/13327111)
- Public contact: `catalyststudio001@gmail.com`.

### When someone asks by email to be deleted

The page promises this within 30 days.

1. Check that the email comes from the address of the account itself.
2. Firebase console > Authentication: search the address and copy its **User UID**.
3. Firestore Database > Data > `backups`: delete the document with that UID as its name.
4. Back in Authentication, delete the user. Do this last, or the UID is lost.
5. Reply that it is done.

## Audience: all ages, children included

- Target audience: choose the real age groups, including those under 13. The Families policy then
  applies. [Source](https://support.google.com/googleplay/android-developer/answer/9893335)
- Google sign-in is allowed only because the app is for mixed ages, works fully without it, and
  asks for an age first. An app aimed mainly at children may not have it at all.
  [Source](https://developers.google.com/terms/api-services-user-data-policy)
- Keep the store text and pictures from reading as "for kids". If Google decides the app is mainly
  for children, remove the sign-in.
- A parent may sign in on a child's device after a sum. That is not proof of age. Check Google's
  current rules on this before the first upload.
- Notifications: asked for only after the player switches the reminder on. The exact-alarm
  permission is removed on purpose.
- No analytics or ads code. Check the Families policy again before adding any.
- Indonesia's PP 17/2025 has its own rules on children's accounts. Not checked by a lawyer.

## Firebase (optional backup)

- Project `murajaahku-14dad`, Firestore in Jakarta. `android/app/google-services.json` holds
  identifiers, not secrets: access is decided by the rules.
- **Web sign-in works only on addresses listed** under Authentication > Settings > Authorized domains.
  Add `murajaahku.vercel.app`, and any later address.
- **Rules:** paste `firestore.rules` in the console after every change to it.
- **Sign-in works only for builds whose signing key is registered** under Project settings > Your
  apps > SHA-1. Add the upload key, and after the first upload the Play App Signing key too. The
  file built by GitHub is signed with a throwaway key, so sign-in fails there.

## iPhone later

Needs a Mac with Xcode and an Apple developer account. Run `npm i @capacitor/ios`, then
`npx cap add ios`. Apple can reject apps that feel like a repackaged website (guideline 4.2),
so test it as an app first.

## Counting downloads

Open [murajaahku.vercel.app/unduhan.html](https://murajaahku.vercel.app/unduhan.html). Each release holds
the same APK twice: the website links to `MurajaahKu-Android.apk`, and the updater inside the app fetches
`MurajaahKu.apk`, so GitHub counts them apart. Releases up to 0.22.0 mix the two. Don't delete old
releases: their counts go with them.
