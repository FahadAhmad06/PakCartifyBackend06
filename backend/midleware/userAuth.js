
import handleasyncerror from "./handleasyncerror.js";
import jwt from "jsonwebtoken";
import User from "../model/userModel.js";
import HandleError from "../utils/handlerror.js";

export const verifyUserAuth = handleasyncerror(async (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    return next(
      new HandleError("Please Login to Access this Resource", 401)
    );
  }

  const decodedData = jwt.verify(
    token,
    process.env.JWT_SECRET_KEY
  );

  const user = await User.findById(decodedData.id);

  if (!user) {
    return next(new HandleError("User no longer exists", 401));
  }

  req.user = user;
  next();
});

export const roleBaseAccess = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new HandleError(
          `Role - ${req.user.role} is not allowed to access this resource`,
          403
        )
      );
    }

    next();
  };
};
