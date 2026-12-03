const { ZodError } = require('zod');

module.exports = (err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: err.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({ success: false, message: 'Resource already exists' });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({ success: false, message: 'Resource not found' });
  }

  // foreign key violation, e.g. a related record was deleted in the meantime
  if (err.code === 'P2003') {
    return res.status(409).json({ success: false, message: 'Related resource does not exist or is still in use' });
  }

  if (err.name === 'MulterError') {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge ? 'File is too large (max 5 MB)' : err.message,
    });
  }

  // body-parser errors (malformed JSON, payload too large) carry a 4xx status
  const status = err.statusCode || err.status || 500;
  // unexpected errors are logged; deliberate ApiErrors (e.g. 503 storage not configured) are not
  if (status >= 500 && !err.statusCode) console.error(err);

  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal server error' : err.expose === false ? 'Bad request' : err.message,
  });
};
