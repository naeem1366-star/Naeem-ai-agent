# EMA Android 139 — agent model picker and provider logos

- Tapping any agent node opens that agent's model picker directly.
- Tapping the central EMA manager opens the manager model picker.
- The model picker lazily refreshes the callable catalog and supports searching by model name, ID, provider, or maker.
- Selecting a model updates that agent's override, which is sent with the next mission.
- Bundled provider SVG assets are included locally so logos do not depend on runtime network access.
- The manager picker is labeled explicitly and the search query resets after selection.

Validation still required: Android CI build, signed APK verification, and real-device interaction test.
