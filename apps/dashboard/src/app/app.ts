import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthStore } from './core/auth.store';
import { ThemeStore } from './core/theme.store';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App implements OnInit {
  private readonly authStore = inject(AuthStore);

  // Instantiated so the persisted theme is applied before first paint.
  private readonly theme = inject(ThemeStore);

  ngOnInit(): void {
    // Restore the signed-in user from a persisted token on a fresh load.
    void this.authStore.loadProfile();
  }
}
