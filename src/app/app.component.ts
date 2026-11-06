import { DOCUMENT } from "@angular/common";
import { Component, inject, signal } from "@angular/core";
import { RouterOutlet } from "@angular/router";

import { ToastHostComponent } from "./core/components/toast/toast-host.component";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet, ToastHostComponent],
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
})
export class AppComponent {
  readonly darkMode = signal(false);
  readonly editorActive = signal(false);

  private readonly document = inject(DOCUMENT);

  constructor() {
    const storedTheme = window.localStorage.getItem("helios-theme");

    const dark =
      storedTheme === "dark" ||
      (!storedTheme &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);

    this.setDarkMode(dark);
  }

  toggleTheme(): void {
    this.setDarkMode(!this.darkMode());
  }

  private setDarkMode(dark: boolean): void {
    this.darkMode.set(dark);
    this.document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("helios-theme", dark ? "dark" : "light");
  }
}
