import 'reflect-metadata';
import { resolveTestEnv } from './test-env';

Object.assign(process.env, resolveTestEnv());
