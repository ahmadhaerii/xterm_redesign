import { Injectable } from '@angular/core';

/** STUB — replace the body of login() with your existing Nira auth API call. Must reject on bad credentials. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  async login(username: string, password: string, remember: boolean): Promise<void> {
    // TODO: return firstValueFrom(this.http.post('/api/login', { username, password, remember }));
    await new Promise((r) => setTimeout(r, 600));
    if (!username || !password) throw new Error('invalid');
  }
}
