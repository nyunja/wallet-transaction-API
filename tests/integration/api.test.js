const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/config/database');

let authToken;
let userId;
let walletId;
let secondUserId;
let secondWalletId;

beforeAll(async () => {
  // Run migrations
  await db.migrate.latest();
  // Clean tables
  await db('transactions').del();
  await db('wallets').del();
  await db('users').del();
});

afterAll(async () => {
  await db.destroy();
});

describe('Auth Endpoints', () => {
  describe('POST /api/v1/auth/register', () => {
    it('should register a new user and create a wallet', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Test User',
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.user).toHaveProperty('id');
      expect(res.body.data.user.email).toBe('test@example.com');
      expect(res.body.data.wallet).toHaveProperty('id');
      expect(res.body.data.wallet.balance).toBe('0.00');
      expect(res.body.data._links).toHaveProperty('login');

      userId = res.body.data.user.id;
      walletId = res.body.data.wallet.id;
    });

    it('should return 409 for duplicate email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Duplicate User',
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toBe(409);
      expect(res.body.status).toBe('error');
    });

    it('should return 400 for invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: '',
          email: 'invalid-email',
          password: 'short',
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.errors.length).toBeGreaterThan(0);
    });

    it('should register a second user for transfer tests', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Second User',
          email: 'second@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toBe(201);
      secondUserId = res.body.data.user.id;
      secondWalletId = res.body.data.wallet.id;
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should login and return JWT token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.email).toBe('test@example.com');
      expect(res.body.data._links).toHaveProperty('wallet');

      authToken = res.body.data.token;
    });

    it('should return 401 for wrong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword1!',
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('should return 401 for non-existent email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nobody@example.com',
          password: 'Password123!',
        });

      expect(res.statusCode).toBe(401);
      // Same error message to prevent email enumeration
      expect(res.body.message).toBe('Invalid email or password');
    });
  });
});

describe('Wallet Endpoints', () => {
  describe('GET /api/v1/wallets/:id', () => {
    it('should return wallet details with HATEOAS links', async () => {
      const res = await request(app)
        .get(`/api/v1/wallets/${walletId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveProperty('balance');
      expect(res.body.data).toHaveProperty('_links');
      expect(res.body.data._links).toHaveProperty('self');
      expect(res.body.data._links).toHaveProperty('deposit');
      expect(res.body.data._links).toHaveProperty('transfer');
      expect(res.body.data._links).toHaveProperty('transactions');
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get(`/api/v1/wallets/${walletId}`);
      expect(res.statusCode).toBe(401);
    });

    it('should return 403 for another user wallet', async () => {
      const res = await request(app)
        .get(`/api/v1/wallets/${secondWalletId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(403);
    });

    it('should return 404 for non-existent wallet', async () => {
      const res = await request(app)
        .get('/api/v1/wallets/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /api/v1/wallets/:id/deposit', () => {
    it('should deposit funds and return transaction details', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/deposit`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ amount: 5000, description: 'Initial deposit' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.message).toBe('Deposit successful');
      expect(res.body.data.transaction.type).toBe('deposit');
      expect(res.body.data.transaction.amount).toBe('5000.00');
      expect(res.body.data.transaction.balanceBefore).toBe('0.00');
      expect(res.body.data.transaction.balanceAfter).toBe('5000.00');
      expect(res.body.data.wallet.balance).toBe('5000.00');
    });

    it('should return 400 for negative amount', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/deposit`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ amount: -100 });

      expect(res.statusCode).toBe(400);
    });

    it('should return 400 for zero amount', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/deposit`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ amount: 0 });

      expect(res.statusCode).toBe(400);
    });

    it('should return 400 for non-numeric amount', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/deposit`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ amount: 'abc' });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('POST /api/v1/wallets/:id/transfer', () => {
    it('should transfer funds between wallets', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/transfer`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientWalletId: secondWalletId,
          amount: 1500,
          description: 'Payment for services',
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.message).toBe('Transfer successful');
      expect(res.body.data.transaction.type).toBe('transfer_out');
      expect(res.body.data.transaction.amount).toBe('1500.00');
      expect(res.body.data.senderWallet.balance).toBe('3500.00');
      expect(res.body.data.recipientWallet.balance).toBe('1500.00');
    });

    it('should return 422 for insufficient balance', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/transfer`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientWalletId: secondWalletId,
          amount: 999999,
        });

      expect(res.statusCode).toBe(422);
      expect(res.body.message).toBe('Insufficient balance');
    });

    it('should return 400 for self-transfer', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/transfer`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientWalletId: walletId,
          amount: 100,
        });

      expect(res.statusCode).toBe(400);
    });

    it('should return 404 for non-existent recipient', async () => {
      const res = await request(app)
        .post(`/api/v1/wallets/${walletId}/transfer`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientWalletId: 99999,
          amount: 100,
        });

      expect(res.statusCode).toBe(404);
    });
  });
});

describe('Transaction Endpoints', () => {
  describe('GET /api/v1/transactions', () => {
    it('should return paginated transactions', async () => {
      const res = await request(app)
        .get('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.pagination).toHaveProperty('page');
      expect(res.body.pagination).toHaveProperty('limit');
      expect(res.body.pagination).toHaveProperty('totalItems');
      expect(res.body.pagination).toHaveProperty('totalPages');
    });

    it('should filter by type', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?type=deposit')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(200);
      res.body.data.forEach((tx) => {
        expect(tx.type).toBe('deposit');
      });
    });

    it('should support pagination', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?page=1&limit=1')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(1);
      expect(res.body.pagination.limit).toBe(1);
    });

    it('should include HATEOAS links on each transaction', async () => {
      const res = await request(app)
        .get('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(200);
      if (res.body.data.length > 0) {
        expect(res.body.data[0]).toHaveProperty('_links');
        expect(res.body.data[0]._links).toHaveProperty('self');
        expect(res.body.data[0]._links).toHaveProperty('wallet');
      }
    });
  });

  describe('GET /api/v1/transactions/:id', () => {
    it('should return a single transaction', async () => {
      // First get transactions to find an ID
      const listRes = await request(app)
        .get('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`);

      const txId = listRes.body.data[0].id;

      const res = await request(app)
        .get(`/api/v1/transactions/${txId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.id).toBe(txId);
      expect(res.body.data._links).toHaveProperty('self');
    });

    it('should return 404 for non-existent transaction', async () => {
      const res = await request(app)
        .get('/api/v1/transactions/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toBe(404);
    });
  });
});

describe('Health Check', () => {
  it('GET /api/v1/health should return 200', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.statusCode).toBe(200);
    expect(res.body.data.service).toBe('Wallet API');
  });
});

describe('404 Handler', () => {
  it('should return 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v1/unknown');

    expect(res.statusCode).toBe(404);
    expect(res.body.status).toBe('error');
  });
});
