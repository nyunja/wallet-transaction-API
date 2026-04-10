/**
 * @param {import('knex').Knex} knex
 */
exports.up = function (knex) {
  return knex.schema.createTable('transactions', (table) => {
    table.increments('id').primary();
    table
      .integer('wallet_id')
      .unsigned()
      .notNullable()
      .references('id')
      .inTable('wallets')
      .onDelete('CASCADE');
    table
      .enu('type', ['deposit', 'transfer_in', 'transfer_out'], {
        useNative: true,
        enumName: 'transaction_type',
      })
      .notNullable();
    table.decimal('amount', 15, 2).notNullable();
    table.decimal('balance_before', 15, 2).notNullable();
    table.decimal('balance_after', 15, 2).notNullable();
    table.uuid('reference_id').notNullable();
    table.integer('recipient_wallet_id').unsigned().nullable()
      .references('id').inTable('wallets').onDelete('SET NULL');
    table.string('description', 255).nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());

    table.index('wallet_id');
    table.index('reference_id');
    table.index('type');
    table.index('created_at');
  });
};

/**
 * @param {import('knex').Knex} knex
 */
exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('transactions')
    .then(() => knex.raw('DROP TYPE IF EXISTS transaction_type'));
};
