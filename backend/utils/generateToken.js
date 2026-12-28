const jwt = require('jsonwebtoken');
const { getConfig } = require('../config/env');

const generateToken = (user) => {
  const { jwtSecret, jwtExpiresIn } = getConfig();
  return jwt.sign(
    {
      id: user._id ? user._id.toString() : user.id,
      role: user.role,
      tv: user.tokenVersion ?? 0,
    },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );
};

module.exports = generateToken;
