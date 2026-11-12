import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { ToastHostComponent } from "./toast-host.component";
import { ToastService, ToastVariant } from "./toast.service";

describe("ToastHostComponent", () => {
  let fixture: ComponentFixture<ToastHostComponent>;
  let toast: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastHostComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(ToastHostComponent);
    toast = TestBed.inject(ToastService);
    await fixture.whenStable();
  });

  it.each<{ variant: ToastVariant; role: string }>([
    { variant: "success", role: "status" },
    { variant: "error", role: "alert" },
    { variant: "warning", role: "alert" },
  ])(
    "announces $variant results with an icon and the appropriate role",
    async ({ variant, role }) => {
      toast.variant.set(variant);
      toast.message.set("Resultado de la validación");
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector(`[role="${role}"]`)?.textContent).toContain(
        "Resultado de la validación",
      );
      expect(element.querySelector('[aria-hidden="true"]')).not.toBeNull();
      toast.message.set(undefined);
      await fixture.whenStable();
      expect(element.querySelector(`[role="${role}"]`)).toBeNull();
    },
  );

  it("keeps the normal toast without a result icon", async () => {
    toast.message.set("Aviso normal");
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="status"]')?.textContent).toContain(
      "Aviso normal",
    );
    expect(element.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});
