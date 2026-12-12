import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { interval, Subscription, switchMap, catchError, of } from 'rxjs';
import { ChatMessage, SendMessagePayload, User } from '../models/chat';
import { environment } from '../environments/environment';

interface ApiChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: string;
}

@Injectable({
  providedIn: 'root'
})
export class ChatService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;
  private pollingSub?: Subscription;

  users = signal<User[]>([]);
  currentUser = signal<User | null>(null);
  messages = signal<ChatMessage[]>([]);
  isLoading = signal<boolean>(true);
  errorMessage = signal<string | null>(null);

  onlineCount = computed(() => this.users().filter(u => u.isOnline).length);

  constructor() {
    this.loadInitialData();
    this.startPolling();
  }

  ngOnDestroy(): void {
    this.pollingSub?.unsubscribe();
  }

  loadInitialData(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.http.get<User[]>(`${this.baseUrl}/users`).subscribe({
      next: (userList) => {
        this.users.set(userList);
        if (!this.currentUser() && userList.length > 0) {
          this.currentUser.set(userList[0]);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('Não foi possível carregar os usuários da API.');
        this.isLoading.set(false);
      }
    });

    this.fetchMessages();
  }

  fetchMessages(): void {
    this.http.get<ApiChatMessage[]>(`${this.baseUrl}/messages`).subscribe({
      next: (items) => {
        this.messages.set(items.map(this.mapMessage));
        this.errorMessage.set(null);
      },
      error: () => {
        this.errorMessage.set('Erro ao sincronizar mensagens com o servidor.');
      }
    });
  }

  switchUser(userId: string): void {
    const found = this.users().find(u => u.id === userId);
    if (found) {
      this.currentUser.set(found);
    }
  }

  sendMessage(text: string): void {
    const trimmed = text.trim();
    const sender = this.currentUser();
    if (!trimmed || !sender) return;

    const payload: SendMessagePayload = {
      senderId: sender.id,
      text: trimmed
    };

    this.http.post<ApiChatMessage>(`${this.baseUrl}/messages`, payload).subscribe({
      next: (created) => {
        const mapped = this.mapMessage(created);
        this.messages.update(prev =>
          prev.some(m => m.id === mapped.id) ? prev : [...prev, mapped]
        );
        this.errorMessage.set(null);
      },
      error: () => {
        this.errorMessage.set('Falha ao enviar mensagem para a API.');
      }
    });
  }

  private startPolling(): void {
    this.pollingSub = interval(2000)
      .pipe(
        switchMap(() =>
          this.http.get<ApiChatMessage[]>(`${this.baseUrl}/messages`).pipe(
            catchError(() => of(null))
          )
        )
      )
      .subscribe((items) => {
        if (!items) return;
        const mappedList = items.map(this.mapMessage);
        this.messages.set(mappedList);
      });
  }

  private mapMessage(item: ApiChatMessage): ChatMessage {
    return {
      ...item,
      timestamp: new Date(item.timestamp)
    };
  }
}