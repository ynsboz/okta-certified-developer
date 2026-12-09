const express = require("express");
const app = express();
const port = 3000;

app.get("/hello", (req, res) => {
  const body = { example: "Hello world!" };
  res.send(body);
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
