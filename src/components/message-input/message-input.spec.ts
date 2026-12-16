import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChatService } from '../../services/chat';
import { MessageInputComponent } from './message-input';

describe('MessageInputComponent', () => {
  let fixture: ComponentFixture<MessageInputComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MessageInputComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(MessageInputComponent);
    await fixture.whenStable();

    const http = TestBed.inject(HttpTestingController);
    http.match(request => request.url.endsWith('/users')).forEach(request => request.flush([]));
    http.match(request => request.url.endsWith('/messages')).forEach(request => request.flush([]));
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('disables the composer while waiting for the assistant', () => {
    const chatService = TestBed.inject(ChatService);
    const currentUser = {
      id: 'user-1',
      name: 'Ana',
      avatarColor: '#2563eb',
      isOnline: true,
    };
    const assistant = {
      id: 'u-ia-openai',
      name: 'Assistente IA',
      avatarColor: '#9333ea',
      isOnline: true,
    };
    chatService.currentUser.set(currentUser);
    chatService.selectedRecipient.set(assistant);
    chatService.allMessages.set([
      {
        id: 'message-1',
        senderId: currentUser.id,
        recipientId: assistant.id,
        senderName: currentUser.name,
        senderColor: currentUser.avatarColor,
        text: 'Pergunta',
        timestamp: new Date(),
      },
    ]);

    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(input.disabled).toBe(true);
    expect(button.disabled).toBe(true);
    expect(input.placeholder).toBe('Aguardando resposta do Assistente IA...');
  });
});
