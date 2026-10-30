import { TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppComponent } from "./app.component";

describe("AppComponent", () => {
  const matchMedia = vi.fn<Window["matchMedia"]>();
  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    matchMedia.mockReturnValue({ matches: false } as MediaQueryList);
    vi.stubGlobal("matchMedia", matchMedia);
    await TestBed.configureTestingModule({
      imports: [AppComponent],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    vi.unstubAllGlobals();
  });

  it("should create the app", () => {
    expect(
      TestBed.createComponent(AppComponent).componentInstance,
    ).toBeTruthy();
  });

  it("should default to the system light theme", () => {
    const app = TestBed.createComponent(AppComponent).componentInstance;
    expect(app.darkMode()).toBe(false);
    expect(localStorage.getItem("helios-theme")).toBe("light");
  });

  it("should use the system dark theme when no preference is saved", () => {
    matchMedia.mockReturnValue({
      matches: true,
    } as MediaQueryList);
    const app = TestBed.createComponent(AppComponent).componentInstance;
    expect(app.darkMode()).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("should restore the saved dark theme", () => {
    localStorage.setItem("helios-theme", "dark");
    const app = TestBed.createComponent(AppComponent).componentInstance;
    expect(app.darkMode()).toBe(true);
  });

  it("should prefer the saved light theme over the system dark theme", () => {
    localStorage.setItem("helios-theme", "light");
    matchMedia.mockReturnValue({
      matches: true,
    } as MediaQueryList);
    const app = TestBed.createComponent(AppComponent).componentInstance;
    expect(app.darkMode()).toBe(false);
  });

  it("should toggle and persist the theme", () => {
    const app = TestBed.createComponent(AppComponent).componentInstance;
    app.toggleTheme();
    expect(app.darkMode()).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("helios-theme")).toBe("dark");

    app.toggleTheme();
    expect(app.darkMode()).toBe(false);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("helios-theme")).toBe("light");
  });
});
