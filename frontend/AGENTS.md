<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Local development

```bash
cd frontend
npm ci --cache .npm-cache
npm run dev          # predev → sync-zama-sdk
npm run lint
npm run build        # prebuild → sync-zama-sdk
```

### Zama Relayer SDK

Legacy Sepolia confidential milestones lazy-load the v0.4 Zama SDK from `/zama/*` (see
`src/lib/fhe.ts`). Assets are synced by `scripts/sync-zama-sdk.mjs` from
`@zama-fhe/relayer-sdk` on dev/build, with a fallback to existing `public/zama/` when
`node_modules` is missing.

The BSC/FHEVM v0.14 payroll route uses `@zama-fhe/react-sdk` instead. The same sync script
copies the self-contained v0.14 `encrypt.worker.js` to `public/zama-v14/`, and
`next.config.ts` serves it with COEP/CORP headers matching the cross-origin-isolated payroll
pages. Without those headers Chromium fails the dedicated worker before it posts ready and the
SDK silently falls back to main-thread encryption.
`ZamaProvider` is scoped to `app/confidential/payroll/layout.tsx` so transport-key warmup and
worker startup do not affect legacy non-payroll routes.

### wagmi / RainbowKit

`.npmrc` enables `legacy-peer-deps` until RainbowKit 3 supports wagmi 3 natively. Do not pass
`--legacy-peer-deps` manually — CI and local installs read `.npmrc`.
