import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthStore } from '../core/auth.store';

interface DemoAccount {
  label: string;
  email: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly error = this.authStore.error;

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  // Handy for reviewers: one click fills a role's credentials.
  protected readonly demoAccounts: DemoAccount[] = [
    { label: 'HQ Owner', email: 'owner@orbit.test' },
    { label: 'HQ Admin', email: 'admin@orbit.test' },
    { label: 'HQ Viewer', email: 'viewer@orbit.test' },
    { label: 'Labs Admin', email: 'admin@labs.test' },
  ];

  protected fillDemo(email: string): void {
    this.form.setValue({ email, password: 'Demo123!' });
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();
    const ok = await this.authStore.login(email, password);
    this.submitting.set(false);
    if (ok) {
      await this.router.navigate(['/board']);
    }
  }
}
