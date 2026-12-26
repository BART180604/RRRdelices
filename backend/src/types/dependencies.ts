export interface PrismaLike {
  $queryRawUnsafe(query: string): Promise<unknown>;
}

export interface RedisLike {
  status: string;
  connect(): Promise<void>;
  ping(): Promise<string>;
}
