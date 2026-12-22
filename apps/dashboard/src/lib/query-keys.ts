export const bffKeys = {
  health: () => ["bff", "health"] as const,
};

export const accountKeys = {
  all: () => ["account"] as const,
  me: (sessionId: string) => [...accountKeys.all(), "me", sessionId] as const,
  sessions: (sessionId: string) => [...accountKeys.all(), "devices", sessionId] as const,
};

export const apiKeyKeys = {
  all: () => ["api-keys"] as const,
  list: () => [...apiKeyKeys.all(), "list"] as const,
};

export const usageKeys = {
  all: () => ["usage"] as const,
  summary: (range: string) => [...usageKeys.all(), "summary", range] as const,
};
