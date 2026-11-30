// Test-only config: production database validation is unchanged.
import {defineConfig} from 'astro/config';
import {resolve} from 'node:path';
import base from '../../astro.config.mjs';
const dbPath=resolve('src/server/db.ts');
export default defineConfig({
  ...base,
  vite:{plugins:[{
    name:'stamp-local-sqlite-only',
    enforce:'pre',
    transform(_source,id){
      if(id.split('?')[0]!==dbPath)return;
      return `import {createClient} from '@libsql/client';
        const url=process.env.STAMP_TEST_DB;
        if(!url?.startsWith('file:'))throw new Error('Local test database required');
        let client;
        export function database(){return client??=createClient({url});}
        export function authEnabled(){return true;}`;
    }
  }]}
});

