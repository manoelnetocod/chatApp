import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = readSession();
  if (!session?.accessToken) {
    return next(request);
  }

  return next(request.clone({
    setHeaders: {
      Authorization: `Bearer ${session.accessToken}`
    }
  }));
};

function readSession(): { accessToken: string } | null {
  try {
    const value = localStorage.getItem('chatApp.auth.jwt');
    return value ? JSON.parse(value) as { accessToken: string } : null;
  } catch {
    return null;
  }
}
