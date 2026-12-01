import { ApiProperty } from '@nestjs/swagger';

export const DEPENDENCY_STATUSES = ['up', 'down'] as const;
export type DependencyStatus = (typeof DEPENDENCY_STATUSES)[number];

export class HealthChecksDto {
  @ApiProperty({ enum: DEPENDENCY_STATUSES, example: 'up' })
  database: DependencyStatus;

  @ApiProperty({ enum: DEPENDENCY_STATUSES, example: 'up' })
  redis: DependencyStatus;
}

export class HealthResponseDto {
  @ApiProperty({ enum: ['ok', 'error'], example: 'ok' })
  status: 'ok' | 'error';

  @ApiProperty({ type: HealthChecksDto })
  checks: HealthChecksDto;
}
