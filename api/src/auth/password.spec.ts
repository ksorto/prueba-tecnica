import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password', () => {
  it('verifica la contraseña correcta y rechaza la incorrecta o un usuario inexistente', async () => {
    const stored = await hashPassword('Admin123!');
    expect(stored).not.toContain('Admin123!');
    expect(await verifyPassword('Admin123!', stored)).toBe(true);
    expect(await verifyPassword('admin123!', stored)).toBe(false);
    expect(await verifyPassword('Admin123!', undefined)).toBe(false);
  });
});
