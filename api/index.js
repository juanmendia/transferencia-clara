"use strict";

const { app, preparar } = require("../server");

module.exports = async (req, res) => {
  await preparar();
  return app(req, res);
};
