const Counter = require('../models/Counter');

const generateTrackingId = async () => {
  const year = new Date().getUTCFullYear();
  const key = `grievance-${year}`;

  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );

  const padded = String(counter.seq).padStart(4, '0');
  return `GRV-${year}-${padded}`;
};

module.exports = generateTrackingId;
