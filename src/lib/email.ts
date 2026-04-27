import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const logoHtml = `<div style="text-align:center;margin-bottom:20px">
  <span style="font-size:28px;font-weight:bold;color:#1d4ed8">🏦 CHAFFEY BANK</span>
</div>`;

const wrapEmail = (title: string, body: string) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;background:#f3f4f6;padding:20px;margin:0">
  <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.1)">
    <div style="background:#1d4ed8;padding:30px;text-align:center">
      <span style="font-size:32px;font-weight:bold;color:white">🏦 CHAFFEY BANK</span>
      <p style="color:#bfdbfe;margin:8px 0 0">${title}</p>
    </div>
    <div style="padding:30px">
      ${body}
    </div>
    <div style="background:#f9fafb;padding:20px;text-align:center;border-top:1px solid #e5e7eb">
      <p style="color:#6b7280;font-size:12px;margin:0">© 2026 CHAFFEY BANK. All rights reserved.</p>
      <p style="color:#6b7280;font-size:12px;margin:4px 0 0">This is an automated email, please do not reply.</p>
    </div>
  </div>
</body>
</html>`;

export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string
) {
  const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/verify-email?token=${token}`;
  const html = wrapEmail(
    "Email Verification",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">Welcome to CHAFFEY BANK! Please verify your email address to activate your account.</p>
    <div style="text-align:center;margin:30px 0">
      <a href="${verifyUrl}" style="background:#1d4ed8;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Verify Email Address</a>
    </div>
    <p style="color:#6b7280;font-size:14px">This link expires in 24 hours. If you didn't create this account, ignore this email.</p>`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Verify your CHAFFEY BANK account",
    html,
  });
}

export async function sendWelcomeEmail(email: string, name: string) {
  const html = wrapEmail(
    "Welcome to CHAFFEY BANK",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">Your CHAFFEY BANK account has been successfully created! You now have access to:</p>
    <ul style="color:#374151">
      <li>Multiple account types (Checking, Savings, Investment)</li>
      <li>Instant transfers between accounts</li>
      <li>Bill payments</li>
      <li>Virtual & physical card management</li>
      <li>Loan applications</li>
      <li>Real-time notifications</li>
    </ul>
    <div style="text-align:center;margin:30px 0">
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard" style="background:#1d4ed8;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Go to Dashboard</a>
    </div>`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Welcome to CHAFFEY BANK! 🎉",
    html,
  });
}

export async function sendTransactionEmail(
  email: string,
  name: string,
  data: {
    type: string;
    amount: string;
    reference: string;
    description: string;
    date: string;
    balance: string;
  }
) {
  const isCredit = ["DEPOSIT", "REFUND", "INTEREST"].includes(data.type);
  const color = isCredit ? "#16a34a" : "#dc2626";
  const sign = isCredit ? "+" : "-";

  const html = wrapEmail(
    "Transaction Notification",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">A transaction has been processed on your account.</p>
    <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:20px;margin:20px 0">
      <table style="width:100%">
        <tr><td style="color:#6b7280;padding:6px 0">Type</td><td style="text-align:right;font-weight:bold;color:#374151">${data.type.replace("_", " ")}</td></tr>
        <tr><td style="color:#6b7280;padding:6px 0">Amount</td><td style="text-align:right;font-weight:bold;color:${color};font-size:18px">${sign}${data.amount}</td></tr>
        <tr><td style="color:#6b7280;padding:6px 0">Reference</td><td style="text-align:right;font-weight:bold;color:#374151">${data.reference}</td></tr>
        <tr><td style="color:#6b7280;padding:6px 0">Description</td><td style="text-align:right;color:#374151">${data.description || "N/A"}</td></tr>
        <tr><td style="color:#6b7280;padding:6px 0">Date</td><td style="text-align:right;color:#374151">${data.date}</td></tr>
        <tr style="border-top:1px solid #e5e7eb"><td style="color:#6b7280;padding:8px 0">Available Balance</td><td style="text-align:right;font-weight:bold;color:#374151">${data.balance}</td></tr>
      </table>
    </div>
    <p style="color:#6b7280;font-size:14px">If you did not authorize this transaction, contact us immediately at support@chaffeybank.com</p>
    <div style="text-align:center;margin:20px 0">
      <a href="${process.env.NEXT_PUBLIC_APP_URL}/transactions" style="background:#1d4ed8;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">View Transactions</a>
    </div>`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `Transaction Alert: ${sign}${data.amount} - ${data.type.replace("_", " ")}`,
    html,
  });
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  token: string
) {
  const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password?token=${token}`;
  const html = wrapEmail(
    "Password Reset",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">We received a request to reset your password. Click the button below to create a new password.</p>
    <div style="text-align:center;margin:30px 0">
      <a href="${resetUrl}" style="background:#dc2626;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Reset Password</a>
    </div>
    <p style="color:#6b7280;font-size:14px">This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Reset your CHAFFEY BANK password",
    html,
  });
}

export async function sendLoginAlertEmail(
  email: string,
  name: string,
  ipAddress: string,
  date: string
) {
  const html = wrapEmail(
    "New Login Detected",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">A new login to your CHAFFEY BANK account was detected.</p>
    <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:16px;margin:20px 0">
      <p style="color:#92400e;margin:0;font-weight:bold">Login Details</p>
      <p style="color:#92400e;margin:8px 0 0">IP Address: ${ipAddress}</p>
      <p style="color:#92400e;margin:4px 0 0">Date/Time: ${date}</p>
    </div>
    <p style="color:#374151">If this was you, no action is needed. If you don't recognize this login, please:</p>
    <ul style="color:#374151">
      <li>Change your password immediately</li>
      <li>Enable two-factor authentication</li>
      <li>Contact support</li>
    </ul>`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "⚠️ New login detected on your CHAFFEY BANK account",
    html,
  });
}

export async function sendLoanStatusEmail(
  email: string,
  name: string,
  loanType: string,
  amount: string,
  status: "APPROVED" | "REJECTED",
  reason?: string
) {
  const isApproved = status === "APPROVED";
  const html = wrapEmail(
    `Loan Application ${isApproved ? "Approved" : "Rejected"}`,
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">Your ${loanType.toLowerCase()} loan application has been <strong style="color:${isApproved ? "#16a34a" : "#dc2626"}">${status.toLowerCase()}</strong>.</p>
    <div style="background:#f9fafb;border-radius:8px;padding:20px;margin:20px 0">
      <p style="margin:0;color:#6b7280">Loan Type: <strong style="color:#374151">${loanType}</strong></p>
      <p style="margin:8px 0 0;color:#6b7280">Amount: <strong style="color:#374151">${amount}</strong></p>
      ${reason ? `<p style="margin:8px 0 0;color:#6b7280">Reason: <strong style="color:#374151">${reason}</strong></p>` : ""}
    </div>
    ${isApproved ? `<div style="text-align:center;margin:20px 0"><a href="${process.env.NEXT_PUBLIC_APP_URL}/loans" style="background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">View Loan Details</a></div>` : ""}`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `Loan Application ${isApproved ? "Approved ✅" : "Rejected ❌"} - ${loanType}`,
    html,
  });
}

export async function sendPasswordResetOTP(
  email: string,
  name: string,
  otp: string
) {
  const html = wrapEmail(
    "Password Reset OTP",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">We received a request to reset your password. Use the code below to reset your password.</p>
    <div style="text-align:center;margin:30px 0">
      <div style="background:#f3f4f6;border:2px solid #1d4ed8;border-radius:8px;padding:20px;display:inline-block">
        <p style="color:#6b7280;margin:0;font-size:14px">Your verification code</p>
        <p style="color:#1d4ed8;margin:12px 0 0;font-size:32px;font-weight:bold;letter-spacing:4px">${otp}</p>
      </div>
    </div>
    <p style="color:#6b7280;font-size:14px">This code expires in 10 minutes. If you didn't request a password reset, you can safely ignore this email.</p>
    <p style="color:#6b7280;font-size:14px">Never share this code with anyone.</p>`
  );

  try {
    console.log(`[EMAIL] Preparing to send OTP email to ${email}`);
    console.log(`[EMAIL] Using SMTP_HOST: ${process.env.SMTP_HOST}, SMTP_USER: ${process.env.SMTP_USER}`);
    
    const result = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: "Your CHAFFEY BANK Password Reset Code: " + otp,
      html,
    });
    
    console.log(`[EMAIL] Email sent successfully! Message ID: ${result.messageId}`);
  } catch (error) {
    console.error(`[EMAIL] Failed to send email to ${email}:`, error);
    throw error;
  }
}

export async function sendPinRecoveryEmail(
  email: string,
  name: string,
  token: string
) {
  const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-pin?token=${token}`;
  const html = wrapEmail(
    "PIN Recovery",
    `<p style="color:#374151">Hello <strong>${name}</strong>,</p>
    <p style="color:#374151">We received a request to reset your 4-digit PIN. Click the button below to set a new PIN.</p>
    <div style="text-align:center;margin:30px 0">
      <a href="${resetUrl}" style="background:#f59e0b;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Reset PIN</a>
    </div>
    <p style="color:#6b7280;font-size:14px">This link expires in 24 hours. If you didn't request a PIN reset, you can safely ignore this email.</p>
    <div style="background:#fef3c7;border-left:4px solid #f59e0b;padding:12px;margin:20px 0;border-radius:4px">
      <p style="color:#92400e;margin:0;font-size:14px"><strong>Security Reminder:</strong> Never share your PIN with anyone, including bank staff.</p>
    </div>`
  );

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Reset your CHAFFEY BANK PIN",
    html,
  });
}
