#!/usr/bin/env node

import { runServer } from '../src/index.js';

runServer().catch(err => {
    console.error("Failed to start server:", err);
    process.exit(1);
});
