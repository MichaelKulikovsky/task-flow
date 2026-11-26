const os = require('os');
const express = require('express');
const { version } = require('../../package.json');

const router = express.Router();

// GET /api/health
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'taskflow',
    version,
    team: process.env.TEAM_NAME || '',
    message: process.env.APP_MESSAGE || '',
    pod: os.hostname(),
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
