import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows a clear message when registration finds an existing email', async () => {
    const resultPromise = service.register('Ana', 'ana@example.com', '123456');

    const request = http.expectOne(request =>
      request.url.endsWith('/auth/register') && request.method === 'POST'
    );
    request.flush(
      {
        code: 'EMAIL_CONFLICT',
        message: 'Email is already registered'
      },
      { status: 409, statusText: 'Conflict' }
    );

    expect(await resultPromise).toBe(false);
    expect(service.errorMessage()).toBe('Email is already registered');
  });

  it('reads an API message from a nested response', async () => {
    const resultPromise = service.register('Ana', 'ana@example.com', '123456');

    const request = http.expectOne(request =>
      request.url.endsWith('/auth/register') && request.method === 'POST'
    );
    request.flush(
      { error: { detail: 'Email is already registered' } },
      { status: 409, statusText: 'Conflict' }
    );

    expect(await resultPromise).toBe(false);
    expect(service.errorMessage()).toBe('Email is already registered');
  });
});
