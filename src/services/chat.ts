import { Injectable, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, interval, Subscription, switchMap, catchError, of } from 'rxjs';
import { ChatMessage, SendMessagePayload, User } from '../models/chat';
import { environment } from '../environments/environment';
import { AuthService } from './auth';

interface ApiChatMessage {
  id: string;
  senderId: string;
  recipientId?: string;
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
  private readonly authService = inject(AuthService);
  private readonly baseUrl = environment.apiUrl;
  private readonly assistantUserId = 'u-ia-openai';
  private pollingSub?: Subscription;
  private initialUsersSub?: Subscription;
  private initialMessagesSub?: Subscription;

  users = signal<User[]>([]);
  currentUser = signal<User | null>(null);
  selectedRecipient = signal<User | null>(null);
  allMessages = signal<ChatMessage[]>([]);
  isLoading = signal<boolean>(true);
  isMessagesLoading = signal<boolean>(true);
  isSending = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  isWaitingForAssistantResponse = computed(() => {
    const recipient = this.selectedRecipient();
    const sender = this.currentUser();
    if (recipient?.id !== this.assistantUserId || !sender) return false;

    let latestMessage: ChatMessage | undefined;
    for (const message of this.messages()) {
      if (
        !latestMessage ||
        message.timestamp.getTime() >= latestMessage.timestamp.getTime()
      ) {
        latestMessage = message;
      }
    }

    return latestMessage?.senderId === sender.id;
  });

  onlineCount = computed(() => this.users().filter(user => user.isOnline).length);
  contacts = computed(() => {
    const activeId = this.currentUser()?.id;
    return this.users().filter(user => user.id !== activeId);
  });
  messages = computed(() => {
    const senderId = this.currentUser()?.id;
    const recipientId = this.selectedRecipient()?.id;
    if (!senderId || !recipientId) return [];

    return this.allMessages().filter(message =>
      (message.senderId === senderId && message.recipientId === recipientId) ||
      (message.senderId === recipientId && message.recipientId === senderId)
    );
  });

  constructor() {
    effect(() => {
      if (this.authService.isAuthenticated()) {
        const authenticatedUser = untracked(() => this.authService.currentUser());
        if (authenticatedUser) {
          this.currentUser.set(authenticatedUser);
        }
        this.loadInitialData();
        this.startPolling();
      } else {
        this.stop();
      }
    });
  }

  ngOnDestroy(): void {
    this.stop();
  }

  loadInitialData(): void {
    if (!this.authService.isAuthenticated()) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.initialUsersSub?.unsubscribe();
    this.initialUsersSub = this.http.get<User[]>(`${this.baseUrl}/users`).subscribe({
      next: (userList) => {
        this.users.set(this.mergeUsers(userList));
        const authenticatedUser = this.authService.currentUser();
        if (authenticatedUser) {
          this.currentUser.set(authenticatedUser);
        } else if (!this.currentUser() && userList.length > 0) {
          this.currentUser.set(userList[0]);
        }
        this.ensureValidRecipient();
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
    if (!this.authService.isAuthenticated()) return;

    this.isMessagesLoading.set(true);
    this.initialMessagesSub?.unsubscribe();
    this.initialMessagesSub = this.http.get<ApiChatMessage[]>(`${this.baseUrl}/messages`).subscribe({
      next: (items) => {
        this.allMessages.set(items.map(item => this.mapMessage(item)));
        this.isMessagesLoading.set(false);
        this.errorMessage.set(null);
      },
      error: () => {
        this.isMessagesLoading.set(false);
        this.errorMessage.set('Erro ao sincronizar mensagens com o servidor.');
      }
    });
  }

  selectRecipient(userId: string): void {
    if (userId === this.currentUser()?.id) return;

    const found = this.users().find(user => user.id === userId);
    if (found) this.selectedRecipient.set(found);
  }

  sendMessage(text: string): void {
    if (!this.authService.isAuthenticated()) return;

    const trimmed = text.trim();
    const sender = this.currentUser();
    const recipient = this.selectedRecipient();
    if (
      !trimmed ||
      !sender ||
      !recipient ||
      sender.id === recipient.id ||
      this.isSending() ||
      this.isWaitingForAssistantResponse()
    ) return;

    const payload: SendMessagePayload = {
      senderId: sender.id,
      recipientId: recipient.id,
      text: trimmed
    };

    this.isSending.set(true);
    this.errorMessage.set(null);

    this.http.post<ApiChatMessage>(`${this.baseUrl}/messages`, payload).subscribe({
      next: (created) => {
        const mapped = this.mapMessage(created);
        if (!mapped.recipientId) {
          mapped.recipientId = recipient.id;
        }
        this.allMessages.update(previous =>
          previous.some(message => message.id === mapped.id)
            ? previous
            : [...previous, mapped]
        );
        this.isSending.set(false);
      },
      error: () => {
        this.isSending.set(false);
        this.errorMessage.set('Falha ao enviar mensagem para a API.');
      }
    });
  }

  private startPolling(): void {
    if (!this.authService.isAuthenticated()) return;

    this.pollingSub?.unsubscribe();
    this.pollingSub = interval(2000)
      .pipe(
        switchMap(() =>
          this.authService.isAuthenticated()
            ? forkJoin({
                users: this.http.get<User[]>(`${this.baseUrl}/users`),
                messages: this.http.get<ApiChatMessage[]>(`${this.baseUrl}/messages`)
              }).pipe(catchError(() => of(null)))
            : of(null)
        )
      )
      .subscribe(result => {
        if (!result) return;
        this.users.set(this.mergeUsers(result.users));
        this.allMessages.set(result.messages.map(item => this.mapMessage(item)));
      });
  }

  logout(): void {
    this.stop();
    void this.authService.logout().finally(() => {
      this.users.set([]);
      this.currentUser.set(null);
      this.selectedRecipient.set(null);
      this.allMessages.set([]);
    });
  }

  private stop(): void {
    this.pollingSub?.unsubscribe();
    this.initialUsersSub?.unsubscribe();
    this.initialMessagesSub?.unsubscribe();
    this.pollingSub = undefined;
    this.initialUsersSub = undefined;
    this.initialMessagesSub = undefined;
    this.isLoading.set(false);
    this.isMessagesLoading.set(false);
    this.users.set([]);
    this.currentUser.set(null);
    this.selectedRecipient.set(null);
    this.allMessages.set([]);
  }

  private mergeUsers(apiUsers: User[]): User[] {
    const merged = new Map<string, User>();

    for (const user of apiUsers) {
      merged.set(user.id, {
        ...user,
        isOnline: user.isOnline
      });
    }

    const current = this.authService.currentUser();
    if (current) {
      merged.set(current.id, { ...current, isOnline: true });
    }

    return [...merged.values()];
  }

  private mapMessage(item: ApiChatMessage): ChatMessage {
    return {
      ...item,
      recipientId: item.recipientId ?? '',
      timestamp: new Date(item.timestamp)
    };
  }

  private ensureValidRecipient(): void {
    const activeId = this.currentUser()?.id;
    const recipient = this.selectedRecipient();
    if (recipient && recipient.id !== activeId) return;

    const nextRecipient = this.users().find(user => user.id !== activeId) ?? null;
    this.selectedRecipient.set(nextRecipient);
  }
}
