# design-audit: public readiness (0.2.0)

Checked 2026-12-23. This is a snapshot; run the scan again if more is committed
before the repository goes public. Nothing was pushed, tagged, published or made
public, and no history was rewritten.

## What was scanned

| Scope | How |
|-------|-----|
| All history, all refs (18 commits) | `git log -p --all`, with `-m` so merge diffs are included |
| Branches, tags and remote-tracking refs (4 commits) | the same, limited with `--branches --tags --remotes` |
| Local `refs/orca/checkpoints/*` (14 refs, 14 commits found nowhere else; the local checkpoint tool keeps adding these) | scanned separately |
| Tag messages (`v0.1.0`, annotated) | `git for-each-ref` |
| Commit author and committer identities | `git log --all` |
| Working tree, tracked and untracked, without `node_modules` (43 files) | every file read |
| Remote refs | `git ls-remote origin` |
| Known vulnerabilities | `npm audit` |

Patterns: access tokens (GitHub, `sk-`, AWS, Slack, npm), private-key blocks,
password, secret and API key assignments, e-mail addresses, and local user
paths. Unreachable objects, reflogs, stashes and anything held only by GitHub
(pull requests, issues, Actions logs) were not scanned.

## Findings

- Tokens, private keys, secret assignments: none, in any scope.
- Local user paths: none. The only drive-letter path in the working tree is a
  made-up one in a test.
- E-mail addresses: only noreply addresses, in commit identities and in the tag.
  None in file contents.
- Identities: the owner's, the checkpoint tool's and GitHub's, all with noreply
  addresses.
- `origin` has `main` and the tag `v0.1.0` only. The checkpoint refs are local.
- The checkpoint commits also hold older template files that are not on any
  branch. The scan found nothing sensitive in them.
- `npm audit`: 0 vulnerabilities.
- The repository is private.

## Licences

The repository has an MIT `LICENSE` file, and `package.json` says `MIT`.

| Package | Version | Licence | Use |
|---------|---------|---------|-----|
| `@babel/parser` | 7.29.21 | MIT | dependency |
| `commander` | 12.1.0 | MIT | dependency |
| `picocolors` | 1.1.1 | ISC | dependency |
| `playwright` | 1.66.1 | Apache-2.0 | dev dependency, optional peer |

The transitive packages in the lockfile are MIT (`@babel/types` and two Babel
helpers) and Apache-2.0 (`playwright-core`). `react` and `react-dom` are optional
peers, taken from the project being audited and not installed here.

## Blockers

none

## Checklist for the owner

- [ ] Decide about the documents that name other projects and helper bots before
      going public. They stay in the repository: `docs/plans/design-audit/`,
      `docs/plans/design-audit-v0-2-0/`, `docs/SPEC.md` and the two template
      plans (`docs/plans/cli-setup-plan.md`,
      `docs/plans/cli-spec-compliance/`). Deleting them leaves them in history,
      which is never rewritten.
- [ ] Enable secret scanning and push protection.
- [ ] Old GitHub Actions logs become visible when the repository goes public.
      Look through them, or delete them, first.
- [ ] Push branches and tags only, never `--mirror`, so the local checkpoint refs
      stay local.
