require("@nomicfoundation/hardhat-toolbox");
require("@openzeppelin/hardhat-upgrades");
require("dotenv").config();

const networks = {};
if (process.env.ALCHEMY_SEPOLIA_URL && process.env.PRIVATE_KEY) {
  networks.sepolia = {
    url: process.env.ALCHEMY_SEPOLIA_URL,
    accounts: [process.env.PRIVATE_KEY],
  };
}

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.20",
  networks,
};
