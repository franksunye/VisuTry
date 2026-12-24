# Try-on prompt versioning

Try-on prompts are immutable release artifacts registered in
`src/lib/try-on-prompt-registry.ts`. The selected version controls both the
type-specific instructions and the wrapper sent to Kie, Gemini or GrsAi.

## Inspect the active version

```bash
npm run prompt:versions
```

This command reports the current process only. For a deployed task check its
`promptVersion` and `promptSource` metadata without exporting photos or prompt text.
The default is `tryon-v1`. Production can select a different registered version
with the server-side environment variable:

```bash
TRY_ON_PROMPT_VERSION=tryon-v2
```

An unknown version fails the request instead of silently falling back.

Registered versions:

- `tryon-v1`: active production baseline.
- `tryon-v2`: inactive eyewear-replacement candidate. Its presence in the
  registry does not activate it; activation still requires explicitly setting
  `TRY_ON_PROMPT_VERSION=tryon-v2`.
- `tryon-v3` is an inactive candidate. Only the exact V3 glasses template
  renders as a standalone image edit. Other instructions retain the V1 wrapper.
  The environment selector is global. It does not support percentage rollout.

## Evaluate V3 with a small paired sample

Keep registration separate from activation. Run the registry, Kie and
tryon-service tests with simulated external dependencies. Verify V1 and V2
fingerprints, dispatch count, request shape, persisted version and retry behavior.
Complete isolated acceptance before release. Do not enable Vercel Preview.

For a separately authorized offline visual review, use six synthetic or licensed
fixtures with the same provider, model, input order and settings in both arms.
Compare the active baseline with V3 once per case (12 outputs). Never replay
customer tasks. Include a large acetate frame, slim rectangular frame, browline,
tinted lenses, an angled head and replacement of existing glasses. Freeze the
inputs and randomize left/right labels before review.

Reject a new face or gaze change, missing or duplicated frame, lost tint,
obscured eyes behind clear lenses, or a changed crop. Check frame proportions,
bridge placement, reflections and the original style on each pair. Require
improvement in the target defects without a clear regression on controls.
Repeat ambiguous pairs only. This screens obvious regressions and cannot
estimate population-wide quality. Hold activation if evidence is inconclusive.

## Create an upgrade

1. Add a new immutable entry such as `tryon-v2` to the registry. Copy the
   complete instructions and renderer; do not make `v2` depend on mutable `v1`
   content.
2. Add tests for the new version and keep the `v1` fingerprint unchanged.
3. Deploy with `TRY_ON_PROMPT_VERSION=tryon-v2` to a test environment.
4. Run the agreed image evaluation set before promoting the environment value
   to production.

## Roll back

Set the production environment variable to the previous version and redeploy:

```bash
TRY_ON_PROMPT_VERSION=tryon-v1
```

Keep the release containing V3 deployed while V3 tasks can retry. A rollback of
the selector affects new tasks only. No database migration is required. Every new task records:

- `promptVersion`
- `promptSource` (`registry` or `override`)
- `effectivePrompt` (type-specific instructions)
- `renderedPrompt` (the exact complete prompt sent to the provider)

Retries reuse the task's recorded version. Tasks created before versioning are
treated as `tryon-v1` because that version is an exact snapshot of their prompt.

## Rules

- Never edit a version that has received production traffic.
- Never reuse a version name for different text.
- Promote and roll back through `TRY_ON_PROMPT_VERSION`, not by editing the
  default constant.
- Keep prompt experiments out of a released version; register a new version for
  each candidate that may receive real traffic.
