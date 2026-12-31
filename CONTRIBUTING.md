# Contributing to VIBECODRR

Read the [coverage matrix](docs/FEATURE_MATRIX.md) and [developer guide](docs/DEVELOPER_GUIDE.md). A useful bug report includes a minimal example, the expected result and the actual finding. Please use fictional content and redact local paths. Follow the [code of conduct](CODE_OF_CONDUCT.md) and [private reporting guidance](SECURITY.md).

For a code change, work on a branch, add a test, run `npm run verify` and exercise both browser builds. For new rules, include a broken fixture and a valid counterexample. Preserve local processing and distinguish errors, warnings and suggestions. Explain any changes to stored data or exported reports. Add a screenshot for visible changes.

Update the generated portable bundles using `npm run build:local` when changing the source. Keep the database, local configuration, test results, dependencies and credentials out of commits.
