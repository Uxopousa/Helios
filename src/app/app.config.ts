import {
  provideZonelessChangeDetection,
  ApplicationConfig,
} from "@angular/core";
import { provideRouter, withHashLocation } from "@angular/router";

import { routes } from "./app.routes";
import { APP_COMMIT, APP_NAME, APP_VERSION } from "./tokens";

import { environment } from "environment";

/**
 * Application-wide providers, applied at bootstrap in `main.ts`.
 *
 * The runtime configuration ({@link APP_CONFIG}) is provided separately in
 * `main.ts`, since it is fetched asynchronously before the application starts.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withHashLocation()),

    // Common values, exposed as tokens sourced from the build metadata.
    { provide: APP_NAME, useValue: environment.name },
    { provide: APP_VERSION, useValue: environment.version },
    { provide: APP_COMMIT, useValue: environment.commit },
  ],
};
