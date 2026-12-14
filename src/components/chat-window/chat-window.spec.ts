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
});
