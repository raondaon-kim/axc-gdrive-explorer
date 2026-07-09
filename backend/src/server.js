require('dotenv').config();
const express = require('express');
const cors = require('cors');

const treeRouter = require('./routes/tree');
const downloadRouter = require('./routes/download');

const app = express();
const PORT = process.env.PORT || 4100;

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5100',
  }),
);

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api', treeRouter);
app.use('/api', downloadRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.listen(PORT, () => {
  console.log(`[gdrive-explorer backend] listening on http://localhost:${PORT}`);
});
