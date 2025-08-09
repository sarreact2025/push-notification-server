require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const fetch = require('node-fetch');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(cors());

const db = mysql.createPool({
  
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
});


app.post("/register-token", async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: "Token is required" });

  try {
    await db.query(
      "INSERT IGNORE INTO push_tokens (token) VALUES (?)",
      [token]
    );
    console.log("📱 Registered new token:", token);
    res.status(200).json({ success: true, token });
  } catch (error) {
    console.error("❌ Error saving token:", error);
    res.status(500).json({ error: "Database error" });
  }
});


app.post("/send-notification", async (req, res) => {
  const { title, body } = req.body;

  try {
    // Fetch all tokens
    const [rows] = await db.query("SELECT token FROM push_tokens");
    const tokens = rows.map(row => row.token);

    if (tokens.length === 0) {
      return res.status(200).json({ message: "No tokens registered yet" });
    }

    // Prepare messages
    const messages = tokens.map(token => ({
      to: token,
      sound: 'default',
      title: title || 'New Notification',
      body: body || 'Hello from Expo + MySQL Server',
      data: { extra: 'Custom Data' },
    }));

    // Send request to Expo Push API
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    console.log("✅ Notification sent:", result);
    res.status(200).json(result);

  } catch (error) {
    console.error("❌ Notification error:", error);
    res.status(500).json({ error: "Failed to send notifications" });
  }
});


app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Push notification server running on ${PORT}`);
});
