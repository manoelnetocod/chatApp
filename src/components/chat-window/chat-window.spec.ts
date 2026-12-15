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
