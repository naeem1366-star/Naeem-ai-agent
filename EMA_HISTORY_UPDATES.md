# EMA chat history and update notices

This feature branch adds the following behavior without changing the FastStream 151 baseline:

- Start every newly created app session with a fresh, empty chat. Older chats remain available from the sidebar.
- Keep the sidebar's previous-chat list collapsed by default. Expanding it reveals up to eight recent conversations, each with a concise title and a one-line preview.
- Generate conversation titles locally from the first user request; do not make an extra AI request or delay the chat response.
- Retain conversation history for ten days based on the last update. Expired conversations are pruned locally and deleted from the signed-in user's cloud history.
- On app entry, asynchronously check the current EMA release manifest and the live model catalog. Compare model IDs against the previously saved catalog snapshot and show a centered in-app notice only for newly detected models or a newer app release.
- Run update checks in background coroutines. They must not block first render, chat input, or message streaming.
- The initial catalog fetch establishes a baseline and does not announce every existing model as new.

Preview APKs are built in isolation by `.github/workflows/ema-agent-preview.yml`; this workflow uploads an artifact only and never publishes a release or deploys the website.
