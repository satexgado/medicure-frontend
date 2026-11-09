export const environment = {
  production: false,
  // Via le proxy de ng serve (proxy.conf.json) : même origine que l'application, donc cookie de session Sanctum.
  apiUrl: '/api',
};
