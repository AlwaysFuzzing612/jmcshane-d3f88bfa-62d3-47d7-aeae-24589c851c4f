import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AuthenticatedUser, RoleName } from '@taskhive/data';
import { AuthStore } from './auth.store';
import { TOKEN_STORAGE_KEY } from './api';

const adminUser: AuthenticatedUser = {
  id: 'u1',
  email: 'admin@orbit.test',
  displayName: 'Admin',
  role: RoleName.Admin,
  roleLevel: 2,
  organization: { id: 'o1', name: 'Orbit HQ', parentId: null },
  permissions: ['task:read', 'task:create', 'task:update', 'task:delete'],
};

describe('AuthStore', () => {
  let store: InstanceType<typeof AuthStore>;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AuthStore,
      ],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stores the token and user on a successful login', async () => {
    const login = store.login('admin@orbit.test', 'Demo123!');
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 'jwt-token', user: adminUser });
    const ok = await login;

    expect(ok).toBe(true);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.can('task:create')).toBe(true);
    expect(store.can('audit:read')).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-token');
  });

  it('surfaces a generic error and stores nothing on failure', async () => {
    const login = store.login('admin@orbit.test', 'wrong');
    http
      .expectOne('/api/auth/login')
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    const ok = await login;

    expect(ok).toBe(false);
    expect(store.isAuthenticated()).toBe(false);
    expect(store.error()).toBe('Invalid email or password');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('clears the persisted token on logout', async () => {
    const login = store.login('admin@orbit.test', 'Demo123!');
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 'jwt-token', user: adminUser });
    await login;

    store.logout();
    expect(store.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('drops a stale token if the profile fetch is rejected', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'stale');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AuthStore,
      ],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);

    const load = store.loadProfile();
    http
      .expectOne('/api/auth/me')
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    await load;

    expect(store.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
