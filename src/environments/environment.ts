import { isDevMode } from "@angular/core";

import { appInfo } from "./app-info.generated";

export const environment = {
  name: appInfo.name,
  version: appInfo.version,
  commit: appInfo.commit,
  production: !isDevMode(),
};
