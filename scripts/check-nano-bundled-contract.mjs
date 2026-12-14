import { checkBundledContractSources } from './nanoContractSources.mjs';

const errors = checkBundledContractSources();
for (const error of errors) console.error('[nano-bundled-contract] ' + error);
if (errors.length) process.exitCode = 1;
else console.log('[nano-bundled-contract] The bundled manga contract matches the reviewed source.');
