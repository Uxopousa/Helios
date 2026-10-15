import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";

import { SidenavComponent } from "./core/components/sidenav/sidenav.component";
import { ToastHostComponent } from "./core/components/toast/toast-host.component";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [RouterOutlet, SidenavComponent, ToastHostComponent],
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
})
export class AppComponent {}
