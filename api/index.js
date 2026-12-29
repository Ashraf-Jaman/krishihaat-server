const app = require("../dist/app.js").default;
const { connectDb } = require("../dist/config/db.js");

module.exports = async function handler(req, res) {
  try {
    await connectDb();
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        success: false,
        message:
          err instanceof Error ? err.message : "Database connection failed.",
      })
    );
    return;
  }

  return app(req, res);
};
