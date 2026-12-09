const express = require("express");
const app = express();
const port = 3000;

const myLogger = function (req, res, next) {
  console.log(`Requeset URL: ${req.originalUrl}`);
  next();
};

app.use(myLogger);

app.get("/hello/:hoursSince", (req, res) => {
  res.json({
    param: req.params.hoursSince,
    query: req.query.hours,
  });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
