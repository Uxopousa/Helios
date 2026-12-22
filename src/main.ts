import { bootstrapApplication } from "@angular/platform-browser";

import { displayBootstrapError } from "./bootstrap-error";

import { AppComponent } from "app/app.component";
import { appConfig } from "app/app.config";
import { APP_CONFIG, loadAppConfig } from "app/config";

// Load runtime configuration before bootstrapping so it is available through
// APP_CONFIG. Do not start the application without a valid configuration.
loadAppConfig()
  .then((config) => {
    if (!config) {
      displayBootstrapError(
        "No se pudo cargar una configuración válida de la aplicación.",
      );
      return;
    }

    return bootstrapApplication(AppComponent, {
      ...appConfig,
      providers: [
        ...appConfig.providers,
        { provide: APP_CONFIG, useValue: config },
      ],
    });
  })
  .catch(displayBootstrapError);
