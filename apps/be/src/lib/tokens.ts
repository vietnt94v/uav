import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';

/** Access token: short-lived JWT with the userId in `sub`. */
export class AccessTokens {
  private readonly key: Uint8Array;
  private readonly ttl: string;

  constructor(secret: string, ttl: string) {
    this.key = new TextEncoder().encode(secret);
    this.ttl = ttl;
  }

  sign(userId: string): Promise<string> {
    return new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuedAt().setExpirationTime(this.ttl).sign(this.key);
  }

  /** Returns the userId, or null if the token is invalid/expired. */
  async verify(token: string): Promise<string | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, { algorithms: ['HS256'] });
      return payload.sub ?? null;
    } catch {
      return null;
    }
  }
}

/** Refresh token: a random string; the DB only stores its sha256. */
export function newRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashRefreshToken(token) };
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
