import { z } from 'zod';

// The offline application forbids dynamic evaluation. Use Zod's interpreter
// before schemas are constructed, including in browsers that report CSP probes.
z.config({ jitless: true });
