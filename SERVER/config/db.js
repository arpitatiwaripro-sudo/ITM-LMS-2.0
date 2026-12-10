const mongoose = require('mongoose');

module.exports = async function connectDB() {
  const uri = process.env.MONGO_URI;

  // Allow backend to run without MongoDB during development
  if (
    !uri ||
    uri.includes('USERNAME') ||
    uri.includes('PASSWORD') ||
    uri.includes('CLUSTER')
  ) {
    console.warn('⚠️ MongoDB skipped. Running backend without database.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });

    console.log(`✅ MongoDB connected: ${mongoose.connection.name}`);
    return true;

  } catch (error) {
    console.error('⚠️ MongoDB unavailable:', error.message);
    console.warn('Backend will continue without database.');
    return false;
  }
};