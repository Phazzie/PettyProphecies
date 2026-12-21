// Make a one-time fixture in the throwaway database used by browser.py.
// No mail delivery and no connection to the app's configured database.
const { MongoClient } = require(require.resolve('mongodb', { paths: [process.cwd()] }));
const fs = require('node:fs');

async function seed() {
  const token = fs.readFileSync(0, 'utf8');
  const client = new MongoClient('mongodb://127.0.0.1:28241/trial');
  try {
    const db = client.db();
    const reader = await db.collection('users').findOne({ email: 'reader@example.test' });
    if (!reader) throw new Error('The disposable registration did not complete.');
    await db.collection('passwordresets').insertOne({
      userId: reader._id.toString(),
      token,
      expiresAt: new Date(Date.now() + 120000),
    });
  } finally {
    await client.close();
  }
}

seed().catch(() => {
  console.error('Could not prepare the local password-reset fixture.');
  process.exitCode = 1;
});
