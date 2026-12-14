import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthResponse, AuthSession, User } from '../models/chat';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authUrl = environment.authUrl;
  private readonly sessionKey = 'chatApp.auth.jwt';
  private readonly legacySessionKey = 'chatApp.auth.session';

  readonly accessToken = signal<string | null>(null);
  readonly isAuthenticated = signal<boolean>(false);
  readonly currentUser = signal<(User & { email: string }) | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly users = computed<User[]>(() => {
    const user = this.currentUser();
    return user ? [user] : [];
  });

  constructor() {
    const session = this.readSession();
    if (session && this.isSessionValid(session)) {
      this.accessToken.set(session.accessToken);
      this.isAuthenticated.set(true);
      this.currentUser.set(session.user);
      void this.restoreAuthenticatedUser();
    } else if (session) {
      this.clearSession();
    }

    window.addEventListener('storage', event => {
      if (event.key === this.sessionKey) {
        const nextSession = this.readSession();
        if (nextSession && this.isSessionValid(nextSession)) {
          this.accessToken.set(nextSession.accessToken);
          this.isAuthenticated.set(true);
          this.currentUser.set(nextSession.user);
        } else {
          this.accessToken.set(null);
          this.isAuthenticated.set(false);
          this.currentUser.set(null);
        }
      }
    });
  }

  async register(name: string, email: string, password: string): Promise<boolean> {
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedName || !normalizedEmail || password.length < 6) {
      this.errorMessage.set('Informe nome, e-mail e uma senha com pelo menos 6 caracteres.');
      return false;
    }

    try {
      const response = await firstValueFrom(this.http.post<AuthResponse>(
        `${this.authUrl}/register`,
        { name: normalizedName, email: normalizedEmail, password }
      ));
      this.startSession(response);
      return true;
    } catch (error) {
      this.errorMessage.set(this.getApiError(error, 'Não foi possível criar a conta.'));
      return false;
    }
  }

  async login(email: string, password: string): Promise<boolean> {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const response = await firstValueFrom(this.http.post<AuthResponse>(
        `${this.authUrl}/login`,
        { email: normalizedEmail, password }
      ));
      this.startSession(response);
      return true;
    } catch (error) {
      this.errorMessage.set(this.getApiError(error, 'E-mail ou senha inválidos.'));
      return false;
    }
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.authUrl}/logout`, {}));
    } catch {
      // Limpa a sessao local mesmo quando o servidor estiver indisponivel.
    } finally {
      this.clearSession();
    }
  }

  isUserOnline(userId: string): boolean {
    return this.currentUser()?.id === userId;
  }

  clearError(): void {
    this.errorMessage.set(null);
  }

  private startSession(response: AuthResponse): void {
    const session: AuthSession & { accessToken: string; expiresAt: string } = {
      isAuthenticated: true,
      accessToken: response.accessToken,
      expiresAt: response.expiresAt,
      user: response.user
    };
    this.writeJson(this.sessionKey, session);
    this.accessToken.set(response.accessToken);
    this.isAuthenticated.set(true);
    this.currentUser.set(response.user);
    this.errorMessage.set(null);
  }

  private readSession(): (AuthSession & { accessToken: string; expiresAt: string }) | null {
    return this.readJson<AuthSession & { accessToken: string; expiresAt: string }>(this.sessionKey);
  }

  private readJson<T>(key: string): T | null {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) as T : null;
    } catch {
      return null;
    }
  }

  private writeJson(key: string, value: unknown): void {
    localStorage.setItem(key, JSON.stringify(value));
  }
 
  private isSessionValid(session: AuthSession & { accessToken: string; expiresAt: string }): boolean {
    if (!session.accessToken || !session.expiresAt) return false;
    return new Date(session.expiresAt).getTime() > Date.now();
  }

  private async restoreAuthenticatedUser(): Promise<void> {
    try {
      const user = await firstValueFrom(
        this.http.get<User & { email: string }>(`${this.authUrl}/me`)
      );
      const session = this.readSession();
      if (!session) return;
      this.startSession({
        accessToken: session.accessToken,
        expiresAt: session.expiresAt,
        user
      });
    } catch {
      this.clearSession();
    }
  }

  private clearSession(): void {
    localStorage.removeItem(this.sessionKey);
    localStorage.removeItem(this.legacySessionKey);
    this.accessToken.set(null);
    this.isAuthenticated.set(false);
    this.currentUser.set(null);
  }

  private getApiError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const body = (error as { error?: { title?: string } | string }).error;
      if (typeof body === 'string' && body) return body;
      if (typeof body === 'object' && body?.title) return body.title;
    }
    return fallback;
  }
}
