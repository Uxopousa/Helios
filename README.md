# Helios helios-mission-planner Angular app

helios-mission-planner

## Application configuration

### Runtime configuration (`static.json`)

Runtime configuration is served as a static asset from
`src/assets/config/static.json`, kept outside the build output so the same
artifact can be deployed to different environments without rebuilding.

It is fetched and validated at startup, before the application bootstraps
(see `src/main.ts`), and resolved relative to the document `<base href>` so the
app keeps working when deployed under a sub-path. Define its shape and a
matching type guard in `src/app/config.ts`, then inject it anywhere through the
`APP_CONFIG` token:

```typescript
import { inject } from "@angular/core";

import { APP_CONFIG } from "app/config";

export class SomeService {
  private readonly config = inject(APP_CONFIG);
}
```

### Common values

Build metadata is exposed as injectable tokens (`APP_NAME`, `APP_VERSION`,
`APP_COMMIT`) in `src/app/tokens.ts`, wired up in `src/app/app.config.ts` from
the values in `src/environments/environment.ts`. Inject them rather than
importing `environment` directly:

```typescript
import { inject } from "@angular/core";

import { APP_NAME, APP_VERSION } from "app/tokens";

export class SomeComponent {
  protected readonly appName = inject(APP_NAME);
  protected readonly appVersion = inject(APP_VERSION);
}
```

### Application shell

`AppComponent` (`src/app/app.component.*`) defines the main viewport layout —
header, routed content (`<router-outlet>`) and footer. Replace the placeholder
welcome section with your own content and add routes in `src/app/app.routes.ts`.

## Development

The project uses mise directly to pin Node.js and run repository-owned tasks.
Dependencies are available from the public npm registry.

```shell
mise install
mise run dependencies
mise run dev
```

Application commands are also available as npm scripts. Pass arguments through
with `mise run dev -- --host 0.0.0.0`.

| Task                      | Purpose                                           |
| ------------------------- | ------------------------------------------------- |
| `mise run lint`           | Check TypeScript, templates, and styles           |
| `mise run test`           | Run unit tests once                               |
| `mise run coverage`       | Generate text, HTML, and LCOV coverage            |
| `mise run build`          | Build production static files in `dist/`          |
| `mise run container`      | Build the app and serve it in Docker on port 8080 |
| `mise run container:lint` | Lint the Containerfile with Hadolint              |

Use `PORT=9090 mise run container` to change the published port.
Local mise overrides belong in ignored `mise.local.toml`.

### Build metadata

`scripts/generate-app-info.mjs` generates the name and version from
`package.json`, and the commit from `CI_COMMIT_SHORT_SHA`, `CI_COMMIT_SHA`, or
local Git (falling back to `dev` when Git is unavailable). Installation and the
npm start, build, and test scripts generate this ignored TypeScript module.
When invoking Angular directly after changing the version or commit, run
`npm run metadata` first.

### Container deployment

The container uses the official Nginx image and repository-owned configuration
in `release/oci/etc/nginx/`. It supports SPA routes, immutable caching for hashed
assets, and revalidation of runtime configuration. Set `LISTEN_ADDRESS` and
`LISTEN_PORT` to change its listener (default `0.0.0.0:8080`).

Mount deployment configuration at
`/usr/share/nginx/html/assets/config/static.json`. The image serves this file
directly; it does not fetch configuration from external services.

## Future integration with Helios Web

This application is currently developed as an independent Angular application. Its reusable UI foundation is being migrated with the intention of integrating Mission Planner into the main `web` application in a future phase.

The current focus is on reusable styles, design tokens, standalone components, tables, tabs, loading and error states, toast notifications, and feedback animations. Completing the final application screens is not a prerequisite for this phase.

### Integration principles

- Keep reusable components as independent as possible from application-specific routing, configuration, and services.
- Review Angular, Tailwind CSS, MapLibre, and other dependency versions before integration.
- Avoid duplicating global styles, notification services, or application-level hosts.
- Preserve existing changes in both applications and review differences before synchronizing components.
- Validate the build and relevant tests after each coherent integration step.

See [Migration to Helios Web](docs/MIGRATION-TO-WEB.md) for the detailed integration procedure, compatibility considerations, and component inventory.
