import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['income', 'expense', 'transfer'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['fuel', 'movie', 'food', 'loan', 'medical', 'shopping', 'utilities', 'entertainment', 'salary', 'investment', 'other'],
      required: true,
    },
    division: {
      type: String,
      enum: ['Office', 'Personal'],
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    // For transfers: fromAccount -> toAccount
    accounts: {
      from: { type: String },
      to: { type: String },
    },
  },
  { timestamps: true }
);

// Index for efficient filtering
transactionSchema.index({ timestamp: -1 });
transactionSchema.index({ division: 1 });
transactionSchema.index({ category: 1 });
transactionSchema.index({ type: 1 });

export default mongoose.model('Transaction', transactionSchema);
