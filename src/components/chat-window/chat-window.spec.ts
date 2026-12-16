import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChatWindowComponent } from './chat-window';

describe('ChatWindow', () => {
  let component: ChatWindowComponent;
  let fixture: ComponentFixture<ChatWindowComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatWindowComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(ChatWindowComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();

    const http = TestBed.inject(HttpTestingController);
    http.match(request => request.url.endsWith('/users')).forEach(request => request.flush([]));
    http.match(request => request.url.endsWith('/messages')).forEach(request => request.flush([]));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('scrolls to the bottom after initial messages finish loading', async () => {
    const service = component.chatService;
    service.currentUser.set({
      id: 'me',
      name: 'Me',
      avatarColor: '#000',
      isOnline: true,
    });
    service.selectedRecipient.set({
      id: 'them',
      name: 'Them',
      avatarColor: '#fff',
      isOnline: true,
    });
    service.isLoading.set(true);
    service.isMessagesLoading.set(false);
    service.allMessages.set([
      {
        id: 'message-1',
        senderId: 'them',
        recipientId: 'me',
        senderName: 'Them',
        senderColor: '#fff',
        text: 'Hello',
        timestamp: new Date(),
      },
    ]);

    fixture.detectChanges();
    const container = fixture.nativeElement.querySelector(
      '.messages-container'
    ) as HTMLDivElement;
    Object.defineProperty(container, 'scrollHeight', {
      configurable: true,
      value: 500,
    });
    expect(container.scrollTop).toBe(0);

    service.isLoading.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(container.scrollTop).toBe(500);
  });

  it('jumps to the latest message when opening another conversation', async () => {
    const service = component.chatService;
    service.currentUser.set({
      id: 'me',
      name: 'Me',
      avatarColor: '#000',
      isOnline: true,
    });
    service.selectedRecipient.set({
      id: 'first',
      name: 'First',
      avatarColor: '#fff',
      isOnline: true,
    });
    service.isLoading.set(false);
    service.isMessagesLoading.set(false);
    service.allMessages.set([
      {
        id: 'first-message',
        senderId: 'first',
        recipientId: 'me',
        senderName: 'First',
        senderColor: '#fff',
        text: 'First conversation',
        timestamp: new Date(),
      },
      {
        id: 'latest-message',
        senderId: 'second',
        recipientId: 'me',
        senderName: 'Second',
        senderColor: '#fff',
        text: 'Latest conversation',
        timestamp: new Date(),
      },
    ]);

    const container = fixture.nativeElement.querySelector(
      '.messages-container'
    ) as HTMLDivElement;
    Object.defineProperties(container, {
      scrollHeight: { configurable: true, value: 500 },
      clientHeight: { configurable: true, value: 100 },
    });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(container.scrollTop).toBe(500);

    container.scrollTop = 0;
    component.onMessagesScroll();
    service.selectedRecipient.set({
      id: 'second',
      name: 'Second',
      avatarColor: '#fff',
      isOnline: true,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(container.scrollTop).toBe(500);
  });

  it('keeps plain messages as text', () => {
    expect(component.formatMessage('Mensagem sem código.')).toEqual([
      { type: 'text', content: 'Mensagem sem código.' },
    ]);
  });

  it('formats fenced code blocks separately from message text', () => {
    expect(
      component.formatMessage(
        'Exemplo:\n```javascript\nconsole.log("Olá");\n```\nPronto.'
      )
    ).toEqual([
      { type: 'text', content: 'Exemplo:\n' },
      { type: 'code', language: 'javascript', content: 'console.log("Olá");' },
      { type: 'text', content: '\nPronto.' },
    ]);
  });

  it('formats code when the language and source share a line', () => {
    expect(component.formatMessage('```html <!DOCTYPE html>```')).toEqual([
      { type: 'code', language: 'html', content: '<!DOCTYPE html>' },
    ]);
  });
});
