export interface LoggerOptions {
  level: string;
  redact: {
    paths: string[];
    censor: string;
  };
}

export function createLoggerOptions(level: string): LoggerOptions {
  return {
    level,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.x-tracking-token",
        "req.headers.cookie",
        "req.headers.set-cookie",
        "res.headers.set-cookie",
        "password",
        "*.password",
        "refreshToken",
        "*.refreshToken",
        "raw_token",
        "*.raw_token",
        "trackingUrl",
        "*.trackingUrl",
      ],
      censor: "[REDACTED]",
    },
  };
}
