declare global {
  namespace Express {
    interface Request {
      /** Gắn bởi middleware requireAuth */
      userId?: string;
    }
  }
}

export {};
