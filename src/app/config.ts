import { InjectionToken } from "@angular/core";

/**
 * AppConfig is the schema of this application's runtime configuration, loaded
 * from `assets/config/static.json` when the application starts.
 *
 * Runtime configuration lives outside the build output so the same artifact can
 * be deployed to different environments and reconfigured without rebuilding.
 *
 * Each application defines its own schema and a matching type guard,
 * {@link isAppConfig}, used to validate the data fetched at runtime. Inject the
 * parsed configuration anywhere through the {@link APP_CONFIG} token:
 *
 * ```typescript
 * import { APP_CONFIG } from "app/config";
 *
 * @Component({ ... })
 * export class AppComponent {
 *   protected readonly config = inject(APP_CONFIG);
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AppConfig {
  // TODO: define the shape of assets/config/static.json
}

/**
 * Type guard for {@link AppConfig}. Extend this to validate every field once
 * {@link AppConfig} has a concrete shape, so a malformed `static.json` fails
 * loudly at startup instead of surfacing as a runtime error later.
 */
export function isAppConfig(_value: unknown): _value is AppConfig {
  // TODO: validate against AppConfig once its shape is defined
  return true;
}

/**
 * Injection token holding the parsed {@link AppConfig}. Provided during
 * bootstrap in `main.ts` from the value returned by {@link loadAppConfig}.
 */
export const APP_CONFIG = new InjectionToken<AppConfig>("APP_CONFIG");

/**
 * Location of the runtime configuration, relative to the document base href.
 * Served from `src/assets/config/static.json`.
 */
const CONFIG_PATH = "assets/config/static.json";

/**
 * Fetches and validates the runtime configuration from {@link CONFIG_PATH}.
 *
 * The path is resolved against the document's `<base href>` (via
 * `document.baseURI`) so the application keeps working when deployed under a
 * sub-path (e.g. `https://host/my-app/`) rather than the domain root.
 *
 * Intended to be awaited in `main.ts` before `bootstrapApplication`, so the
 * configuration is available synchronously through {@link APP_CONFIG}.
 */
export async function loadAppConfig(): Promise<AppConfig> {
  const url = new URL(CONFIG_PATH, document.baseURI);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Could not load configuration from ${url.pathname}: ` +
        `${response.status} ${response.statusText}`,
    );
  }

  const config: unknown = await response.json();
  if (!isAppConfig(config)) {
    throw new Error(
      `Invalid application configuration: ${JSON.stringify(config)}`,
    );
  }

  return config;
}
