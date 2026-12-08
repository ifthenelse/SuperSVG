# Repository settings (GitHub)

Settings that live in GitHub, not in files. Apply them once with a token that has repository admin rights
(the coding-agent sandbox cannot write repository settings), and re-run after changes to the ruleset file.
Requires `gh` authenticated as the repository admin.

## Branch ruleset
`master` is protected by [`.github/rulesets/master.json`](../../.github/rulesets/master.json): pull request required
(0 approvals, since this is a single-maintainer repository; threads must be resolved), required checks `verify`
and `smoke-cpu`, no force-push or deletion, no bypass actors.

```bash
gh api repos/ifthenelse/SuperSVG/rulesets --method POST --input .github/rulesets/master.json
```

Apply it after the first green run of `CI` and `Smoke`, otherwise a required check that never
reported blocks the merge. To update an existing ruleset use `PUT repos/ifthenelse/SuperSVG/rulesets/{id}`.

## Security features
```bash
gh api -X PUT repos/ifthenelse/SuperSVG/vulnerability-alerts
gh api -X PUT repos/ifthenelse/SuperSVG/automated-security-fixes
gh api -X PUT repos/ifthenelse/SuperSVG/private-vulnerability-reporting
gh api -X PATCH repos/ifthenelse/SuperSVG \
  -F delete_branch_on_merge=true -F allow_update_branch=true \
  -f 'security_and_analysis[secret_scanning_non_provider_patterns][status]=enabled' \
  -f 'security_and_analysis[secret_scanning_validity_checks][status]=enabled'
gh api -X PUT repos/ifthenelse/SuperSVG/actions/permissions/workflow \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
gh api -X PATCH repos/ifthenelse/SuperSVG/code-scanning/default-setup \
  -f state=configured -f 'languages[]=python' -f 'languages[]=actions' -f query_suite=default
```

Already enabled when this was written: secret scanning and push protection.
Not enabled by this file: signed-commit requirement, required reviews from a second person.

## Dependency review (not yet added)
`actions/dependency-review-action` fails with "Dependency review is not supported on this repository" until the
dependency graph is enabled (Settings, Advanced Security, Dependency graph; this could not be done from the agent
sandbox). After enabling it, add `.github/workflows/dependency-review.yml` and, if wanted, its job name to the ruleset:

```yaml
name: Dependency review
on: pull_request
permissions:
  contents: read
jobs:
  dependency-review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/dependency-review-action@v4
        with:
          fail-on-severity: high
```
