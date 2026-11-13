import { Component, input, output } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { Coordinate } from "../../services/coordinates";
import { MapMissionItem } from "../../services/map-service/map-models";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import { MissionService } from "../../services/mission-service/mission-service";
import { MissionMap } from "../mission-map/mission-map";
import { MissionItemPosition } from "../mission-map/mission-map.models";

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

describe("MissionEditor export integration", () => {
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
    { format: "waypoints", mime: "text/plain;charset=utf-8" },
    { format: "plan", mime: "application/json;charset=utf-8" },
  ])(
    "downloads the current mission as .$format from the export dialog",
    async ({ format, mime }) => {
      const createObjectURL = vi
        .fn<(blob: Blob) => string>()
        .mockReturnValue("blob:mission-export");
      const revokeObjectURL = vi.fn();
      vi.stubGlobal(
        "URL",
        class extends URL {
          static override createObjectURL = createObjectURL;
          static override revokeObjectURL = revokeObjectURL;
        },
      );
      let downloadedFilename: string | undefined;
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(function (this: HTMLAnchorElement) {
          downloadedFilename = this.download;
        });
      try {
        const element = fixture.nativeElement as HTMLElement;
        element
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Exportar misión"]',
          )!
          .click();
        await fixture.whenStable();
        expect(element.querySelector('[role="dialog"]')?.textContent).toContain(
          "Elige el formato",
        );
        expect(element.querySelector("main")!.hasAttribute("inert")).toBe(true);
        expect(createObjectURL).not.toHaveBeenCalled();
        component.editorState.renameMission("Misión actualizada");
        const mission = structuredClone(component.editorState.mission()!);
        const download = Array.from(
          element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
        ).find(
          (button) => button.textContent?.trim() === `Descargar .${format}`,
        )!;
        download.click();
        await fixture.whenStable();
        const blob = createObjectURL.mock.calls[0][0];
        expect(blob.type).toBe(mime);
        const content = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("Expected downloaded mission text"));
          };
          reader.onerror = () =>
            reject(new Error("Could not read downloaded mission"));
          reader.readAsText(blob);
        });
        let identifier: string;
        let commandIds: number[];
        if (format === "plan") {
          const plan = JSON.parse(content) as {
            fileType: string;
            mission: { items: { command: number }[] };
          };
          identifier = plan.fileType;
          commandIds = plan.mission.items.map((item) => item.command);
        } else {
          const lines = content.trim().split("\n");
          identifier = lines[0];
          commandIds = lines
            .slice(1)
            .map((line) => Number(line.split("\t")[3]));
        }
        expect(identifier).toBe(format === "plan" ? "Plan" : "QGC WPL 110");
        expect(commandIds).toEqual(mission.items.map((item) => item.commandID));
        expect(click).toHaveBeenCalledOnce();
        expect(downloadedFilename).toBe(`Misión actualizada.${format}`);
        expect(
          document.querySelector('a[href="blob:mission-export"]'),
        ).toBeNull();
        expect(element.querySelector('[role="dialog"]')).toBeNull();
        expect(component.editorState.mission()).toEqual(mission);
        await vi.waitFor(() =>
          expect(revokeObjectURL).toHaveBeenCalledWith("blob:mission-export"),
        );
      } finally {
        click.mockRestore();
        vi.unstubAllGlobals();
      }
    },
  );

  it("cancels export with the cancel button, close button or Escape", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const mission = component.editorState.mission();
    for (const action of ["Cancelar", "Cerrar", "Escape"]) {
      element
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Exportar misión"]',
        )!
        .click();
      await fixture.whenStable();
      if (action === "Escape") {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
      } else {
        Array.from(
          element.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
        )
          .find(
            (button) =>
              button.textContent?.trim() === action ||
              button.getAttribute("aria-label") === action,
          )!
          .click();
      }
      await fixture.whenStable();
      expect(element.querySelector('[role="dialog"]')).toBeNull();
      expect(element.querySelector("main")!.hasAttribute("inert")).toBe(false);
      expect(component.editorState.mission()).toBe(mission);
    }
  });
});
