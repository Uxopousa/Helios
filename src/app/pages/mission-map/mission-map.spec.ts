import { ComponentFixture, TestBed } from "@angular/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MapMissionItem } from "../../services/map-service/map-models";

import { MissionMap } from "./mission-map";

const mapCalls = vi.hoisted(() => ({
  fitBounds: vi.fn(),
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
    getSource = vi.fn(() => undefined);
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
    }).compileComponents();
    fixture = TestBed.createComponent(MissionMap);
    fixture.componentRef.setInput("items", items);
    fixture.componentRef.setInput("path", items);
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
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
      false,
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
