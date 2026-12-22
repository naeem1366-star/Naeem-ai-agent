# Nick Game Studio

A standalone Android game-creation app for children, developed separately from EMA Junior and the main EMA app.

## Product goal
A child can describe a game in Persian or another supported language, optionally dictate the idea, choose a visual style, generate a playable 2D prototype, test it, and iterate by chatting with the creator assistant.

## Planned capabilities
- Text and speech-to-text game brief
- Guided idea builder for genre, hero, world, objective, controls, obstacles, rewards, and levels
- AI-assisted game design and safe code generation
- Sandboxed playable preview with touch controls
- One-tap test, revise, save, duplicate, and export/share
- Starter templates: platformer, maze, quiz, endless runner, puzzle, top-down adventure
- Child-safe content checks for prompts and generated content
- Offline starter templates; online AI generation when service is configured
- Persian-first RTL interface

## Important integration boundary
This is a separate application and codebase area. It does not replace Aippy, claim access to Aippy's private engine/API, or modify EMA Junior's chat. Aippy remains a separate external app. Nick Game Studio will implement its own game creation pipeline.

## Build status
Initial standalone Android project scaffold and product specification. AI generation backend, robust game runtime, save/export pipeline, and release signing are subsequent milestones.
