require("dotenv").config();

const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

async function sendEmail() {
  try {
    await transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: process.env.GMAIL_USER,
      subject: "BusBuddy - Time to get ready!",
      text: "It's time to start preparing for your scheduled commute.",
    });

    console.log("Email sent successfully!");
  } catch (error) {
    console.log(error.message);
  }
}

sendEmail();
