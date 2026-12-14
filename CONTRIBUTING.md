# Contributing

Working rules for RDG. Short on purpose: if something isn't covered here, follow the existing code, and if that doesn't help, decide and add the rule here.

## Workflow

RDG uses GitHub Flow ([ADR 0003](docs/adr/0003-branching-github-flow.md)). Every change, from a person or from the AI agent, takes the same path:

1. **Issue.** Work starts from a GitHub issue. Small fixes may skip it, but the pull request then says what and why.
2. **Branch.** Create a short-lived branch from `main`, named `<type>/<short-slug>`, for example `feat/notin-operator`, `fix/stale-etag`, `docs/install-guide`. The type is one of the commit types below.
3. **Commits.** Commit in small steps using Conventional Commits (see below).
4. **Pull request.** Open a pull request into `main` and fill in the template. Draft pull requests are fine for work in progress.
5. **Checks.** CI must be green: lint, engine, contracts, web, infra and security.
6. **Review.** The maintainer reviews the change: the diff, the tests and the checklist in the template. Pull requests from the AI agent are always reviewed and merged by the maintainer, never by the agent.
7. **Merge.** Squash and merge is the default, so one pull request becomes one commit on `main` with the pull request title as its message. Merge commits and rebase are allowed when the single commits are worth keeping. Merged branches are deleted automatically.

Rules that apply throughout:

- `main` is always releasable. Nobody pushes to `main` directly.
- A change that departs from the design updates the design doc in the same pull request. A decision with lasting effect on structure, tools or process gets an ADR in `docs/adr/`.
- Everything is in English: code, comments, docs, commit messages.

## Repository settings

`main` is protected by a ruleset, kept as code in [`.github/rulesets/main.json`](.github/rulesets/main.json). After a change to that file, import it again under **Settings > Rules > Rulesets** (replace the existing `main` ruleset).

| Setting | Value | Why |
| --- | --- | --- |
| Changes to `main` | Only through a pull request | Every change takes the same path, also the AI agent's |
| Required checks | All six CI jobs: `powershell lint`, `engine`, `contracts`, `web`, `infra`, `security` | A red pull request cannot be merged |
| Required approvals | None | One maintainer; GitHub does not allow approving your own pull request. CI and self-review are the gate |
| Force push and deletion of `main` | Blocked | History on `main` stays as it is |
| Bypass | Nobody, the owner included | The rules also apply to the maintainer |
| Merge methods | Squash (default), merge commit, rebase | See the workflow above |
| Delete head branches after merge | On (Settings > General) | Keeps the branch list short |
| Environment `test` | Deployment branches and tags: `main` and `v*`; variables below | Only main and release tags reach the test environment |
| Environment `release` | Required reviewer: the maintainer ("Prevent self-review" off); tags `v*` only | A release is published only after the maintainer approved the tested bundle |
| Secret scanning, push protection, Dependabot alerts | On (Settings > Advanced Security) | Leaked secrets and known vulnerabilities show up early; Renovate does the updates |
| GitHub Pages | Source: GitHub Actions (Settings > Pages); `docs.yml` deploys `docs/` | The documentation is readable as a website at <https://ruminahuim.github.io/rdg/>; preview it locally with `pip install -r requirements-docs.txt` and `mkdocs serve` |

## Test deployment

Every commit on `main` whose CI passed is deployed to the test environment by `deploy-test.yml`: it builds the bundle with a pre-release version (`<next>-dev.<run>`), then runs Plan, Apply, DeployCode, DeployWeb and SmokeTest from `deploy/Deploy-Rdg.ps1`. Only one deployment runs at a time. If the plan replaces or deletes a resource, the run stops before Apply; read the plan summary of that run and, if the change is intended, start the workflow by hand (Actions > deploy-test > Run workflow) with **allow-replace**.

The workflow signs in to Azure with GitHub OIDC: the pipeline identity from bootstrap stage 1 has a federated credential for the subject of the environment `test`. There is no client secret. The test environment's values live in its GitHub environment variables, never in the repository:

| Variable | Content |
| --- | --- |
| `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` | Pipeline identity (client ID printed by stage 1), tenant and subscription |
| `RDG_ENVIRONMENT` | Environment name as in the settings file, for example `test` |
| `RDG_BACKEND_RESOURCE_GROUP`, `RDG_BACKEND_STORAGE_ACCOUNT` | OpenTofu backend printed by stage 1 |
| `RDG_SETTINGS` | The whole settings file (`<environment>.tfvars`); the workflow writes it to a file at run time |

To change a setting, edit `RDG_SETTINGS` (Settings > Environments > test) and run the workflow by hand.

### Preview before the merge

A pull request can run on test before it is merged ([ADR 0005](docs/adr/0005-preview-pull-requests-on-test.md)). `preview.yml` deploys the agent's pull requests (branches `claude/...`) automatically once their CI is green, and writes the address into the pull request. Any other pull request of this repository: Actions > preview > Run workflow, with its number. Only the pull request's code is deployed (runbooks, API, web app), with the deploy scripts and infrastructure of `main`; a pull request that changes `infra/`, `deploy/`, `bootstrap/` or `.github/` gets no preview and is tried after the merge. There is one preview at a time: test runs the last previewed pull request until `main` is deployed again, which happens after every merge, or by `preview-close.yml` when a previewed pull request is closed without merging.

## Commit messages

Commits and pull request titles use [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`.

- Types: `feat` (new behaviour), `fix` (bug fix), `docs`, `test`, `refactor`, `perf`, `ci`, `build`, `chore`.
- Scopes: `engine`, `runbooks`, `api`, `web`, `infra`, `bootstrap`, `deploy`, `ci`, `docs`. The scope is optional when a change spans several areas.
- A breaking change gets a `!` after the type or scope (`feat(api)!: ...`) and a `BREAKING CHANGE:` line in the body.
- Examples:
  - `feat(engine): parse -in and -notIn operators`
  - `fix(api): return 412 on stale ETag`
  - `docs: add settings reference`

## AI maintenance agent

The maintainer can hand an issue to an AI agent (Claude Code, [ADR 0004](docs/adr/0004-ai-agent-authentication.md)): put the label `auto-maintain` on an open issue you wrote yourself. The workflow `auto-maintain.yml` then:

1. **Checks who started it** (`tools/Test-AgentTrigger.ps1`, with tests): only the event "label `auto-maintain` added", only on an open issue written by the repository owner, only when the owner set the label. Anything else (comments, `@claude`, other labels, issues or labels from other people) skips the agent with a notice in the run.
2. **Runs the agent** on a branch with the rules in [CLAUDE.md](CLAUDE.md). The agent may read and edit the code and run the checks (`Invoke-Lint.ps1`, `Invoke-Tests.ps1`, the rule conformance suite, the contract and web app checks), nothing else. It must not change workflows, `bootstrap/`, `infra/`, `deploy/`, the license, its own gate or dependencies; those paths are also blocked in its tool permissions. Limits: 60 turns, 45 minutes, one run at a time (a second label while one runs waits; a third replaces the waiting one).
3. **Opens a pull request.** CI runs on it like on any other. When it is green, the pull request is deployed to test as a preview and gets a comment with the address (see "Preview before the merge"). The maintainer tries it there, reviews the code and merges or closes it; the agent never merges.

The agent has no GitHub environment and no Azure sign-in. Its job permissions are `contents`, `pull-requests` and `issues` (write) and `id-token: write` for the Claude GitHub App; `main` is protected by the ruleset, so a push to `main` is refused.

Setup (once): install the [Claude GitHub App](https://github.com/apps/claude) on the repository, run `claude setup-token` and store the token as the repository secret `CLAUDE_CODE_OAUTH_TOKEN` (Settings > Secrets and variables > Actions), and create the label `auto-maintain`. The token is never written anywhere else; if it may have leaked, revoke it and create a new one.

## Never commit

- Secrets of any kind: keys, tokens, connection strings, certificates, passwords. RDG uses managed identities and federation; there should be nothing to commit.
- Real settings files (`*.tfvars` outside `examples/`), state files, `local.settings.json`, `.env`.
- Real tenant data: user names, UPNs, group names or IDs from any real tenant. Tests and examples use invented data (`contoso.org`, `alex.example@contoso.org`).

## PowerShell

Applies to `src/DgEngine`, `src/Runbooks`, `src/Api`, `bootstrap`, `deploy` and `tools`.

**Basics**

- PowerShell 7.4. `#Requires -Version 7.4` at the top of every script.
- Lint must pass: `./tools/Invoke-Lint.ps1` (same as CI). VS Code formats on save with matching settings.
- 4 spaces, opening brace on the same line (OTBS), no aliases (`Where-Object`, not `?`), full parameter names.
- `Set-StrictMode -Version Latest` in every module and script.
- Never `Invoke-Expression`, never build code from strings, never `Add-Type` with inline C#.

**Naming**

- Functions use approved verbs (`Get-Verb`) and a prefix: `Dg` in the engine module (`ConvertTo-DgRuleAst`, `Get-DgDiff`), `Rdg` in scripts adopters run (`Initialize-RdgAzure.ps1`).
- Variables and parameters in camelCase inside functions (`$changeLimit`), PascalCase for parameters (`-ChangeLimit`).
- Files are named after the function they contain: `Public/Get-DgDiff.ps1`.

**Module layout (DgEngine)**

```
src/DgEngine/
  DgEngine.psd1        manifest, explicit FunctionsToExport (no wildcards)
  DgEngine.psm1        dot-sources Private/ (recursively) then Public/
  Public/              one exported function per file
  Private/
    Rules/             tokenizer, parser, validator, property map
    Evaluate/          evaluator, group resolver, implicit filters
    Sync/              diff, safety brakes, run orchestration, run records
    Writers/           Graph and Exchange adapters (users, groups, members, recipients)
    Store/             Cosmos DB client, in-memory store, run lock
    Connect/           managed identity: Graph, Exchange, tokens
    Certificate/       Key Vault reads for the sign-in certificate renewal
src/Runbooks/          runbook sources; tools/Build-Runbook.ps1 inlines DgEngine into each
src/Api/               Function App: one folder per route, Modules/DgApi with one handler per operation
src/Web/               web app: React + Vite; see src/Web/README.md
```

The areas match the Engine design. One helper per file inside them.

- No PowerShell classes. The runbook build inlines the module into one file, and classes don't reload cleanly. Use `[pscustomobject]` with a `PSTypeName` instead (`PSTypeName = 'Dg.RuleNode'`).
- Every public function has `[CmdletBinding()]`, typed parameters with validation attributes, `[OutputType()]` and comment-based help with at least one example.

**Errors and output**

- Public functions report failures with `$PSCmdlet.ThrowTerminatingError()` and a clear message; helpers `throw`. Entry scripts (runbooks, bootstrap) set `$ErrorActionPreference = 'Stop'`.
- No `Write-Host`. Results go to the pipeline; progress to `Write-Verbose`; notable events to `Write-Information`; problems to `Write-Warning` or errors.
- Graph and Exchange are called only through the directory adapters (step 1.5), never directly from engine logic. That keeps everything testable without a tenant.
- Never log secrets or tokens. User principal names and display names may appear in run records and logs, nothing more personal.

## Tests

- Run them like CI with `./tools/Invoke-Tests.ps1` (`-Path ./tests/<Area>` for one area).
- Pester 5. Tests live in `tests/<Area>/`, mirroring the source: `tests/DgEngine/Sync/Get-DgDiff.Tests.ps1`, `tests/Api/...`.
- Shared test data (invented users and groups) lives in `tests/Fixtures/`.
- Bootstrap helpers live in `bootstrap/RdgBootstrap.psm1`, tested in `tests/Bootstrap/`. Functions that call Graph take the call as an `-Invoke` script block, so tests need no tenant; the scripts themselves stay thin.
- Deploy helpers (`deploy/RdgDeploy.psm1`) are tested the same way in `tests/Deploy/`; `tests/Tools/` builds a release bundle and checks its layout and version stamp, and checks the agent's gate with invented events.
- Unit tests mock the directory and store adapters; they never need a tenant or Azure.
- Every bug fix comes with a test that fails without the fix.
- Rule behaviour is tested through the conformance suite in `tests/rules/` (format defined in step 1.1), so a rule case is data, not code. Rules taken from a real tenant are added with the same structure but invented values.
- Target: 80 % line coverage on DgEngine.

## TypeScript and the web app

Applies to `src/Web`.

- TypeScript `strict`, no `any` (use `unknown` and narrow), no non-null `!` without a comment saying why.
- ESLint and Prettier must pass; Prettier decides formatting, not reviewers.
- Components are function components with PascalCase file names (`GroupList.tsx`), one main component per file named after it. Small helpers used only there, or a few tiny variants of one thing (the badges, the error screens), may share the file. Hooks start with `use`.
- API types come only from the types generated from `openapi.yaml`. No hand-written copies of API shapes.
- Server data goes through TanStack Query; local UI state stays in components. No global store unless a real need shows up.
- Use Fluent UI v9 components and tokens; no custom colours or fonts outside the theme. The rule editor's syntax colours are the one exception (light and dark pairs in `RuleEditor.tsx`).
- Every user-facing text is in `src/strings/en.ts`.
- Tests with Vitest and Testing Library, against the mock API (`src/mocks`, MSW); end-to-end flows with Playwright against the mock build. The mock follows the contract (roles, ETags, problems), so a test that passes against it shows the app handles the real answers.

## OpenTofu

Applies to `infra/`.

- `tofu fmt` formatting; TFLint must pass.
- snake_case for resources, variables and outputs. Resource names in code describe the role (`azurerm_cosmosdb_account.main`), Azure names follow the pattern in the Infrastructure doc.
- Every variable has `description`, `type` and, where it makes sense, a `validation` block and a default.
- Modules don't configure providers or backends; only the root does.
- Data resources (Cosmos DB, Key Vaults) carry `prevent_destroy`. Renames use `moved` blocks.
- `tofu test -var-file=../examples/contoso.tfvars` (`infra/tests`, mocked provider, no Azure) must pass. Assert on outputs, not on module internals.
- Trivy runs on `infra/`. An accepted finding gets `#trivy:ignore:<id>` above the resource, with the reason in the comment.

## Data and APIs

- JSON property names in camelCase, in Cosmos DB documents and in the API alike.
- Times are UTC and ISO 8601 (`2026-10-09T19:42:14Z`) everywhere; the web app converts for display.
- IDs of Entra objects are stored as the object ID (GUID), never as a display name.
- `openapi.yaml` and the JSON schemas in step 0.3 are the contracts. Change the contract first, then the code.

## Versions

- Releases follow [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`):
  - MAJOR for breaking changes: a changed contract, a removed setting, or anything an adopter must act on.
  - MINOR for new features that keep existing installations working.
  - PATCH for bug fixes.
  - Pre-releases carry a suffix: `-rc.N` for release candidates, `-eval.N` for evaluation builds.
- A release is a tag `vMAJOR.MINOR.PATCH` on `main`. Before tagging, merge the release notes as `docs/releases/v<version>.md` (copy `docs/releases/TEMPLATE.md`). The tag starts `release.yml`: full CI, build the bundle once, deploy it to the test environment with the smoke test, then wait for the maintainer's approval (environment `release`) and publish exactly that bundle with its notes.
- Commit types point to the next version: `feat` raises MINOR, `fix` raises PATCH, `!` or `BREAKING CHANGE` raises MAJOR.
- Dependencies are pinned to exact versions (npm lock file, OpenTofu lock file, PowerShell module versions in one place). Renovate proposes updates.

## License

RDG is licensed under the [MIT License](LICENSE). By contributing, you agree that your contributions are licensed under the same license.
