import {
  Directive,
  effect,
  inject,
  Input,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { PermissionName } from '@taskhive/auth';
import { AuthStore } from './auth.store';

/**
 * Renders its content only when the current user holds the given permission.
 * This is presentation only — the API independently enforces the same rule,
 * so hiding a button never becomes the security boundary.
 *
 *   <button *appHasPermission="'task:create'">New task</button>
 */
@Directive({ selector: '[appHasPermission]', standalone: true })
export class HasPermissionDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly authStore = inject(AuthStore);

  private required: PermissionName | null = null;
  private visible = false;

  @Input({ required: true }) set appHasPermission(permission: PermissionName) {
    this.required = permission;
  }

  constructor() {
    effect(() => {
      const permissions = this.authStore.permissions();
      const allowed = this.required
        ? permissions.includes(this.required)
        : false;
      if (allowed && !this.visible) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.visible = true;
      } else if (!allowed && this.visible) {
        this.viewContainer.clear();
        this.visible = false;
      }
    });
  }
}
