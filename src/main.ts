import { bootstrapApplication } from "@angular/platform-browser";

import { displayBootstrapError } from "./bootstrap-error";

import { AppComponent } from "app/app.component";
import { appConfig } from "app/app.config";
import { APP_CONFIG, loadAppConfig } from "app/config";

// Load the runtime configuration before bootstrapping so it is available
// synchronously through APP_CONFIG. If it fails to load, the application does
// not start — surface the error instead of running in a half-configured state.
loadAppConfig()
  .then((config) =>
    bootstrapApplication(AppComponent, {
      ...appConfig,
      providers: [
        ...appConfig.providers,
        { provide: APP_CONFIG, useValue: config },
      ],
    }),
  )
  .catch(displayBootstrapError);
