# Feature Spec: Exchange Credentials And Secret Handling

## Goal

Allow the operator to register exchange API credentials safely, validate permission scope, and prevent credential misuse.

## Scope

- In scope: encrypted storage references, validation workflow, permission checks, environment separation
- Out of scope: live order placement logic

## User Stories

- As an operator, I want to register exchange credentials without exposing raw secrets in logs or UI.
- As an operator, I want the system to verify whether a key is read-only, trade-enabled, or unsafe.

## Requirements

- Credentials must never be returned in plaintext after initial submission.
- The system must track exchange, account label, environment, and permission profile.
- Keys with withdrawal permissions must be rejected for MVP if the exchange allows that validation.
- Test and live credentials must be isolated.

## Data Model Impact

- `exchange_accounts`
- `secret_references`
- `credential_validation_events`

## API Impact

- `POST /exchange-accounts`
- `POST /exchange-accounts/:id/validate`
- `GET /exchange-accounts`

## UI Impact

- Exchange account form
- Validation result banner
- Environment badge and last-validated timestamp

## Risk And Controls

- Risk: secret leakage through logs or error payloads
- Control: redact secrets at process boundary and centralize secret resolution
- Risk: wrong environment key used in live workflows
- Control: hard environment tagging and policy checks

## Acceptance Criteria

- Stored credentials are represented only by encrypted records or external secret references.
- Validation clearly reports unsupported or unsafe permissions.
- Live and paper credentials cannot be mixed accidentally.

## Test Plan

- Unit tests for redaction and permission validation
- Integration tests for create and validate flows
- Negative tests for unsafe permission sets

## Dependencies

- Secret manager or encrypted database field strategy
- First exchange adapter capability map

## Rollout Plan

- Local encrypted storage for development
- Managed secrets provider for cloud environments