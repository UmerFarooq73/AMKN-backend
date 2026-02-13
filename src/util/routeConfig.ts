import { ServerRoute } from '@hapi/hapi';

// Define an interface for the route configuration
export interface RouteConfig {
  path: string; // Base path to be prefixed to each route
  tags: string[]; // Tags to be added to each route's options
  routes: ServerRoute[]; // Array of routes to be configured
}

/**
 * Function to prefix routes with a base path and add tags to their options
 * @param config - The route configuration object
 * @param notInclude - The array of paths to be excluded from prefixing
 * @returns The modified array of ServerRoute objects
 */
export const prefixRoutes = (config: RouteConfig, notInclude: string[] = []): ServerRoute[] => {
  // Iterate over each route in the configuration
  config.routes.forEach((r) => {
    const path = `${config.path}${r.path}`;
    // console.log(path, r.method);
    if (notInclude.includes(path)) {
      return;
    }
    // Prefix the route's path with the base path from the configuration
    //r.path = `${config.path}${r.path}`;
    r.path = path;
    // Merge the existing options with the new tags from the configuration
    r.options = {
      ...r.options,
      tags: config.tags,
    };
  });

  // Return the modified routes
  return config.routes;
};
