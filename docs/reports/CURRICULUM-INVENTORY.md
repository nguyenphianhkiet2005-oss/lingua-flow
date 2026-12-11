# Curated curriculum inventory

This inventory records the structured lesson data added in the current quality pass. All records remain `pending_review`; none is automatically published.

## Curated lesson counts

| Group | Curated lessons | Vocabulary | Custom exercises |
|---|---:|---:|---:|
| General English A0 | 5 | 40 | 40 |
| General English A1 | 5 | 40 | 40 |
| General English A2 | 5 | 40 | 40 |
| IT/Cybersecurity (Technology) | 5 | 40 | 40 |
| Business | 5 | 40 | 40 |
| Science | 5 | 40 | 40 |
| General English B1–C2 extension | 8 | 64 | 64 |
| **Total** | **38** | **304** | **304** |

Every curated record contains eight vocabulary entries with Vietnamese meaning, pronunciation, and example; eight lesson-specific exercises with answer explanations; Vietnamese explanation; grammar; sentence structure; pronunciation guide; practical examples; real-world application; and review activities. The `subjectObjectives` array is intentionally empty for General English so General English is not presented as Subject Mastery.

## Local preview paths

Use `http://localhost:3000/preview`, then open a card. Preview links include `?preview=1`; pending lesson routes without this explicit local-preview query are unavailable.

Representative paths:

- `/academy/general-english/draft-a0-personal-details?preview=1`
- `/academy/general-english/draft-daily-routines?preview=1`
- `/academy/general-english/draft-past-weekend?preview=1`
- `/academy/technology-cybersecurity/draft-computer-systems?preview=1`
- `/academy/technology-cybersecurity/draft-cybersecurity?preview=1`
- `/academy/business-foundations/draft-entrepreneurship?preview=1`
- `/academy/business-foundations/draft-revenue-profit?preview=1`
- `/academy/science-discovery/draft-solar-system?preview=1`
- `/academy/science-discovery/draft-human-brain?preview=1`

The complete machine-readable inventory is [lesson-content.ts](../../src/lib/academy/lesson-content.ts). Automated tests assert at least 30 curated records, eight unique exercise prompts per record, eight vocabulary entries per record, and structured fields.

## Remaining editorial work

Human review, rights confirmation, CEFR editorial review, and publication decisions are still required. The source reference for these original drafts points to the repository and explicitly states that maintainer review is required; it is not presented as an external educational source.
