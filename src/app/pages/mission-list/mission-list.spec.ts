import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { Router, provideRouter } from "@angular/router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MissionCreationStepper } from "../mission-creation-stepper/mission-creation-stepper";

import { MissionList } from "./mission-list";

describe("MissionList", () => {
  let component: MissionList;
  let fixture: ComponentFixture<MissionList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionList],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("opens the editor and closes the creation dialog when editing is requested", async () => {
    const navigate = vi
      .spyOn(TestBed.inject(Router), "navigateByUrl")
      .mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>(".app-toolbar button")!.click();
    await fixture.whenStable();
    const stepper = fixture.debugElement.query(
      By.directive(MissionCreationStepper),
    ).componentInstance as MissionCreationStepper;
    stepper.editRequested.emit();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith("/mission-editor");
    expect(element.querySelector("app-dialog")).toBeNull();
  });
});
