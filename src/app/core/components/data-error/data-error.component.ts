import { CommonModule } from "@angular/common";
import { Component, input } from "@angular/core";

@Component({
  selector: "helios-data-error",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./data-error.component.html",
})
export class DataErrorComponent {
  readonly title = input("No se pudieron cargar los datos");
  readonly message = input(
    "Verifica la conexión o inténtalo de nuevo en unos segundos.",
  );
}
