import { Component, computed, inject, signal } from "@angular/core";
import { MatButton } from "@angular/material/button";
import {
  MatCard,
  MatCardActions,
  MatCardContent,
  MatCardHeader,
  MatCardSubtitle,
  MatCardTitle,
} from "@angular/material/card";
import { MatToolbar } from "@angular/material/toolbar";
import { RouterOutlet } from "@angular/router";
import { ToastHostComponent } from "./shared/toast/toast-host.component";

import { APP_CONFIG } from "./config";
import { APP_COMMIT, APP_NAME, APP_VERSION } from "./tokens";

/**
 * Root component and application shell. It defines the main viewport layout —
 * header, routed content and footer — and demonstrates injecting the common
 * value tokens and the runtime {@link APP_CONFIG}.
 *
 * Routed views render through the `<router-outlet>` in the main region. The
 * welcome section is a placeholder; remove it once real routes are in place.
 */
@Component({
  selector: "app-root",
  standalone: true,
  imports: [
    MatButton,
    MatCard,
    MatCardActions,
    MatCardContent,
    MatCardHeader,
    MatCardSubtitle,
    MatCardTitle,
    MatToolbar,
    RouterOutlet,
    ToastHostComponent,
  ],
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
})
export class AppComponent {
  protected readonly appName = inject(APP_NAME);

  protected readonly appVersion = inject(APP_VERSION);

  protected readonly appCommit = inject(APP_COMMIT);

  protected readonly appConfig = inject(APP_CONFIG);

  protected readonly configJson = JSON.stringify(this.appConfig, undefined, 2);

  protected readonly clickCount = signal(0);

  protected readonly greeting = computed(() => {
    if (this.clickCount() === 0) {
      return `${this.appName} is running!`;
    }

    return `${this.appName} clicked ${this.clickCount()} times`;
  });

  protected incrementClickCount(): void {
    this.clickCount.update((count) => count + 1);
  }
}
