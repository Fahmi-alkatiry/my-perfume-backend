// src/index.js
import "dotenv/config";
import express from "express";
import cors from "cors";

// Impor router produk kita
import productRoutes from "./routes/product.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import customerRoutes from "./routes/customer.routes.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import reportRoutes from "./routes/report.routes.js";
import paymentMethodRoutes from './routes/paymentMethod.routes.js';
import shiftRoutes from './routes/shift.routes.js';
import expenseRoutes from './routes/expense.routes.js';
import voucherRoutes from './routes/voucher.routes.js';
import broadcastRoutes from './routes/broadcast.routes.js';
import rfmRoutes from './routes/rfm.routes.js';
// import aiRoutes from './routes/ai.routes.js';
import storeCashRoutes from './routes/storeCash.routes.js';
import whatsappRoutes from './routes/whatsapp.routes.js';

import scheduleLapsedCustomerReminders from './cron/reminder.cron.js';
import { initWhatsApp } from './services/whatsapp.service.js';

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json()); // Penting agar server bisa membaca req.body (JSON)
app.use(express.urlencoded({ extended: true }));

// Route utama
app.get("/", (req, res) => {
  res.send("My Perfume POS API (ESM Version) is running!");
});

// Gunakan router produk kita
app.use("/api", authRoutes);
app.use("/api", userRoutes);
app.use("/api", productRoutes);
app.use("/api", transactionRoutes);
app.use("/api", customerRoutes);
app.use("/api", reportRoutes);
app.use("/api", paymentMethodRoutes);
app.use("/api", shiftRoutes);
app.use('/api', expenseRoutes);
app.use('/api', voucherRoutes);
app.use('/api', broadcastRoutes);
app.use('/api', rfmRoutes);
// app.use('/api', aiRoutes);
app.use('/api/store-cash', storeCashRoutes);
app.use('/api', whatsappRoutes);

// Jalankan cron scheduler
scheduleLapsedCustomerReminders();

// Inisialisasi koneksi WhatsApp Baileys
initWhatsApp();

// Jalankan server
app.listen(port, () => {
  console.log(`[Server]: API running at http://localhost:${port}`);
});
