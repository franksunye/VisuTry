# VisuTry delivery

Follow the [isolated acceptance standard](docs/engineering/quality-assurance-strategy.md#isolated-acceptance) and [environment contract](docs/engineering/environment-isolation-contract.md) for every change. Use the current main merge candidate and run the relevant journeys in a disposable local or CI environment. For Merchant signup, run `npm run test:e2e:merchant:oidc` in the isolated Linux runner.

Keep Vercel Preview disabled. Do not force builds, rebind aliases or use production records for QA. Private Store previews are a separate product feature.

Record the exact revision, executed checks, simulated boundaries, unresolved risks and release result on the linked PR or issue. Keep status in GitHub Project. Hold on failed required tests or missing critical evidence. For authorized releases, verify the production commit and read-only smoke after deployment.

For AI Eyewear Stylist (AI-ES) changes, follow the [four-level product and engineering policy](docs/engineering/ai-es.md). Keep selection, explanation and actions local. Cover both zero-dispatch paths and the optional, consented text interpretation in isolated tests.
