import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import admin from "firebase-admin";
import fs from "fs";

// Initialize Firebase Admin
try {
  const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
  // In the preview environment, default initialization often works if the service environment has credentials,
  // or we might need to initialize an empty app if we just want to test without credentials.
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
} catch (e) {
  console.log("Could not initialize Firebase Admin from config. Assuming default credentials", e);
  admin.initializeApp();
}

const db = admin.firestore();

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  
  // CORS setup for allowing other sites to access
  app.use(cors({ origin: '*' }));
  
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // API Routes
  
  // Get all orders - allowing access from other sites
  app.get("/api/orders", async (req, res) => {
    try {
      const snapshot = await db.collection("orders").orderBy("createdAt", "desc").get();
      const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json(orders);
    } catch (e: any) {
      console.error("Error fetching orders:", e);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  app.post("/api/orders", async (req, res) => {
    const order = req.body;
    console.log("New order received:", order.id);
    
    try {
      // Save order to Firestore
      await db.collection("orders").doc(order.id).set({
        ...order,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      
      // Broadcast to all connected clients
      io.emit("new_order", {
        id: order.id,
        customer: order.customer.name,
        total: order.total,
        paymentProof: order.paymentProof,
        timestamp: new Date().toISOString()
      });
      
      res.status(201).json({ success: true, message: "Order stored in database successfully." });
    } catch (error: any) {
      console.error("Failed to save order to db:", error);
      res.status(500).json({ error: "Database error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
