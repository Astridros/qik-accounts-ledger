import { LoggerService } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import { format, transports } from 'winston';
import { LogLevel } from './env.validation';

// nest-winston always attaches `stack: [trace]` to error logs, even without a trace.
const dropEmptyStack = format((info) => {
  if (
    Array.isArray(info.stack) &&
    info.stack.every((entry) => entry === undefined || entry === null)
  ) {
    delete info.stack;
  }
  return info;
});

export function createAppLogger(level: LogLevel): LoggerService {
  return WinstonModule.createLogger({
    level,
    format: format.combine(
      dropEmptyStack(),
      format.timestamp(),
      format.errors({ stack: true }),
      format.json(),
    ),
    transports: [new transports.Console()],
  });
}
