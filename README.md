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
