const bcrypt = require('bcryptjs');

/**
 * @param {import('knex').Knex} knex
 */
exports.seed = async function (knex) {
  // Clear existing data (in reverse order of dependencies)
  await knex('transactions').del();
  await knex('wallets').del();
  await knex('users').del();

  // Create demo users
  const passwordHash = await bcrypt.hash('Password123!', 12);

  const [alice] = await knex('users')
    .insert({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: passwordHash,
    })
    .returning('id');

  const [bob] = await knex('users')
    .insert({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: passwordHash,
    })
    .returning('id');

  // Create wallets with initial balances
  await knex('wallets').insert([
    { user_id: alice.id, balance: 5000.0, currency: 'KES' },
    { user_id: bob.id, balance: 3000.0, currency: 'KES' },
  ]);
};
