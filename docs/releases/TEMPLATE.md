<!-- Template for the release notes. Copy to docs/releases/v<version>.md, fill in every section and merge it before you push the tag: the release workflow publishes this file after your approval. -->

# RDG <version>

## Changes

-

## Breaking changes

None.

## Upgrade checklist

- **Rerun bootstrap stage 2** (new tenant grants): no
- **New or changed settings** in the settings file: none
- **Data format changes**: none (the previous version can still read the data)

## Install or upgrade

Set `rdgVersion: '<version>'` in your `azure-pipelines.yml` and run the pipeline.

The bundle `rdg-<version>.zip` has a build provenance attestation:
`gh attestation verify rdg-<version>.zip --repo RuminahuiM/rdg`
