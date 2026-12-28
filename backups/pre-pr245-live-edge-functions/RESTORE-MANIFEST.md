# Pre-PR 245 deployed Edge Function source backup

Captured from Supabase project slfvjrekgomgilbbiyed on 2026-12-28 before PR 245 deployment.

- junior-city-v4-api: deployed version 33; entrypoint SHA-256 bee8adf5303c3700b243d227ca4790b0462d6e2984c9f8460e0ca805efc243b1
- junior-city-ai: deployed version 3; entrypoint SHA-256 e9464909965bfc619808ea2287088101e2da004f43da8a85b505db79fd542169

Each function's deployed source files are preserved in its respective directory.
This is a source-code rollback backup only; it is not a database/data backup.
To restore, deploy the preserved files to the matching Supabase function slug with the prior verify_jwt setting (false for both at capture time).
