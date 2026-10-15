import {
  Component,
  ElementRef,
  input,
  model,
  viewChildren,
} from "@angular/core";

export interface TabItem {
  id: string;
  label: string;
  disabled?: boolean;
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
    const enabledIndexes = this.tabs()
      .map((tab, tabIndex) => ({ tab, tabIndex }))
      .filter(({ tab }) => !tab.disabled)
      .map(({ tabIndex }) => tabIndex);

    if (enabledIndexes.length === 0) return;

    const currentPosition = enabledIndexes.indexOf(index);
    if (currentPosition < 0) return;

    let nextPosition = currentPosition;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        nextPosition = (currentPosition + 1) % enabledIndexes.length;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        nextPosition =
          (currentPosition - 1 + enabledIndexes.length) %
          enabledIndexes.length;
        break;
      case "Home":
        nextPosition = 0;
        break;
      case "End":
        nextPosition = enabledIndexes.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextIndex = enabledIndexes[nextPosition];
    const nextTab = this.tabs()[nextIndex];

    if (!nextTab) return;

    this.selectTab(nextTab);
    queueMicrotask(() => {
      this.tabButtons().at(nextIndex)?.nativeElement.focus();
    });
  }
}
