import axios from 'axios';

interface EmailResponse {
  success: boolean;
  error?: string;
}

/**
 * Sends a password reset email using Brevo's Transactional Email API
 * @param email - Recipient's target email address
 * @param resetUrl - Clickable security link containing the unique token
 */



export const sendResetEmail = async (email: string, resetUrl: string): Promise<EmailResponse> => {
  const url = "https://api.brevo.com/v3/smtp/email";

  const payload = {
    sender: { 
      name: "Awin", 
      email: "vwinner13@gmail.com" // Must be the email you used to register on Brevo
    },
    to: [
      { 
        email: email 
      }
    ],
    subject: "Reset Your Password",
    htmlContent: `
      <div style="font-family: sans-serif; max-width: 500px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2>Password Reset Request</h2>
        <p>You requested to change your password. Click the button below to set up a new one:</p>
        <p style="margin: 25px 0;">
          <a href="${resetUrl}" style="background: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p style="color: #666; font-size: 13px;">This link is secure and will expire in 15 minutes.</p>
        <hr style="border: 0; border-top: 1px solid #eee;" />
        <p style="color: #999; font-size: 11px;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `
  };

  try {
    const response = await axios.post(url, payload, {
      headers: {
        'api-key': process.env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });
    console.log(response.data)
    return { success: true };
  } catch (error: any) {
    const errorDetails = error.response ? JSON.stringify(error.response.data) : error.message;
    console.error("Brevo API Connection Error:", errorDetails);
    return { success: false, error: errorDetails };
  }
};
