import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/index.js';
import { checkConnection } from './config/db.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json());
if (config.nodeEnv !== 'test') app.use(morgan('dev'));

app.get('/', (req, res) => res.json({ name: 'DentaSync API', version: '0.1.0' }));
app.use('/api', apiRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`🦷  DentaSync API listening on http://localhost:${config.port} (${config.nodeEnv})`);
  // Probe the DB after binding the port: a missing database prints a setup
  // warning but must not stop the API from serving.
  checkConnection();
});

export default app;
