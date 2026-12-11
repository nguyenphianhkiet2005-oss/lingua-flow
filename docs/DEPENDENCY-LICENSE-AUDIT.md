# Dependency and ownership audit

Audited direct dependencies from `package.json` and installed package metadata on 2026-12-10. This is a metadata audit, not a legal opinion; transitive dependencies still need automated license tooling before distribution.

| Dependency | Installed version | Declared license |
| --- | ---: | --- |
| `@huggingface/transformers` | 4.3.2 | Apache-2.0 |
| `@supabase/ssr` | 0.12.7 | MIT |
| `@supabase/supabase-js` | 2.120.0 | MIT |
| `lucide-react` | 1.88.0 | ISC |
| `next` | 16.5.0 | MIT |
| `openai` | 7.71.0 | Apache-2.0 |
| `react`, `react-dom` | 19.3.1 | MIT |
| `wavefile` | 11.0.0 | MIT |
| `@tailwindcss/turbopack`, `tailwindcss` | 4.3.3 | MIT |
| `@types/node` | 20.19.43 | MIT |
| `@types/react` | 19.3.3 | MIT |
| `@types/react-dom` | 19.3.0 | MIT |
| `eslint`, `eslint-config-next` | 10.16.0 / 16.5.0 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |

The application currently has no repository license file. AGPL-3.0 for original code and CC BY 4.0 for original educational content remain proposals only. Do not relicense dependency code, model weights, YouTube content, user media, or third-party educational sources.

The audit found no committed `.env.local` or printed credential values. Secret scanning and dependency license automation remain recommended before public release.
