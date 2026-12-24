import {register} from 'node:module';

register('./app-code-loader.mjs', import.meta.url);
