import { randomUUID } from 'node:crypto';
import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';

/**
 * El PDF pide devolver el mensaje técnico completo de un error inesperado. Eso filtra SQL,
 * rutas y versiones a cualquiera. En su lugar: el detalle va al log con un errorId, y la
 * respuesta lleva ese mismo errorId para que soporte lo encuentre en segundos.
 */
@Catch()
export class UnexpectedErrorFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('UnexpectedError');

  override catch(exception: unknown, host: ArgumentsHost) {
    if (exception instanceof HttpException) return super.catch(exception, host);
    const errorId = randomUUID();
    this.logger.error(`[${errorId}] ${exception instanceof Error ? exception.stack : String(exception)}`);
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(500)
      .json({ statusCode: 500, error: 'Internal Server Error', message: 'Error inesperado. Reporta este errorId a soporte.', errorId });
  }
}
