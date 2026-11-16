import { input, Component } from "@angular/core";

@Component({
  selector: "helios-data-error",
  standalone: true,
  templateUrl: "./data-error.component.html",
})
export class DataErrorComponent {
  readonly title = input("No se pudieron cargar los datos");
  readonly message = input(
    "Verifica la conexión o inténtalo de nuevo en unos segundos.",
  );
}
