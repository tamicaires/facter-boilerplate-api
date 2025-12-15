import { ValidationError } from '@nestjs/common';

/**
 * Converte erros do class-validator para o formato { field: message }
 * Exemplo: { email: "Formato de e-mail inválido." }
 */
export function mapValidationErrors(
  errors: ValidationError[],
): Record<string, string> {
  const result: Record<string, string> = {};

  for (const error of errors) {
    if (error.constraints) {
      // Pega a primeira mensagem de erro do campo
      result[error.property] = Object.values(error.constraints)[0];
    }

    // Trata erros aninhados (objetos dentro de objetos)
    if (error.children && error.children.length > 0) {
      const nestedErrors = mapValidationErrors(error.children);
      for (const [key, value] of Object.entries(nestedErrors)) {
        result[`${error.property}.${key}`] = value;
      }
    }
  }

  return result;
}
