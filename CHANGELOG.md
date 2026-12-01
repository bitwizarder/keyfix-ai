# Changelog

All notable changes to KeyFix AI are documented here.

## [1.4.0] - 2026-12-01

### Added
- Added a localized right-click action to fix selected text in supported editable fields.
- Added a per-website enable/disable control; excluded hostnames are stored locally.
- Added a shortcut manager in the popup. Firefox can update the command shortcut on supported versions; Chromium opens its built-in shortcut settings.
- Added native `insertText` editing paths to preserve editor undo history where supported, with safe fallbacks.
- Added localized Persian and English context-menu labels.

### Improved
- Kept the shared Firefox and Chromium application code and browser-specific Manifest V3 backgrounds.
- Updated privacy and permissions documentation for context menus and local website exclusions.

### Notes
- Undo behavior depends on the target browser and editor. Custom editors may use their own editing model.
- The context-menu command acts on selected text inside supported editable controls; it does not modify ordinary webpage text.
