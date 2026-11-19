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
    [DialogSize.DEFAULT]: "dialog-size-default",
    [DialogSize.SM]: "dialog-size-sm",
    [DialogSize.MD]: "dialog-size-md",
    [DialogSize.LG]: "dialog-size-lg",
    [DialogSize.XL]: "dialog-size-xl",
    [DialogSize.XXL]: "dialog-size-xxl",
  };
}
