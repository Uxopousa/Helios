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
 * {@link AppConfig} has a concrete shape.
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
 * Returns `undefined` when fetching, parsing, or validation fails.
 *
 * Intended to be awaited in `main.ts` before `bootstrapApplication`, so the
 * configuration is available synchronously through {@link APP_CONFIG}.
 */
export async function loadAppConfig(): Promise<AppConfig | undefined> {
  try {
    const response = await fetch(new URL(CONFIG_PATH, document.baseURI));
    if (!response.ok) return undefined;

    const config: unknown = await response.json();
    return isAppConfig(config) ? config : undefined;
  } catch {
    return undefined;
  }
}
