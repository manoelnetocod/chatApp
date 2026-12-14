import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ChatService } from './chat';
import { ChatMessage, User } from '../models/chat';
import { AuthService } from './auth';

describe('ChatService', () => {
  let service: ChatService;
  let http: HttpTestingController;

  const users: User[] = [
    { id: 'a', name: 'Ana', avatarColor: '#2563eb', isOnline: true },
    { id: 'b', name: 'Bruno', avatarColor: '#16a34a', isOnline: true },
    { id: 'c', name: 'Carla', avatarColor: '#9333ea', isOnline: false }
  ];

  beforeEach(() => {
    const currentUser = { ...users[0], email: 'ana@example.com' };
    TestBed.configureTestingModule({
      providers: [
        ChatService,
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: signal(true),
            currentUser: signal(currentUser),
            logout: () => Promise.resolve()
          }
        }
      ]
    });
    service = TestBed.inject(ChatService);
    TestBed.flushEffects();
    http = TestBed.inject(HttpTestingController);

    http.expectOne(request => request.url.endsWith('/users')).flush(users);
    http.expectOne(request => request.url.endsWith('/messages')).flush([]);
  });

  afterEach(() => http.verify());

  it('isolates messages to the active direct-conversation pair', () => {
    const messages: ChatMessage[] = [
      { id: '1', senderId: 'a', recipientId: 'b', senderName: 'Ana', senderColor: '#2563eb', text: 'Oi Bruno', timestamp: new Date() },
      { id: '2', senderId: 'b', recipientId: 'a', senderName: 'Bruno', senderColor: '#16a34a', text: 'Oi Ana', timestamp: new Date() },
      { id: '3', senderId: 'a', recipientId: 'c', senderName: 'Ana', senderColor: '#2563eb', text: 'Oi Carla', timestamp: new Date() }
    ];

    service.allMessages.set(messages);

    expect(service.messages().map(message => message.id)).toEqual(['1', '2']);
  });

  it('does not allow a user to select itself as recipient', () => {
    service.currentUser.set(users[1]);
    service.selectedRecipient.set(users[2]);
    service.selectRecipient('b');

    expect(service.selectedRecipient()?.id).not.toBe('b');
  });

  it('locks sending until the API responds', () => {
    service.selectRecipient('b');
    service.sendMessage('Olá');

    expect(service.isSending()).toBe(true);
    const request = http.expectOne(request => request.url.endsWith('/messages') && request.method === 'POST');
    expect(request.request.body).toEqual({ senderId: 'a', recipientId: 'b', text: 'Olá' });

    request.flush({
      id: '4',
      senderId: 'a',
      recipientId: 'b',
      senderName: 'Ana',
      senderColor: '#2563eb',
      text: 'Olá',
      timestamp: new Date().toISOString()
    });

    expect(service.isSending()).toBe(false);
  });
});
