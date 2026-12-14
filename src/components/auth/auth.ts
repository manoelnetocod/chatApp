import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './auth.html',
  styleUrl: './auth.css'
})
export class AuthComponent {
  readonly authService = inject(AuthService);
  readonly isRegisterMode = signal(false);
  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly isSubmitting = signal(false);

  toggleMode(): void {
    this.isRegisterMode.update(value => !value);
    this.authService.clearError();
  }

  async submit(): Promise<void> {
    if (this.isSubmitting()) return;
    this.isSubmitting.set(true);

    const success = this.isRegisterMode()
      ? await this.authService.register(this.name(), this.email(), this.password())
      : await this.authService.login(this.email(), this.password());

    this.isSubmitting.set(false);
    if (success) {
      this.password.set('');
    }
  }
}
