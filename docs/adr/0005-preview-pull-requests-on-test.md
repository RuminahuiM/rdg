# ADR 0005: Deploy pull requests to the test environment before the merge

| | |
| --- | --- |
| Status | Accepted |
| Date | 2026-12-14 |
| Decider | RuminahuiM |

## Context

Since [ADR 0004](0004-ai-agent-authentication.md) an AI agent turns issues into pull requests. Until now a pull request reached the test environment only after the merge: CI (including end-to-end tests against the mocked API), review, merge, then `deploy-test.yml`. The maintainer could read the code but not try the change in the real web app before deciding about the merge. For changes to the web app or the engine, trying them is the faster and better check.

The test environment runs against the maintainer's own test tenant with invented data, in read-only mode. Its pipeline identity, however, can change Azure resources and assign roles in the RDG resource group, and the subscription costs money.

## Decision drivers

- Try an agent's change live, then review the code, then merge
- As automatic as possible: no extra step between the agent's pull request and the preview
- Unreviewed code must not change infrastructure or role assignments, and must not run with the pipeline's rights beyond deploying itself
- Forks of the public repository must never reach Azure
- Little new infrastructure and no extra running cost

## Considered options

1. **No preview** (status quo): test only after the merge.
2. **Mock preview**: build the web app with the mocked API for every pull request and publish it without Azure.
3. **Separate preview area** in the test installation: a named Static Web Apps environment and a deployment slot of the Function App, linked to each other.
4. **Pull request on test**: deploy the pull request's code into the existing test environment; infrastructure only after the merge.

## Decision

Option 4, decided by the product owner on 14.12.2026: the test tenant may be touched by unreviewed code; the gate before `main` stays the review.

| Criterion | 1 No preview | 2 Mock | 3 Preview area | 4 PR on test |
| --- | --- | --- | --- | --- |
| Live with real sign-in, API and tenant data | no | no | web app and API | web app, API and runbooks |
| New infrastructure | none | hosting for the mock site | slot, named environment, redirect URI | none |
| Effort | none | small | large | medium |
| Test equals `main` at all times | yes | yes | yes | no, while a preview runs |

How it works (`preview.yml`):

- **Trigger**: the CI of a pull request finished green. Automatic for the agent's branches (`claude/...`); any other pull request of this repository by hand (Run workflow with its number). Forks never: their CI runs list no pull request, and the decision (`Get-RdgPreviewDecision`) checks the head repository again.
- **What is deployed**: the bundle is built from the pull request's head in a job without secrets. The deploy job replaces the bundle's `deploy/` and `infra/` with those of `main`, reads the OpenTofu outputs of the current state (`Deploy-Rdg.ps1 -Step Outputs`) and deploys runbooks, API and web app. Nothing is planned or applied.
- **Guarded paths**: a pull request that changes `infra/`, `deploy/`, `bootstrap/` or `.github/` gets no preview but a comment, because those changes would not take effect or would run unreviewed with the pipeline's rights.
- **Feedback**: the pull request gets a comment with the address, the version (`<next>-pr<number>.<run>`) and the commit.
- **Back to main**: the merge deploys `main` as before; `preview-close.yml` starts `deploy-test` for `main` when a pull request with a preview is closed without merging.

## Consequences

**Positive**

- The maintainer tests the agent's result where it will run, with sign-in, API and the test tenant, before the merge; the review decision rests on behaviour, not only on code.
- No new Azure resources and no running cost.
- Infrastructure and role assignments still change only from reviewed code on `main`.

**Negative**

- Unreviewed code runs in the test environment with the managed identities' rights in the test tenant (read-only mode: reading users and groups) and its web configuration (routes, roles) goes live there. Accepted for the test tenant; a production installation never gets previews.
- One preview at a time: the last previewed pull request runs on test until `main` is deployed again; two open agent pull requests overwrite each other.
- While a preview runs, test does not show `main`. The release workflow builds and tests its own bundle, so a release is not affected.
- A pull request that needs an infrastructure change can't be previewed; it is reviewed on code and tried after the merge.
- The environment `test` still accepts only `main` and `v*` tags: the preview runs from `main` (`workflow_run`), so the token request is the same as before ([ADR 0001](0001-deploy-test-environment-with-github-actions.md)); what changes is which code it deploys.

## Links

- [GitHub Docs: Events that trigger workflows, workflow_run](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run)
- [Microsoft Learn: Preview environments in Azure Static Web Apps](https://learn.microsoft.com/azure/static-web-apps/preview-environments)
