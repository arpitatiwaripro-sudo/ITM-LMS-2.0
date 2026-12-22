require('dotenv').config();
const mongoose = require('mongoose');
const readline = require('readline');

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const User = require('./models/User');

    const user = await User.findOne({
      email: 'arpita@gmail.com',
      role: 'admin'
    });

    if (!user) {
      console.log('Admin account not found!');
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.question('Enter your new password: ', async (password) => {
      try {
        if (password.length < 8) {
          console.log('Password must be at least 8 characters.');
          return;
        }

        // User model automatically hashes password before saving.
        user.password = password;
        await user.save();

        console.log('SUCCESS: Admin password updated!');
      } catch (e) {
        console.log('Error:', e.message);
      } finally {
        rl.close();
        await mongoose.disconnect();
      }
    });
  } catch (e) {
    console.log('Database error:', e.message);
    await mongoose.disconnect();
  }
})();
