import express from 'express';
import Transaction from '../models/Transaction.js';
import { canEditTransaction } from '../utils/editWindow.js';

const router = express.Router();

// Helper to build filter from query params
const buildFilter = (query) => {
  const filter = {};

  if (query.division) {
    filter.division = query.division;
  }
  if (query.category) {
    filter.category = query.category;
  }
  if (query.type) {
    filter.type = query.type;
  }

  // Date range filter
  if (query.startDate || query.endDate) {
    filter.timestamp = {};
    if (query.startDate) {
      filter.timestamp.$gte = new Date(query.startDate);
    }
    if (query.endDate) {
      filter.timestamp.$lte = new Date(query.endDate);
    }
  }

  // Time period filter (Week, Month, Year) - only if no explicit date range
  if (query.period && !query.startDate && !query.endDate) {
    const now = new Date();
    let startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);

    switch (query.period.toLowerCase()) {
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        break;
    }
    filter.timestamp = filter.timestamp || {};
    filter.timestamp.$gte = startDate;
    filter.timestamp.$lte = now;
  }

  return filter;
};

// GET /api/transactions - List transactions with filters
router.get('/', async (req, res) => {
  try {
    const filter = buildFilter(req.query);
    const transactions = await Transaction.find(filter)
      .sort({ timestamp: -1 })
      .lean();

    // Add canEdit flag for each transaction (12-hour rule)
    const transactionsWithEditFlag = transactions.map((t) => ({
      ...t,
      canEdit: canEditTransaction(t.createdAt),
    }));

    res.json(transactionsWithEditFlag);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/transactions/summary - Category-wise summary
router.get('/summary', async (req, res) => {
  try {
    const filter = buildFilter(req.query);
    const transactions = await Transaction.find(filter).lean();

    const summary = {
      income: 0,
      expense: 0,
      transfer: 0,
      byCategory: {},
    };

    transactions.forEach((t) => {
      if (t.type === 'income') {
        summary.income += t.amount;
      } else if (t.type === 'expense') {
        summary.expense += t.amount;
      } else if (t.type === 'transfer') {
        summary.transfer += t.amount;
      }

      const key = t.category || 'other';
      if (!summary.byCategory[key]) {
        summary.byCategory[key] = { income: 0, expense: 0 };
      }
      if (t.type === 'income') {
        summary.byCategory[key].income += t.amount;
      } else if (t.type === 'expense') {
        summary.byCategory[key].expense += t.amount;
      }
    });

    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/transactions - Create transaction
router.post('/', async (req, res) => {
  try {
    const transaction = new Transaction(req.body);
    await transaction.save();
    res.status(201).json({
      ...transaction.toObject(),
      canEdit: true, // Just created, always editable
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// POST /api/transactions/transfer - Create transfer between accounts
router.post('/transfer', async (req, res) => {
  try {
    const { from, to, amount, description } = req.body;
    if (!from || !to || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid transfer: from, to, and amount are required' });
    }

    const transfer = new Transaction({
      type: 'transfer',
      amount: Number(amount),
      description: description || `Transfer from ${from} to ${to}`,
      category: 'other',
      division: req.body.division || 'Personal',
      accounts: { from, to },
    });
    await transfer.save();

    res.status(201).json({
      ...transfer.toObject(),
      canEdit: true,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// PUT /api/transactions/:id - Update transaction (12-hour rule enforced)
router.put('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    if (!canEditTransaction(transaction.createdAt)) {
      return res.status(403).json({
        error: 'Transaction can only be edited within 12 hours of creation',
      });
    }

    const { type, amount, description, category, division, accounts } = req.body;
    if (type) transaction.type = type;
    if (amount !== undefined) transaction.amount = amount;
    if (description !== undefined) transaction.description = description;
    if (category) transaction.category = category;
    if (division) transaction.division = division;
    if (accounts) transaction.accounts = accounts;

    await transaction.save();
    res.json({
      ...transaction.toObject(),
      canEdit: canEditTransaction(transaction.createdAt),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// DELETE /api/transactions/:id - Delete transaction
router.delete('/:id', async (req, res) => {
  try {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    await Transaction.findByIdAndDelete(req.params.id);
    res.json({ message: 'Transaction deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
