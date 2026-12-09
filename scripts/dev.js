#!/usr/bin/env node
/**
 * `yarn dev` → build + boot the iOS app (expo run:ios), with Metro.
 * `yarn dev --android` → the same for Android (expo run:android).
 *
 * Any other arguments go through to expo, e.g.
 *   yarn dev -d "iPhone 17 Pro"
 *   yarn dev --android --device
 */
const { spawn } = require('child_process');

const args = process.argv.slice(2);
const android = args.includes('--android');
const rest = args.filter((a) => a !== '--android' && a !== '--ios');
const platform = android ? 'android' : 'ios';

const child = spawn('npx', ['expo', `run:${platform}`, ...rest], { stdio: 'inherit' });
child.on('exit', (code, signal) => (signal ? process.kill(process.pid, signal) : process.exit(code ?? 0)));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
