import { ComponentFixture, TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { MapMissionItem } from "../../services/map-service/map-models";
import { MapService } from "../../services/map-service/map-service";
import { MissionService } from "../../services/mission-service/mission-service";

import { MissionMap } from "./mission-map";

const mapCalls = vi.hoisted(() => ({
  fitBounds: vi.fn(),
  setData: vi.fn(),
  remove: vi.fn(),
  positions: [] as number[][],
  on: vi.fn(),
  canvas: { style: { cursor: "" } },
  markers: [] as { draggable: boolean; handlers: Map<string, () => void> }[],
}));

vi.mock("maplibre-gl", () => ({
  Map: class {
    addControl = vi.fn();
    on = mapCalls.on;
    getCanvas = vi.fn(() => mapCalls.canvas);
    getSource = vi.fn(() => ({ setData: mapCalls.setData }));
    fitBounds = mapCalls.fitBounds;
    remove = mapCalls.remove;
    constructor(readonly options: { container: HTMLElement }) {}
  },
  NavigationControl: class {},
  AttributionControl: class {},
  LngLatBounds: class {
    extend = vi.fn();
  },
  Marker: class {
    readonly handlers = new Map<string, () => void>();
    getLngLat = vi.fn(() => ({ wrap: () => ({ lat: 44, lng: -3 }) }));

    constructor(
      readonly options: { element: HTMLElement; draggable?: boolean },
    ) {
      mapCalls.markers.push({
        draggable: !!options.draggable,
        handlers: this.handlers,
      });
    }
    setLngLat(position: number[]): this {
      mapCalls.positions.push(position);
      return this;
    }
    addTo(map: { options: { container: HTMLElement } }): this {
      map.options.container.append(this.options.element);
      return this;
    }
    remove(): void {
      this.options.element.remove();
    }
    on(name: string, handler: () => void): this {
      this.handlers.set(name, handler);
      return this;
    }
  },
}));

const items: MapMissionItem[] = [
  {
    seq: 0,
    number: 1,
    kind: "takeoff",
    label: "Despegue",
    icon: "flight_takeoff",
    latitude: 42,
    longitude: -1,
    altitude: 50,
  },
  {
    seq: 2,
    number: 3,
    kind: "waypoint",
    label: "Waypoint",
    icon: "location_on",
    latitude: 42,
    longitude: -1,
    altitude: 50,
  },
  {
    seq: 3,
    number: 4,
    kind: "land",
    label: "Aterrizaje",
    icon: "location_on",
    latitude: 43,
    longitude: -2,
    altitude: 0,
  },
];

describe("MissionMap markers", () => {
  let fixture: ComponentFixture<MissionMap>;

  beforeEach(async () => {
    vi.clearAllMocks();
    mapCalls.positions.length = 0;
    mapCalls.markers.length = 0;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    await TestBed.configureTestingModule({
      imports: [MissionMap],
      providers: [MapService],
    }).compileComponents();
    fixture = TestBed.createComponent(MissionMap);
    fixture.componentRef.setInput("items", items);
    fixture.componentRef.setInput("path", items);
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
  });

  it("preserves the viewport and marker elements on non-spatial mission edits", async () => {
    const projection = TestBed.inject(MapService);
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    const updateMap = async (): Promise<void> => {
      projection.setMission(mission, RECTANGULAR_MISSION_SEED);
      fixture.componentRef.setInput("path", projection.path());
      fixture.componentRef.setInput("area", projection.area());
      fixture.componentRef.setInput("items", projection.items());
      await fixture.whenStable();
    };
    fixture.componentRef.setInput("isEditable", true);
    await updateMap();
    const element = fixture.nativeElement as HTMLElement;
    const markers = Array.from(element.querySelectorAll("button"));
    const markerCount = mapCalls.markers.length;
    mapCalls.fitBounds.mockClear();
    mapCalls.setData.mockClear();
    mission.name = "Otro nombre";
    mission.items[1].params["2"] = 8;
    mission.items[2].params["1"] = 5;
    await updateMap();
    expect(mapCalls.fitBounds).not.toHaveBeenCalled();
    expect(mapCalls.setData).not.toHaveBeenCalled();
    expect(mapCalls.markers).toHaveLength(markerCount);
    const current = element.querySelectorAll("button");
    for (const [index, marker] of markers.entries())
      expect(current[index]).toBe(marker);
    mission.items[2].params["5"] += 0.0001;
    await updateMap();
    expect(mapCalls.fitBounds).toHaveBeenCalledOnce();
    expect(mapCalls.setData).toHaveBeenCalledOnce();
    expect(mapCalls.markers.length).toBeGreaterThan(markerCount);
  });

  it("updates marker altitude without rewriting the 2D geometry or resetting the viewport", async () => {
    fixture.componentRef.setInput("isEditable", true);
    const area = [...items, items[0]];
    fixture.componentRef.setInput("area", area);
    await fixture.whenStable();
    const markerCount = mapCalls.markers.length;
    mapCalls.fitBounds.mockClear();
    mapCalls.setData.mockClear();
    fixture.componentRef.setInput(
      "path",
      items.map((item) => ({ ...item })),
    );
    fixture.componentRef.setInput(
      "area",
      area.map((item) => ({ ...item })),
    );
    await fixture.whenStable();
    expect(mapCalls.markers).toHaveLength(markerCount);
    const elevated = items.map((item) => ({
      ...item,
      altitude: item.altitude + 5,
    }));
    fixture.componentRef.setInput("path", elevated);
    fixture.componentRef.setInput("items", elevated);
    fixture.componentRef.setInput(
      "area",
      area.map((item) => ({ ...item, altitude: item.altitude + 5 })),
    );
    await fixture.whenStable();
    expect(mapCalls.fitBounds).not.toHaveBeenCalled();
    expect(mapCalls.setData).not.toHaveBeenCalled();
    const marker = (fixture.nativeElement as HTMLElement).querySelector(
      "button",
    )!;
    expect(marker.title).toContain("Altitud: 55 m");
    const changedArea = area.map((item, index) =>
      index === 0 || index === area.length - 1
        ? { ...item, latitude: item.latitude + 0.0001 }
        : item,
    );
    fixture.componentRef.setInput("area", changedArea);
    await fixture.whenStable();
    expect(mapCalls.fitBounds).toHaveBeenCalledOnce();
    expect(mapCalls.setData).toHaveBeenCalledOnce();
  });

  it("drags only the chosen waypoint, including when coordinates coincide", async () => {
    fixture.componentRef.setInput("isEditable", true);
    fixture.componentRef.setInput("allowItemDragging", true);
    const moved = vi.fn();
    const selected = vi.fn();
    fixture.componentInstance.itemMoved.subscribe(moved);
    fixture.componentInstance.itemSelected.subscribe(selected);
    await fixture.whenStable();
    expect(mapCalls.markers.map((marker) => marker.draggable)).toEqual([
      false,
      true,
      true,
    ]);
    mapCalls.markers[1].handlers.get("dragstart")!();
    expect(selected).toHaveBeenCalledWith(2);
    mapCalls.markers[1].handlers.get("dragend")!();
    expect(moved).toHaveBeenCalledExactlyOnceWith({
      seq: 2,
      latitude: 44,
      longitude: -3,
    });
    fixture.componentRef.setInput("path", [{ latitude: 44, longitude: -3 }]);
    await fixture.whenStable();
    expect(mapCalls.fitBounds).not.toHaveBeenCalled();
    fixture.componentRef.setInput("allowItemDragging", false);
    await fixture.whenStable();
    expect(
      mapCalls.markers.slice(-3).every((marker) => !marker.draggable),
    ).toBe(true);
  });

  it("emits map positions only while adding and ignores marker clicks", async () => {
    fixture.componentRef.setInput("isEditable", true);
    const selected = vi.fn();
    fixture.componentInstance.positionSelected.subscribe(selected);
    await fixture.whenStable();
    const click = mapCalls.on.mock.calls.find(
      ([name]) => name === "click",
    )![1] as (event: unknown) => void;
    const event = {
      originalEvent: { target: fixture.nativeElement as HTMLElement },
      lngLat: { lat: 42.5, wrap: () => ({ lng: -1.5 }) },
    };
    click(event);
    expect(selected).not.toHaveBeenCalled();
    fixture.componentRef.setInput("allowPointInsertion", true);
    await fixture.whenStable();
    expect(mapCalls.canvas.style.cursor).toBe("crosshair");
    click(event);
    expect(selected).toHaveBeenCalledExactlyOnceWith({
      latitude: 42.5,
      longitude: -1.5,
    });
    const marker = document.createElement("div");
    marker.className = "maplibregl-marker";
    click({ ...event, originalEvent: { target: marker } });
    expect(selected).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput("isEditable", false);
    await fixture.whenStable();
    click(event);
    expect(selected).toHaveBeenCalledTimes(1);
    expect(mapCalls.canvas.style.cursor).toBe("");
  });

  it("keeps coincident items individually selectable at their actual coordinates", async () => {
    fixture.componentRef.setInput("isEditable", true);
    const selected = vi.fn();
    fixture.componentInstance.itemSelected.subscribe(selected);
    await fixture.whenStable();
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll(
      "button",
    );
    expect(Array.from(buttons, (button) => button.textContent)).toEqual([
      "1",
      "3",
      "4",
    ]);
    expect(buttons[0].parentElement).not.toBe(buttons[1].parentElement);
    expect(mapCalls.positions).toEqual([
      [-1, 42],
      [-1, 42],
      [-2, 43],
    ]);
    buttons[1].click();
    expect(selected).toHaveBeenCalledWith(2);
    fixture.componentRef.setInput("selectedItemSeq", 2);
    await fixture.whenStable();
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    expect(mapCalls.fitBounds).not.toHaveBeenCalled();
  });

  it("shows non-interactive markers in the preview and removes obsolete markers", async () => {
    const selected = vi.fn();
    fixture.componentInstance.itemSelected.subscribe(selected);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector("button")).toBeNull();
    const markers = element.querySelectorAll<HTMLElement>("[role='img']");
    expect(markers).toHaveLength(3);
    markers[0].click();
    expect(selected).not.toHaveBeenCalled();
    fixture.componentRef.setInput("items", []);
    await fixture.whenStable();
    expect(element.querySelectorAll("[role='img']")).toHaveLength(0);
    expect(markers[0].isConnected).toBe(false);
  });
});
