<?php
/**
 * Route-level layout selection for the frontend renewal.
 *
 * The old layout remains the default. Only explicitly listed routes use the
 * new Bootstrap 5 shell. This keeps unmigrated modules, especially the wiki,
 * on the legacy stack while pages are migrated one by one.
 */

/**
 * Return the routes that are allowed to use the new frontend shell.
 *
 * @return array<int, string>
 */
function ct_frontend_new_routes() {
  return array(
    'admin',
    'admin/frontend',
    'home',
    'login',
    'login/newpwd',
    'profile',
  );
}

/**
 * Check whether a request route uses the new frontend layout.
 *
 * @param string $route Raw route from ?q= (for example "admin/frontend").
 * @return bool
 */
function ct_frontend_route_is_new($route) {
  if (!is_string($route) || $route === '') return false;
  return in_array($route, ct_frontend_new_routes(), true);
}

/**
 * Return the layout name for a request route.
 *
 * @param string $route Raw route from ?q=.
 * @return string Either "frontend" or "legacy".
 */
function ct_frontend_layout_for($route) {
  return ct_frontend_route_is_new($route) ? 'frontend' : 'legacy';
}
