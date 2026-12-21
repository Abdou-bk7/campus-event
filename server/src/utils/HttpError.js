// Erreur métier portant un code HTTP : lancée par les services,
// traduite en réponse JSON par le middleware d'erreurs centralisé.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const unauthorized = (msg = 'Authentification requise') => new HttpError(401, msg);
export const forbidden = (msg = 'Action non autorisée') => new HttpError(403, msg);
export const notFound = (msg = 'Ressource introuvable') => new HttpError(404, msg);
export const conflict = (msg) => new HttpError(409, msg);
export const unprocessable = (msg, details) => new HttpError(422, msg, details);
