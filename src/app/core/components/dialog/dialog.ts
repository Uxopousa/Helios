import { NgClass } from "@angular/common";
import { input, output, Component } from "@angular/core";

export const DialogSize = {
  DEFAULT: "default",
  SM: "sm",
  MD: "md",
  LG: "lg",
  XL: "xl",
  XXL: "2xl",
} as const;

export type DialogSize = (typeof DialogSize)[keyof typeof DialogSize];

@Component({
  selector: "app-dialog",
  imports: [NgClass],
  templateUrl: "./dialog.html",
  styleUrl: "./dialog.scss",
})
export class Dialog {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly size = input<DialogSize>(DialogSize.DEFAULT);
  closed = output<void>();

  protected readonly sizeClasses: Record<DialogSize, string> = {
    [DialogSize.DEFAULT]: "max-w-2xl",
    [DialogSize.SM]: "max-w-sm",
    [DialogSize.MD]: "max-w-lg",
    [DialogSize.LG]: "max-w-3xl",
    [DialogSize.XL]: "max-w-5xl",
    [DialogSize.XXL]: "max-w-7xl",
  };
}
