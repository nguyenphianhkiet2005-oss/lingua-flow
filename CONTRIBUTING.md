# Contributing to LinguaFlow

LinguaFlow is a local-first, multilingual Dual Mastery project. Keep the guest workflow usable without Supabase, an account, or paid API credentials. Do not publish lesson drafts until the Content Passport and Copyright Guard requirements pass.

## Development

```text
npm install
npm run dev
```

Before opening a change, run:

```text
npm run lint
npx tsc --noEmit --incremental false
npm run build
git diff --check
```

## Product boundaries

- Do not add mandatory login, subscriptions, billing, or silent cloud upload.
- Do not fabricate learning metrics or present sample data as user activity.
- Keep source, target, native, interface, and explanation languages independent.
- Do not expose server-only keys in browser code.
- Preserve local data during migrations and provide an export/recovery path.
- Clearly label unavailable integrations and do not claim unverified language or video support.
- Keep language objectives separate from subject objectives and derive progress from actual responses.
- Include source, rights, license, attribution, and review metadata for educational content.
- Never treat AI-generated text as factual verification or legal clearance.

## Licensing direction

The proposed direction is AGPL-3.0 for original application code and CC BY 4.0 for original educational content. This is not a relicensing action: contributors must preserve third-party licenses and ownership until the repository-wide audit and Founder approval are complete.

## Pull requests

Describe the user flow changed, the checks run, browser limitations, and any required external configuration. Never commit `.env.local`, service-role credentials, staged build output, or personal learning data.
