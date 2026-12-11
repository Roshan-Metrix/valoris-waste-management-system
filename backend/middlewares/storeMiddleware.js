import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import blackListTokenModel from "../models/blackListTokenModel.js";
dotenv.config();

// Store Middleware to verify store role --
const storeMiddleware = async (req, res, next) => {
  try {
    let token = null;

    if (req.cookies) {
      token = req.cookies.storeToken;
    }

    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Access token missing",
      });
    }

    const isBlacklisted = await blackListTokenModel.findOne({ token });

    if (isBlacklisted) {
      return res
        .status(401)
        .json({
          success: false,
          message: "Token has been blacklisted. Please login again.",
        });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role === "store") {
      req.user = decoded;
      return next();
    }

    return res.status(403).json({
      success: false,
      message: "Access denied: Stores only",
    });
  } catch (error) {
    console.error("Authentication error in storeMiddleware:", error.message);
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired, please login again",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

export default storeMiddleware;
