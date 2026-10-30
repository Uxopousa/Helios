import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Map as MapLibreMap } from "maplibre-gl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MissionEditorMap } from "./mission-editor-map";

const map = vi.hoisted(() => ({
  addControl: vi.fn(),
  resize: vi.fn(),
  remove: vi.fn(),
}));

// Exercise the Angular lifecycle without WebGL or external tile requests.
vi.mock("maplibre-gl", () => ({
  Map: vi.fn(
    class {
      addControl = map.addControl;
      resize = map.resize;
      remove = map.remove;
    },
  ),
  NavigationControl: vi.fn(class {}),
}));

describe("MissionEditorMap", () => {
  let fixture: ComponentFixture<MissionEditorMap>;
  const observe = vi.fn();
  const disconnect = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = observe;
        disconnect = disconnect;
      },
    );
    await TestBed.configureTestingModule({
      imports: [MissionEditorMap],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionEditorMap);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
  });

  it("should initialize the map in its host and observe its size", () => {
    expect(MapLibreMap).toHaveBeenCalledOnce();
    expect(map.addControl).toHaveBeenCalled();
    expect(observe).toHaveBeenCalledOnce();
  });

  it("should release the map and observer when destroyed", () => {
    fixture.destroy();
    expect(map.remove).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
