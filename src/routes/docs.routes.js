const express = require('express');
const swaggerUi = require('swagger-ui-express');
const spec = require('../docs/openapi');

const router = express.Router();

// raw OpenAPI document (import into Postman, Insomnia or a client generator)
router.get('/openapi.json', (req, res) => res.json(spec));

// interactive Swagger UI
router.use('/', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'SkillBridge API' }));

module.exports = router;
