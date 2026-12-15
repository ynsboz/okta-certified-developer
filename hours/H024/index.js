import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
const port = process.env.PORT;

const data = [
  { id: 1, name: "Trinity" },
  { id: 2, name: "Cypher" },
  { id: 3, name: "Neo" },
  { id: 4, name: "Noibe" },
  { id: 5, name: "Morpheus" },
];

// const corsOptions = { origin: "http://localhost:5000" };
const corsOptions = { origin: "https://roaring-banoffee-0cbe4c.netlify.app" };

// Adds headers: Access-Control-Allow-Origin: *
// app.use(cors());
app.use(express.text());

app.get("/hello", (req, res) => {
  res.send("Hello!");
});

app.get("/user/:id", cors(corsOptions), (req, res) => {
  if (req.params.id <= 0) res.status(400).send("id must be greater than 0");
  const user = data.find((x) => x.id == req.params.id);
  if (!user) res.status(404).send("user not found");
  res.json(user);
});

app.post("/echo", (req, res) => {
  console.log(req.body);
  res.json({ body: req.body });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
