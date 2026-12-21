// Middleware générique de validation avec Zod.
// - body invalide      -> 422 (Unprocessable Entity)
// - params/query invalides -> 400 (Bad Request)
// Les valeurs nettoyées sont placées dans req.body et req.validated.
import { HttpError } from '../utils/HttpError.js';

const formatIssues = (error) =>
  error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));

export const validate = ({ body, params, query } = {}) => (req, _res, next) => {
  req.validated = req.validated || {};

  if (params) {
    const r = params.safeParse(req.params);
    if (!r.success) return next(new HttpError(400, 'Paramètres invalides', formatIssues(r.error)));
    req.validated.params = r.data;
  }
  if (query) {
    const r = query.safeParse(req.query);
    if (!r.success) return next(new HttpError(400, 'Paramètres de recherche invalides', formatIssues(r.error)));
    req.validated.query = r.data;
  }
  if (body) {
    const r = body.safeParse(req.body ?? {});
    if (!r.success) {
      const details = formatIssues(r.error);
      return next(new HttpError(422, details[0]?.message || 'Données invalides', details));
    }
    req.body = r.data;
  }
  next();
};
