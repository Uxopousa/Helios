import { CdkDrag } from "@angular/cdk/drag-drop";
import { Component, input, output } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { provideRouter, Router } from "@angular/router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { ToastService } from "../../core/components/toast/toast.service";
import { MapMissionItem } from "../../services/map-service/map-models";
import { MapService } from "../../services/map-service/map-service";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import {
  MissionCommandID,
  MissionItem,
} from "../../services/mission-service/mission-models";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionValidationStep } from "../mission-creation-stepper/mission-validation-step/mission-validation-step";
import { MissionMap } from "../mission-map/mission-map";
import {
  Coordinate,
  MissionItemPosition,
} from "../mission-map/mission-map.models";

import { MissionEditor } from "./mission-editor";

@Component({ selector: "app-mission-map", template: "" })
class MissionMapStub {
  readonly items = input<readonly MapMissionItem[]>([]);
  readonly selectedItemSeq = input<number>();
  readonly isEditable = input(false);
  readonly allowPointInsertion = input(false);
  readonly allowItemDragging = input(false);
  readonly itemMoved = output<MissionItemPosition>();
  readonly positionSelected = output<Coordinate>();
  readonly itemSelected = output<number>();
  readonly path = input<readonly Coordinate[]>([]);
  readonly area = input<readonly Coordinate[]>([]);
}

describe("MissionEditor", () => {
  let component: MissionEditor;
  let fixture: ComponentFixture<MissionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditor],
      providers: [provideRouter([])],
    })
      .overrideComponent(MissionEditor, {
        remove: { imports: [MissionMap] },
        add: { imports: [MissionMapStub] },
      })
      .compileComponents();

    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    TestBed.inject(MissionEditorState).startEditing(
      mission,
      RECTANGULAR_MISSION_SEED,
    );
    fixture = TestBed.createComponent(MissionEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it.each([
    { selector: "#mission-item-2-5", label: "item coordinates" },
    { selector: "#survey-altitude", label: "mission settings" },
    { selector: "#mission-name", label: "mission name" },
  ])(
    "undoes typing in $label as one edit while the mission and map update immediately",
    async ({ selector }) => {
      component.itemClicked(2);
      component.configurationMinimized.set(false);
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const input = element.querySelector<HTMLInputElement>(selector)!;
      const original = component.editorState.mission();
      const path = component.mapService.path();
      const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
      try {
        input.focus();
        for (const value of ["1", "15"]) {
          input.value = value;
          input.dispatchEvent(new Event("input"));
          await fixture.whenStable();
          clock.mockReturnValue(1200);
        }
        const state = component.editorState;
        const item = component.mapService
          .items()
          .find((item) => item.seq === 2)!;
        const currentValue =
          selector === "#mission-name"
            ? state.mission()!.name
            : selector === "#survey-altitude"
              ? item.altitude
              : item.latitude;
        expect(String(currentValue)).toBe("15");
        expect(component.mapService.path() !== path).toBe(
          selector !== "#mission-name",
        );
        element
          .querySelector<HTMLButtonElement>('button[aria-label="Deshacer"]')!
          .click();
        await fixture.whenStable();
        expect(state.mission()).toBe(original);
        expect(state.canUndo()).toBe(false);
      } finally {
        clock.mockRestore();
      }
    },
  );

  it("separates two focused fields into independent undo steps", async () => {
    component.itemClicked(2);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const latitude =
      element.querySelector<HTMLInputElement>("#mission-item-2-5")!;
    const longitude =
      element.querySelector<HTMLInputElement>("#mission-item-2-6")!;
    const state = component.editorState;
    const original = state.mission();
    latitude.focus();
    latitude.value = "15";
    latitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    const first = state.mission();
    longitude.focus();
    longitude.value = "16";
    longitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    state.undo();
    expect(state.mission()).toBe(first);
    state.undo();
    expect(state.mission()).toBe(original);
  });

  it("updates takeoff on the map independently of the center and restores the checkbox and coordinates on undo", async () => {
    component.configurationMinimized.set(false);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const check = element.querySelector<HTMLInputElement>(
      'app-rectangular-mission-form input[type="checkbox"]',
    )!;
    const initialArea = component.mapService.area();
    check.click();
    await fixture.whenStable();
    const takeoffLatitude = element.querySelector<HTMLInputElement>(
      "#survey-takeoffLatitude",
    )!;
    takeoffLatitude.value = "38";
    takeoffLatitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.mapService.items()[0].latitude).toBe(38);
    expect(component.mapService.area()).toBe(initialArea);
    const center = element.querySelector<HTMLInputElement>("#survey-latitude")!;
    center.value = "39";
    center.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.mapService.items()[0].latitude).toBe(38);
    expect(component.mapService.area()).not.toBe(initialArea);
    check.click();
    await fixture.whenStable();
    expect(component.mapService.items()[0].latitude).toBe(39);
    expect(element.querySelector("#survey-takeoffLatitude")).toBeNull();
    component.editorState.undo();
    await fixture.whenStable();
    expect(check.checked).toBe(false);
    expect(
      element.querySelector<HTMLInputElement>("#survey-takeoffLatitude")!
        .valueAsNumber,
    ).toBe(38);
    expect(component.mapService.items()[0].latitude).toBe(38);
  });

  it("validates the current mission from the toolbar without changing selection or undo history", async () => {
    component.editorState.selectItem(2);
    component.editorState.renameMission("Misión editada");
    await fixture.whenStable();
    const mission = component.editorState.mission();
    const selected = component.editorState.selectedItem();
    const button = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLButtonElement>("[data-mission-validation]")!;
    button.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await fixture.whenStable();
    button.click();
    await fixture.whenStable();
    expect(TestBed.inject(ToastService).message()).toBe("La misión es válida.");
    expect(TestBed.inject(ToastService).variant()).toBe("success");
    expect(component.editorState.mission()).toBe(mission);
    expect(component.editorState.selectedItem()).toBe(selected);
    component.editorState.undo();
    expect(component.editorState.mission()!.name).toBe(
      RECTANGULAR_MISSION_SEED.name,
    );
    expect(component.editorState.canUndo()).toBe(false);
  });

  it("warns about an invalid item draft before validating the stored mission and allows correcting it", async () => {
    component.itemClicked(2);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const latitude =
      element.querySelector<HTMLInputElement>("#mission-item-2-5")!;
    latitude.value = "91";
    latitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    const mission = component.editorState.mission();
    const button = element.querySelector<HTMLButtonElement>(
      "[data-mission-validation]",
    )!;
    button.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await fixture.whenStable();
    button.click();
    await fixture.whenStable();
    expect(TestBed.inject(ToastService).message()).toContain(
      "pendientes de corregir en el item",
    );
    expect(component.editorState.mission()).toBe(mission);
    expect(component.editorState.selectedItem()?.seq).toBe(2);
    expect(latitude.value).toBe("91");
    expect(latitude.getAttribute("aria-invalid")).toBe("true");
    latitude.value = "42";
    latitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    button.click();
    expect(TestBed.inject(ToastService).message()).toBe("La misión es válida.");
  });

  it("reports domain errors in the item draft even when individual fields are valid", async () => {
    component.editorState.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    const item = component.editorState.selectedItem()!;
    component.itemClicked(item.seq);
    await fixture.whenStable();
    component.updateItemParams(item.seq, { "1": -1 });
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>("[data-mission-validation]")!
      .click();
    expect(TestBed.inject(ToastService).message()).toContain(
      "pendientes de corregir en el item",
    );
  });

  it.each(["", "   "])(
    "warns about the unapplied mission name %j",
    async (name) => {
      const mission = component.editorState.mission();
      component.missionName.setValue(name);
      await fixture.whenStable();
      component.validateMission();
      expect(TestBed.inject(ToastService).message()).toContain(
        "pendientes de corregir en los ajustes",
      );
      expect(component.editorState.mission()).toBe(mission);
      expect(component.editorState.canUndo()).toBe(false);
    },
  );

  it("warns about invalid rectangular settings instead of validating their previous stored values", async () => {
    const mission = component.editorState.mission();
    const width = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLInputElement>("#survey-width")!;
    width.value = "-1";
    width.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    component.validateMission();
    expect(TestBed.inject(ToastService).message()).toContain(
      "pendientes de corregir en los ajustes",
    );
    expect(component.editorState.mission()).toBe(mission);
    expect(component.editorState.canUndo()).toBe(false);
  });

  it("reports an invalid stored mission without modifying it or setting a load error", () => {
    const mission = component.editorState.mission();
    const check = vi
      .spyOn(TestBed.inject(MissionService), "isValidMission")
      .mockReturnValue(false);
    component.validateMission();
    expect(TestBed.inject(ToastService).message()).toBe(
      "La misión no es válida.",
    );
    expect(TestBed.inject(ToastService).variant()).toBe("error");
    expect(component.editorState.mission()).toBe(mission);
    expect(component.editorState.canUndo()).toBe(false);
    expect(component.editorState.loadError()).toBeUndefined();
    check.mockRestore();
  });

  it("changes photo capture modes without exposing or manually editing the sequence", async () => {
    const element = fixture.nativeElement as HTMLElement;
    component.editorState.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    const item = component.editorState.selectedItem()!;
    component.itemClicked(item.seq);
    await fixture.whenStable();
    expect(element.querySelector(`#mission-item-${item.seq}-4`)).toBeNull();
    expect(element.textContent).not.toContain("Número de secuencia");
    const mode = element.querySelector<HTMLSelectElement>(
      `#mission-item-${item.seq}-3-mode`,
    )!;
    mode.value = "0";
    mode.dispatchEvent(new Event("change"));
    await fixture.whenStable();
    expect(component.editorState.selectedItem()!.params).toMatchObject({
      "3": 0,
      "4": 0,
    });
    expect(element.querySelector(`#mission-item-${item.seq}-3`)).toBeNull();
    mode.value = "custom";
    mode.dispatchEvent(new Event("change"));
    await fixture.whenStable();
    const count = element.querySelector<HTMLInputElement>(
      `#mission-item-${item.seq}-3`,
    )!;
    for (const value of ["5", "1"]) {
      count.value = value;
      count.dispatchEvent(new Event("input"));
      await fixture.whenStable();
      const params = component.editorState.selectedItem()!.params;
      expect(params["3"]).toBe(Number(value));
      expect(params["4"]).toBe(value === "1" ? 1 : 0);
      expect(component.itemFormError()).toBeUndefined();
      expect(element.querySelector(`#mission-item-${item.seq}-4`)).toBeNull();
    }
  });

  it("shows invalid mission errors without replacing the current map or items", async () => {
    const mission = component.editorState.mission();
    const path = component.mapService.path();
    expect(
      component.editorState.startEditing(
        { name: "Vacía", items: [] },
        RECTANGULAR_MISSION_SEED,
      ),
    ).toBe(false);
    await fixture.whenStable();
    expect(component.editorState.mission()).toBe(mission);
    expect(component.mapService.path()).toBe(path);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')
        ?.textContent,
    ).toContain("debe contener items válidos");
  });

  it("shows an explanatory error when a loaded mission uses unsupported speed", async () => {
    const mission = structuredClone(component.editorState.mission()!);
    mission.items[1].params["1"] = 2;
    expect(
      component.editorState.startEditing(mission, RECTANGULAR_MISSION_SEED),
    ).toBe(false);
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')!
        .textContent,
    ).toContain("solo se admite velocidad respecto al suelo");
  });

  it.each([
    { speed: -1, label: "Mantener velocidad actual" },
    { speed: -2, label: "Velocidad predeterminada" },
    { speed: 5, label: "Velocidad: 5 m/s" },
  ])("describes special speed value $speed correctly", ({ speed, label }) => {
    const item = {
      ...component.missionItems()[1],
      params: { ...component.missionItems()[1].params, "2": speed },
    };
    expect(component.itemDescription(item)).toBe(label);
  });

  it("disables the fixed commands and inserts actions after the selected item from the plus menu", async () => {
    const element = fixture.nativeElement as HTMLElement;
    component.itemClicked(2);
    await fixture.whenStable();
    element
      .querySelector<HTMLButtonElement>('button[aria-label="Añadir elemento"]')!
      .click();
    await fixture.whenStable();
    expect(component.editorState.selectedItem()?.seq).toBe(2);
    expect(element.querySelector("app-map-command-form")).toBeNull();
    const buttons = Array.from(
      element.querySelectorAll<HTMLButtonElement>(
        "#mission-elements-panel button",
      ),
    );
    expect(
      buttons.find((button) => button.textContent?.trim() === "Despegue")!
        .disabled,
    ).toBe(true);
    expect(
      buttons.find(
        (button) => button.textContent?.trim() === "Volver al inicio",
      )!.disabled,
    ).toBe(true);
    const landing = buttons.find(
      (button) => button.textContent?.trim() === "Aterrizaje",
    )!;
    expect(landing.disabled).toBe(true);
    landing.click();
    component.selectCommand(MissionCommandID.LAND);
    expect(component.selectedCommand()).toBe(MissionCommandID.WAYPOINT);
    const path = component.mapService.path();
    buttons
      .find((button) => button.textContent?.trim() === "Iniciar grabación")!
      .click();
    await fixture.whenStable();
    expect(component.editorState.selectedItem()).toMatchObject({
      seq: 3,
      commandID: MissionCommandID.VIDEO_START_CAPTURE,
    });
    expect(component.mapService.path()).toEqual(path);
    expect(
      element.querySelector("[data-item-seq='3'] app-map-command-form"),
    ).not.toBeNull();
    expect(component.placingMapItem()).toBe(false);
    expect(component.editorState.canUndo()).toBe(true);
  });

  it.each([MissionCommandID.LOITER_TIME])(
    "places command %s on the map and opens its form",
    async (commandID) => {
      const map = fixture.debugElement.query(By.directive(MissionMapStub))
        .componentInstance as MissionMapStub;
      component.elementsMinimized.set(false);
      const count = component.missionItems().length;
      component.selectCommand(commandID);
      await fixture.whenStable();
      expect(component.missionItems()).toHaveLength(count);
      expect(map.allowPointInsertion()).toBe(true);
      map.positionSelected.emit({ latitude: 42.5, longitude: -1.5 });
      await fixture.whenStable();
      expect(component.editorState.selectedItem()).toMatchObject({
        commandID,
        params: { "5": 42.5, "6": -1.5 },
      });
      expect(map.items().at(-1)).toMatchObject({
        latitude: 42.5,
        longitude: -1.5,
        kind: "loiter",
      });
      expect(
        (fixture.nativeElement as HTMLElement).querySelector(
          "app-map-command-form",
        ),
      ).not.toBeNull();
    },
  );

  it("edits a speed command through its form and keeps RTL read-only", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const rows = element.querySelectorAll("ol[aria-label='Items'] li");
    rows[1].querySelector<HTMLButtonElement>("button[aria-pressed]")!.click();
    await fixture.whenStable();
    const speed = rows[1].querySelector<HTMLInputElement>("#mission-item-1-2")!;
    speed.value = "8";
    speed.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.editorState.mission()!.items[1].params["2"]).toBe(8);
    expect(rows[1].textContent).toContain("Velocidad: 8 m/s");
    rows[rows.length - 1]
      .querySelector<HTMLButtonElement>("button[aria-pressed]")!
      .click();
    await fixture.whenStable();
    const rtl = rows[rows.length - 1];
    expect(rtl.textContent).toContain("no tiene parámetros editables");
    expect(rtl.querySelectorAll("input, select")).toHaveLength(0);
    expect(
      rtl.querySelector<HTMLButtonElement>(
        'button[aria-label^="Eliminar item"]',
      )!.disabled,
    ).toBe(true);
  });

  it("undoes edits through the toolbar and restores the mission and map", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const undo = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Deshacer"]',
    )!;
    const previous = component.editorState.mission();
    const path = component.mapService.path();
    expect(undo.disabled).toBe(true);
    component.editorState.selectItem(2);
    await fixture.whenStable();
    expect(undo.disabled).toBe(true);
    component.editorState.updateItemParams(2, { "5": 42.5, "7": 75 });
    await fixture.whenStable();
    expect(undo.disabled).toBe(false);
    undo.click();
    await fixture.whenStable();
    expect(component.editorState.mission()).toBe(previous);
    expect(component.mapService.path()).toEqual(path);
    expect(undo.disabled).toBe(true);
  });

  it("updates mission settings and the map while preserving manual waypoints and invalid drafts", async () => {
    const element = fixture.nativeElement as HTMLElement;
    component.editorState.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    const oldArea = component.mapService.area();
    element
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Ajustes de misión"]',
      )!
      .click();
    await fixture.whenStable();
    const name = element.querySelector<HTMLInputElement>("#mission-name")!;
    name.value = "Misión ajustada";
    name.dispatchEvent(new Event("input"));
    const width = element.querySelector<HTMLInputElement>("#survey-width")!;
    width.value = String(RECTANGULAR_MISSION_SEED.width + 20);
    width.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.editorState.mission()!.name).toBe("Misión ajustada");
    expect(component.editorState.params()).toMatchObject({
      width: RECTANGULAR_MISSION_SEED.width + 20,
    });
    expect(component.mapService.area()).not.toEqual(oldArea);
    expect(component.editorState.mission()!.items.at(-2)).toMatchObject({
      params: { "5": 42.5, "6": -1.5 },
    });
    const altitude =
      element.querySelector<HTMLInputElement>("#survey-altitude")!;
    altitude.value = "75";
    altitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(
      component.mapService.items().every((item) => item.altitude === 75),
    ).toBe(true);
    expect(element.querySelector("#survey-altitude")).toBe(altitude);
    width.value = "";
    width.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    name.value = "Otro nombre";
    name.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(width.value).toBe("");
    expect(component.surveyParams()).toBeUndefined();
    expect(component.editorState.params()).toMatchObject({
      width: RECTANGULAR_MISSION_SEED.width + 20,
      name: "Otro nombre",
    });
  });

  it("opens the items panel and focuses the form when selecting a waypoint on the map", async () => {
    component.itemsMinimized.set(true);
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    map.itemSelected.emit(2);
    await fixture.whenStable();
    expect(component.itemsMinimized()).toBe(false);
    expect(component.editorState.selectedItem()?.seq).toBe(2);
    expect(document.activeElement?.id).toBe("mission-item-2-1");
  });

  it("closes the form outside its item while keeping interactions inside open", async () => {
    const element = fixture.nativeElement as HTMLElement;
    component.editorState.selectItem(2);
    await fixture.whenStable();
    element.querySelector<HTMLInputElement>("#mission-item-2-5")!.click();
    await fixture.whenStable();
    expect(element.querySelector("app-map-command-form")).not.toBeNull();
    document.body.click();
    await fixture.whenStable();
    expect(element.querySelector("app-map-command-form")).toBeNull();
  });

  it("confirms form deletion and allows cancelling without changing the mission", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const mission = component.editorState.mission()!;
    component.editorState.selectItem(2);
    await fixture.whenStable();
    const request = (): void =>
      element
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Eliminar item 3"]',
        )!
        .click();
    request();
    await fixture.whenStable();
    expect(element.querySelector('[role="dialog"]')).not.toBeNull();
    expect(element.querySelector("main")!.hasAttribute("inert")).toBe(true);
    expect(component.editorState.mission()).toBe(mission);
    const cancel = Array.from(
      element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((button) => button.textContent?.trim() === "Cancelar")!;
    cancel.click();
    await fixture.whenStable();
    expect(component.editorState.mission()).toBe(mission);
    request();
    await fixture.whenStable();
    const confirm = Array.from(
      element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
    ).find((button) => button.textContent?.trim() === "Eliminar")!;
    confirm.click();
    await fixture.whenStable();
    expect(component.editorState.mission()!.items).toHaveLength(
      mission.items.length - 1,
    );
    expect(component.editorState.selectedItem()).toBeUndefined();
    expect(element.querySelector('[role="dialog"]')).toBeNull();
    expect(component.mapService.items()).toHaveLength(
      mission.items.filter((item) =>
        [MissionCommandID.WAYPOINT, MissionCommandID.TAKEOFF].includes(
          item.commandID,
        ),
      ).length - 1,
    );
  });

  it("uses deletion mode for map and list items, protecting the endpoints", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    element
      .querySelector<HTMLButtonElement>('button[aria-label="Añadir elemento"]')!
      .click();
    await fixture.whenStable();
    expect(component.placingMapItem()).toBe(true);
    element
      .querySelector<HTMLButtonElement>(
        'button[aria-label="Eliminar elemento"]',
      )!
      .click();
    await fixture.whenStable();
    expect(component.placingMapItem()).toBe(false);
    expect(component.deletingItems()).toBe(true);
    expect(map.allowItemDragging()).toBe(false);
    map.itemSelected.emit(0);
    expect(component.pendingDeletion()).toBeUndefined();
    map.itemSelected.emit(2);
    await fixture.whenStable();
    expect(component.pendingDeletion()?.seq).toBe(2);
    component.pendingDeletion.set(undefined);
    await fixture.whenStable();
    element
      .querySelectorAll("ol[aria-label='Items'] li")[3]
      .querySelector<HTMLButtonElement>("button[aria-pressed]")!
      .click();
    await fixture.whenStable();
    expect(component.pendingDeletion()?.seq).toBe(3);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await fixture.whenStable();
    expect(component.pendingDeletion()).toBeUndefined();
    expect(component.deletingItems()).toBe(false);
  });

  it("updates the map polygon when a corner waypoint moves and restores it on undo", async () => {
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    const original = map.area();
    const corner = component.mapService.area()[0];
    const waypoint = component.editorState
      .mission()!
      .items.find(
        (item) =>
          item.commandID === MissionCommandID.WAYPOINT &&
          Math.abs(item.params["5"] - corner.latitude) < 1e-9 &&
          Math.abs(item.params["6"] - corner.longitude) < 1e-9,
      )!;
    map.itemMoved.emit({
      seq: waypoint.seq,
      latitude: corner.latitude + 0.0001,
      longitude: corner.longitude + 0.0001,
    });
    await fixture.whenStable();
    expect(map.area()[0]).toEqual({
      latitude: corner.latitude + 0.0001,
      longitude: corner.longitude + 0.0001,
      altitude: corner.altitude,
    });
    expect(map.area().at(-1)).toEqual(map.area()[0]);
    component.editorState.undo();
    await fixture.whenStable();
    expect(map.area()).toEqual(original);
  });

  it("updates coordinates after a marker drag without changing order or altitude", async () => {
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    const before = component.editorState.mission()!;
    map.itemSelected.emit(2);
    map.itemMoved.emit({ seq: 2, latitude: 42.5, longitude: -1.5 });
    await fixture.whenStable();
    expect(component.editorState.selectedItem()).toMatchObject({
      seq: 2,
      params: { "5": 42.5, "6": -1.5, "7": before.items[2].params["7"] },
    });
    expect(map.items().find((item) => item.seq === 2)).toMatchObject({
      latitude: 42.5,
      longitude: -1.5,
    });
  });

  it("applies valid waypoint edits to the mission and map without replacing inputs", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const mission = component.editorState.mission()!;
    const rows = element.querySelectorAll("ol[aria-label='Items'] li");
    expect(element.querySelector("app-map-command-form")).toBeNull();
    rows[2].querySelector<HTMLButtonElement>("button[aria-pressed]")!.click();
    await fixture.whenStable();
    const form = rows[2].querySelector("app-map-command-form")!;
    expect(form.querySelectorAll("input")).toHaveLength(7);
    expect(form.closest(".cdk-drag-handle")).toBeNull();
    expect(form.querySelector(".cdk-drag-handle")).toBeNull();
    const latitude = form.querySelector<HTMLInputElement>("#mission-item-2-5")!;
    expect(latitude.valueAsNumber).toBe(mission.items[2].params["5"]);
    latitude.value = "40";
    latitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.editorState.selectedItem()!.params["5"]).toBe(40);
    expect(component.mapService.path()[1].latitude).toBe(40);
    expect(
      component.mapService.items().find((item) => item.seq === 2)!.latitude,
    ).toBe(40);
    expect(form.querySelector("#mission-item-2-5")).toBe(latitude);
    expect(latitude.classList.contains("ng-dirty")).toBe(true);
    const validMission = component.editorState.mission();
    const validPath = component.mapService.path();
    latitude.value = "91";
    latitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.editorState.mission()).toBe(validMission);
    expect(component.mapService.path()).toBe(validPath);
    expect(latitude.valueAsNumber).toBe(91);
    expect(latitude.getAttribute("aria-invalid")).toBe("true");
    latitude.value = "41";
    latitude.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.editorState.selectedItem()!.params["5"]).toBe(41);
    const altitude = form.querySelector<HTMLInputElement>("#mission-item-2-7")!;
    altitude.value = "75";
    altitude.dispatchEvent(new Event("input"));
    const yaw = form.querySelector<HTMLInputElement>("#mission-item-2-4")!;
    yaw.value = "";
    yaw.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.editorState.selectedItem()!.params["4"]).toBeNaN();
    expect(yaw.value).toBe("");
    expect(component.editorState.selectedItem()!.params["7"]).toBe(75);
    expect(
      component.mapService.items().find((item) => item.seq === 2)!.altitude,
    ).toBe(75);
    expect(rows[2].textContent).toContain("Altitud: 75 m");
    expect(mission.items[2].params["5"]).not.toBe(41);
    rows[3].querySelector<HTMLButtonElement>("button[aria-pressed]")!.click();
    await fixture.whenStable();
    expect(rows[2].querySelector("app-map-command-form")).toBeNull();
    expect(
      rows[3].querySelector<HTMLInputElement>("#mission-item-3-5")!
        .valueAsNumber,
    ).toBe(mission.items[3].params["5"]);
    rows[0].querySelector<HTMLButtonElement>("button[aria-pressed]")!.click();
    await fixture.whenStable();
    expect(rows[0].querySelector("app-map-command-form")).not.toBeNull();
    expect(
      rows[0].querySelector<HTMLInputElement>("#mission-item-0-7")!
        .valueAsNumber,
    ).toBe(mission.items[0].params["7"]);
  });

  it("adds waypoints only in insertion mode and updates the list and map", async () => {
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    const state = component.editorState;
    const initial = state.mission()!;
    const position = { latitude: 42.5, longitude: -1.5 };
    map.positionSelected.emit(position);
    expect(state.mission()).toBe(initial);
    component.elementsMinimized.set(false);
    await fixture.whenStable();
    expect(map.allowPointInsertion()).toBe(true);
    map.positionSelected.emit(position);
    await fixture.whenStable();
    const item = state.selectedItem()!;
    expect(item.commandID).toBe(MissionCommandID.WAYPOINT);
    expect(map.items().find((marker) => marker.seq === item.seq)).toMatchObject(
      position,
    );
    expect(map.path()).toContainEqual(expect.objectContaining(position));
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        "ol[aria-label='Items'] li",
      ),
    ).toHaveLength(initial.items.length + 1);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await fixture.whenStable();
    expect(map.allowPointInsertion()).toBe(false);
    map.positionSelected.emit(position);
    expect(state.mission()!.items).toHaveLength(initial.items.length + 1);
    component.elementsMinimized.set(false);
    component.selectedCommand.set(MissionCommandID.LAND);
    await fixture.whenStable();
    expect(map.allowPointInsertion()).toBe(true);
    component.selectedCommand.set(MissionCommandID.CHANGE_SPEED);
    await fixture.whenStable();
    expect(map.allowPointInsertion()).toBe(false);
  });

  it("should create", () => {
    expect(component).toBeTruthy();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector("[role='dialog']"),
    ).toBeNull();
    expect(component.itemsMinimized()).toBe(false);
    expect(component.configurationMinimized()).toBe(true);
    expect(component.elementsMinimized()).toBe(true);
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll(
      "[role='toolbar'] button",
    );
    expect(buttons[buttons.length - 1].getAttribute("aria-label")).toBe(
      "Ajustes de misión",
    );
  });

  it("minimizes and reopens the configuration without losing unfinished input", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>(
      'button[aria-controls="mission-configuration-panel"]',
    )!;
    toggle.click();
    await fixture.whenStable();
    const width = element.querySelector<HTMLInputElement>("#survey-width")!;
    width.value = "90";
    width.dispatchEvent(new Event("input"));

    toggle.click();
    await fixture.whenStable();
    expect(component.configurationMinimized()).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(
      element.querySelector<HTMLElement>(
        "#mission-configuration-panel .floating-panel",
      )!.inert,
    ).toBe(true);

    toggle.click();
    await fixture.whenStable();
    expect(component.configurationMinimized()).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(
      element.querySelector<HTMLElement>(
        "#mission-configuration-panel .floating-panel",
      )!.inert,
    ).toBe(false);
    expect(
      element.querySelector<HTMLInputElement>("#survey-width")!.value,
    ).toBe("90");
  });

  it("captures the rectangular fields and rejects invalid values", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const nameInput = element.querySelector<HTMLInputElement>("#mission-name");
    if (!nameInput) throw new Error("Mission name input was not rendered.");
    nameInput.value = RECTANGULAR_MISSION_SEED.name;
    nameInput.dispatchEvent(new Event("input"));

    const { type, name, ...survey } = RECTANGULAR_MISSION_SEED;
    expect(type).toBe("rectangular");
    expect(nameInput.value).toBe(name);
    for (const [field, value] of Object.entries(survey)) {
      if (typeof value !== "number")
        throw new Error(`Expected numeric field: ${field}`);
      const input = element.querySelector<HTMLInputElement>(`#survey-${field}`);
      if (!input) throw new Error(`Missing survey field: ${field}`);
      input.value = String(value);
      input.dispatchEvent(new Event("input"));
    }
    await fixture.whenStable();
    expect(component.missionName.value).toBe(RECTANGULAR_MISSION_SEED.name);
    expect(component.surveyParams()).toEqual(survey);

    const width = element.querySelector<HTMLInputElement>("#survey-width");
    if (!width) throw new Error("Width input was not rendered.");
    width.value = "0";
    width.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.surveyParams()).toBeUndefined();
  });

  it("toggles the items panel independently without losing unfinished configuration", async () => {
    const element = fixture.nativeElement as HTMLElement;
    element
      .querySelector<HTMLButtonElement>(
        'button[aria-controls="mission-configuration-panel"]',
      )!
      .click();
    await fixture.whenStable();
    const width = element.querySelector<HTMLInputElement>("#survey-width");
    if (!width) throw new Error("Width input was not rendered.");
    width.value = "";
    width.dispatchEvent(new Event("input"));
    expect(component.surveyParams()).toBeUndefined();

    const itemsToggle = element.querySelector<HTMLButtonElement>(
      'button[aria-controls="mission-items-panel"]',
    )!;
    expect(component.itemsMinimized()).toBe(false);
    expect(element.querySelector("helios-tabs")).toBeNull();
    itemsToggle.click();
    await fixture.whenStable();
    expect(component.itemsMinimized()).toBe(true);
    expect(component.configurationMinimized()).toBe(false);
    expect(itemsToggle.getAttribute("aria-expanded")).toBe("false");

    itemsToggle.click();
    await fixture.whenStable();
    expect(component.itemsMinimized()).toBe(false);
    expect(component.configurationMinimized()).toBe(false);

    expect(
      element.querySelector<HTMLInputElement>("#survey-width")?.value,
    ).toBe("");
  });

  it("loads the mission configuration and lists its actual commands in sequence", async () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(
      element.querySelector<HTMLInputElement>("#mission-name")?.value,
    ).toBe(RECTANGULAR_MISSION_SEED.name);
    const { type, name, ...survey } = RECTANGULAR_MISSION_SEED;
    expect(type).toBe("rectangular");
    expect(name).toBe(component.missionName.value);
    for (const [field, value] of Object.entries(survey)) {
      expect(
        element.querySelector<HTMLInputElement>(`#survey-${field}`)
          ?.valueAsNumber,
      ).toBe(value);
    }
    element
      .querySelector<HTMLButtonElement>(
        'button[aria-controls="mission-items-panel"]',
      )!
      .click();
    await fixture.whenStable();
    const items = element.querySelectorAll("ol[aria-label='Items'] li");
    const mission = TestBed.inject(MissionEditorState).mission()!;
    expect(items.length).toBe(mission.items.length);
    for (const [index, item] of mission.items.entries()) {
      expect(items[index].querySelector("span")?.textContent?.trim()).toBe(
        String(item.seq + 1),
      );
      expect(items[index].querySelector("p")?.textContent?.trim()).toBe(
        component.commandLabel(item.commandID),
      );
    }
    expect(items[0].textContent).toContain("Despegue");
    expect(items[1].textContent).toContain("Cambiar velocidad");
    expect(items[items.length - 1].textContent).toContain("Volver al inicio");
  });

  it("updates the configuration and items when a different mission is loaded", async () => {
    const params = {
      ...RECTANGULAR_MISSION_SEED,
      name: "Otra misión",
      altitude: 75,
      width: 20,
    };
    const mission =
      TestBed.inject(MissionService).createRectangularMission(params);
    TestBed.inject(MissionEditorState).startEditing(mission, params);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(
      element.querySelector<HTMLInputElement>("#mission-name")?.value,
    ).toBe(params.name);
    expect(
      element.querySelector<HTMLInputElement>("#survey-altitude")
        ?.valueAsNumber,
    ).toBe(75);
    expect(
      element.querySelector<HTMLInputElement>("#survey-width")?.valueAsNumber,
    ).toBe(20);
    expect(component.missionItems()).toEqual(mission.items);
  });

  it("passes the same route and area as the preview to the editor map", () => {
    const preview = TestBed.runInInjectionContext(() => new MapService());
    preview.setMission(
      TestBed.inject(MissionEditorState).mission()!,
      RECTANGULAR_MISSION_SEED,
    );
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    expect(map.path().length).toBeGreaterThan(0);
    expect(map.path()).toEqual(preview.path());
    expect(map.area()).toEqual(preview.area());
    expect(map.area()).toHaveLength(5);
  });

  it("updates the map for another mission and removes the previous rectangular area", async () => {
    const state = TestBed.inject(MissionEditorState);
    const params = {
      ...RECTANGULAR_MISSION_SEED,
      latitude: 42.8,
      longitude: -1.6,
    };
    const mission =
      TestBed.inject(MissionService).createRectangularMission(params);
    state.startEditing(mission, params);
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    expect(map.path()[0]).toMatchObject({
      latitude: params.latitude,
      longitude: params.longitude,
    });
    expect(map.area()).toHaveLength(5);

    expect(
      state.startEditing(
        {
          name: "Libre",
          items: [mission.items[0], { ...mission.items.at(-1)!, seq: 1 }],
        },
        { type: "blank", name: "Libre" },
      ),
    ).toBe(true);
    await fixture.whenStable();
    expect(map.path()).toHaveLength(1);
    expect(map.items()[0].kind).toBe("takeoff");
    expect(map.area()).toEqual([]);
  });

  it("shares marker selection with the editor state without replacing the route", async () => {
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    expect(map.isEditable()).toBe(true);
    expect(map.items().length).toBeGreaterThan(0);
    const route = map.path();
    const item = map.items()[1];
    map.itemSelected.emit(item.seq);
    await fixture.whenStable();
    expect(TestBed.inject(MissionEditorState).selectedItem()?.seq).toBe(
      item.seq,
    );
    expect(map.selectedItemSeq()).toBe(item.seq);
    expect(map.path()).toBe(route);
  });

  it("reorders the mission, list, markers and route on drop while preserving draft settings", async () => {
    const state = TestBed.inject(MissionEditorState);
    const element = fixture.nativeElement as HTMLElement;
    const map = fixture.debugElement.query(By.directive(MissionMapStub))
      .componentInstance as MissionMapStub;
    const originalItems = [...state.mission()!.items];
    const originalPath = [...map.path()];
    state.selectItem(2);
    element
      .querySelector<HTMLButtonElement>(
        'button[aria-controls="mission-configuration-panel"]',
      )!
      .click();
    await fixture.whenStable();
    const width = element.querySelector<HTMLInputElement>("#survey-width")!;
    width.value = "";
    width.dispatchEvent(new Event("input"));
    const name = element.querySelector<HTMLInputElement>("#mission-name")!;
    name.value = "Nombre en edición";
    name.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    state.selectItem(2);
    await fixture.whenStable();

    fixture.debugElement
      .query(By.css("ol[aria-label='Items']"))
      .triggerEventHandler("cdkDropListDropped", {
        previousIndex: 2,
        currentIndex: 4,
      });
    await fixture.whenStable();

    expect(
      state
        .mission()!
        .items.slice(0, 5)
        .map((item) => item.params),
    ).toEqual([0, 1, 3, 4, 2].map((index) => originalItems[index].params));
    const rows = element.querySelectorAll("ol[aria-label='Items'] li");
    expect(rows[4].querySelector("span")?.textContent?.trim()).toBe("5");
    expect(rows[4].classList.contains("cdk-drag")).toBe(true);
    expect(map.path()).toEqual([
      originalPath[0],
      originalPath[2],
      originalPath[3],
      originalPath[1],
      ...originalPath.slice(4),
    ]);
    expect(map.items()[3]).toMatchObject({
      seq: 4,
      number: 5,
      latitude: originalPath[1].latitude,
      longitude: originalPath[1].longitude,
    });
    expect(map.selectedItemSeq()).toBe(4);
    expect(width.value).toBe("");
    expect(name.value).toBe("Nombre en edición");
    expect(fixture.componentInstance.surveyParams()).toBeUndefined();
  });

  it("separates selection, item actions and dragging while locking takeoff and RTL", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const rows = element.querySelectorAll("ol[aria-label='Items'] li");
    const state = TestBed.inject(MissionEditorState);
    const actions = vi.fn();
    fixture.componentInstance.itemActionsRequested.subscribe(actions);
    expect(rows[0].classList.contains("cdk-drag-disabled")).toBe(true);
    expect(rows[rows.length - 1].classList.contains("cdk-drag-disabled")).toBe(
      true,
    );
    expect(rows[2].classList.contains("cdk-drag-disabled")).toBe(false);
    rows[2].querySelector<HTMLButtonElement>("button[aria-pressed]")!.click();
    await fixture.whenStable();
    expect(state.selectedItem()?.seq).toBe(2);
    expect(
      rows[2]
        .querySelector("button[aria-pressed]")
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
    rows[3]
      .querySelector<HTMLButtonElement>('button[title="Acciones del item"]')!
      .click();
    await fixture.whenStable();
    expect(actions).toHaveBeenCalledWith(state.mission()!.items[3]);
    expect(state.selectedItem()).toBeUndefined();
    expect(
      fixture.componentInstance.itemSortPredicate(0, {
        data: state.mission()!.items[2],
      } as CdkDrag<MissionItem>),
    ).toBe(false);
    expect(
      fixture.componentInstance.itemSortPredicate(rows.length - 1, {
        data: state.mission()!.items[2],
      } as CdkDrag<MissionItem>),
    ).toBe(false);
    expect(
      fixture.componentInstance.itemSortPredicate(3, {
        data: state.mission()!.items[2],
      } as CdkDrag<MissionItem>),
    ).toBe(true);
  });
});

describe("MissionEditor without a mission", () => {
  let fixture: ComponentFixture<MissionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditor],
      providers: [provideRouter([])],
    })
      .overrideComponent(MissionEditor, {
        remove: { imports: [MissionMap] },
        add: { imports: [MissionMapStub] },
      })
      .overrideComponent(MissionValidationStep, {
        remove: { imports: [MissionMap] },
        add: { imports: [MissionMapStub] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(MissionEditor);
    await fixture.whenStable();
  });

  it("opens creation over the inactive editor and loads the generated mission on Editar", async () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(
      element.querySelector<HTMLElement>("main")?.hasAttribute("inert"),
    ).toBe(true);
    expect(element.querySelector("app-floating-panel")).toBeNull();
    expect(element.querySelector("[role='dialog']")?.textContent).toContain(
      "Nueva misión",
    );
    const click = async (text: string): Promise<void> => {
      const button = Array.from(
        element.querySelectorAll<HTMLButtonElement>("[role='dialog'] button"),
      ).find((button) => button.textContent?.trim().includes(text));
      if (!button) throw new Error(`Missing creation button: ${text}`);
      button.click();
      await fixture.whenStable();
    };
    await click("Survey rectangular");
    await click("Siguiente");
    await click("Rellenar ejemplo");
    await click("Siguiente");
    expect(element.querySelectorAll("#mission-name")).toHaveLength(0);
    await click("Editar");
    expect(element.querySelector("[role='dialog']")).toBeNull();
    expect(
      element.querySelector<HTMLElement>("main")?.hasAttribute("inert"),
    ).toBe(false);
    expect(TestBed.inject(MissionEditorState).params()).toEqual(
      RECTANGULAR_MISSION_SEED,
    );
    expect(
      element.querySelector<HTMLInputElement>("#mission-name")?.value,
    ).toBe(RECTANGULAR_MISSION_SEED.name);
    expect(fixture.componentInstance.mapService.path().length).toBeGreaterThan(
      0,
    );
    expect(element.querySelectorAll("ol[aria-label='Items'] li").length).toBe(
      TestBed.inject(MissionEditorState).mission()?.items.length,
    );
  });

  it.each(["Cancelar", "Cerrar"])(
    "returns to the list with %s without creating a mission",
    async (label) => {
      const navigate = vi
        .spyOn(TestBed.inject(Router), "navigateByUrl")
        .mockResolvedValue(true);
      const element = fixture.nativeElement as HTMLElement;
      const button = Array.from(
        element.querySelectorAll<HTMLButtonElement>("[role='dialog'] button"),
      ).find(
        (button) =>
          button.textContent?.trim() === label ||
          button.getAttribute("aria-label") === label,
      );
      expect(button).toBeDefined();
      button!.click();
      await fixture.whenStable();
      expect(navigate).toHaveBeenCalledWith("/mission-list");
      expect(TestBed.inject(MissionEditorState).mission()).toBeUndefined();
    },
  );
});
