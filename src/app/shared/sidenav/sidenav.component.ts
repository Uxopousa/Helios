import { CommonModule, DOCUMENT } from "@angular/common";
import { Component, inject, signal } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";

import { LoadingComponent } from "../loading/loading.component";

interface SectionItem {
  labelKey: string;
  link: string;
  iconKey: string;
  exact?: boolean;
}

@Component({
  selector: "helios-sidenav",
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, LoadingComponent],
  templateUrl: "./sidenav.component.html",
  styleUrl: "./sidenav.component.scss",
})
export class SidenavComponent {
  readonly menuOpen = signal(false);
  readonly loggingOut = signal(false);
  readonly darkMode = signal(false);

  readonly sections = signal<SectionItem[]>([
    { labelKey: "nav.sections.control", link: "/control", iconKey: "home" },
    {
      labelKey: "nav.sections.missions",
      link: "/missions",
      iconKey: "control",
    },
    {
      labelKey: "nav.sections.airLimits",
      link: "/air-limits",
      iconKey: "air-limit",
    },
    {
      labelKey: "nav.sections.historical",
      link: "/historical",
      iconKey: "history",
    },
    { labelKey: "nav.sections.video", link: "/video", iconKey: "video" },
    {
      labelKey: "nav.sections.payloads",
      link: "/payloads",
      iconKey: "image",
      exact: false,
    },
    { labelKey: "nav.sections.event", link: "/event", iconKey: "event" },
    { labelKey: "nav.sections.user", link: "/user", iconKey: "user" },
  ]);

  private readonly document = inject(DOCUMENT);

  constructor() {
    const storedTheme = window.localStorage.getItem("helios-theme");
    const dark =
      storedTheme === "dark" ||
      (!storedTheme &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    this.setDarkMode(dark);
  }

  toggleMenu(): void {
    this.menuOpen.update((value) => !value);
  }

  toggleTheme(): void {
    this.setDarkMode(!this.darkMode());
  }

  logout(): void {
    if (this.loggingOut()) {
      return;
    }
    this.loggingOut.set(true);
    // Let the dialog paint before the browser navigates to the auth logout endpoint.
    window.setTimeout(() => {
      window.location.assign("/logout");
    }, 150);
  }

  iconPath(this: void, section: SectionItem, active: boolean): string {
    void this;
    const tone = active ? "orange" : "white";
    return `assets/icons/sidenav/${section.iconKey}-${tone}.svg`;
  }

  private setDarkMode(dark: boolean): void {
    this.darkMode.set(dark);
    this.document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("helios-theme", dark ? "dark" : "light");
  }
}
