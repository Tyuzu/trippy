const backend = 'http://localhost:8080';

const proxyEntries: Record<string, string> = {
  '/health': backend,
  '/auth': backend,
  '/me': backend,
  '/users': backend,
  '/farms': backend,
  '/farmer': backend,
  '/products': backend,
  '/cart': backend,
  '/checkout': backend,
  '/orders': backend,
  '/coupons': backend,
  '/reviews': backend,
  '/admin': backend,
  '/shipments': backend
};

export default {
  server: {
    https: {
      key: './certs/localhost-key.pem',
      cert: './certs/localhost.pem'
    },
    host: '0.0.0.0',
    port: 5173,
    proxy: Object.fromEntries(
      Object.entries(proxyEntries).map(([key, target]) => [
        key,
        {
          target,
          changeOrigin: true,
          secure: false
        }
      ])
    )
  },
  build: {
    sourcemap: true
  }
};
