import { inject } from '@angular/core';
import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from './auth.store';
import { API_BASE } from './api';

/**
 * Attaches the bearer token to API calls and, on a 401, clears the stale
 * session and bounces to login. The token is read from the store per request
 * so a fresh login takes effect immediately.
 */
export const authInterceptor: HttpInterceptorFn = (
  request: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  const token = authStore.token();
  const authorized =
    token && request.url.startsWith(API_BASE)
      ? request.clone({
          setHeaders: { Authorization: `Bearer ${token}` },
        })
      : request;

  return next(authorized).pipe(
    catchError((error: HttpErrorResponse) => {
      const loggingIn = request.url.endsWith('/auth/login');
      if (error.status === 401 && !loggingIn) {
        authStore.clearSession();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    })
  );
};
