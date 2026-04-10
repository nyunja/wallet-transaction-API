/**
 * HATEOAS link builder for REST API discoverability.
 * Builds _links objects following HAL-like conventions.
 */

const BASE_PATH = '/api/v1';

/**
 * Generate HATEOAS links for a wallet resource
 * @param {object} wallet - Wallet object with id
 * @returns {object} Links object
 */
function walletLinks(wallet) {
  return {
    self: { href: `${BASE_PATH}/wallets/${wallet.id}`, method: 'GET' },
    deposit: { href: `${BASE_PATH}/wallets/${wallet.id}/deposit`, method: 'POST' },
    transfer: { href: `${BASE_PATH}/wallets/${wallet.id}/transfer`, method: 'POST' },
    transactions: { href: `${BASE_PATH}/transactions?walletId=${wallet.id}`, method: 'GET' },
  };
}

/**
 * Generate HATEOAS links for a transaction resource
 * @param {object} transaction - Transaction object with id and wallet_id
 * @returns {object} Links object
 */
function transactionLinks(transaction) {
  const links = {
    self: { href: `${BASE_PATH}/transactions/${transaction.id}`, method: 'GET' },
    wallet: { href: `${BASE_PATH}/wallets/${transaction.wallet_id}`, method: 'GET' },
  };

  if (transaction.recipient_wallet_id) {
    links.recipientWallet = {
      href: `${BASE_PATH}/wallets/${transaction.recipient_wallet_id}`,
      method: 'GET',
    };
  }

  return links;
}

/**
 * Generate pagination links
 * @param {string} basePath - Base URL path
 * @param {object} pagination - Pagination details
 * @param {object} query - Current query params
 * @returns {object} Pagination links
 */
function paginationLinks(basePath, pagination, query = {}) {
  const { page, totalPages } = pagination;
  const buildUrl = (p) => {
    const params = new URLSearchParams({ ...query, page: p, limit: pagination.limit });
    return `${basePath}?${params.toString()}`;
  };

  const links = {
    self: { href: buildUrl(page) },
    first: { href: buildUrl(1) },
    last: { href: buildUrl(totalPages) },
  };

  if (page > 1) {
    links.prev = { href: buildUrl(page - 1) };
  }
  if (page < totalPages) {
    links.next = { href: buildUrl(page + 1) };
  }

  return links;
}

module.exports = { walletLinks, transactionLinks, paginationLinks };
