import { InjectionToken } from "@angular/core";

/**
 * Common application-wide values injected during bootstrap (see `app.config.ts`)
 * from the build metadata exposed by `environment`.
 *
 * Prefer injecting these tokens over importing `environment` directly: they can
 * be overridden in tests and keep components decoupled from the build config.
 *
 * ```typescript
 * import { APP_NAME, APP_VERSION } from "app/tokens";
 *
 * @Component({ ... })
 * export class AppComponent {
 *   protected readonly appName = inject(APP_NAME);
 *   protected readonly appVersion = inject(APP_VERSION);
 * }
 * ```
 */

/** Human-readable application name. */
export const APP_NAME = new InjectionToken<string>("APP_NAME");

/** Application version (from the package version at build time). */
export const APP_VERSION = new InjectionToken<string>("APP_VERSION");

/** Git commit the application was built from. */
export const APP_COMMIT = new InjectionToken<string>("APP_COMMIT");
