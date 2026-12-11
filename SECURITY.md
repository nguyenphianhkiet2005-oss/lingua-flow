# Security policy

## Scope

Report vulnerabilities in the application, browser extension, local persistence, content validation, or authentication scaffolding. Do not include secrets, private media, personal learning records, or production credentials in reports.

## Reporting

Use a private repository security advisory or contact the maintainers before public disclosure. Include a minimal reproduction, affected commit/file, impact, and safe mitigation when possible. Do not probe production systems or attempt data access beyond your own test account.

## Project controls

- Secrets remain server-side and `.env*` files are ignored except `.env.example`.
- User media and local learning data are not uploaded automatically.
- Content publication requires deterministic metadata validation and human review.
- Dependency and license changes require review; third-party licenses are not changed by this project.
- Do not bypass authentication, DRM, platform access controls, or repository security rules.
