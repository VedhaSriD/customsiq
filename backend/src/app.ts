import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import {
  errorMiddleware,
  notFoundHandler,
} from './middleware/error.middleware';
import apiRouter from './routes';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '1mb' }));

app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorMiddleware);

export default app;
