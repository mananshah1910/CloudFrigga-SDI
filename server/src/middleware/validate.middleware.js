import { AppError } from '../utils/AppError.js';

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const fieldErrors = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return next(new AppError('Validation failed', 400, fieldErrors));
  }
  req.body = result.data;
  return next();
};
