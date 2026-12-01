# KeyFix AI — Release Guide

This document describes the repeatable release process for Firefox and Chromium.

## 1. Prepare the release

1. Update the project version in `package.json`.
2. Update `CHANGELOG.md` with the changes.
3. Review the Firefox and Chromium manifest templates.
4. Confirm the Firefox add-on ID remains `keyfix-ai@bitwizarder.dev`.
5. Run the following commands from the repository root:

```powershell
npm test
npm run check
npm run build:all
```

All tests and checks must pass before packaging.

## 2. Test the browser builds

Test the generated extensions from:

- `dist/firefox`
- `dist/chromium`

Verify the important features, permissions, popup, keyboard layouts, suggestions, context menu, per-site controls, shortcuts, and Undo behavior.

Inspect both generated `manifest.json` files and confirm their versions match `package.json`.

## 3. Create release ZIP files

Run:

```powershell
.\scripts\package.ps1
```

The script reads the version from `package.json`, checks both generated manifests, creates the ZIP files, and verifies that:

- `manifest.json` is at the ZIP root.
- ZIP entry paths use forward slashes.
- Both browser packages were created successfully.

Output files are created in the repository root:

- `KeyFix-AI-firefox-v<VERSION>.zip`
- `KeyFix-AI-chromium-v<VERSION>.zip`

Do not use `Compress-Archive` for these release packages.

## 4. Git and GitHub

1. Confirm the working tree and current branch:

```powershell
git status -sb
git branch --show-current
```

2. Commit and push the intended release changes.
3. Merge the release branch into `main` through the project's normal review process.
4. Update local `main`:

```powershell
git switch main
git pull --ff-only origin main
```

5. Before creating a version tag, check whether it already exists:

```powershell
git tag --list "v<VERSION>"
```

If the tag already exists, inspect it. Do not move or overwrite an existing release tag without reviewing the release history.

6. If the tag does not exist, create and push it:

```powershell
git tag -a v<VERSION> -m "KeyFix AI v<VERSION>"
git push origin v<VERSION>
```

7. Create the GitHub Release and attach both ZIP files. Use the relevant `CHANGELOG.md` notes.

## 5. Firefox Add-ons (AMO)

For an existing listing:

1. Open the existing KeyFix AI add-on in the AMO Developer Hub.
2. Upload `KeyFix-AI-firefox-v<VERSION>.zip`.
3. Keep the existing add-on ID.
4. Review validation results and resolve errors and warnings where possible.
5. Review permission and data-collection declarations.
6. Submit the version for review.

Explain permissions accurately. Text correction is processed locally; do not claim that user text is sent to a remote service if it is not.

## 6. Chrome Web Store

For an existing listing:

1. Open the existing KeyFix AI item in the Chrome Web Store Developer Dashboard.
2. Upload `KeyFix-AI-chromium-v<VERSION>.zip`.
3. Review permissions and privacy declarations.
4. Submit the updated package for review.

If the extension has not previously been published there, follow the first-publication process instead.

## 7. Final verification

Before announcing the release, verify:

- Tests and static checks passed.
- Both browser builds were generated.
- Both ZIP files were created and validated.
- The GitHub tag points to the intended release commit.
- The correct ZIP was uploaded to each store.
- Store review and publication status are recorded.
