const fetch = global.fetch || require('node-fetch');

async function tryRegister(attempt = 1) {
  const email = `testuser+${Date.now()}@example.com`;
  const payload = {
    email,
    password: 'Password123!',
    confirmPassword: 'Password123!',
    firstName: 'Test',
    lastName: 'User',
    phone: '555-0100',
    dateOfBirth: '1990-01-01',
  };

  try {
    const res = await fetch('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    console.log('Status:', res.status);
    console.log('Response:', text);
    return res.status;
  } catch (err) {
    if (attempt >= 8) {
      console.error('Failed after attempts:', err.message || err);
      process.exit(1);
    }
    console.log(`Attempt ${attempt} failed, retrying...`);
    await new Promise((r) => setTimeout(r, 1200));
    return tryRegister(attempt + 1);
  }
}

tryRegister().then((s) => process.exit(s === 201 || s === 200 ? 0 : 1));
