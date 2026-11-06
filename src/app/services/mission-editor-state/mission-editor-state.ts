import { computed, Injectable, signal } from "@angular/core";

import { Mission, MissionParams } from "../mission-service/mission-models";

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
}
