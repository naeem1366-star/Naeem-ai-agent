# EMA Junior 4.3 merged staging build

Built from the supplied 4.2-to-4.3 patch on top of the current EMA 4.2 source baseline, then re-applied the academy-specific changes (no legacy family approval flow and no legacy automatic study credits).
The browser build is isolated from production. The live Supabase/Postgres API includes a session-bound garage handler. Free-car selection is supported; the web bridge also serves the 4.3 motors.webp catalogue image. SQLite motorStore is not deployed.
Premium car purchases remain disabled until a creator-earned credit wallet is integrated; all 14 cars can be test-driven in the isolated track. Free cars, garage selection and test-drive track are intended to be available.
