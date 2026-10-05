import { provideLocationMocks } from "@angular/common/testing";
import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { AppComponent } from "./app.component";
import { APP_CONFIG } from "./config";
import { APP_COMMIT, APP_NAME, APP_VERSION } from "./tokens";

import { environment } from "environment";

describe("AppComponent", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideLocationMocks(),
        { provide: APP_NAME, useValue: environment.name },
        { provide: APP_VERSION, useValue: environment.version },
        { provide: APP_COMMIT, useValue: environment.commit },
        { provide: APP_CONFIG, useValue: {} },
      ],
    }).compileComponents();
  });

  it("should create the app", () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it("should render the injected app name in the header", () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector(".app-name")?.textContent).toContain(
      environment.name,
    );
  });

  it("should render the initial greeting", () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector("h1")?.textContent).toContain(
      `${environment.name} is running!`,
    );
  });

  it("should update the greeting when the button is clicked", () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>(".click-button")?.click();
    fixture.detectChanges();

    expect(compiled.querySelector("h1")?.textContent).toContain(
      `${environment.name} clicked 1 times`,
    );
  });

  it("should render the injected version and commit in the footer", () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const footer = (fixture.nativeElement as HTMLElement).querySelector(
      ".app-footer",
    );

    expect(footer?.querySelector(".version")?.textContent).toContain(
      `v${environment.version}`,
    );
    expect(footer?.querySelector(".commit")?.textContent).toContain(
      environment.commit,
    );
  });

  it("should render the injected runtime configuration", () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector(".config")?.textContent).toContain("{}");
  });
});
