import {
  input,
  model,
  viewChildren,
  Component,
  ElementRef,
} from "@angular/core";

export interface TabItem {
  id: string;
  label: string;
  disabled?: boolean;
}

function nextEnabledTabPosition(
  key: string,
  currentPosition: number,
  enabledTabCount: number,
): number | undefined {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (currentPosition + 1) % enabledTabCount;
    case "ArrowLeft":
    case "ArrowUp":
      return (currentPosition - 1 + enabledTabCount) % enabledTabCount;
    case "Home":
      return 0;
    case "End":
      return enabledTabCount - 1;
    default:
      return undefined;
  }
}

@Component({
  selector: "helios-tabs",
  standalone: true,
  templateUrl: "./tabs.component.html",
  host: {
    class: "block min-w-0 max-w-full",
  },
})
export class TabsComponent {
  readonly tabs = input<TabItem[]>([]);
  readonly selectedTabId = model<string>();

  private readonly tabButtons =
    viewChildren<ElementRef<HTMLButtonElement>>("tabButton");

  selectTab(tab: TabItem): void {
    if (!tab.disabled) {
      this.selectedTabId.set(tab.id);
    }
  }

  onTabKeydown(event: KeyboardEvent, index: number): void {
    const tabs = this.tabs();
    const enabledIndexes = tabs.flatMap((tab, tabIndex) =>
      tab.disabled ? [] : [tabIndex],
    );

    if (enabledIndexes.length === 0) return;

    const currentPosition = enabledIndexes.indexOf(index);
    if (currentPosition < 0) return;

    const nextPosition = nextEnabledTabPosition(
      event.key,
      currentPosition,
      enabledIndexes.length,
    );
    if (nextPosition === undefined) return;

    event.preventDefault();
    const nextIndex = enabledIndexes[nextPosition];
    const nextTab = tabs[nextIndex];

    if (!nextTab) return;

    this.selectTab(nextTab);
    queueMicrotask(() => {
      this.tabButtons().at(nextIndex)?.nativeElement.focus();
    });
  }
}
