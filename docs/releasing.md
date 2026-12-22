# Releasing

The `Release` workflow builds installers for a version tag and puts them in a draft GitHub
release. Installed apps read their update manifest from the published releases of the repository
named in `package.json`.

## First release of a fork

Change the repository in `package.json` (`homepage`, `repository`, `bugs`) to your own. This decides where installed apps look for updates and
which links the app shows. The workflow stops when `repository` does not match the repository it
runs in.

If the app should be installable next to another build of it, also change `appId` in
`electron-builder.yml` and `name` in `package.json`. The name decides the settings folder.

## Each release

1. Set the version: `npm version <version> --no-git-tag-version`.
2. Move the entries under `Unreleased` in `CHANGELOG.md` to a heading for the version, commit, and
   merge to `main`.
3. Tag that commit `v<version>` and push the tag.
4. Wait for the workflow, then install the build for your platform from the draft and log in to a
   server once. CI cannot do that part.
5. Publish the draft. Installed apps offer the update from then on.

## Signing

Without secrets the workflow makes unsigned builds: Windows shows a SmartScreen warning, macOS
refuses the first launch until the user allows it, and automatic updates do not install on macOS.

To sign and notarize the macOS builds, add these repository secrets:

| Secret              | Value                                                                       |
| ------------------- | --------------------------------------------------------------------------- |
| `CSC_LINK`          | Developer ID Application certificate, exported as `.p12` and base64-encoded |
| `CSC_KEY_PASSWORD`  | Password of that `.p12`                                                     |
| `APPLE_API_KEY_B64` | App Store Connect API key (`.p8`), base64-encoded                           |
| `APPLE_API_KEY_ID`  | Id of that key                                                              |
| `APPLE_API_ISSUER`  | Issuer id of the App Store Connect team                                     |

Windows signing is not set up.

## macOS manifest

arm64 and x64 are built on separate runners, because `npm ci` installs the native watcher binary
only for the machine it runs on. Each runner writes a `latest-mac.yml` listing its own files, and
`scripts/merge-mac-yml.mjs` combines them. Publishing one of the originals instead leaves the other
architecture without updates.
