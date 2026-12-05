const express = require('express');
const { protect } = require('../middleware/auth');
const { search } = require('../controllers/search.controller');

const router = express.Router();

router.use(protect);
router.get('/', search);

module.exports = router;
