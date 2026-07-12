# electron-crash

Minimal reproduction demonstrating that an invalid `electronLanguages` entry in an `electron-builder` configuration produces a packaged Electron application that crashes the renderer process with a native access violation (`STATUS_ACCESS_VIOLATION`, `0xC0000005` / exit code `-1073741819`) when rendering certain native form controls.

The build succeeds without any warning or error, even though the resulting package contains no locale files.

Here's a screen recording of the crash:

[<video src="https://github.com/poran-dip/electron-crash/raw/main/recording.mp4" controls width="600"></video>
](https://github.com/user-attachments/assets/f668f9be-f8f5-45a2-89b0-cc5120a0c897)

([direct link](./recording.mp4) if the embed doesn't load)

## The issue

Using:

```json
"electronLanguages": ["en"]
```

produces a successful build, but the packaged application crashes at runtime.

Changing the configuration to:

```json
"electronLanguages": ["en-US"]
```

or removing `electronLanguages` entirely resolves the issue.

## Environment

- Electron: `43.1.0`
- electron-builder: `26.15.3`
- Windows: `10.0.26200`

Renderer crash confirmed via:

```text
RENDERER GONE: crashed -1073741819
```

This was confirmed as a **renderer process** crash, not a GPU process crash, via the `render-process-gone` event (as opposed to `child-process-gone` with `type: "GPU"`).

## Reproduction

1. Clone this repository.
2. Run:
   ```bash
   pnpm install
   ```
   (or `npm install`)
3. Build the application:
   ```bash
   pnpm build
   ```
4. Launch:
   ```text
   release/win-unpacked/electron-crash.exe
   ```
5. Observe that the renderer process immediately crashes:
   ```text
   RENDERER GONE: crashed -1073741819
   ```
6. Inspect the packaged application:
   ```bash
   release/
   └── win-unpacked/
       └── locales/
   ```
   The `locales` directory is completely empty.

## Confirming the fix

Modify `package.json`:

```diff
- "electronLanguages": ["en"],
+ "electronLanguages": ["en-US"],
```

Rebuild and rerun.

The renderer no longer crashes, the application works normally, and the `locales/` directory is populated with the expected locale files.

Removing `electronLanguages` entirely also fixes the issue.

## Observations

The following behavior is consistently reproducible:

| Configuration  | Build       | `locales/` | Runtime          |
| -------------- | ----------- | ---------- | ---------------- |
| `["en"]`       | ✅ succeeds | empty      | renderer crashes |
| `["en-US"]`    | ✅ succeeds | populated  | works normally   |
| option omitted | ✅ succeeds | populated  | works normally   |

The minimal reproduction consists of a single native form control:

```html
<input type="number" />
```

The renderer crashes immediately after interacting with the control.

Similarly:

```html
<input type="date" />
```

crashes immediately when rendered.

A plain text input:

```html
<input />
```

does **not** crash.

## Possible cause

Electron ships locale files using names such as:

```text
en-US.pak
```

rather than:

```text
en.pak
```

It appears that `electron-builder` filters locale files using the values supplied in `electronLanguages`.

When `"en"` is specified, no matching locale file exists, so the packaged application is produced with an empty `locales/` directory instead of reporting an invalid configuration.

My hypothesis is that Chromium later crashes while rendering locale-dependent native widgets when the required locale resources are unavailable. Regardless of the exact Chromium failure mode, the configuration itself is invalid and could be detected during packaging.

## Files included

This repository intentionally contains only the minimum required to reproduce the issue:

- `package.json` — `electron-builder` configuration
- `electron/main.js` — minimal Electron main process
- `electron/index.html` — contains only `<input type="number">`

## Expected behavior

`electron-builder` should validate the values supplied to `electronLanguages` against the locale files available for the target Electron version.

For example, the build could fail with an error such as:

```text
Unknown Electron locale: "en"

Did you mean "en-US"?
```

or otherwise indicate that no matching locale files were found.

Producing a packaged application with an empty `locales/` directory that later crashes the renderer process makes the underlying configuration error extremely difficult to diagnose.
