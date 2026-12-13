const { HttpError } = require('./errors');

// validate(schema, 'body' | 'query' | 'params') replaces req[source] with the parsed (typed, trimmed) data.
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(new HttpError(400, 'Validation failed', details));
  }
  req[source] = result.data;
  return next();
};

module.exports = { validate };
