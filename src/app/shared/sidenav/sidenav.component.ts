import { Component, signal } from "@angular/core";

interface SideNavItem {
  id: string;
  label: string;
  icon: string;
}

@Component({
  selector: "helios-sidenav",
  standalone: true,
  templateUrl: "./sidenav.component.html",
  styleUrl: "./sidenav.component.scss",
})
export class SidenavComponent {
  readonly menuOpen = signal(false);
  readonly selectedItem = signal("control");

  readonly sections: SideNavItem[] = [
    { id: "control", label: "Control", icon: "home" },
    { id: "missions", label: "Misiones", icon: "control" },
    { id: "air-limits", label: "Límites aéreos", icon: "air-limit" },
    { id: "historical", label: "Histórico", icon: "history" },
    { id: "video", label: "Vídeo", icon: "video" },
    { id: "payloads", label: "Cargas útiles", icon: "image" },
    { id: "event", label: "Event", icon: "event" },
    { id: "user", label: "Usuario", icon: "user" },
  ];

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  selectItem(id: string): void {
    this.selectedItem.set(id);
  }
}
