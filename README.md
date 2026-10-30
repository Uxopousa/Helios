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

This project has rules for native and containerized execution using mise:

### Test

Check code correctness with:

```shell
mise lint
```

Run tests with:

```shell
mise test
```

Generate code coverage report with:

```shell
mise coverage
```

### Build

Build the web static files:

```shell
mise build
```

### Execute

Run natively using Angular dev server:

```shell
mise run
```

Run using release container image (requires to build first):

```shell
mise container
```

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
