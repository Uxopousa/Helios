import { Component } from "@angular/core";

import { MissionItem } from "../../../core/components/mission-item/mission-item";
import { TemplateSelectorModal } from "../template-selector-modal/template-selector-modal";

@Component({
  selector: "app-mission-list",
  imports: [MissionItem, TemplateSelectorModal],
  templateUrl: "./mission-list.html",
  styleUrl: "./mission-list.scss",
})
export class MissionList {
  modalOpen = false;
  openModal() {
    this.modalOpen = true;
  }
  closeModal() {
    this.modalOpen = false;
  }
}
