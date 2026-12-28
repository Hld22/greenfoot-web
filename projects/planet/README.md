# Planet – browser launch test

This folder documents the existing Planet test package stored in `poc/Planet_test.jar`.

## Current facts

- Existing package: `poc/Planet_test.jar` (kept in its original location to avoid duplicating a 1.1 MB binary).
- Entry class used by the existing proof of concept: `WebLauncher`.
- Java runtime requested by the existing proof of concept: Java 25.
- Browser launch page: [app/projects/planet](../../app/projects/planet/).

## Important limitation

This is a launch/integration test, not yet proof that the complete Planet Greenfoot scenario runs with the original Greenfoot world renderer and controls. The JAR's internal project structure, resource paths, and entry point still need to be inspected and validated. Do not treat this as the general ZIP importer.

## Next validation

1. Open the Planet launch page on GitHub Pages.
2. Confirm that CheerpJ loads `poc/Planet_test.jar` without a 404.
3. Confirm whether `WebLauncher` starts and whether the expected project window/world appears.
4. Capture Java console output and any missing-resource/class errors.
