import express from "express";
import cors from "cors";
import tripsRouter from "./routes/trips.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "travel-app-backend" });
});

app.use("/trips", tripsRouter);

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
