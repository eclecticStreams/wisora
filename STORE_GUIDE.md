# Publishing Wisora

## Google Play (Trusted Web Activity)
1. Deploy to your own domain with HTTPS. Keep it for the long term.
2. At pwabuilder.com, enter the URL and generate the Android package. Target API 36 or higher. Back up the signing key.
3. Create public/.well-known/assetlinks.json from the file PWABuilder gives you. Add the Play Console "App signing" SHA-256 fingerprint too, then redeploy.
4. In Play Console: store listing, screenshots, privacy policy URL (/privacy), account deletion URL (/delete-account), Data safety form, content rating, a demo login for reviewers, financial features declaration.
5. New personal accounts: closed test with 12+ testers for 14 continuous days before production.

## Apple App Store (NOT ready yet)
- Needs a native wrapper (for example Capacitor), a Mac or cloud Mac build service, and an Apple developer membership.
- A bare website wrapper is likely to be rejected (guideline 4.2). Add real native features such as notifications, biometric lock or a share target.
- Google popup sign-in needs a native replacement in a web view, and offering it requires Sign in with Apple or an equivalent (guideline 4.8).
- In-app account deletion exists; test it. Use public/store-icon-1024.png as a starting icon.

## Before either
- Check /privacy and /terms describe activity, finance and social records accurately.
- Test install, offline use and sign-in on a real Android phone and iPhone.
