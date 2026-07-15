import { computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { AuthenticatedUser, LoginResponse } from '@taskhive/data';
import { PermissionName } from '@taskhive/auth';
import { API_BASE, TOKEN_STORAGE_KEY } from './api';

interface AuthState {
  token: string | null;
  user: AuthenticatedUser | null;
  status: 'idle' | 'authenticating' | 'ready';
  error: string | null;
}

// A factory (not a shared constant) so the token reflects whatever is in
// storage at the moment the store is created — including a fresh page load.
const initialState = (): AuthState => ({
  token: localStorage.getItem(TOKEN_STORAGE_KEY),
  user: null,
  status: 'idle',
  error: null,
});

export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    isAuthenticated: computed(() => store.token() !== null),
    permissions: computed(() => store.user()?.permissions ?? []),
  })),
  withMethods((store, http = inject(HttpClient), router = inject(Router)) => {
    const persist = (token: string | null) => {
      if (token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    };

    return {
      can(permission: PermissionName): boolean {
        return (store.user()?.permissions ?? []).includes(permission);
      },

      async login(email: string, password: string): Promise<boolean> {
        patchState(store, { status: 'authenticating', error: null });
        try {
          const response = await firstValueFrom(
            http.post<LoginResponse>(`${API_BASE}/auth/login`, {
              email,
              password,
            })
          );
          persist(response.accessToken);
          patchState(store, {
            token: response.accessToken,
            user: response.user,
            status: 'ready',
          });
          return true;
        } catch (error) {
          const status = (error as { status?: number }).status;
          patchState(store, {
            status: 'idle',
            error:
              status === 401
                ? 'Invalid email or password'
                : 'Something went wrong. Please try again.',
          });
          return false;
        }
      },

      /** Rehydrates the profile from a persisted token, e.g. after reload. */
      async loadProfile(): Promise<void> {
        if (!store.token()) {
          return;
        }
        try {
          const user = await firstValueFrom(
            http.get<AuthenticatedUser>(`${API_BASE}/auth/me`)
          );
          patchState(store, { user, status: 'ready' });
        } catch {
          persist(null);
          patchState(store, { token: null, user: null, status: 'idle' });
        }
      },

      logout(): void {
        persist(null);
        patchState(store, { token: null, user: null, status: 'idle' });
        router.navigate(['/login']);
      },

      clearSession(): void {
        persist(null);
        patchState(store, { token: null, user: null, status: 'idle' });
      },
    };
  })
);
