/*
  src/services/auth/bootstrap.js

  Creates the first admin from ADMIN_USERNAME and ADMIN_PASSWORD.
*/

function bootstrapAdminUser({ countUsers, createUser }) {
  if (countUsers() > 0) return;
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) {
    console.warn(
      'No users exist. Set ADMIN_USERNAME and ADMIN_PASSWORD to bootstrap the first admin.'
    );
    return;
  }
  try {
    createUser({ username, password, role: 'admin' });
    console.log('Created initial admin user.');
  } catch (error) {
    console.warn('Failed to bootstrap admin user:', error.message);
  }
}

module.exports = bootstrapAdminUser;
