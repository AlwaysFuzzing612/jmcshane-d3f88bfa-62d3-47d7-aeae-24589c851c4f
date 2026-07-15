import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { LoginComponent } from './login.component';
import { AuthStore } from '../core/auth.store';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let login: jest.Mock;

  beforeEach(async () => {
    login = jest.fn().mockResolvedValue(true);
    const authStoreStub = {
      error: signal<string | null>(null),
      login,
    };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: authStoreStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('does not submit an invalid form', async () => {
    await (component as unknown as { submit: () => Promise<void> }).submit();
    expect(login).not.toHaveBeenCalled();
  });

  it('fills credentials from a demo shortcut', () => {
    const el: HTMLElement = fixture.nativeElement;
    const demoButton = el.querySelectorAll('button[type="button"]')[0] as HTMLButtonElement;
    demoButton.click();
    fixture.detectChanges();

    const email = el.querySelector('#email') as HTMLInputElement;
    expect(email.value).toContain('@orbit.test');
  });

  it('submits valid credentials and navigates to the board', async () => {
    const router = TestBed.inject(Router);
    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);

    const el: HTMLElement = fixture.nativeElement;
    (el.querySelectorAll('button[type="button"]')[0] as HTMLButtonElement).click();
    fixture.detectChanges();

    await (component as unknown as { submit: () => Promise<void> }).submit();

    expect(login).toHaveBeenCalledWith(
      expect.stringContaining('@orbit.test'),
      'Demo123!'
    );
    expect(navigate).toHaveBeenCalledWith(['/board']);
  });
});
