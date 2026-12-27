# EMA Junior — Learning, Voice & Visual AI Architecture

Version 1.0 | 20 December 2026  
Status: researched architecture and vendor shortlist; no provider is connected or approved for child voice-data processing by this document alone.

## 1. Learning quality comes before model novelty

EMA Junior is not a chatbot with random quizzes. Each learning path must be designed around:
- Clear age-appropriate learning outcomes.
- Short explanations followed by active practice.
- Retrieval practice: learners recall, explain, solve or speak rather than only reread.
- Spaced review: revisit difficult vocabulary and concepts over increasing intervals.
- Interleaving: mix related skills once the learner has basic understanding.
- Immediate, kind, specific feedback that explains the next step.
- Mastery checks and adaptive difficulty, without punishing mistakes.
- Project-based tasks that connect learning to real things children can make or observe.

Use CEFR levels for language learning (Pre-A1 through C2 where appropriate), but map them to age-appropriate objectives rather than assuming age equals proficiency. For the 10–15 audience, default content should usually begin around Pre-A1/A1 and adapt from demonstrated ability.

## 2. Language-learning experience

### Listening
- Natural native-speaker audio, not robotic text-to-speech.
- Separate selectable accents where pedagogically useful (e.g. English US/UK; German standard German).
- Slow playback (0.75x and 0.9x) without pitch distortion where possible.
- Sentence-level replay, word highlighting synchronized to audio when timestamps are supported.
- Short listening tasks followed by comprehension questions.
- Avoid audio autoplay; the learner chooses to play it.

### Speaking
- Push-to-talk by default; no always-on microphone.
- Show the exact sentence or prompt before recording.
- Give supportive feedback on intelligibility, target sounds, word stress and rhythm.
- Never score a child's worth, intelligence or personality. A pronunciation score is a practice signal, not a grade.
- Allow retry and self-comparison; do not retain raw voice recordings longer than required.
- Provide a text or tap-based alternative for children who cannot or do not want to record audio.

### Vocabulary and grammar
- Teach words in meaningful phrases, images and short dialogues.
- Use retrieval cards, example sentences, contrast pairs and spaced repetition.
- Explain grammar with simple visual patterns and examples before terminology.
- Avoid translation-only lessons. Use Persian as scaffolding, then gradually increase target-language exposure.

## 3. Voice technology shortlist

Choose a provider per task and language, not one vendor for everything.

### A. Microsoft Azure AI Speech — first technical candidate for multilingual speech infrastructure
Potential uses:
- Speech-to-text for learner speech.
- Text-to-speech for natural lesson narration.
- Pronunciation Assessment for supported target languages.
- Locale-specific voices and speech configuration.

Why it is on the shortlist:
- Microsoft's current language-learning documentation describes pronunciation assessment, speech-to-text and text-to-speech for education scenarios.
- Its published language support includes Persian (fa-IR) for speech capabilities, but the currently listed pronunciation-assessment locales do not include Persian. Do not promise Persian pronunciation scoring unless a supported feature is independently verified.
- English and German pronunciation assessment are listed; this makes Azure a strong candidate for English/German speaking practice, subject to quality tests and regional availability.

Official documentation:
- https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-learning-overview
- https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support

### B. Speechace — specialist candidate for English pronunciation coaching
Potential uses:
- Word, sentence, syllable and phoneme-level English pronunciation feedback.
- Focused speaking exercises for US and UK English.

Why it is on the shortlist:
- Speechace describes its product as speech recognition designed for pronunciation and fluency assessment and documents phoneme-level feedback.
- Its basic offering is specifically limited to US/UK English; do not use it as a general multilingual engine.
- Run a blind quality evaluation against Azure before choosing it for production.

Official site:
- https://www.speechace.com/

### C. Natural TTS alternatives
Evaluate high-quality multilingual neural voices (including Azure neural voices and other reputable providers) with the same fixed set of child-safe lesson scripts. Compare naturalness, pronunciation, accent consistency, latency, language coverage, price, regional access, privacy terms and audio licensing. Never select by demo quality alone.

### D. Provider selection rule
No provider becomes production default until it passes:
1. Native-speaker review for each target language/accent.
2. Test set with beginner and intermediate learners' likely vocabulary.
3. Noise, microphone and device tests on low-cost Android phones.
4. Latency and failure/retry tests.
5. Data-processing, retention, deletion, subprocessors, residency and child-consent review.
6. Cost-per-completed-exercise calculation.

## 4. Visual learning and image models

Use visuals when they make a concept easier to understand:
- Science: labeled diagrams, process illustrations, anatomy at age-appropriate detail, space and ecosystems.
- Language: contextual scenes, object vocabulary, comic-style dialogues and visual word associations.
- Geography/history: maps, timelines, artifact illustrations and reconstructions clearly labeled as illustrations.
- Coding/robotics: block diagrams, flowcharts, component layouts and step-by-step project visuals.
- Art: original references, composition examples and guided creative prompts.

Visual generation rules:
- Prefer accurate diagrams and authored SVG/vector assets for concepts where labels, geometry or factual detail matter.
- Use image-generation models for illustrative scenes, story settings, visual prompts and creative projects—not as the source of factual truth.
- Any generated educational diagram must be checked by an editor or subject expert; image models can invent labels, anatomy, mechanisms and text.
- Do not generate realistic images of identifiable children or use a child's face/voice to create synthetic media.
- Keep image prompts free of personal data. Do not upload student photos or recordings to image providers.
- Provide alt text and a text explanation for every instructional image.

## 5. Educational AI tutor

The language model is a tutor/orchestrator, not the curriculum authority.
- Lesson objectives, source material, answer keys and assessment rubrics are authored and versioned by the curriculum system.
- The model may explain, give hints, generate safe practice variants and adapt wording to the learner's level.
- The model must not invent facts, curriculum completion, XP or assessment results.
- Grading of objective questions is deterministic on the server. Open-ended work uses a rubric and, where needed, human/guardian review.
- Use retrieval from approved lesson material; cite or identify the lesson section when explaining factual claims.
- The tutor should ask one focused question at a time and encourage the learner to reason.
- Keep the assistant identity clear. It is an AI learning companion, not a human teacher or private friend.

## 6. Child privacy and voice safety

- Voice is personal data and may be biometric data depending on processing. Treat it as sensitive by design.
- Obtain valid guardian consent before enabling cloud voice processing for a child; provide a no-recording alternative.
- Push-to-talk only; visible microphone state and immediate stop control.
- Do not use voiceprints for identity, emotion inference, personality assessment or advertising.
- Do not retain raw audio by default. If a short-lived processing buffer is necessary, document its duration and deletion behavior.
- Do not send voice clips to a general-purpose LLM unless a separate provider and child-data review approves the exact flow.
- Avoid collecting names, school, address, precise location or other identifying context in voice prompts.
- Do not expose a child's voice recording to other users.
- Provider contracts, age terms, data processing agreements, regional availability and deletion controls must be reviewed before launch.

## 7. Rollout order

1. Build curriculum and interactive lessons without requiring a microphone.
2. Add high-quality narrated audio for language lessons.
3. Add listening comprehension with replay and captions.
4. Pilot push-to-talk English pronunciation assessment with a small consented test cohort.
5. Add German pronunciation assessment after locale and native-speaker validation.
6. Add Persian speech input/output for accessibility and instruction only; do not claim pronunciation scoring until a suitable validated evaluator exists.
7. Expand to additional languages only after separate language-specific evaluation.

## 8. Acceptance criteria

- [ ] Every lesson has measurable objectives and a reviewed answer key/rubric.
- [ ] Lesson content is age-appropriate without being childish or intellectually watered down.
- [ ] Language lessons include listening, speaking, reading and writing over a complete course.
- [ ] Audio is natural, selectable and replayable; no autoplay.
- [ ] Accent and locale are explicit and consistent.
- [ ] Pronunciation feedback is specific, kind and pedagogically useful.
- [ ] Persian pronunciation scoring is not advertised unless independently validated.
- [ ] Generated visuals are fact-checked and accessible.
- [ ] Voice processing is off until consent and provider review are complete.
- [ ] No raw child voice is retained by default.
- [ ] The experience works without a microphone and on modest Android devices.
- [ ] Provider failure never blocks the learner from continuing through an alternative exercise.
