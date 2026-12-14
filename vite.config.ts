import { defineConfig, build } from 'vite';
export default defineConfig({
  base: './',
  server: { cors: true, port: 5173, strictPort: true },
  plugins: [{
    name: 'penpot-entry',
    configureServer(server) {
      server.middlewares.use('/plugin.js', async (_request, response, next) => {
        try {
          const result = await bundle();
          response.setHeader('Content-Type', 'text/javascript');
          response.end(result.output[0].code);
        } catch (error) { next(error); }
      });
    },
    async generateBundle() {
      const result = await bundle();
      this.emitFile({ type: 'asset', fileName: 'plugin.js', source: result.output[0].code });
    },
  }],
});
async function bundle() {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, lib: { entry: 'src/plugin/index.ts', name: 'GridLab', formats: ['iife'] } },
  });
  if (!Array.isArray(result)) throw new Error('Expected plugin bundle output');
  return result[0];
}
