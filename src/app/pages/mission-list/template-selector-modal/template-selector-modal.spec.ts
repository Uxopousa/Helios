import { ComponentFixture, TestBed } from "@angular/core/testing";

import { TemplateSelectorModal } from "./template-selector-modal";

describe("TemplateSelectorModal", () => {
  let component: TemplateSelectorModal;
  let fixture: ComponentFixture<TemplateSelectorModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TemplateSelectorModal],
    }).compileComponents();

    fixture = TestBed.createComponent(TemplateSelectorModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
