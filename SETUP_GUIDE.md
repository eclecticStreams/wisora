# Setting up Wisora, step by step (no command line needed)

This guide takes you from the zip file to a working, tested app. Screens and button names in Google, GitHub and Vercel change over time, so treat labels as a guide. Allow about an hour the first time.

You will use three free services: **Firebase** (sign-in and your data), **GitHub** (stores the code and runs automatic tests), and **Vercel** (puts the app on the internet).

---
## Part 1: Create your Firebase project
1. Go to https://console.firebase.google.com and sign in with a Google account.
2. **Create a project.** Name it (for example `wisora-dev`). You can turn off Google Analytics.
3. **Turn on sign-in.** In the left menu choose **Build → Authentication → Get started → Email/Password → Enable → Save.**
4. **Create the database.** **Build → Firestore Database → Create database.** Choose a location close to you (Nigerian users: a European region such as `eur3` is usually closest). When asked for security rules, choose **production mode** (locked).
5. **Get your app settings.** Click the gear icon → **Project settings** → scroll to **Your apps** → click the web icon **`</>`** → give it a nickname → **Register app.** You will see a block of settings (`apiKey`, `authDomain`, `projectId`, `appId`, and so on). Keep this page open.

> Tip: make **two** projects, one for testing (`wisora-dev`) and one for real use later (`wisora-prod`). Never test with real money records.

## Part 2: Install the security rules (most important step)
The rules are what stop anyone but you from reading your data. Without them, your data is not protected.
1. In Firebase, go to **Firestore Database → Rules**.
2. Open the file `firestore.rules` from the zip in any text editor, select everything, and copy it.
3. In the Firebase editor, select everything, delete it, paste your copy, and click **Publish.**
4. If Firebase shows a red error, copy the exact message and send it to me. It means the rules need fixing.

## Part 3: Put the code on GitHub
The project has about 160 files. GitHub's drag-and-drop upload in the browser only takes about 100 files at a time, so use **GitHub Desktop** (easiest) or upload in batches.

**Option A (recommended): GitHub Desktop**
1. Make a free account at https://github.com. Install **GitHub Desktop** from https://desktop.github.com and sign in.
2. Unzip the Wisora zip somewhere you can find it (for example `Documents/wisora`). Open the unzipped folder and check it contains `package.json` directly inside (not another folder around it).
3. In GitHub Desktop: **File → Add local repository → Choose…** and pick that folder. When it says it isn't a Git repository, click **create a repository** and then **Create repository.**
4. You will see all the files listed under **Changes.** Type `First version` in the summary box and click **Commit to main.**
5. Click **Publish repository.** Name it `wisora` and **tick "Keep this code private"**, then **Publish.**

**Option B: browser upload in batches (no install)**
1. On GitHub click **New repository**, name it `wisora`, choose **Private**, create it, then click **uploading an existing file.**
2. Upload in several rounds, each **under 100 files**, and commit after each round. Dragging a *folder* keeps its structure. Suggested rounds: (1) all the loose files at the top level, plus the `public`, `samples`, `tests`, `tests-rules` and `.github` folders; (2) `src/app`; (3) `src/components`, `src/config` and `src/lib`; (4) each folder inside `src/features` (split into more rounds if GitHub says you have too many).
3. **Hidden folders:** `.github` (and files like `.gitignore`) start with a dot. On a Mac press **Cmd + Shift + .** in Finder to show them. If `.github/workflows/ci.yml` doesn't arrive, use **Add file → Create new file**, type `.github/workflows/ci.yml` as the name, and paste the contents of that file from the zip.

**Then check the automatic tests**
1. Click the **Actions** tab. A workflow named **CI** should start by itself. If the tab is empty, the `.github` folder didn't upload (see above).
2. It has two jobs: **check** (lint, type checks, unit tests, build) and **rules** (the security-rules tests in a Firebase emulator).
3. Wait a few minutes. **Green tick = passed. Red cross = failed.** Click a failed job to see the error text.
4. **Send me the result**, and the text of any red job. The `rules` job has never been run by anyone, so a failure there is expected and tells me exactly what to fix.

> Never upload real bank statements, exports, or your `.env.local` file to GitHub. The included `.gitignore` already protects `.env.local`.

## Part 4: Put the app online with Vercel
1. Make a free account at https://vercel.com (sign in with GitHub). **Add New → Project →** pick your `wisora` repository → **Import.**
2. Before clicking Deploy, open **Environment Variables** and add these, copying each value from the Firebase page in Part 1 step 5:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_FIREBASE_API_KEY` | the `apiKey` |
   | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | the `authDomain` |
   | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | the `projectId` |
   | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | the `storageBucket` |
   | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | the `messagingSenderId` |
   | `NEXT_PUBLIC_FIREBASE_APP_ID` | the `appId` |

   These identify your project; they are not passwords.
3. Click **Deploy.** When it finishes, Vercel shows your address (like `wisora-xyz.vercel.app`).
4. **Allow that address to sign in.** Back in Firebase: **Authentication → Settings → Authorized domains → Add domain,** and add your Vercel address (without `https://`).

## Part 5: Test it for real
1. Open your Vercel address. Create an account with an email and password, and finish the short setup.
2. Go to **Settings → Self-test → Run self-test.** Every line should say **Pass.** Anything that says **Fail** needs fixing before you trust the app. In particular:
   - "Invalid data is rejected", "Unknown paths are blocked" or "Other people's data is blocked" failing means the rules from Part 2 are **not** in force.
   - "Data is cached on this device" may fail on the first run; open a few screens, then run it again.
3. Tap **Copy report** and paste it to me.
4. Then work through `BETA_CHECKLIST.md`. The ones that matter most:
   - **Offline test.** On your phone, open the app, switch on airplane mode, add an expense and tick a habit. Close and reopen the app (still offline): are they still there? Switch airplane mode off: does the status pill change from "Offline · n waiting" to "Synced"?
   - **Import test.** Try `samples/sample-statement.csv` first, then a real statement from your bank.
5. **Install it on your phone.** In Chrome (Android) use the menu → **Install app / Add to Home screen.** On iPhone, use Safari → Share → **Add to Home Screen.**

## If something goes wrong
- **"Firebase is not configured" on the site:** the environment variables in Vercel are missing or misspelled. Fix them, then in Vercel use **Deployments → Redeploy.**
- **You can sign up but then see errors loading data:** the rules (Part 2) were not published, or Firestore was not created.
- **Sign-in popup or login fails with "unauthorized domain":** do Part 4 step 4.
- **CI shows red:** open the failed job, copy the last 30 lines of text, and send them to me.
- **Anything else:** tell me exactly what you did, what you expected, and what happened, plus the self-test report.

## Running it on your own computer instead (optional, technical)
Install Node.js 22, then in the project folder: `npm install`, copy `.env.example` to `.env.local` and fill it in, then `npm run dev`. Run `npm run check` for all automated checks and `npm run test:rules` for the rules tests (needs Java).

## Keep your real data safe
- Test with made-up data until the self-test passes and the checklist is done.
- Draft Privacy Policy and Terms pages exist but have **not** been reviewed by a lawyer. Do not invite other people to use the app until that is done.
- Export your data from **Settings** now and then.
