# StudyDesk for Windows x64 · 0.3.1
Independent modification of Aula © 2026 Luum Labs, AGPL-3.0-only. Modified 2026-12-09. Changes include separate storage, multilingual study, tutors, backups, mock exams, written grading, disabled upstream updates and paused restored automations. Historical documents may describe Aula. Do not publish with upstream credentials or feeds.

On Windows use Node 24.20+, Python 3.11+, Go per native/tsnet/go.mod and npm ci and npm exec electron -- --version to provision Electron. Run npx electron-vite build. In native/tsnet run go build -mod=readonly -trimpath -ldflags="-s -w -buildid=" -o aula-tsnet.exe . with CGO_ENABLED=0 and GOARCH=amd64. From the project root use a new work directory outside the tree. Copy vendor into WORK/package/node_modules, then copy out, resources and package.json into WORK/package. Run the following with WORK replaced by its absolute path.

    npx asar pack WORK/package WORK/public.asar --unpack "{aula-mcp.js,ingest-worker.js,json-*.js,protocol-*.js,relay-*.js,seed-*.js}" --unpack-dir resources
    node scripts/build/studydesk.mjs WORK/StudyDesk.exe
    python scripts/build/public_rc.py WORK native/tsnet/aula-tsnet.exe

The archive includes the selected runtime dependencies in vendor. This procedure targets functional rebuilding, not byte-identical output. RC2 uses a locally rebuilt native helper. Run python scripts/build/native_notices.py after building the helper, with Go on PATH. Scan the binary and sources with govulncheck before packaging.

The reviewed Windows helper digest is for Go 1.27.5 windows/amd64 with CGO_ENABLED=0, no VCS stamp. Use -buildvcs=false when building from a Git checkout. Re-audit any change in binary hash before updating the digest.

RC10 Windows installer: from the source root run .\scripts\build\setup.ps1 -Work WORK after public_rc.py finishes. Use Windows x64 with .NET Framework 4.8 and the included Framework64 C# compiler. The executable embeds the verified ZIP and its digest. It installs a separate folder and versioned shortcuts per user. No elevation or update service. For isolated smoke tests only, create an empty directory containing .studydesk-test and launch the installer with --test-root followed by that directory. This redirects files and shortcuts and skips the form.

RC10 setup.ps1 requires Python 3.11+ for setup_payload.py. It creates StudyDesk-release.json with the installer SHA-256. Test mode registers only a temporary per-build HKCU Software test key outside Windows Installed Apps. Invoke the registered command to test removal. Public GitHub releases must use vX.Y.Z or vX.Y.Z-rc.N and include StudyDesk-Setup-x64-X.Y.Z[-rc.N].exe. Online checks are restricted to toby601/StudyDesk. Never publish the verification workspace.

Signing is optional for rebuilding. Use your own Ed25519 key for a fork and replace the embedded public key before building. The upstream private key is never shipped. Run node scripts/build/sign.cjs WORK with the PKCS8 DER key as base64 on stdin. Unsigned manifests are rejected.
