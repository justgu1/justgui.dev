export type Rule = {
  /** Faz parte da chave: cada rota conta separado. */
  name: string;
  max: number;
  windowSec: number;
};

export type Hit = { count: number; resetMs: number };

export type Store = {
  hit: (key: string, windowMs: number) => Promise<Hit>;
};
