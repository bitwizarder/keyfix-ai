# KeyFix AI 1.4.0 release checklist

## Before publishing

1. Run `npm test`, `npm run check`, and `npm run build:all` on Node.js 22 or newer.
2. Test `dist/chromium` in Chrome and `dist/firefox` in Firefox.
3. Confirm the popup font, Persian Legacy/Standard/Auto layouts, suggestions, context menu, per-site toggle, shortcut management, and Undo behavior in supported text fields.
4. Inspect both generated `manifest.json` files and confirm the version is `1.4.0`.
5. Create the browser ZIPs from the contents of each distribution directory, keeping `manifest.json` at the ZIP root.

## GitHub

1. Commit the release on `feature/v1.4.0-cross-browser`.
2. Push the branch and open a pull request into `main`.
3. Merge after CI passes.
4. Pull the updated `main`, create the `v1.4.0` tag, and push the tag.
5. Create a GitHub Release for `v1.4.0`, use the `CHANGELOG.md` notes, and attach both browser ZIPs.

## Firefox Add-ons (existing listing)

1. Open the existing KeyFix AI add-on in the AMO developer dashboard. Do not create a new add-on.
2. Upload the ZIP created from `dist/firefox`.
3. Keep the existing add-on ID `keyfix-ai@bitwizarder.dev`.
4. Review the validator output and resolve any errors before submitting.
5. Explain the new `contextMenus` permission as being used only to add a selected-text correction command to the right-click menu. Explain that `storage.local` stores the user's local list of sites where the extension is disabled.
6. Confirm the data-collection declaration remains accurate: text is processed locally and is not sent to the developer or a remote service.
7. Submit the version for review.

## Chrome Web Store

1. Open the existing KeyFix AI item in the Chrome Web Store Developer Dashboard, if one has already been published.
2. Upload the ZIP created from `dist/chromium` as a new package for that same item; do not create a duplicate listing.
3. Review the permissions/privacy declarations. Explain `contextMenus`, `activeTab`, and `storage` accurately.
4. Update the listing text only if the existing listing needs to mention the new context-menu and per-site controls.
5. Submit the updated package for review.

If KeyFix AI has not yet been published in the Chrome Web Store, use the first-publication flow instead of the existing-item update flow.

## Packaging with PowerShell

Run from the repository root after `npm run build:all`:

```powershell
Compress-Archive -Path .\dist\firefox\* -DestinationPath .\dist\KeyFix-AI-Firefox-v1.4.0.zip -Force
Compress-Archive -Path .\dist\chromium\* -DestinationPath .\dist\KeyFix-AI-Chromium-v1.4.0.zip -Force
```

The `manifest.json` file must be at the root of each ZIP, not nested inside another folder.
