import { computed, Injectable, signal } from "@angular/core";

import {
  Mission,
  MissionCommandID,
  MissionParams,
} from "../mission-service/mission-models";

interface EditingSession {
  mission: Mission;
  params: MissionParams;
  selectedItemSeq?: number;
}

@Injectable({ providedIn: "root" })
export class MissionEditorState {
  readonly mission = computed(() => this.session()?.mission);
  readonly params = computed(() => this.session()?.params);
  readonly selectedItem = computed(() => {
    const session = this.session();
    return session?.mission.items.find(
      (item) => item.seq === session.selectedItemSeq,
    );
  });

  private readonly session = signal<EditingSession | undefined>(undefined);

  startEditing(mission: Mission, params: MissionParams): void {
    this.session.set(structuredClone({ mission, params }));
  }

  selectItem(seq: number | undefined): void {
    this.session.update((session) => {
      if (!session) return undefined;
      const selectedItemSeq = session.mission.items.some(
        (item) => item.seq === seq,
      )
        ? seq
        : undefined;
      return { ...session, selectedItemSeq };
    });
  }

  canReorderTo(index: number): boolean {
    const items = this.mission()?.items;
    return (
      !!items &&
      Number.isInteger(index) &&
      index > 0 &&
      index < items.length - 1
    );
  }

  canReorderItem(seq: number): boolean {
    const item = this.mission()?.items.find((item) => item.seq === seq);
    return (
      !!item &&
      this.canReorderTo(seq) &&
      item.commandID !== MissionCommandID.TAKEOFF &&
      item.commandID !== MissionCommandID.RTL
    );
  }

  reorderItems(previousIndex: number, currentIndex: number): void {
    this.session.update((session) => {
      if (!session || previousIndex === currentIndex) return session;
      const original = session.mission.items;
      if (
        !Number.isInteger(previousIndex) ||
        !Number.isInteger(currentIndex) ||
        previousIndex < 0 ||
        currentIndex < 0 ||
        previousIndex >= original.length ||
        currentIndex >= original.length
      )
        return session;

      if (
        !this.canReorderItem(original[previousIndex].seq) ||
        !this.canReorderTo(currentIndex)
      )
        return session;

      const selectedItem = original.find(
        (item) => item.seq === session.selectedItemSeq,
      );
      const reordered = [...original];
      const [moved] = reordered.splice(previousIndex, 1);
      reordered.splice(currentIndex, 0, moved);
      const items = reordered.map((item, seq) =>
        item.seq === seq ? item : { ...item, seq },
      );
      return {
        ...session,
        mission: { ...session.mission, items },
        selectedItemSeq: selectedItem
          ? reordered.indexOf(selectedItem)
          : undefined,
      };
    });
  }
}
