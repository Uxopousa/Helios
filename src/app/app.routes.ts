import { Routes } from "@angular/router";

export const routes: Routes = [
  {
    path: "mission-list",
    loadComponent: () =>
      import("./pages/missions/mission-list/mission-list").then(
        (m) => m.MissionList,
      ),
  },
  {
    path: "mission-editor",
    loadComponent: () =>
      import("./pages/missions/mission-editor/mission-editor").then(
        (m) => m.MissionEditor,
      ),
  },
  {
    path: "",
    redirectTo: "mission-list",
    pathMatch: "full",
  },
];
