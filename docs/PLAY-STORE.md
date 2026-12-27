# Publishing to Google Play

Checked 27 December 2026. Google changes these rules, so confirm them in Play Console.

## Before the first upload

1. **The app ID is `com.hawareyou.murajaahku`.** It can never change after the first upload. To change it, edit `capacitor.config.ts`, delete
   `android/`, run `npx cap add android`, then restore the icon, splash and signing changes
   from git.
2. **Have someone who knows the Qur'an review it** on a real phone: the text, the word
   splitting in Susun, and the marks.
3. **Create the upload key** on your own computer, and back it up somewhere safe:
   ```bash
   keytool -genkeypair -v -keystore android/upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
4. **Create `android/keystore.properties`** (gitignored):
   ```
   storeFile=upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```
5. **Build the upload file**, `android/app/build/outputs/bundle/release/app-release.aab`:
   ```bash
   npm run android && cd android && ./gradlew bundleRelease
   ```

For every later upload, raise `versionCode` in `android/app/build.gradle` by one.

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
- Icon, banner and screenshots are in `store/`.
- Privacy policy: the public address of `/privasi.html` on the deployed site.
- Data safety form: the app collects and shares no data. Progress stays on the device.

## iPhone later

Needs a Mac with Xcode and an Apple developer account. Run `npm i @capacitor/ios`, then
`npx cap add ios`. Apple can reject apps that feel like a repackaged website (guideline 4.2),
so test it as an app first.
