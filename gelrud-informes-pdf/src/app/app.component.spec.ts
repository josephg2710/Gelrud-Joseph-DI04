import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { initializeAuth, inMemoryPersistence, provideAuth } from '@angular/fire/auth';
import { getApp } from 'firebase/app';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  it('should create the app without contacting Firebase', async () => {
    // Firebase se inicializa en memoria y la autenticación usa una respuesta local.
    const peticion = spyOn(window, 'fetch').and.callFake(async () =>
      new Response(JSON.stringify({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } }), { status: 400 })
    );
    spyOn(console, 'error');
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideFirebaseApp(() => initializeApp({ apiKey: 'test-api-key', projectId: 'test' }, 'app-test')),
        provideAuth(() => initializeAuth(getApp('app-test'), { persistence: inMemoryPersistence })),
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
    await fixture.whenStable();
    expect(peticion).toHaveBeenCalled();
  });
});
