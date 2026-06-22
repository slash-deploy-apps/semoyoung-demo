#!/usr/bin/env node
import { execSync } from 'node:child_process';

const port = Number(process.argv[2] ?? 3000);

try {
  try {
    execSync(`fuser -k ${port}/tcp`, { stdio: 'ignore' });
  } catch {}

  try {
    execSync(`lsof -ti tcp:${port} | xargs -r kill -9`, { stdio: 'ignore' });
  } catch {}
} catch {}
