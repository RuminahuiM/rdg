# ADR 0004: Run the AI maintenance agent on the maintainer's Claude subscription

| | |
| --- | --- |
| Status | Accepted |
| Date | 2026-12-11 |
| Decider | RuminahuiM |

## Context

RDG is maintained by one person, supported by an AI agent: the maintainer labels an issue with `auto-maintain`, the agent (Claude Code through `anthropics/claude-code-action`) works on a branch and opens a pull request, and the maintainer reviews it. The agent needs credentials for the model. RDG has no budget; the agent should cause as little extra cost as possible, and the credential must not give access to anything beyond the model.

The action supports three ways to reach a Claude model: an API key (billed per token), an OAuth token of a Claude subscription (`claude setup-token`; runs count against the subscription and share its usage limits with the owner's own use), or a cloud provider (Amazon Bedrock, Google Cloud, Microsoft Foundry) with OIDC federation, billed by that provider. Open-source models that run on own hardware are not supported by the action; they would need another agent tool.

## Decision drivers

- No or little extra cost for a project without budget
- Predictable cost: no surprise bills from a run that loops
- Simple setup for one maintainer
- The credential is a secret of the repository, scoped to the model, and can be revoked
- Good results on real maintenance tasks

## Considered options

1. **OAuth token of the maintainer's Claude subscription**
2. **Claude API key with a spending limit**
3. **Cloud provider (Microsoft Foundry) with OIDC**
4. **Self-hosted open-source model**

| Criterion | Subscription token | API key | Cloud provider | Self-hosted model |
| --- | --- | --- | --- | --- |
| Extra cost | none (subscription exists) | per token | per token, on the Azure bill | hardware or GPU hosting |
| Cost limit | the subscription's usage limits | spending limit in the Console | Azure budget alerts | fixed hardware cost |
| Secret in the repository | yes (token, revocable) | yes (key, revocable) | no (OIDC) | depends |
| Setup | `claude setup-token`, one secret | key, one secret, limit | model deployment, federation, app | model hosting plus another agent tool |
| Supported by claude-code-action | yes | yes | yes | no |
| Downsides | shares limits with own use; tied to one person; long-lived token | costs per run | more setup, costs | quality, effort |

## Decision

Option 1: the agent runs with an OAuth token of the maintainer's Claude subscription, stored as the repository secret `CLAUDE_CODE_OAUTH_TOKEN` and passed as `claude_code_oauth_token`. Every run is capped (`--max-turns`, `timeout-minutes`, one run at a time).

Option 2 is the fallback: if the token does not work reliably in GitHub Actions or the shared limits get in the way, the workflow switches to `anthropic_api_key` with a spending limit in the Console. That change is one input and one secret.

## Consequences

**Positive**

- No extra cost for the project.
- Runaway runs cannot create a bill; at worst they use up the maintainer's limits for a while.

**Negative**

- Agent runs and the maintainer's own use share the subscription's limits.
- The token belongs to one person; another maintainer would need their own token or an API key. This fits a one-person project but is not a team setup.
- The token is long-lived. It is stored only as a repository secret, is never printed, and is revoked and recreated if it may have leaked.
- Usage per run is not billed separately; it is recorded from the run log for the evaluation.

## Links

- [Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions)
- [ADR 0003: Use GitHub Flow for branching](0003-branching-github-flow.md)
